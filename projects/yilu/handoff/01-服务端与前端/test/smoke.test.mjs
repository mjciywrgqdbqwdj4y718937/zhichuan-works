/**
 * 注入块端到端冒烟测试（临时目录 + 假数据，全离线）
 *
 * 覆盖规格 §10 smoke 的三条：
 *   1. 临时 dataDir 有记忆 → buildMemoryBlock 输出非空且不超预算；
 *   2. memorySurfaceStyle=off → 输出空串；
 *   3. memoryEnabled=false → 返回空（函数本身不抛）。
 * 另外补：微强化落盘、坏库容错、safety 预算豁免、冲突漏出冷却落盘。
 *
 * 关于"假模型巩固"：抽取巩固属于 consolidate.js（consolidator 负责，单测在
 * test/consolidate.test.mjs）。这里不反向 import 它——否则它写坏/未就绪会连带
 * 弄挂内核的冒烟测试。注入端到端只需要前提"库里已有记忆"，所以直接用 saveStore
 * 种入假数据；archive 轮次也照规格写好，方便 consolidator 的集成测试复用。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

import { loadStore, saveStore } from '../src/engram.js';
import { buildMemoryBlock, reinforceFromTurn } from '../src/memoryblock.js';

const DAY = 86400000;
const NOW = '2026-10-20T09:00:00.000Z';

/** 与 memory.js 的 memPath() 同规则：sha1(userId).slice(0,16) */
function uidHash(userId) {
  return createHash('sha1').update(String(userId)).digest('hex').slice(0, 16);
}

/** 测试里自己算路径，验证 memoryblock 内部路径规则是否一致 */
function storeFile(dataDir, userId) {
  return path.join(dataDir, 'memory', 'engrams', `${uidHash(userId)}.jsonl`);
}

/** 构造一条字段完整的记忆 */
function mem(over = {}) {
  return {
    id: over.id ?? 'e_20261020_0001',
    type: over.type ?? 'fact',
    text: over.text ?? '测试记忆内容',
    keys: over.keys ?? ['测试'],
    importance: over.importance ?? 0.6,
    strength: over.strength ?? 0.8,
    mentions: over.mentions ?? 1,
    createdAt: over.createdAt ?? NOW,
    lastMentionAt: over.lastMentionAt ?? NOW,
    lastAccessAt: over.lastAccessAt ?? NOW,
    lastSurfacedAt: over.lastSurfacedAt ?? null,
    status: over.status ?? 'active',
    pinned: over.pinned ?? false,
    protected: over.protected ?? false,
    evidence: over.evidence ?? [],
    revision: over.revision ?? 1,
    supersededBy: over.supersededBy ?? null,
    validUntil: over.validUntil ?? null,
    resolved: over.resolved ?? false,
    halvedForSupersede: over.halvedForSupersede ?? false,
    ...over
  };
}

const baseCfg = {
  memoryEnabled: true,
  memoryAlwaysCount: 5,
  memoryAlwaysChars: 80,
  memoryRecallCount: 5,
  memoryRecallChars: 60,
  memoryDormantThreshold: 0.55,
  memoryForgetThreshold: 0.2,
  memorySurfaceStyle: 'implicit',
  memoryGrudgeMultiplier: 3.0,
  memoryGrudgeSurfaceChance: 1,
  memoryGrudgeCooldownHours: 6,
  memoryGrudgeMaxPerTurn: 1,
  // 测试里把概率固定成"必漏出"，生产不传就是 Math.random
  memoryRandom: () => 0
};

async function withTmpDir(fn) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'dsh-wxbridge-smoke-'));
  try {
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** 写 3 条 archive 轮次（真实归档格式，供巩固流水线消费） */
async function writeArchiveTurns(dataDir, userId) {
  const dir = path.join(dataDir, 'archive');
  await mkdir(dir, { recursive: true });
  const rows = [
    { at: '2026-10-18T20:00:00.000Z', userId, question: '我昨天吃了芒果，身上起疹子了', answer: '那你可能对芒果过敏，别再吃了。' },
    { at: '2026-10-19T21:00:00.000Z', userId, question: '我平时喝可乐只喝无糖的', answer: '记住了，无糖可乐。' },
    { at: '2026-10-20T08:00:00.000Z', userId, question: '我们上次是不是因为小事吵过架', answer: '嗯，吵完之后冷战了两天。' }
  ];
  await writeFile(
    path.join(dir, 'chat-2026-10-20.jsonl'),
    rows.map((r) => JSON.stringify(r)).join('\n') + '\n',
    'utf8'
  );
}

// ── smoke 1：端到端注入 ────────────────────────────────────────────────

test('端到端：有记忆时注入块非空且不超预算', async () => {
  await withTmpDir(async (dataDir) => {
    const userId = 'wxid_demo@chatroom';
    await writeArchiveTurns(dataDir, userId);

    // 假数据 = 巩固后的产物（fact + preference + safety）
    await saveStore(storeFile(dataDir, userId), [
      mem({
        id: 'e_20261018_0001',
        text: '他对芒果过敏，吃了会起疹子',
        keys: ['芒果', '过敏'],
        importance: 0.85,
        strength: 0.9
      }),
      mem({
        id: 'e_20261019_0002',
        type: 'preference',
        text: '他喝可乐只喝无糖的',
        keys: ['可乐', '无糖'],
        importance: 0.7,
        strength: 0.8
      }),
      mem({
        id: 'e_20261020_0003',
        type: 'safety',
        text: '安全提醒：不要劝他吃芒果，也不要拿过敏开玩笑',
        keys: ['安全', '芒果'],
        importance: 0.7,
        strength: 0.8
      })
    ]);

    assert.equal(loadStore(storeFile(dataDir, userId)).length, 3);

    const r = await buildMemoryBlock({
      userId,
      userText: '今天又吃到芒果了，好痒',
      cfg: baseCfg,
      dataDir,
      nowISO: NOW
    });

    assert.ok(r.always.length > 0, '常驻块应非空');
    assert.equal(typeof r.recall, 'string');
    assert.equal(r.stats.total, 3);
    assert.ok(r.stats.selected >= 1);

    // 预算只约束记忆正文（不含固定抬头和 "- " 前缀）；safety 豁免（单独断言）
    const factLines = r.always
      .split('\n')
      .filter((l) => l.startsWith('- ') && !l.includes('安全提醒'));
    const factChars = factLines.reduce((n, l) => n + (l.length - 2), 0);
    assert.ok(factChars <= baseCfg.memoryAlwaysChars, `非 safety 正文应 ≤ 80 字，实际 ${factChars}`);

    // 注入文案口径
    assert.ok(r.always.includes('【已知信息】'));
    assert.ok(r.always.includes('- '));
  });
});

// ── smoke 2：surfaceStyle=off ──────────────────────────────────────────

test('端到端：memorySurfaceStyle=off → 输出空串', async () => {
  await withTmpDir(async (dataDir) => {
    const userId = 'wxid_off';
    await saveStore(storeFile(dataDir, userId), [
      mem({ text: '他对芒果过敏', keys: ['芒果', '过敏'], strength: 0.9 })
    ]);

    const r = await buildMemoryBlock({
      userId,
      userText: '芒果好吃吗',
      cfg: { ...baseCfg, memorySurfaceStyle: 'off' },
      dataDir,
      nowISO: NOW
    });
    assert.equal(r.always, '');
    assert.equal(r.recall, '');
    assert.ok(r.stats.total >= 1, '检索仍然发生了，只是不输出文案');
  });
});

// ── smoke 3：memoryEnabled=false ───────────────────────────────────────

test('端到端：memoryEnabled=false → 返回空且不抛', async () => {
  await withTmpDir(async (dataDir) => {
    const r = await buildMemoryBlock({
      userId: 'wxid_disabled',
      userText: '随便说点什么',
      cfg: { ...baseCfg, memoryEnabled: false },
      dataDir,
      nowISO: NOW
    });
    assert.deepEqual(r, { always: '', recall: '', stats: { total: 0, active: 0, selected: 0 } });
  });
});

// ── 微强化 ─────────────────────────────────────────────────────────────

test('微强化：本轮提到的旧记忆 +0.03 并落盘，无关文本不强化', async () => {
  await withTmpDir(async (dataDir) => {
    const userId = 'wxid_reinforce';
    const file = storeFile(dataDir, userId);
    await saveStore(file, [
      mem({ id: 'e_20261018_0001', text: '他对芒果过敏，吃了会起疹子', keys: ['芒果', '过敏'], strength: 0.5, mentions: 1 }),
      mem({ id: 'e_20261018_0002', text: '他喜欢周末去河边散步', keys: ['周末', '散步'], strength: 0.5, mentions: 1 })
    ]);

    const hit = await reinforceFromTurn({
      userId,
      userText: '今天又吃芒果过敏了',
      cfg: baseCfg,
      dataDir,
      nowISO: NOW
    });
    assert.equal(hit.reinforced, 1);

    let list = loadStore(file);
    const mango = list.find((e) => e.id === 'e_20261018_0001');
    assert.ok(Math.abs(mango.strength - 0.53) < 1e-9, `应 +0.03，实际 ${mango.strength}`);
    assert.equal(mango.mentions, 1, '微强化不加 mentions（那是巩固确认的计数）');
    assert.equal(mango.lastAccessAt, NOW);

    // 无关文本 → 0
    const miss = await reinforceFromTurn({
      userId,
      userText: '今天天气不错',
      cfg: baseCfg,
      dataDir,
      nowISO: NOW
    });
    assert.equal(miss.reinforced, 0);
    list = loadStore(file);
    assert.ok(Math.abs(list.find((e) => e.id === 'e_20261018_0001').strength - 0.53) < 1e-9);
  });
});

// ── 坏库容错 ───────────────────────────────────────────────────────────

test('容错：坏记忆库/坏目录不抛，返回空串', async () => {
  await withTmpDir(async (dataDir) => {
    const userId = 'wxid_broken';
    const file = storeFile(dataDir, userId);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, '{坏行\n{"id":1}\n', 'utf8');

    const r = await buildMemoryBlock({ userId, userText: '随便', cfg: baseCfg, dataDir, nowISO: NOW });
    assert.equal(r.always, '');
    assert.equal(r.recall, '');
    assert.equal(r.stats.total, 0);

    // dataDir 不存在也不能抛（store 读不到 = 新用户）
    const r2 = await buildMemoryBlock({
      userId: 'wxid_never',
      userText: '随便',
      cfg: baseCfg,
      dataDir: path.join(dataDir, 'not-exist'),
      nowISO: NOW
    });
    assert.deepEqual([r2.always, r2.recall], ['', '']);
  });
});

// ── safety 预算豁免（端到端） ──────────────────────────────────────────

test('端到端：常驻预算很小时 safety 仍被注入', async () => {
  await withTmpDir(async (dataDir) => {
    const userId = 'wxid_safety';
    const facts = Array.from({ length: 8 }, (_, i) =>
      mem({
        id: `e_20261020_${String(i + 1).padStart(4, '0')}`,
        text: '这是二十个字的日常事实内容啊', // 13 字
        keys: [`话题${i}`],
        strength: 1,
        importance: 1
      })
    );
    const safety = mem({
      id: 'e_20261020_0999',
      type: 'safety',
      text: '安全提醒'.repeat(20), // 80 字，远超预算
      keys: ['安全'],
      strength: 0.7,
      importance: 0.5
    });
    await saveStore(storeFile(dataDir, userId), [...facts, safety]);

    const cfg = { ...baseCfg, memoryAlwaysCount: 3, memoryAlwaysChars: 20 };
    const r = await buildMemoryBlock({ userId, userText: '随便聊聊', cfg, dataDir, nowISO: NOW });

    assert.ok(r.always.includes('安全提醒'), 'safety 即使超预算也必须注入');
    const factLines = r.always.split('\n').filter((l) => l.startsWith('- ') && !l.includes('安全提醒'));
    const factChars = factLines.reduce((n, l) => n + (l.length - 2), 0);
    assert.ok(factChars <= cfg.memoryAlwaysChars, `非 safety 正文应 ≤ 20 字，实际 ${factChars}`);
  });
});

// ── 冲突记仇闸门 + 冷却落盘 ────────────────────────────────────────────

test('端到端：冲突漏出后写 lastSurfacedAt，下一轮冷却期内不再出现', async () => {
  await withTmpDir(async (dataDir) => {
    const userId = 'wxid_grudge';
    const file = storeFile(dataDir, userId);
    await saveStore(file, [
      mem({
        id: 'e_20261018_0001',
        type: 'conflict',
        text: '上次他们因为小事吵架，冷战了两天',
        keys: ['吵架', '冷战'],
        strength: 0.4,
        importance: 0.8,
        resolved: false,
        lastSurfacedAt: null
      })
    ]);

    const cfg = { ...baseCfg, memoryAlwaysChars: 200, memoryRecallChars: 200 };
    const r1 = await buildMemoryBlock({ userId, userText: '我们又吵架了', cfg, dataDir, nowISO: NOW });
    assert.ok((r1.always + r1.recall).includes('吵架'), '第一轮应漏出冲突');

    const stored = loadStore(file)[0];
    assert.equal(stored.lastSurfacedAt, NOW, '漏出后必须落盘 lastSurfacedAt');

    // 同一时刻再检索：冷却 6 小时未过 → 不再出现
    const r2 = await buildMemoryBlock({ userId, userText: '我们又吵架了', cfg, dataDir, nowISO: NOW });
    assert.ok(!(r2.always + r2.recall).includes('吵架'), '冷却期内不应再次翻旧账');
    assert.equal(r2.stats.grudgeSuppressed, 1);

    // 12 小时后再检索：冷却已过，可以再漏一次
    const later = new Date(Date.parse(NOW) + 12 * 3600000).toISOString();
    const r3 = await buildMemoryBlock({ userId, userText: '我们又吵架了', cfg, dataDir, nowISO: later });
    assert.ok((r3.always + r3.recall).includes('吵架'), '冷却过后应能再次想起');
  });
});
