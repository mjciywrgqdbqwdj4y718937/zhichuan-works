/**
 * 巩固流水线单测（全离线）
 *
 * 原则：
 *   - 绝不联网：模型的 `chatComplete` 全部是假函数，直接注入 runConsolidation；
 *   - 绝不写真实 data：每个用例用 os.tmpdir() 下的独立临时目录；
 *   - 只读依赖 engram.js 的公开 API（loadStore/saveStore）核对落盘结果，
 *     不测 engram 内部实现（那是 engram-core 的用例职责）。
 *
 * 覆盖（对应 02-实现规格 §10 consolidate 部分）：
 *   1. 合法 JSON → 新增记忆、游标前进、报告生成
 *   2. 坏 JSON → 不新增、不前进游标
 *   3. 第二次跑同样 archive → 不重复新增（幂等）
 *   4. text 超 120 字 / type 非法 → 丢弃
 *   另外补：分批调用、中途失败续跑、相似合并、维护遗忘、parseCandidateArray 严格校验。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

import { buildExtractionPrompt, parseCandidateArray, runConsolidation } from '../src/consolidate.js';
import { loadStore, saveStore } from '../src/engram.js';

const USER = 'wxid_test_user';
const OTHER = 'wxid_other_user';
const DAY1 = '2026-10-20';
const DAY2 = '2026-10-21';
const NOW1 = '2026-10-20T03:10:00.000Z';
const NOW2 = '2026-10-21T03:10:00.000Z';

/** 与 memory.js / consolidate.js 同一规则 */
function uidHash(userId) {
  return createHash('sha1').update(String(userId)).digest('hex').slice(0, 16);
}

/** 造一个隔离的临时 data 目录 */
async function makeEnv() {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), 'wx-consolidate-'));
  const archiveDir = path.join(dataDir, 'archive');
  const memDir = path.join(dataDir, 'memory');
  await mkdir(archiveDir, { recursive: true });
  return {
    dataDir,
    archiveDir,
    memDir,
    storeFile: path.join(memDir, 'engrams', uidHash(USER) + '.jsonl'),
    cursorFile: path.join(memDir, 'consolidate-cursor.json'),
    auditFile: path.join(memDir, 'audit.jsonl'),
    /** 写一整天的归档：records 每项 {at,userId,question,answer} */
    async writeArchive(day, records) {
      const body = records.map((r) => JSON.stringify(r)).join('\n') + '\n';
      await writeFile(path.join(archiveDir, `chat-${day}.jsonl`), body, 'utf8');
    },
    async cleanup() {
      await rm(dataDir, { recursive: true, force: true });
    }
  };
}

/** 归档一行 */
function turn(at, question, answer, userId = USER) {
  return { at, userId, question, answer };
}

/**
 * 假模型：responder 可以是
 *   - 字符串（原样当模型输出，用来造坏 JSON）
 *   - 普通对象（视为 JSON 载荷，自动 stringify）
 *   - {ok:false,...} 失败对象（原样返回）
 *   - 函数 (opts, callIndex) => 上述任意一种
 */
function fakeModel(responder) {
  const calls = [];
  const fn = async (opts) => {
    const idx = calls.length;
    calls.push(opts);
    const r = typeof responder === 'function' ? responder(opts, idx) : responder;
    if (r && typeof r === 'object' && 'ok' in r) return r;
    return { ok: true, text: typeof r === 'string' ? r : JSON.stringify(r), ms: 1 };
  };
  fn.calls = calls;
  return fn;
}

/** 一批合法候选（两条） */
function twoCandidates() {
  return {
    candidates: [
      {
        text: '他养了一只叫团子的橘猫',
        type: 'fact',
        importance: 0.7,
        keys: ['团子', '橘猫', '猫'],
        evidence: [`archive:${DAY1}#1`]
      },
      {
        text: '他喝咖啡不加糖',
        type: 'preference',
        importance: 0.5,
        keys: ['咖啡', '不加糖'],
        evidence: [`archive:${DAY1}#2`]
      }
    ]
  };
}

/** 读游标文件里的 line（文件不存在/坏 JSON 返回 null） */
async function readCursorLine(file) {
  try {
    const j = JSON.parse(await readFile(file, 'utf8'));
    return j?.line ?? null;
  } catch {
    return null;
  }
}

// ────────────────────────────────────────────────────────────────
// 1. 合法 JSON → 新增、游标前进、报告生成
// ────────────────────────────────────────────────────────────────
test('合法 JSON：新增记忆、游标前进、报告与 audit 生成', async (t) => {
  const env = await makeEnv();
  t.after(() => env.cleanup());

  await env.writeArchive(DAY1, [
    turn(`${DAY1}T09:00:00.000Z`, '我家猫叫团子，是只橘猫', '团子这名字真好听'),
    turn(`${DAY1}T09:05:00.000Z`, '别人的私事', '别人的回复', OTHER),
    turn(`${DAY1}T09:10:00.000Z`, '我喝咖啡从来不加糖', '记住啦，苦咖啡派')
  ]);

  const chat = fakeModel(twoCandidates());
  const logs = [];
  const r = await runConsolidation({
    userId: USER,
    cfg: { memoryConsolidateEveryTurns: 24, memoryExtractModel: 'test-model' },
    dataDir: env.dataDir,
    chatComplete: chat,
    nowISO: NOW1,
    log: (m) => logs.push(m)
  });

  // 只处理本用户的 2 轮，别人那行不算
  assert.equal(r.processedTurns, 2);
  assert.equal(r.created, 2);
  assert.equal(r.merged, 0);
  assert.equal(chat.calls.length, 1);

  // 调用契约：模型名/温度/消息
  const call = chat.calls[0];
  assert.equal(call.model, 'test-model');
  assert.equal(call.temperature, 0.1);
  assert.ok(Array.isArray(call.messages));
  const promptText = call.messages.map((m) => m.content).join('\n');
  assert.match(promptText, /团子/);              // 用户内容进了提示词
  assert.ok(!promptText.includes('别人的私事'));  // 用户隔离：别人的轮次不喂给模型
  assert.match(promptText, /evidence:archive:2026-10-20#1/);

  // 落盘：记忆库 2 条
  const store = await loadStore(env.storeFile);
  assert.equal(store.length, 2);
  for (const e of store) {
    assert.ok(Array.isArray(e.keys) && e.keys.length > 0);
    assert.ok(e.importance >= 0 && e.importance <= 1);
  }

  // 游标前进到该文件末尾（含末尾空行也算已消费）
  const line = await readCursorLine(env.cursorFile);
  assert.ok(line >= 3, `游标应至少到第 3 行，实际 ${line}`);

  // 报告
  assert.ok(r.reportPath, '应返回报告路径');
  assert.ok(r.reportPath.endsWith(`consolidate-report-${DAY1}.md`));
  const report = await readFile(r.reportPath, 'utf8');
  assert.match(report, /记忆巩固报告/);
  assert.match(report, /新增：2/);
  assert.match(report, /团子/);

  // audit.jsonl 至少两条 consolidate 记录
  const audit = (await readFile(env.auditFile, 'utf8')).trim().split('\n');
  assert.equal(audit.length, 2);
  for (const ln of audit) {
    const rec = JSON.parse(ln);
    assert.equal(rec.op, 'consolidate');
    assert.equal(rec.uid, uidHash(USER));
  }
  assert.ok(logs.some((m) => /巩固完成/.test(m)));
});

// ────────────────────────────────────────────────────────────────
// 2. 坏 JSON → 不新增、不前进游标、不抛
// ────────────────────────────────────────────────────────────────
test('坏 JSON：不新增、不前进游标、不抛异常', async (t) => {
  const env = await makeEnv();
  t.after(() => env.cleanup());

  await env.writeArchive(DAY1, [
    turn(`${DAY1}T09:00:00.000Z`, '我家猫叫团子', '团子真好'),
    turn(`${DAY1}T09:10:00.000Z`, '我喝咖啡不加糖', '记住啦')
  ]);

  const chat = fakeModel('抱歉，我无法输出 JSON。今天天气不错……');
  const logs = [];
  const r = await runConsolidation({
    userId: USER,
    cfg: {},
    dataDir: env.dataDir,
    chatComplete: chat,
    nowISO: NOW1,
    log: (m) => logs.push(m)
  });

  assert.equal(r.created, 0);
  assert.equal(r.processedTurns, 0);
  // 记忆库为空（文件可能不存在，loadStore 应返回 []）
  assert.equal((await loadStore(env.storeFile)).length, 0);
  // 游标没有前进（文件可能不存在，或 line 为 0）
  const line = await readCursorLine(env.cursorFile);
  assert.ok(line === null || line === 0, `游标不应前进，实际 ${line}`);
  // 报告照写（便于排查），并记录异常
  assert.ok(r.reportPath);
  const report = await readFile(r.reportPath, 'utf8');
  assert.match(report, /本次问题/);
  assert.match(report, /JSON/);

  // 换个合法响应重跑：同一批仍然会被处理（证明没被吞掉）
  const chat2 = fakeModel(twoCandidates());
  const r2 = await runConsolidation({
    userId: USER,
    cfg: {},
    dataDir: env.dataDir,
    chatComplete: chat2,
    nowISO: NOW1,
    log: () => {}
  });
  assert.equal(r2.created, 2);
  assert.equal(chat2.calls.length, 1);
});

test('模型返回 {ok:false} / 抛异常：不新增、不前进游标', async (t) => {
  const env = await makeEnv();
  t.after(() => env.cleanup());
  await env.writeArchive(DAY1, [turn(`${DAY1}T09:00:00.000Z`, '我家猫叫团子', '团子真好')]);

  const r1 = await runConsolidation({
    userId: USER, cfg: {}, dataDir: env.dataDir,
    chatComplete: async () => ({ ok: false, text: '', error: '超时 60 秒未响应' }),
    nowISO: NOW1, log: () => {}
  });
  assert.equal(r1.created, 0);
  assert.equal(r1.processedTurns, 0);
  // 游标可能不存在，也可能被写回「未前进」的 0 行 —— 两者都算没前进
  let line1 = await readCursorLine(env.cursorFile);
  assert.ok(line1 === null || line1 === 0, `游标不应前进，实际 ${line1}`);

  const r2 = await runConsolidation({
    userId: USER, cfg: {}, dataDir: env.dataDir,
    chatComplete: async () => { throw new Error('网络断了'); },
    nowISO: NOW1, log: () => {}
  });
  assert.equal(r2.created, 0);
  line1 = await readCursorLine(env.cursorFile);
  assert.ok(line1 === null || line1 === 0, `游标不应前进，实际 ${line1}`);
});

// ────────────────────────────────────────────────────────────────
// 3. 幂等：同样 archive 第二次不重复新增
// ────────────────────────────────────────────────────────────────
test('幂等：同样 archive 跑第二次不重复新增、不再调模型', async (t) => {
  const env = await makeEnv();
  t.after(() => env.cleanup());

  await env.writeArchive(DAY1, [
    turn(`${DAY1}T09:00:00.000Z`, '我家猫叫团子，是只橘猫', '团子真好听'),
    turn(`${DAY1}T09:10:00.000Z`, '我喝咖啡不加糖', '苦咖啡派')
  ]);

  const chat = fakeModel(twoCandidates());
  const opts = {
    userId: USER, cfg: {}, dataDir: env.dataDir,
    chatComplete: chat, nowISO: NOW1, log: () => {}
  };

  const r1 = await runConsolidation(opts);
  assert.equal(r1.created, 2);
  assert.equal(chat.calls.length, 1);

  const r2 = await runConsolidation(opts);
  assert.equal(r2.created, 0);
  assert.equal(r2.processedTurns, 0);
  assert.equal(chat.calls.length, 1, '第二次不应该再调用模型');

  const store = await loadStore(env.storeFile);
  assert.equal(store.length, 2, '记忆条数不变');
});

// ────────────────────────────────────────────────────────────────
// 4. 候选校验：超长 text / 非法 type / 空 keys 丢弃
// ────────────────────────────────────────────────────────────────
test('候选校验：超长 text、非法 type、空 keys 被丢弃，合法保留', async (t) => {
  const env = await makeEnv();
  t.after(() => env.cleanup());
  await env.writeArchive(DAY1, [turn(`${DAY1}T09:00:00.000Z`, '随便聊聊', '嗯嗯')]);

  const tooLong = '他' + '很'.repeat(120); // 121 字
  const chat = fakeModel({
    candidates: [
      { text: tooLong, type: 'fact', importance: 0.5, keys: ['长'] },
      { text: '他喜欢在雨天睡觉', type: 'nonsense', importance: 0.5, keys: ['雨'] },
      { text: '他有一件灰色卫衣', type: 'fact', importance: 0.5, keys: [] },
      { text: '他每年冬天都会去哈尔滨看雪', type: 'event', importance: 0.8, keys: ['哈尔滨', '雪', '冬天'] }
    ]
  });

  const r = await runConsolidation({
    userId: USER, cfg: {}, dataDir: env.dataDir,
    chatComplete: chat, nowISO: NOW1, log: () => {}
  });

  assert.equal(r.created, 1);
  const store = await loadStore(env.storeFile);
  assert.equal(store.length, 1);
  assert.match(store[0].text, /哈尔滨/);
});

test('parseCandidateArray 严格校验与宽松解析', () => {
  // 坏 JSON → []
  assert.deepEqual(parseCandidateArray('完全不是 JSON'), []);
  assert.deepEqual(parseCandidateArray(''), []);
  assert.deepEqual(parseCandidateArray('{"candidates":'), []);
  // 缺 candidates 数组 → []
  assert.deepEqual(parseCandidateArray('{"foo":1}'), []);

  // 合法 + markdown 围栏 + 前置废话
  const fenced = parseCandidateArray(
    '好的，结果如下：\n```json\n{"candidates":[{"text":"他爱喝茉莉花茶","type":"preference","importance":0.6,"keys":["茉莉花茶"]}]}\n```\n以上。'
  );
  assert.equal(fenced.length, 1);
  assert.equal(fenced[0].text, '他爱喝茉莉花茶');
  assert.equal(fenced[0].type, 'preference');
  assert.equal(fenced[0].importance, 0.6);

  // 裸数组也认
  const bare = parseCandidateArray('[{"text":"他住在杭州","type":"fact","keys":["杭州"]}]');
  assert.equal(bare.length, 1);

  // 逐项校验：空 text / 超 120 字 / 非法 type / 空 keys / 非数字 importance 丢弃，
  // keys 超过 8 个截断，importance 越界夹到 [0,1]
  const checked = parseCandidateArray(JSON.stringify({
    candidates: [
      { text: '   ', type: 'fact', keys: ['a'] },
      { text: '他'.repeat(121), type: 'fact', keys: ['a'] },
      { text: '合法的一条', type: 'NOPE', keys: ['a'] },
      { text: '合法的一条', type: 'fact', keys: [] },
      { text: '合法的一条', type: 'fact', keys: ['a'], importance: 'abc' },
      {
        text: '他每周三晚上打羽毛球',
        type: 'HABIT', // 大小写不敏感
        importance: 2, // 越界
        keys: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']
      },
      { text: '他每周三晚上打羽毛球', type: 'habit', keys: ['dup'] } // 同批重复文本
    ]
  }));
  assert.equal(checked.length, 1);
  assert.equal(checked[0].type, 'habit');
  assert.ok(checked[0].importance <= 1 && checked[0].importance >= 0);
  assert.equal(checked[0].keys.length, 8);
});

test('buildExtractionPrompt：system 写死 schema，user 带 evidence 与条数', () => {
  const { system, user } = buildExtractionPrompt([
    { evidence: 'archive:2026-10-20#1', at: '2026-10-20T09:00:00.000Z', question: '我家猫叫团子', answer: '好名字' },
    { evidence: 'archive:2026-10-20#2', at: '2026-10-20T09:10:00.000Z', question: '我喝咖啡不加糖', answer: '记住啦' }
  ]);
  assert.match(system, /candidates/);
  for (const ty of ['safety', 'conflict', 'relationship', 'preference', 'habit', 'fact', 'event', 'smalltalk']) {
    assert.match(system, new RegExp(ty));
  }
  assert.match(system, /120/);
  assert.match(user, /共 2 条/);
  assert.match(user, /evidence:archive:2026-10-20#1/);
  assert.match(user, /我家猫叫团子/);
  // 空输入不炸
  const empty = buildExtractionPrompt([]);
  assert.match(empty.user, /共 0 条/);
  assert.doesNotThrow(() => buildExtractionPrompt(null));
});

// ────────────────────────────────────────────────────────────────
// 5. 分批 + 中途失败：成功批次落盘、游标停在成功处、下次续跑
// ────────────────────────────────────────────────────────────────
test('分批与中途失败：已完成批次保留，游标停在成功处，下次续跑', async (t) => {
  const env = await makeEnv();
  t.after(() => env.cleanup());
  await env.writeArchive(DAY1, [
    turn(`${DAY1}T09:00:00.000Z`, '第一件事：我家猫叫团子', '团子真好听'),
    turn(`${DAY1}T09:10:00.000Z`, '第二件事：我喝咖啡不加糖', '苦咖啡派')
  ]);

  const one = (text, keys, ev) => ({ candidates: [{ text, type: 'fact', importance: 0.6, keys, evidence: [ev] }] });
  // 第 1 次调用成功，第 2 次返回坏 JSON
  const chat = fakeModel((opts, idx) =>
    idx === 0 ? one('他养了一只叫团子的橘猫', ['团子', '猫'], `archive:${DAY1}#1`) : '这不是 JSON'
  );

  const r1 = await runConsolidation({
    userId: USER, cfg: { memoryConsolidateEveryTurns: 1 }, dataDir: env.dataDir,
    chatComplete: chat, nowISO: NOW1, log: () => {}
  });
  assert.equal(chat.calls.length, 2);       // 每批 1 轮 → 调了 2 次
  assert.equal(r1.processedTurns, 1);
  assert.equal(r1.created, 1);
  assert.equal((await loadStore(env.storeFile)).length, 1);
  // 游标应停在第一条（成功的那条）所在行
  assert.equal(await readCursorLine(env.cursorFile), 1);

  // 第二次重跑：从游标处接着处理第 2 轮，第 1 轮不重复
  const chat2 = fakeModel(
    one('他喝咖啡从来不加糖', ['咖啡', '不加糖'], `archive:${DAY1}#2`)
  );
  const r2 = await runConsolidation({
    userId: USER, cfg: { memoryConsolidateEveryTurns: 1 }, dataDir: env.dataDir,
    chatComplete: chat2, nowISO: NOW1, log: () => {}
  });
  assert.equal(r2.processedTurns, 1);
  assert.equal(r2.created, 1);
  const prompt2 = chat2.calls[0].messages.map((m) => m.content).join('\n');
  assert.ok(prompt2.includes('第二件事'), '重跑应处理第 2 轮');
  assert.ok(!prompt2.includes('第一件事'), '已完成的那轮不应重复喂给模型');
  assert.equal((await loadStore(env.storeFile)).length, 2);
});

// ────────────────────────────────────────────────────────────────
// 6. 相似候选走合并强化，不新增
// ────────────────────────────────────────────────────────────────
test('相似候选（keys 高度重合）走合并强化，不新增', async (t) => {
  const env = await makeEnv();
  t.after(() => env.cleanup());

  await env.writeArchive(DAY1, [turn(`${DAY1}T09:00:00.000Z`, '我对芒果过敏，吃了起疹子', '记住了，别碰芒果')]);
  const day1Resp = {
    candidates: [{
      text: '他对芒果过敏，吃了会起疹子',
      type: 'fact', importance: 0.85,
      keys: ['芒果', '过敏', '疹子'],
      evidence: [`archive:${DAY1}#1`]
    }]
  };
  const chat1 = fakeModel(day1Resp);
  const r1 = await runConsolidation({
    userId: USER, cfg: {}, dataDir: env.dataDir,
    chatComplete: chat1, nowISO: NOW1, log: () => {}
  });
  assert.equal(r1.created, 1);

  // 第二天同一件事再说一遍 → 应该合并/强化，而不是再来一条
  await env.writeArchive(DAY2, [turn(`${DAY2}T09:00:00.000Z`, '上次那个芒果，我确实过敏', '嗯，我记着呢')]);
  const chat2 = fakeModel(day1Resp);
  const r2 = await runConsolidation({
    userId: USER, cfg: {}, dataDir: env.dataDir,
    chatComplete: chat2, nowISO: NOW2, log: () => {}
  });

  assert.equal(r2.created, 0, '相似度 ≥0.82 应合并而不是新增');
  assert.equal(r2.merged + r2.reinforced, 1);
  const store = await loadStore(env.storeFile);
  assert.equal(store.length, 1);
  assert.ok(store[0].mentions >= 2, `合并后 mentions 应增加，实际 ${store[0].mentions}`);
});

// ────────────────────────────────────────────────────────────────
// 6b. 冲突（否定/替换语义）：旧记忆减半 + supersededBy，新结论另起一条
// ────────────────────────────────────────────────────────────────
test('冲突候选：旧记忆被降权并标记 supersededBy，新结论新增', async (t) => {
  const env = await makeEnv();
  t.after(() => env.cleanup());

  await env.writeArchive(DAY1, [turn(`${DAY1}T09:00:00.000Z`, '我对芒果过敏，吃了起疹子', '记住了')]);
  const chat1 = fakeModel({
    candidates: [{
      text: '他对芒果过敏，吃了会起疹子',
      type: 'fact', importance: 0.85,
      keys: ['芒果', '过敏', '疹子'],
      evidence: [`archive:${DAY1}#1`]
    }]
  });
  const r1 = await runConsolidation({
    userId: USER, cfg: {}, dataDir: env.dataDir,
    chatComplete: chat1, nowISO: NOW1, log: () => {}
  });
  assert.equal(r1.created, 1);
  const oldStrength = (await loadStore(env.storeFile))[0].strength;

  // 用户纠正：不再过敏了
  await env.writeArchive(DAY2, [turn(`${DAY2}T09:00:00.000Z`, '我现在吃芒果没事了，不过敏了', '那太好了')]);
  const chat2 = fakeModel({
    candidates: [{
      text: '他不再对芒果过敏了',
      type: 'fact', importance: 0.8,
      keys: ['芒果', '过敏'],
      evidence: [`archive:${DAY2}#1`]
    }]
  });
  const r2 = await runConsolidation({
    userId: USER, cfg: {}, dataDir: env.dataDir,
    chatComplete: chat2, nowISO: NOW2, log: () => {}
  });

  // engram 的冲突分支返回 action='superseded'（内部新建一条 + 旧记忆降权），
  // 计数上归入「合并/冲突替代」，不计入 created —— 避免同一条被算两次新增。
  assert.equal(r2.created, 0, '冲突替代不计入新增');
  assert.equal(r2.merged + r2.reinforced, 1, '被推翻的旧记忆应计入合并/冲突');
  const store = await loadStore(env.storeFile);
  assert.equal(store.length, 2, '新结论应以新记忆落库，旧记忆保留');
  const superseded = store.find((e) => e.supersededBy);
  const fresh = store.find((e) => e.text.includes('不再'));
  assert.ok(superseded, '旧记忆必须带 supersededBy');
  assert.match(superseded.text, /过敏/);
  assert.ok(superseded.strength <= oldStrength * 0.5 + 0.02, '被取代的记忆强度应减半');
  assert.ok(fresh && !fresh.supersededBy, '新结论应是一条干净的新记忆');
});

// ────────────────────────────────────────────────────────────────
// 7. 维护：低强度且长期未提及 → forgotten（不物理删除）
// ────────────────────────────────────────────────────────────────
test('维护：低强度长期未提及的记忆被置为 forgotten，仍保留在库', async (t) => {
  const env = await makeEnv();
  t.after(() => env.cleanup());

  const old = '2025-01-01T00:00:00.000Z';
  await mkdir(path.dirname(env.storeFile), { recursive: true });
  await saveStore(env.storeFile, [{
    id: 'e_old_0001',
    type: 'smalltalk',
    text: '他提过一次楼下的流浪猫',
    keys: ['楼下', '流浪猫'],
    importance: 0.1,
    strength: 0.05,
    mentions: 1,
    createdAt: old,
    lastMentionAt: old,
    lastAccessAt: old,
    lastSurfacedAt: null,
    status: 'active',
    pinned: false,
    protected: false,
    evidence: ['archive:2025-01-01#1'],
    revision: 1,
    supersededBy: null,
    validUntil: null,
    resolved: false
  }]);

  // 没有新归档，只跑维护；模型不该被调用
  const chat = fakeModel({ candidates: [] });
  const r = await runConsolidation({
    userId: USER, cfg: {}, dataDir: env.dataDir,
    chatComplete: chat, nowISO: NOW1, log: () => {}
  });

  assert.equal(chat.calls.length, 0);
  assert.equal(r.forgotten, 1);
  const store = await loadStore(env.storeFile);
  assert.equal(store.length, 1, '遗忘只置状态，不物理删除');
  assert.equal(store[0].status, 'forgotten');
});

test('有效 JSON 但 candidates 为空数组：游标前进，不新增', async (t) => {
  const env = await makeEnv();
  t.after(() => env.cleanup());
  await env.writeArchive(DAY1, [turn(`${DAY1}T09:00:00.000Z`, '今天天气不错', '是啊')]);

  const r = await runConsolidation({
    userId: USER, cfg: {}, dataDir: env.dataDir,
    chatComplete: fakeModel({ candidates: [] }), nowISO: NOW1, log: () => {}
  });

  assert.equal(r.created, 0);
  assert.equal(r.processedTurns, 1);
  assert.equal((await loadStore(env.storeFile)).length, 0);
  assert.ok((await readCursorLine(env.cursorFile)) >= 1, '合法空结果应推进游标');
});

test('带 BOM 的游标文件也能正确读取（不被当成空游标重跑）', async (t) => {
  const env = await makeEnv();
  t.after(() => env.cleanup());
  await env.writeArchive(DAY1, [
    turn(`${DAY1}T09:00:00.000Z`, '第一件：我家猫叫团子', '团子真好听'),
    turn(`${DAY1}T09:10:00.000Z`, '第二件：我喝咖啡不加糖', '苦咖啡派'),
    turn(`${DAY1}T09:20:00.000Z`, '第三件：我每周三打羽毛球', '运动好习惯')
  ]);

  // 模拟记事本手改：UTF-8 BOM + 规格里的 {file, line} 格式，前两行已巩固
  await mkdir(env.memDir, { recursive: true });
  await writeFile(
    env.cursorFile,
    '\uFEFF' + JSON.stringify({ file: `chat-${DAY1}.jsonl`, line: 2 }, null, 2) + '\n',
    'utf8'
  );

  const chat = fakeModel({
    candidates: [{
      text: '他每周三晚上打羽毛球',
      type: 'habit', importance: 0.6,
      keys: ['羽毛球', '每周三'],
      evidence: [`archive:${DAY1}#3`]
    }]
  });
  const r = await runConsolidation({
    userId: USER, cfg: {}, dataDir: env.dataDir,
    chatComplete: chat, nowISO: NOW1, log: () => {}
  });

  // 只应处理第 3 行（BOM 若没剥掉，游标会被当空文件 → 又跑 3 轮）
  assert.equal(r.processedTurns, 1, 'BOM 游标应被正确解析，只处理未读的行');
  assert.equal(r.created, 1);
  const promptText = chat.calls[0].messages.map((m) => m.content).join('\n');
  assert.ok(promptText.includes('第三件'));
  assert.ok(!promptText.includes('第一件'));
  assert.ok(!promptText.includes('第二件'));
});

test('缺少 userId / chatComplete 时安全返回零值，不写盘不抛', async (t) => {
  const env = await makeEnv();
  t.after(() => env.cleanup());
  await env.writeArchive(DAY1, [turn(`${DAY1}T09:00:00.000Z`, '我家猫叫团子', '好')]);

  const r1 = await runConsolidation({
    userId: '', cfg: {}, dataDir: env.dataDir, chatComplete: fakeModel(twoCandidates()), nowISO: NOW1, log: () => {}
  });
  assert.deepEqual(r1, {
    processedTurns: 0, created: 0, merged: 0, reinforced: 0, forgotten: 0, reportPath: null
  });

  const r2 = await runConsolidation({
    userId: USER, cfg: {}, dataDir: env.dataDir, chatComplete: null, nowISO: NOW1, log: () => {}
  });
  assert.equal(r2.processedTurns, 0);
  assert.equal(await readCursorLine(env.cursorFile), null);
});
