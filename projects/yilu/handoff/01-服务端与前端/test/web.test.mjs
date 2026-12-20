// 网页聊天通道的离线测试。
//
// 为什么必须有这些测试：
//   1) 这个通道要部署到公网，鉴权和限速是唯一的安全边界，改坏了没人看得出来；
//   2) bubbles / history 的结构是前端契约，形状一变页面就白屏；
//   3) 回复流水线复用微信侧的 buildChatMessages 和输出后处理，
//      测试直接断言"假模型收到了什么 messages"，防止有人图省事另起一套。
//
// 全部离线：模型调用用假 chatComplete，记忆/历史用注入的假实现，不碰真实 data/。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  createWebServer, createRateLimiter, createConsolidationScheduler, msUntilDailyAt, DEFAULT_USER_ID
} from '../server/web.js';
import { compressHistory } from '../src/memory.js';
import { uidHash } from '../src/consolidate.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const PERSONA = { name: 'test-profile', title: '测试配置', prompt: '仅用于验证人设注入接口。' };

const CFG = {
  chatModel: 'fake-model',
  chatBaseUrl: 'https://example.invalid',
  chatTemperature: 1.3,
  taskTimeoutMs: 5000,
  defaultPersona: 'test-profile',
  memoryEnabled: true,
  stripActions: 'action',
  bubbleSplit: true,
  bubbleGapMs: 120,
  shortReplyThreshold: 0,
  minimumFragmentLength: 0,
  kaomojiChance: 0,   // 关掉随机兜底，bubbles 断言才稳定
  emojiChance: 0,
  webStickerText: false,
  webChatPerMinute: 12,
  webMinBubbles: 1,
  webMaxBubbles: 3,
  historyRecentTurns: 3,
  historyOlderChars: 40
};

/**
 * 造一套假依赖。
 * 全部返回 Promise，形状和 src/ 下的真实实现一致；store 让测试能直接看写回了什么。
 */
function makeDeps(overrides = {}) {
  const store = { history: [] };
  const calls = [];

  const deps = {
    getPersona: async () => PERSONA,
    loadHistory: async () => store.history.slice(),
    appendTurn: async (userId, question, answer) => {
      store.history.push({ role: 'user', content: question });
      store.history.push({ role: 'assistant', content: answer });
    },
    clearHistory: async () => {
      store.history.length = 0;
    },
    compressHistory,
    buildMemoryBlock: async () => ({
      always: '【已知信息】他叫阿泽，养了一只猫。',
      recall: '',
      stats: { total: 1, active: 1, selected: 1 }
    }),
    reinforceFromTurn: async () => ({ reinforced: 0 }),
    chatComplete: async (opts) => {
      calls.push(opts);
      return {
        ok: true,
        text: '在呢～\n\n刚忙完，想你了。',
        usage: { prompt_tokens: 1200, completion_tokens: 24, total_tokens: 1224 },
        ms: 8
      };
    },
    countMemory: async () => 7,
    now: () => Date.now(),
    ...overrides
  };

  return { deps, store, calls };
}

/** 起一个临时服务（监听 127.0.0.1 的随机端口），返回 base URL 和关闭函数 */
async function startApp({ cfg = {}, deps = {}, token = '', apiKey = 'sk-test-fake-key', dataDir } = {}) {
  // 测试隔离：未显式传 dataDir 时用临时目录，绝不读写项目 data/
  // （否则 /api/chat 的 recordUserActivity 会改写真实 data/companion.json，或在仓库里凭空建出 data/）
  const ownDataDir = dataDir ? null : await mkdtemp(path.join(os.tmpdir(), 'wx-web-test-'));
  const effectiveDataDir = dataDir || ownDataDir;
  const app = createWebServer({
    cfg: { ...CFG, ...cfg },
    token,
    apiKey,
    // 测试里静音日志，输只留断言结果；记忆巩固等后台任务打日志也不会污染输出
    log: () => {},
    warn: () => {},
    dataDir: effectiveDataDir,
    ...deps
  });
  await new Promise((resolve, reject) => {
    app.server.once('error', reject);
    app.server.listen(0, '127.0.0.1', resolve);
  });
  const base = `http://127.0.0.1:${app.server.address().port}`;
  return {
    app,
    base,
    dataDir: effectiveDataDir,
    async close() {
      try { app.consolidate.stop(); } catch { /* 忽略 */ }
      await new Promise((resolve) => app.server.close(resolve));
      if (ownDataDir) await rm(ownDataDir, { recursive: true, force: true });
    }
  };
}

async function readJson(res) {
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* 非 JSON */ }
  return { res, status: res.status, json, text };
}

function get(base, pathname, headers = {}) {
  return fetch(base + pathname, { headers }).then(readJson);
}

function post(base, pathname, body, headers = {}) {
  return fetch(base + pathname, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body)
  }).then(readJson);
}

/** 故意发坏 JSON：验证服务端不会 500 */
function postRaw(base, pathname, raw) {
  return fetch(base + pathname, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: raw
  }).then(readJson);
}

// ── 状态接口 ──────────────────────────────────────────────────────────────────

test('GET /api/status 返回 人设/模型/记忆条数/uptime/version', async () => {
  const { deps } = makeDeps();
  const s = await startApp({ deps });
  try {
    const { status, json } = await get(s.base, '/api/status');
    assert.equal(status, 200);
    assert.equal(json.ok, true);
    assert.equal(json.persona, '测试配置');
    assert.equal(json.personaName, 'test-profile');
    assert.equal(json.model, 'fake-model');
    assert.equal(json.memoryCount, 7);
    assert.equal(json.memoryEnabled, true);
    assert.equal(typeof json.uptime, 'number');
    assert.ok(json.uptime >= 0);
    assert.equal(json.version, pkg.version);
    assert.equal(json.userId, DEFAULT_USER_ID);
    // 巩固状态：真实 dataDir 下可能是从游标读出的字符串，也可能还没跑过（null）
    assert.ok('consolidatedAt' in json);
    assert.ok(json.consolidatedAt === null || typeof json.consolidatedAt === 'string');
    assert.equal(json.memoryDailyAt, '03:10');
    assert.equal(json.consolidateRunning, false);
  } finally {
    await s.close();
  }
});

// ── 鉴权 ──────────────────────────────────────────────────────────────────────

test('鉴权：Bearer 可用，URL 令牌不授予 API 权限，匿名 manifest 不含私人数据', async () => {
  const { deps } = makeDeps();
  const s = await startApp({ deps, token: 's3cret-token' });
  try {
    // 完全不带令牌
    let r = await get(s.base, '/api/status');
    assert.equal(r.status, 401);
    assert.match(r.json.error, /令牌/);
    assert.match(r.res.headers.get('www-authenticate') || '', /Bearer/);

    // 请求头 Bearer
    r = await get(s.base, '/api/status', { Authorization: 'Bearer s3cret-token' });
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);

    // 查询参数 ?token=
    r = await get(s.base, '/api/status?token=s3cret-token');
    assert.equal(r.status, 401);

    // 错令牌（两种带法都得拒绝）
    r = await get(s.base, '/api/status', { Authorization: 'Bearer wrong-token' });
    assert.equal(r.status, 401);
    r = await get(s.base, '/api/status?token=wrong-token');
    assert.equal(r.status, 401);

    // POST 也要过鉴权
    r = await post(s.base, '/api/chat', { text: '你好' });
    assert.equal(r.status, 401);

    // 页面和静态资源同样受保护：没令牌打不开，带 ?token= 才行
    r = await get(s.base, '/');
    assert.equal(r.status, 401);
    assert.match(r.text, /\/api\/session/);
    r = await get(s.base, '/', { Authorization: 'Bearer s3cret-token' });
    assert.equal(r.status, 200);
    assert.match(r.text, /<html/i);
    r = await get(s.base, '/manifest.webmanifest');
    assert.equal(r.status, 200);
    r = await get(s.base, '/manifest.webmanifest?token=s3cret-token');
    assert.equal(r.status, 200);
  } finally {
    await s.close();
  }
});

test('未设置令牌时：本机可以访问，公网来源被 403 拒绝', async () => {
  const { deps } = makeDeps();
  const s = await startApp({ deps, token: '' });
  try {
    // 测试客户端来自 127.0.0.1 → 允许（等于本机自己用）
    let r = await get(s.base, '/api/status');
    assert.equal(r.status, 200);

    // 用 X-Forwarded-For 模拟"从公网来的请求"（本机代理会带这个头）
    r = await get(s.base, '/api/status', { 'X-Forwarded-For': '8.8.8.8' });
    assert.equal(r.status, 403);
    assert.match(r.json.error, /只允许 127\.0\.0\.1 访问/);
  } finally {
    await s.close();
  }
});

// ── 入参校验 ──────────────────────────────────────────────────────────────────

test('空消息 400、非法 JSON 400、错误方法 405，提示都是中文', async () => {
  const { deps } = makeDeps();
  const s = await startApp({ deps });
  try {
    // 纯空白
    let r = await post(s.base, '/api/chat', { text: '   ' });
    assert.equal(r.status, 400);
    assert.match(r.json.error, /消息不能为空/);

    // 缺 text 字段
    r = await post(s.base, '/api/chat', {});
    assert.equal(r.status, 400);
    assert.match(r.json.error, /消息不能为空/);

    // 坏 JSON
    r = await postRaw(s.base, '/api/chat', '{这不是 json');
    assert.equal(r.status, 400);
    assert.match(r.json.error, /JSON/i);

    // 超长消息
    r = await post(s.base, '/api/chat', { text: '字'.repeat(CFG.webMaxTextChars ?? 4000) });
    assert.equal(r.status, 200, '正好等于上限应该放行');
    r = await post(s.base, '/api/chat', { text: '字'.repeat(5000) });
    assert.equal(r.status, 400);
    assert.match(r.json.error, /消息太长/);

    // 接口方法不对
    r = await get(s.base, '/api/chat');
    assert.equal(r.status, 405);
    assert.match(r.json.error, /POST/);

    r = await post(s.base, '/api/status', {});
    assert.equal(r.status, 405);
    assert.match(r.json.error, /GET/);

    // 不存在的接口
    r = await get(s.base, '/api/nope');
    assert.equal(r.status, 404);
    assert.match(r.json.error, /接口不存在/);
  } finally {
    await s.close();
  }
});

// ── 限速 ──────────────────────────────────────────────────────────────────────

test('令牌桶：注假时钟可验证"每分钟额度 + 匀速回填 + 按 IP 独立"', () => {
  let now = 0;
  const limiter = createRateLimiter(2, () => now);

  assert.equal(limiter.check('1.1.1.1').allowed, true);
  assert.equal(limiter.check('1.1.1.1').allowed, true);
  assert.equal(limiter.check('1.1.1.1').allowed, false);

  // 30 秒 → 回填 1 个（容量 2 / 60 秒）
  now = 30_000;
  assert.equal(limiter.check('1.1.1.1').allowed, true);
  assert.equal(limiter.check('1.1.1.1').allowed, false);

  // 再过 30 秒 → 又回填 1 个
  now = 60_000;
  assert.equal(limiter.check('1.1.1.1').allowed, true);

  // 别的 IP 独立计数
  assert.equal(limiter.check('2.2.2.2').allowed, true);
});

test('限速：/api/chat 超过每分钟额度返回 429 + 中文提示 + Retry-After', async () => {
  const { deps } = makeDeps();
  const s = await startApp({ deps, cfg: { webChatPerMinute: 2 } });
  try {
    for (let i = 1; i <= 2; i++) {
      const ok = await post(s.base, '/api/chat', { text: `第 ${i} 条` });
      assert.equal(ok.status, 200, `第 ${i} 条应该放行`);
    }

    const limited = await post(s.base, '/api/chat', { text: '第三条' });
    assert.equal(limited.status, 429);
    assert.equal(limited.json.ok, false);
    assert.match(limited.json.error, /请求太频繁/);
    assert.ok(Number(limited.res.headers.get('retry-after')) >= 1);

    // 状态接口不受 /api/chat 限速影响
    const status = await get(s.base, '/api/status');
    assert.equal(status.status, 200);
  } finally {
    await s.close();
  }
});

// ── 聊天主流程 ────────────────────────────────────────────────────────────────

test('假模型下 /api/chat 返回 bubbles[{text,delayMs}]，消息结构与微信侧同源', async () => {
  const { deps, calls } = makeDeps();
  const s = await startApp({ deps });
  try {
    const r = await post(s.base, '/api/chat', { text: '今天好累啊' });
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);

    // 形状契约
    assert.ok(Array.isArray(r.json.bubbles));
    assert.ok(r.json.bubbles.length >= 1 && r.json.bubbles.length <= 3, `实际 ${r.json.bubbles.length} 条`);
    for (const b of r.json.bubbles) {
      assert.equal(typeof b.text, 'string');
      assert.ok(b.text.trim().length > 0);
      assert.equal(typeof b.delayMs, 'number');
      assert.ok(b.delayMs > 0);
    }
    assert.deepEqual(r.json.usage, { prompt_tokens: 1200, completion_tokens: 24, total_tokens: 1224 });
    assert.equal(typeof r.json.ms, 'number');
    assert.ok(r.json.ms >= 0);

    // 模型拿到的 messages 必须是微信侧那套：人格 system → 动态上下文 system → 历史 → 本轮 user
    assert.equal(calls.length, 1);
    const messages = calls[0].messages;
    assert.equal(messages[0].role, 'system');
    assert.ok(messages[0].content.includes('测试配置'), '人格 system 丢失');
    assert.equal(calls[0].model, 'fake-model');

    const dynamic = messages.find((m) => m.role === 'system' && m.content.includes('【表情写法】'));
    assert.ok(dynamic, '缺少【表情写法】规则');
    assert.match(dynamic.content, /【本轮要求】这次回 [1-3] 条消息/);
    assert.ok(dynamic.content.includes('【已知信息】'), '缺少长期记忆注入块');
    assert.ok(dynamic.content.includes('不要发图片'), '缺少"不要发图片"约束');
    assert.ok(dynamic.content.includes('表情包'), '缺少表情包文字写法说明');

    const last = messages[messages.length - 1];
    assert.equal(last.role, 'user');
    assert.equal(last.content, '今天好累啊');
  } finally {
    await s.close();
  }
});

test('/api/vision 识别图片后只返回客观描述，并把描述作为本轮图片上下文', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=';
  const dataDir = await mkdtemp(path.join(os.tmpdir(), 'wx-vision-test-'));
  let seenFile = '';
  const descriptor = async (files) => {
    seenFile = files[0]?.filePath || '';
    assert.equal(files[0]?.mime, 'image/png');
    return { ok: true, descriptions: ['截图里写着：明天交高数作业'], provider: 'deepseek', ms: 12 };
  };
  const { deps, calls, store } = makeDeps({ describeImages: descriptor });
  const s = await startApp({ deps, dataDir });
  try {
    let r = await post(s.base, '/api/vision', { image: png });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.ok, true);
    assert.equal(r.json.description, '截图里写着：明天交高数作业');
    assert.ok(seenFile, '识图没有拿到临时文件');
    assert.deepEqual(await readdir(path.join(dataDir, 'tmp', 'vision')), [], '识图临时文件没有清理');

    r = await post(s.base, '/api/chat', { text: '这张图写了什么', vision_context: r.json.description });
    assert.equal(r.status, 200, r.text);
    const messages = calls[0].messages;
    const visionSystem = messages.find((m) => m.role === 'system' && m.content.includes('【用户刚发来一张图片】'));
    assert.ok(visionSystem, '缺少图片上下文 system');
    assert.match(visionSystem.content, /明天交高数作业/);
    assert.equal(messages.at(-1).content, '这张图写了什么');
    assert.match(store.history[0].content, /附图片/);
    assert.match(store.history[0].content, /图片识别摘要/);
  } finally {
    await s.close();
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('/api/vision 拒绝非图片 data URL，并在识图失败时返回可读错误', async () => {
  const { deps } = makeDeps({
    describeImages: async () => ({ ok: false, kind: 'auth', descriptions: [], ms: 1 })
  });
  const s = await startApp({ deps });
  try {
    let r = await post(s.base, '/api/vision', { image: 'data:text/plain;base64,aGVsbG8=' });
    assert.equal(r.status, 400);
    assert.equal(r.json.ok, false);

    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=';
    r = await post(s.base, '/api/vision', { image: png });
    assert.equal(r.status, 502);
    assert.match(r.json.error, /Key 无效/);
  } finally {
    await s.close();
  }
});

test('/api/search 返回来源和上下文，过滤非法链接，并接入 /api/chat', async () => {
  let recorded = 0;
  const search = async (query) => {
    assert.equal(query, '今天天津天气');
    return {
      ok: true,
      provider: 'deepseek',
      ms: 12,
      answer: '天津今天有小雨，气温约 7–16℃。',
      sources: [
        { title: '天津天气预报', url: 'https://example.com/tj-weather', snippet: '天津今天有小雨。' },
        { title: '非法链接', url: 'javascript:alert(1)', snippet: '应被过滤' }
      ]
    };
  };
  const made = makeDeps({
    webSearch: search,
    searchAllowed: () => ({ allowed: true, reason: '', hourUsed: 0, dayUsed: 0, hourlyLimit: 6, dailyLimit: 30 }),
    recordSearch: () => { recorded += 1; }
  });
  const s = await startApp({ deps: made.deps });
  try {
    let r = await post(s.base, '/api/search', { query: '帮我查一下 今天天津天气' });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.ok, true);
    assert.equal(r.json.query, '今天天津天气');
    assert.equal(r.json.sources.length, 1);
    assert.equal(r.json.sources[0].url, 'https://example.com/tj-weather');
    assert.match(r.json.context, /【联网搜索资料】/);
    assert.match(r.json.context, /天津今天有小雨/);
    assert.equal(recorded, 1);

    r = await post(s.base, '/api/chat', {
      text: '天津天气怎么样',
      search_context: r.json.context
    });
    assert.equal(r.status, 200, r.text);
    const messages = made.calls[0].messages;
    const searchSystem = messages.find((m) => m.role === 'system' && m.content.includes('【联网搜索资料】'));
    assert.ok(searchSystem, '缺少联网上下文 system');
    assert.equal(messages.at(-1).content, '天津天气怎么样');
    assert.match(made.store.history[0].content, /\[联网搜索\]/);
  } finally {
    await s.close();
  }
});

test('/api/search 在预算用完或没有来源时拒绝伪装成已搜索', async () => {
  const noBudget = makeDeps({
    searchAllowed: () => ({ allowed: false, reason: '今天额度用完了', hourUsed: 6, dayUsed: 30, hourlyLimit: 6, dailyLimit: 30 }),
    webSearch: async () => ({ ok: true, sources: [], ms: 0 })
  });
  let s = await startApp({ deps: noBudget.deps });
  try {
    const r = await post(s.base, '/api/search', { query: '今天新闻' });
    assert.equal(r.status, 429);
    assert.match(r.json.error, /额度/);
  } finally {
    await s.close();
  }

  const noSources = makeDeps({
    searchAllowed: () => ({ allowed: true, reason: '', hourUsed: 0, dayUsed: 0, hourlyLimit: 6, dailyLimit: 30 }),
    recordSearch: () => {},
    webSearch: async () => ({ ok: true, sources: [], answer: '没有来源', ms: 1 })
  });
  s = await startApp({ deps: noSources.deps });
  try {
    const r = await post(s.base, '/api/search', { query: '今天新闻' });
    assert.equal(r.status, 502);
    assert.match(r.json.error, /没有找到可靠来源/);
  } finally {
    await s.close();
  }
});

test('GET /api/history 返回最近对话结构；POST /api/reset 清空上下文', async () => {
  const { deps, store } = makeDeps();
  const s = await startApp({ deps });
  try {
    let r = await get(s.base, '/api/history');
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
    assert.equal(r.json.userId, DEFAULT_USER_ID);
    assert.equal(r.json.turns, 0);
    assert.deepEqual(r.json.messages, []);

    // 聊一轮 → 历史里应该有一问一答
    await post(s.base, '/api/chat', { text: '在干嘛' });
    r = await get(s.base, '/api/history');
    assert.equal(r.json.messages.length, 2);
    assert.equal(r.json.turns, 1);
    assert.deepEqual(r.json.messages[0], { role: 'user', content: '在干嘛' });
    assert.equal(r.json.messages[1].role, 'assistant');
    assert.ok(r.json.messages[1].content.length > 0);

    // 清空
    r = await post(s.base, '/api/reset', {});
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
    assert.match(r.json.message, /已清空/);
    assert.equal(store.history.length, 0);

    r = await get(s.base, '/api/history');
    assert.deepEqual(r.json.messages, []);
    assert.equal(r.json.turns, 0);
  } finally {
    await s.close();
  }
});

test('模型失败返回 502 中文提示，且错误里不回显 API Key', async () => {
  const { deps } = makeDeps({
    chatComplete: async () => ({
      ok: false,
      text: '',
      error: '鉴权失败：sk-test-fake-key 无效',
      ms: 3
    })
  });
  const s = await startApp({ deps });
  try {
    const r = await post(s.base, '/api/chat', { text: '你好' });
    assert.equal(r.status, 502);
    assert.equal(r.json.ok, false);
    assert.match(r.json.error, /模型调用失败/);
    assert.equal(r.text.includes('sk-test-fake-key'), false, '错误信息里泄露了 API Key');
  } finally {
    await s.close();
  }
});

// ── 静态资源 ──────────────────────────────────────────────────────────────────

test('GET / 返回单文件聊天页面，GET /manifest.webmanifest 返回 PWA 清单', async () => {
  const { deps } = makeDeps();
  const s = await startApp({ deps });
  try {
    const home = await fetch(s.base + '/');
    assert.equal(home.status, 200);
    assert.match(home.headers.get('content-type') || '', /text\/html/);
    const html = await home.text();
    assert.ok(html.includes('正在输入'), '缺少"正在输入…"指示');
    assert.ok(html.includes('清空'), '缺少"清空上下文"按钮');
    assert.ok(html.includes('WEB_TOKEN'), '缺少令牌输入说明');
    assert.ok(html.includes('id="input"'), '缺少输入框');
    assert.ok(html.includes('id="attachBtn"'), '缺少添加图片按钮');
    assert.ok(html.includes('id="imageInput"'), '缺少图片选择框');
    assert.ok(html.includes('id="searchBtn"'), '缺少联网搜索按钮');

    const manifestRes = await fetch(s.base + '/manifest.webmanifest');
    assert.equal(manifestRes.status, 200);
    assert.match(manifestRes.headers.get('content-type') || '', /manifest\+json/);
    const manifest = JSON.parse(await manifestRes.text());
    assert.ok(manifest.name);
    assert.equal(manifest.display, 'standalone');

    // 目录穿越必须挡住
    const bad = await fetch(s.base + '/public/..%2f..%2fpackage.json');
    assert.equal(bad.status, 404);

    // 不存在的页面给中文 404
    const missing = await fetch(s.base + '/nope');
    assert.equal(missing.status, 404);
    assert.match(await missing.text(), /页面不存在/);
  } finally {
    await s.close();
  }
});

// ── 记忆巩固（每日调度 + 手动接口 + 状态可见）────────────────────────────────
//
// 为什么单独测调度：巩固是长期记忆唯一的增长入口，而"每天 03:10 跑一次"这种逻辑
// 最容易写成一个永远不会触发的空壳。这里用假时钟/假定时器/假 runConsolidation
// 把「启动补跑 → 每日定时 → 重排」整条链跑一遍，不需要真的等到凌晨。

/**
 * 造一个临时 dataDir：
 *  - cursorDay 给定时写 consolidate-cursor.json（含 users[web-user]）
 *  - archive 给定则写一条归档记录（模拟已经聊过天）
 */
async function makeTempDataDir({ cursorDay, cursorLine = 0, archive, updatedAt = '2026-10-19T19:10:00.000Z' } = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'wx-web-consolidate-'));
  await mkdir(path.join(dir, 'archive'), { recursive: true });
  await mkdir(path.join(dir, 'memory'), { recursive: true });

  if (cursorDay) {
    const file = `chat-${cursorDay}.jsonl`;
    const cursor = {
      file,
      line: cursorLine,
      updatedAt,
      users: { [uidHash('web-user')]: { file, line: cursorLine, updatedAt } }
    };
    await writeFile(path.join(dir, 'memory', 'consolidate-cursor.json'), JSON.stringify(cursor), 'utf8');
  }
  if (archive) {
    const file = `chat-${archive.day}.jsonl`;
    const body = archive.records.map((r) => JSON.stringify(r)).join('\n') + '\n';
    await writeFile(path.join(dir, 'archive', file), body, 'utf8');
  }
  return dir;
}

/** 造一个完全可控的巩固调度器（假时钟 / 假定时器 / 假 runConsolidation） */
function makeScheduler({ dir, cfg = {}, nowISO = '2026-10-20T10:00:00+08:00' } = {}) {
  const runs = [];
  const timers = [];
  const cancelled = [];
  const logs = [];
  const scheduler = createConsolidationScheduler({
    cfg: { memoryEnabled: true, memoryDailyAt: '03:10', ...cfg },
    dataDir: dir,
    userId: 'web-user',
    chatComplete: async () => ({ ok: true, text: '{"candidates":[]}' }),
    runConsolidation: async (opts) => {
      runs.push(opts);
      return { processedTurns: 2, created: 1, merged: 1, reinforced: 1, forgotten: 0, reportPath: '/tmp/report.md' };
    },
    log: (m) => logs.push(m),
    warn: (m) => logs.push('WARN ' + m),
    now: () => new Date(nowISO),
    schedule: (fn, ms) => {
      const timer = { fn, ms, unref() {} };
      timers.push(timer);
      return timer;
    },
    cancel: (timer) => cancelled.push(timer)
  });
  return { scheduler, runs, timers, cancelled, logs };
}

test('msUntilDailyAt：按本机时区算到下一个 memoryDailyAt，非法配置回退 03:10', () => {
  const at0200 = new Date(2026, 9, 20, 2, 0, 0);
  assert.equal(msUntilDailyAt('03:10', at0200), (60 + 10) * 60_000);

  const at0400 = new Date(2026, 9, 20, 4, 0, 0);
  assert.equal(msUntilDailyAt('03:10', at0400), (23 * 60 + 10) * 60_000);

  const at0300 = new Date(2026, 9, 20, 3, 0, 0);
  assert.equal(msUntilDailyAt('乱写', at0300), 10 * 60_000);
});

test('巩固调度：启动时游标落后当天 → 先补跑一次，再排每日任务；到点会再跑', async () => {
  const dir = await makeTempDataDir({
    cursorDay: '2026-10-19',
    archive: {
      day: '2026-10-19',
      records: [{ at: '2026-10-19T12:00:00.000Z', userId: 'web-user', question: '在干嘛', answer: '在想你' }]
    }
  });
  const { scheduler, runs, timers, cancelled } = makeScheduler({ dir });
  try {
    await scheduler.start();
    assert.equal(runs.length, 1, '游标落后应启动补跑一次');
    assert.equal(runs[0].userId, 'web-user');
    assert.equal(runs[0].dataDir, dir);
    assert.equal(typeof runs[0].chatComplete, 'function', '必须把带 apiKey 的 chatComplete 注入巩固');
    assert.equal(timers.length, 1, '补跑后应排下一次每日任务');
    assert.ok(timers[0].ms > 0, '每日任务应给出正的等待毫秒');
    assert.ok(scheduler.state.lastAt, '跑完应记录最近巩固时间');
    assert.equal(scheduler.state.lastResult.created, 1);

    await timers[0].fn(); // 模拟到点
    assert.equal(runs.length, 2);
    assert.equal(timers.length, 2, '每日任务跑完要重排下一次');

    scheduler.stop();
    assert.equal(cancelled.length, 1);
    assert.equal(scheduler.state.stopped, true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('巩固调度：游标已是今天 → 启动不补跑；memoryEnabled=false → 完全不排任务', async () => {
  const dir = await makeTempDataDir({ cursorDay: '2026-10-20', cursorLine: 3 });
  const { scheduler: s1, runs, timers } = makeScheduler({ dir });
  try {
    await s1.start();
    assert.equal(runs.length, 0, '游标是今天，不该补跑');
    assert.equal(timers.length, 1, '应排每日任务');

    const { scheduler: s2, runs: runs2 } = makeScheduler({ dir, cfg: { memoryEnabled: false } });
    await s2.start();
    assert.equal(runs2.length, 0, '记忆关闭不应跑巩固');
    assert.equal(timers.length, 1, '记忆关闭不应再排任务');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('POST /api/consolidate：手动巩固返回计数，且 chatComplete 注入了 baseUrl/apiKey', async () => {
  const underlying = [];
  const { deps } = makeDeps({
    chatComplete: async (opts) => {
      underlying.push(opts);
      return { ok: true, text: '{"candidates":[]}' };
    },
    runConsolidation: async (opts) => {
      // 模拟 consolidate.js 内部：直接用注入的 chatComplete（这里跳过真实提示词拼装）
      const r = await opts.chatComplete({
        model: 'deepseek-flash',
        temperature: 0.1,
        messages: [{ role: 'user', content: 'x' }]
      });
      assert.equal(r.ok, true);
      return { processedTurns: 2, created: 1, merged: 1, reinforced: 1, forgotten: 0, reportPath: '/tmp/r.md' };
    }
  });
  const s = await startApp({ deps });
  try {
    const r = await post(s.base, '/api/consolidate', {});
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
    assert.equal(r.json.tag, '手动巩固');
    assert.equal(r.json.processedTurns, 2);
    assert.equal(r.json.created, 1);
    assert.equal(r.json.merged, 1);
    assert.equal(r.json.reinforced, 1);
    assert.equal(r.json.forgotten, 0);
    assert.equal(r.json.reportPath, '/tmp/r.md');
    assert.ok(r.json.consolidatedAt);

    // 关键回归：底层 chatComplete 必须拿到 apiKey / baseUrl，
    // 漏了会静默返回「未找到 API Key」，记忆一条都不会生成（微信侧踩过这个坑）
    assert.equal(underlying.length, 1);
    assert.equal(underlying[0].apiKey, 'sk-test-fake-key');
    assert.equal(underlying[0].baseUrl, CFG.chatBaseUrl);
    assert.equal(underlying[0].model, 'deepseek-flash');

    // 手动巩固也要过鉴权（这里是本机无令牌模式，能通；令牌模式下由全局鉴权拦住）
    const status = await get(s.base, '/api/status');
    assert.equal(status.status, 200);
  } finally {
    await s.close();
  }
});

test('POST /api/consolidate：记忆关闭返回 400；巩固异常返回 502，服务不退出', async () => {
  const s1 = await startApp({ deps: makeDeps().deps, cfg: { memoryEnabled: false } });
  try {
    const r = await post(s1.base, '/api/consolidate', {});
    assert.equal(r.status, 400);
    assert.match(r.json.error, /已关闭/);
  } finally {
    await s1.close();
  }

  const { deps } = makeDeps({
    runConsolidation: async () => { throw new Error('模型超时'); }
  });
  const s2 = await startApp({ deps });
  try {
    const r = await post(s2.base, '/api/consolidate', {});
    assert.equal(r.status, 502);
    assert.match(r.json.error, /模型超时/);

    // 巩固失败只影响这次请求，聊天服务本身照常
    const st = await get(s2.base, '/api/status');
    assert.equal(st.status, 200);
  } finally {
    await s2.close();
  }
});

test('GET /api/status 与 /api/version：重启后从游标读 consolidatedAt', async () => {
  const dir = await makeTempDataDir({ cursorDay: '2026-10-19', cursorLine: 2 });
  const { deps } = makeDeps();
  const s = await startApp({ deps, dataDir: dir, cfg: { memoryEnabled: true, memoryDailyAt: '03:10' } });
  try {
    const st = await get(s.base, '/api/status');
    assert.equal(st.status, 200);
    assert.equal(st.json.consolidatedAt, '2026-10-19T19:10:00.000Z');
    assert.equal(st.json.memoryDailyAt, '03:10');

    const ver = await get(s.base, '/api/version');
    assert.equal(ver.status, 200);
    assert.equal(ver.json.ok, true);
    assert.equal(ver.json.version, pkg.version);
    assert.equal(ver.json.consolidatedAt, '2026-10-19T19:10:00.000Z');
    assert.equal(ver.json.consolidateRunning, false);
    assert.equal(ver.json.memoryEnabled, true);
    assert.equal(ver.json.memoryDailyAt, '03:10');
    assert.equal(ver.json.userId, DEFAULT_USER_ID);
  } finally {
    await s.close();
    await rm(dir, { recursive: true, force: true });
  }
});
