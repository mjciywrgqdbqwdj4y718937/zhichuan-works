/**
 * 记忆内核单测（全离线）
 *
 * 设计原则：
 *   - 时间一律用固定 ISO 常量或相对 Date.now() 的偏移构造，测试不依赖"今天几号"；
 *   - 写盘测试只用 os.tmpdir() 下的临时目录，绝不碰项目真实 data/；
 *   - 规格 §10 的 9 条要求逐条覆盖，另外补保护规则/记仇闸门/维护的测试。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, readdir } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

import {
  H0,
  TYPES,
  tokenize,
  similarity,
  halfLife,
  applyDecay,
  reinforceEngram,
  statusOf,
  scoreEngram,
  retrieve,
  formatBlock,
  mergeCandidate,
  loadStore,
  saveStore,
  maintain
} from '../src/engram.js';

const DAY = 86400000;
const NOW = '2026-10-20T00:00:00.000Z';
const iso = (ms) => new Date(ms).toISOString();
const ago = (days) => iso(Date.now() - days * DAY);

/** 构造一条字段完整的记忆，所有用例只覆盖自己关心的字段 */
function mk(over = {}) {
  return {
    id: over.id ?? 'e_20261020_0001',
    type: over.type ?? 'fact',
    text: over.text ?? '测试记忆内容',
    keys: over.keys ?? ['测试'],
    importance: over.importance ?? 0.6,
    strength: over.strength ?? 1,
    mentions: over.mentions ?? 0,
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

/** 临时目录 + 自动清理。所有落盘用例统一走这里 */
async function withTmpDir(fn) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'dsh-engram-'));
  try {
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// ── §10.1 半衰期 ────────────────────────────────────────────────────────

test('半衰期：fact 30 天整衰减一半（容差 1%）', () => {
  const e = mk({ type: 'fact', strength: 1, mentions: 0, lastAccessAt: NOW });
  assert.equal(halfLife(e, {}), 30);

  const d = applyDecay(e, iso(Date.parse(NOW) + 30 * DAY), {});
  assert.ok(Math.abs(d.strength - 0.5) < 0.005, `期望 ≈0.5，实际 ${d.strength}`);
  // 不改原对象（纯函数契约）
  assert.equal(e.strength, 1);
  assert.notEqual(d, e);
});

test('半衰期：mentions 与记仇系数按公式生效', () => {
  // 30 × (1 + 0.4×ln(1+3))
  const expected = 30 * (1 + 0.4 * Math.log(4));
  assert.ok(Math.abs(halfLife(mk({ mentions: 3 }), {}) - expected) < 1e-9);

  // conflict 默认记仇系数 3.0
  assert.equal(halfLife(mk({ type: 'conflict', mentions: 0 }), {}), 730 * 3);
  // 负面情绪文本同样放大
  assert.equal(
    halfLife(mk({ type: 'fact', text: '她讨厌被临时放鸽子', mentions: 0 }), {}),
    30 * 3
  );
  // cfg 覆盖 H0
  assert.equal(halfLife(mk({ type: 'fact' }), { memoryH0: { fact: 2 } }), 2);
});

// ── §10.2 强化 ──────────────────────────────────────────────────────────

test('强化：重复 3 次 S 单调上升且 ≤1，mentions 正确', () => {
  let e = mk({ strength: 0.2, mentions: 0, importance: 0.8 });
  const seen = [];

  for (let i = 0; i < 3; i++) {
    e = reinforceEngram(e, { nowISO: iso(Date.parse(NOW) + i * DAY), importance: 0.8 });
    seen.push(e.strength);
  }

  // 第一次精确值：S=0.2, ΔS=(1-0.2)*(0.25+0.35*0.8)=0.424 → 0.624
  assert.ok(Math.abs(seen[0] - 0.624) < 1e-9, `第一次强化 ${seen[0]}`);
  assert.ok(seen[0] < seen[1] && seen[1] < seen[2], `应单调上升：${seen}`);
  assert.ok(seen[2] <= 1);
  assert.equal(e.mentions, 3);
  assert.equal(e.status, 'active');
  // 强化不应把原始对象改掉
  assert.equal(reinforceEngram(mk({ strength: 0.2 }), {}).mentions, 1);
});

// ── §10.3 状态迁移 ──────────────────────────────────────────────────────

test('状态迁移：0.3 → dormant；0.19 且 90 天无提及 → forgotten', () => {
  assert.equal(statusOf(mk({ strength: 0.3 }), {}), 'dormant');
  assert.equal(statusOf(mk({ strength: 0.7 }), {}), 'active');

  // 低于遗忘线但最近 10 天提过 → 仍 dormant（给"被提醒就想起来"留缓冲）
  assert.equal(
    statusOf(mk({ strength: 0.19, lastMentionAt: ago(10), lastAccessAt: ago(10) }), {}),
    'dormant'
  );
  // 低于遗忘线且 91 天没提 → forgotten
  assert.equal(
    statusOf(mk({ strength: 0.19, lastMentionAt: ago(91), lastAccessAt: ago(91) }), {}),
    'forgotten'
  );
  // 已写回 forgotten 的要尊重（否则 maintain 会复活用户手动忘掉的东西）
  assert.equal(statusOf(mk({ strength: 0.9, status: 'forgotten' }), {}), 'forgotten');
});

// ── §10.4 保护规则 ──────────────────────────────────────────────────────

test('保护：safety 永不 forgotten 且强度锁 0.6', () => {
  const old = iso(Date.parse(NOW) - 3650 * DAY);
  const e = mk({ type: 'safety', strength: 0.9, lastAccessAt: old, lastMentionAt: old });
  const d = applyDecay(e, NOW, {});
  assert.ok(d.strength >= 0.6, `safety 强度应锁在 0.6 以上，实际 ${d.strength}`);
  assert.equal(d.status, 'active');
  assert.equal(statusOf(mk({ type: 'safety', strength: 0.01 }), {}), 'active');
  // protected 标记同理
  assert.equal(statusOf(mk({ type: 'fact', protected: true, strength: 0.01 }), {}), 'active');
});

test('保护：未解决 conflict 不低于 0.4，且不会被判 forgotten', () => {
  const ancient = iso(Date.parse(NOW) - 3650 * DAY);
  const e = mk({ type: 'conflict', strength: 0.9, resolved: false, lastAccessAt: ancient, lastMentionAt: ancient });
  const d = applyDecay(e, NOW, {});
  assert.ok(d.strength >= 0.4, `冲突下限应 0.4，实际 ${d.strength}`);
  assert.notEqual(d.status, 'forgotten');

  // 已解决冲突不再有下限
  const resolved = applyDecay(
    mk({ type: 'conflict', strength: 0.05, resolved: true, lastAccessAt: ancient, lastMentionAt: ancient }),
    NOW,
    {}
  );
  assert.ok(resolved.strength < 0.4);
});

test('保护：pinned 跳过衰减、superseded 减半（且只减一次）', () => {
  // pinned 十年不衰减
  const pinned = applyDecay(
    mk({ strength: 0.9, pinned: true, lastAccessAt: iso(Date.parse(NOW) - 3650 * DAY) }),
    NOW,
    {}
  );
  assert.equal(pinned.strength, 0.9);
  assert.equal(pinned.status, 'active');

  // superseded：0.9 → 0.45，且状态不进 active
  const sup = applyDecay(mk({ strength: 0.9, supersededBy: 'e_20261020_9999' }), NOW, {});
  assert.ok(Math.abs(sup.strength - 0.45) < 1e-9, `应减半为 0.45，实际 ${sup.strength}`);
  assert.equal(sup.status, 'dormant');

  // 第二次衰减不能继续砍（标记已生效）
  const again = applyDecay(sup, iso(Date.parse(NOW) + 3600000), {});
  assert.ok(Math.abs(again.strength - 0.45) < 0.01, `不能复利减半，实际 ${again.strength}`);
});

// ── §10.5 预算截断 + safety 豁免 ────────────────────────────────────────

test('检索：超预算按 score 截断，safety 豁免字符预算', () => {
  const cfg = {
    memoryAlwaysCount: 3,
    memoryAlwaysChars: 25,
    memoryRecallCount: 5,
    memoryRecallChars: 20,
    memoryDormantThreshold: 0.55,
    memoryForgetThreshold: 0.2
  };

  const facts = Array.from({ length: 10 }, (_, i) =>
    mk({
      id: `e_20261020_${String(i + 1).padStart(4, '0')}`,
      type: 'fact',
      text: '这是日常事实啊', // 8 字
      keys: [`话题${i}`],
      strength: 1,
      importance: 1
    })
  );
  const safety = mk({
    id: 'e_20261020_0808',
    type: 'safety',
    text: '安全提醒'.repeat(20), // 80 字，远超 always 预算
    keys: ['安全', '提醒'],
    strength: 0.8,
    importance: 0.6
  });

  const { always, recall, stats } = retrieve([...facts, safety], '随便聊聊', { nowISO: NOW, cfg });

  const nonSafetyChars = always
    .filter((e) => e.type !== 'safety')
    .reduce((n, e) => n + String(e.text).length, 0);
  assert.ok(nonSafetyChars <= cfg.memoryAlwaysChars, `常驻块正文应 ≤ 25，实际 ${nonSafetyChars}`);
  assert.ok(always.length <= cfg.memoryAlwaysCount + 1); // +1 是 safety 保底
  // safety 即使 80 字超预算也必须出现
  assert.ok(always.some((e) => e.type === 'safety'), 'safety 必须被带上');

  // 唤醒块同样按预算截断
  const recallNonSafetyChars = recall
    .filter((e) => e.type !== 'safety')
    .reduce((n, e) => n + String(e.text).length, 0);
  assert.ok(recallNonSafetyChars <= cfg.memoryRecallChars);
  assert.equal(stats.total, 11);
  assert.ok(stats.selected >= 1);

  // 沉睡记忆：相似度够才进唤醒块
  const dormant = [
    mk({ id: 'd1', type: 'fact', text: '这是一条沉睡已久的记忆内容', keys: ['随便'], strength: 0.35 }),
    mk({ id: 'd2', type: 'fact', text: '另一条沉睡很久的记忆内容', keys: ['聊聊'], strength: 0.35 })
  ];
  const r2 = retrieve(dormant, '随便聊聊', { nowISO: NOW, cfg });
  assert.equal(r2.recall.length, 1, '两条都只放得下一条（预算 20）');
  assert.ok(String(r2.recall[0].text).length <= cfg.memoryRecallChars);
});

// ── §10.6 多样性 ────────────────────────────────────────────────────────

test('多样性：两条 keys 相似度 > 0.6 只留 score 高的一条', () => {
  const cfg = {
    memoryAlwaysCount: 10,
    memoryAlwaysChars: 1000,
    memoryRecallCount: 5,
    memoryRecallChars: 1000
  };
  const a = mk({
    id: 'a',
    strength: 0.9,
    importance: 0.9,
    keys: ['芒果', '过敏'],
    text: '他对芒果过敏，吃了会起疹子'
  });
  const b = mk({
    id: 'b',
    strength: 0.6,
    importance: 0.6,
    keys: ['芒果', '过敏', '疹子'],
    text: '他一碰芒果就过敏'
  });
  // 先确认两人的 keys 相似度确实 > 0.6
  assert.ok(similarity(a.keys, b.keys) > 0.6);

  const { always } = retrieve([a, b], '芒果过敏', { nowISO: NOW, cfg });
  assert.equal(always.length, 1, `应去重成 1 条，实际 ${always.length}`);
  assert.equal(always[0].id, 'a');
});

// ── §10.7 冲突合并 ──────────────────────────────────────────────────────

test('合并：similarity ≥ 0.82 强化而非新增', () => {
  const cand = {
    text: '他对芒果过敏，吃了会起疹子',
    type: 'fact',
    importance: 0.8,
    keys: ['芒果', '过敏'],
    evidence: ['archive:2026-10-02#31']
  };
  const first = mergeCandidate([], cand, { nowISO: NOW, cfg: {} });
  assert.equal(first.action, 'created');
  assert.equal(first.list.length, 1);
  assert.equal(first.list[0].mentions, 1);
  assert.ok(first.id.startsWith('e_'));

  const second = mergeCandidate(
    first.list,
    { ...cand, text: '他吃芒果过敏', evidence: ['archive:2026-10-18#4'] },
    { nowISO: iso(Date.parse(NOW) + DAY), cfg: {} }
  );
  assert.equal(second.action, 'reinforced');
  assert.equal(second.list.length, 1, '同一件事不能新增第二条');
  assert.equal(second.id, first.id);
  assert.equal(second.list[0].mentions, 2);
  assert.ok(second.list[0].strength >= first.list[0].strength, '重复提及应强化');
  assert.ok(second.list[0].evidence.length >= 1);
});

test('合并：否定/替换语义 → 旧记忆减半 + supersededBy', () => {
  const old = mergeCandidate(
    [],
    { text: '他对芒果过敏', type: 'fact', importance: 0.8, keys: ['芒果', '过敏'] },
    { nowISO: NOW, cfg: {} }
  ).list;
  const before = old[0].strength;

  const r = mergeCandidate(
    old,
    { text: '他现在不吃芒果了，改吃苹果', type: 'fact', importance: 0.8, keys: ['芒果', '过敏'] },
    { nowISO: iso(Date.parse(NOW) + DAY), cfg: {} }
  );

  assert.equal(r.action, 'superseded');
  assert.equal(r.list.length, 2, '新结论要单独留一条');
  const oldAfter = r.list.find((e) => e.id === old[0].id);
  assert.equal(oldAfter.supersededBy, r.id);
  assert.ok(Math.abs(oldAfter.strength - before * 0.5) < 1e-9, '旧记忆应减半');
  assert.equal(oldAfter.halvedForSupersede, true);
  assert.notEqual(oldAfter.status, 'active', '被取代的不进常驻');

  // 非法候选：skipped，库不变
  const skip = mergeCandidate(r.list, { text: '   ' }, { nowISO: NOW, cfg: {} });
  assert.equal(skip.action, 'skipped');
  assert.equal(skip.list.length, 2);
});

// ── §10.8 存取往返 + 坏行跳过 ───────────────────────────────────────────

test('存取：saveStore → loadStore 往返一致，坏行跳过，原子写无 .tmp 残留', async () => {
  await withTmpDir(async (dir) => {
    const file = path.join(dir, 'memory', 'engrams', 'abc.jsonl');

    const fixture = mk({
      id: 'e_20261020_0001',
      type: 'fact',
      text: '他对芒果过敏，吃了会起疹子',
      keys: ['芒果', '过敏'],
      evidence: ['archive:2026-10-02#31']
    });

    await saveStore(file, [fixture]);
    let loaded = loadStore(file);
    assert.equal(loaded.length, 1);
    assert.deepEqual(loaded[0], fixture); // 归一化后应与原字段完全一致

    // 好行 + 坏 JSON + 缺字段行 + 好行 → 只保留 2 条好记忆
    const goodLine = JSON.stringify(fixture);
    writeFileSync(
      file,
      [
        goodLine,
        '{这不是 JSON',
        JSON.stringify({ id: 123, text: 456 }),
        JSON.stringify({ ...fixture, id: 'e_20261020_0002' })
      ].join('\n'),
      'utf8'
    );
    loaded = loadStore(file);
    assert.equal(loaded.length, 2, `坏行应跳过，实际读到 ${loaded.length} 条`);
    assert.equal(loaded[0].id, 'e_20261020_0001');
    assert.equal(loaded[1].id, 'e_20261020_0002');

    // 原子写：内容以换行结尾、目录里没有 .tmp 残留
    await saveStore(file, loaded);
    const body = await readFile(file, 'utf8');
    assert.ok(body.endsWith('\n'));
    const files = await readdir(path.dirname(file));
    assert.equal(files.filter((f) => f.endsWith('.tmp')).length, 0, '不能残留 .tmp');

    // 不存在的文件 → 空数组（新用户）
    assert.deepEqual(loadStore(path.join(dir, 'nope.jsonl')), []);
  });
});

// ── §10.9 检索耗时 ──────────────────────────────────────────────────────

test('计时：1000 条检索 < 50ms（并打印实测值）', () => {
  const list = Array.from({ length: 1000 }, (_, i) =>
    mk({
      id: `e_20261020_${String(i).padStart(4, '0')}`,
      type: i % 20 === 0 ? 'conflict' : 'fact',
      text: `第 ${i} 条记忆：他喜欢周末去河边散步`,
      keys: [`话题${i % 50}`, '日常'],
      strength: 0.5 + (i % 40) / 100,
      importance: 0.5,
      resolved: i % 20 === 0 ? false : undefined
    })
  );

  const t0 = performance.now();
  const r = retrieve(list, '今天想聊聊话题7和日常安排', { nowISO: NOW, cfg: {} });
  const ms = performance.now() - t0;

  console.log(`[timing] 1000 条检索耗时 ${ms.toFixed(2)}ms（stats.ms=${r.stats.ms}）`);
  assert.ok(ms < 50, `1000 条检索应 < 50ms，实际 ${ms.toFixed(2)}ms`);
  assert.ok(r.stats.total === 1000);
});

// ── 补充：记仇闸门（概率 / 冷却 / 每轮上限） ────────────────────────────

test('记仇闸门：概率、冷却、每轮上限都生效', () => {
  const baseCfg = {
    memoryAlwaysCount: 10,
    memoryAlwaysChars: 1000,
    memoryRecallCount: 10,
    memoryRecallChars: 1000,
    memoryGrudgeSurfaceChance: 1,
    memoryGrudgeCooldownHours: 6,
    memoryGrudgeMaxPerTurn: 1,
    memoryRandom: () => 0
  };
  const c1 = mk({
    id: 'c1',
    type: 'conflict',
    strength: 0.4,
    resolved: false,
    keys: ['吵架', '冷战'],
    text: '上次他们因为小事吵架，冷战了两天',
    lastSurfacedAt: null
  });
  const c2 = mk({
    id: 'c2',
    type: 'conflict',
    strength: 0.4,
    resolved: false,
    keys: ['生气', '摔门'],
    text: '她生气的时候会摔门',
    lastSurfacedAt: null
  });
  const query = '吵架冷战生气摔门';

  // 概率 100% + 无限冷却前提下，每轮上限 1 生效
  let r = retrieve([c1, c2], query, { nowISO: NOW, cfg: baseCfg });
  assert.equal(r.always.length + r.recall.length, 1, '每轮最多 1 条冲突');
  assert.ok(r.stats.grudgeSuppressed >= 1);

  // 冷却中：1 小时前刚漏过 → 跳过
  const recently = iso(Date.parse(NOW) - 3600000);
  // 用预算确认它能被选中，再加冷却
  const r0 = retrieve([c1, c2], query, { nowISO: NOW, cfg: baseCfg });
  assert.equal(r0.recall.length + r0.always.length, 1);

  const c3 = { ...c1, lastSurfacedAt: recently };
  r = retrieve([c3], query, { nowISO: NOW, cfg: baseCfg });
  assert.equal(r.always.length + r.recall.length, 0, '冷却未过不应漏出');

  // 概率 0：永不漏出（即使冷却早已过）
  r = retrieve([c2], query, {
    nowISO: NOW,
    cfg: { ...baseCfg, memoryGrudgeSurfaceChance: 0 }
  });
  assert.equal(r.always.length + r.recall.length, 0, '概率 0 不应漏出');

  // 已解决冲突不走闸门
  const resolved = { ...c2, resolved: true };
  r = retrieve([resolved], query, { nowISO: NOW, cfg: { ...baseCfg, memoryGrudgeSurfaceChance: 0 } });
  assert.equal(r.always.length + r.recall.length, 1, '已解决冲突应正常检索');
});

// ── 补充：formatBlock 口径 ──────────────────────────────────────────────

test('formatBlock：implicit / natural / off 三种口径', () => {
  const items = [mk({ text: '他喜欢喝无糖可乐' })];

  const implicit = formatBlock(items, [], {});
  assert.ok(implicit.always.includes('【已知信息】'));
  assert.ok(implicit.always.includes('- 他喜欢喝无糖可乐'));
  assert.equal(implicit.recall, '');

  const natural = formatBlock(items, items, { memorySurfaceStyle: 'natural' });
  assert.ok(natural.always.includes('【你还记得的事】'));
  assert.ok(natural.recall.includes('【你还记得的事】'));

  const off = formatBlock(items, items, { memorySurfaceStyle: 'off' });
  assert.deepEqual(off, { always: '', recall: '' });
});

// ── 补充：maintain 衰减落盘 + 状态迁移 ──────────────────────────────────

test('maintain：推进 decayedAt、避免重复衰减、迁移 forgotten 并统计', () => {
  const e = mk({
    id: 'x',
    strength: 0.19,
    lastMentionAt: ago(100),
    lastAccessAt: ago(100),
    decayedAt: ago(100)
  });
  const nowISO = new Date().toISOString();
  const first = maintain([e], { nowISO, cfg: {} });

  assert.equal(first.forgotten.length, 1);
  assert.equal(first.forgotten[0].id, 'x');
  assert.equal(first.list[0].status, 'forgotten');
  assert.equal(first.list[0].decayedAt, nowISO);
  assert.equal(first.stats.forgotten, 1);
  assert.equal(first.stats.forgottenNow, 1);

  // 第二天再跑：强度几乎不变（decayedAt 已推进，不会把 100 天再扣一遍）
  const nextDay = iso(Date.parse(nowISO) + DAY);
  const second = maintain(first.list, { nowISO: nextDay, cfg: {} });
  assert.ok(Math.abs(second.list[0].strength - first.list[0].strength) < 0.01);
  assert.equal(second.forgotten.length, 0, '已经 forgotten 的不重复上报');
  assert.equal(second.list[0].status, 'forgotten');

  // pinned 在 maintain 里也不掉强度
  const pin = maintain([mk({ id: 'p', pinned: true, strength: 0.9, lastAccessAt: ago(500) })], {
    nowISO,
    cfg: {}
  });
  assert.equal(pin.list[0].strength, 0.9);
});

// ── 补充：基础函数 ──────────────────────────────────────────────────────

test('tokenize / similarity / scoreEngram 基础行为', () => {
  // 中文 bigram + 英文整词（小写）
  const tokens = tokenize('他对芒果过敏，用 iPhone 15');
  assert.ok(tokens.includes('芒果'));
  assert.ok(tokens.includes('过敏'));
  assert.ok(tokens.includes('iphone'));
  assert.ok(!tokens.includes('IPHONE'));
  assert.equal(new Set(tokens).size, tokens.length, 'tokenize 应去重');

  // Jaccard
  assert.equal(similarity(['芒果', '过敏'], ['芒果', '过敏']), 1);
  assert.equal(similarity(['芒果'], ['苹果']), 0);
  const partial = similarity(['芒果', '过敏'], ['芒果', '过敏', '疹子']);
  assert.ok(Math.abs(partial - 2 / 3) < 1e-9);

  // 打分权重 0.40/0.30/0.20/0.10
  const e = mk({
    type: 'safety',
    strength: 1,
    importance: 1,
    keys: ['芒果']
  });
  const s = scoreEngram(e, tokenize('芒果'), { nowISO: NOW, cfg: {} });
  // 0.40*1 + 0.30*1 + 0.20*1 + 0.10*1 = 1
  assert.ok(Math.abs(s - 1) < 1e-9, `满分应为 1，实际 ${s}`);
  const s0 = scoreEngram(mk({ type: 'smalltalk', strength: 0, importance: 0, keys: ['无关'] }), tokenize('芒果'), {});
  assert.ok(Math.abs(s0 - 0.05) < 1e-9, `无关零分记忆只有类型权重 0.05，实际 ${s0}`);
});

test('常量：TYPES / H0 与规格一致', () => {
  assert.deepEqual([...TYPES], [
    'safety', 'conflict', 'relationship', 'preference', 'habit', 'fact', 'event', 'smalltalk'
  ]);
  assert.deepEqual({ ...H0 }, {
    safety: 3650, conflict: 730, relationship: 365, preference: 180,
    habit: 60, fact: 30, event: 30, smalltalk: 7
  });
});
