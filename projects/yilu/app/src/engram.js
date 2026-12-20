/**
 * 记忆痕迹内核（engram）：人脑式遗忘记忆的存储与计算层
 *
 * 为什么不复用 memory.js：
 *   memory.js 存的是「最近 N 轮对话原文」，是短期上下文，靠裁剪控制长度。
 *   这里存的是从聊天里提炼出来的「事实/偏好/雷区」，要跨月甚至跨年保留，
 *   靠的是衰减 + 强化 + 状态机，而不是裁剪。两者生命周期完全不同，混在一起
 *   会把「对话历史」和「用户画像」两个概念搅乱，所以单开一个模块。
 *
 * 为什么自己写分词/相似度、不 import vault.js：
 *   vault.js 的 tokenize/BM25 是给「知识库长文本检索」用的（带 idf、分片、标题加权）；
 *   这里只需要判断「两个短 key 集合重不重合」，用 Jaccard 就够，引入 BM25 反而更慢、
 *   且会跟 vault 的索引结构耦合。为保证模块可单独 import、互不影响，这里自己实现一份
 *   中文 bigram 分词（思路参考 vault，代码独立）。
 *
 * 两个规格里没写、但实现必须补的字段：
 *   1. `decayedAt`：上次「强度同步到时间轴」的时刻。衰减是按 Δt/H 算的，
 *      如果每天巩固都从同一份 strength 用「距 lastAccessAt 的天数」重复衰减，
 *      衰减速会复利叠加（一天扣两次）。所以每次把强度写回磁盘时必须同时推进这个
 *      基准时间。它不参与任何规格公式，只用来让衰减可增量执行。
 *   2. `halvedForSupersede`：被取代记忆「S 减半」只能执行一次。若不记标记，
 *      mergeCandidate 砍一半、之后每次 maintain/applyDecay 又砍一半，记忆会指数消失。
 *
 * 失败策略：
 *   纯计算函数不抛错（坏输入按默认值处理）；只有 saveStore 在写盘失败时 reject，
 *   由调用方（memoryblock / consolidate）吞掉，绝不让磁盘问题冒到聊天主流程。
 */
import { readFileSync } from 'node:fs';
import { writeFile, rename, mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

// ── 常量 ────────────────────────────────────────────────────────────────

/** 记忆类型枚举（顺序即规格顺序，别乱动，CLI/报告可能按这个顺序展示） */
export const TYPES = Object.freeze([
  'safety', 'conflict', 'relationship', 'preference', 'habit', 'fact', 'event', 'smalltalk'
]);

/** 各类型基础半衰期（天）。可被 cfg.memoryH0[type] 覆盖（方便调参/测试） */
export const H0 = Object.freeze({
  safety: 3650,
  conflict: 730,
  relationship: 365,
  preference: 180,
  habit: 60,
  fact: 30,
  event: 30,
  smalltalk: 7
});

const DAY_MS = 86400000;
const HOUR_MS = 3600000;

/**
 * 打分里的类型权重。
 * 为什么 safety 最高：安全和雷区必须优先被想起来，宁可多提醒一句也不能漏。
 * 为什么 smalltalk 不单列：它和 fact/habit 一样走默认 0.5，避免闲聊挤掉正事。
 */
const TYPE_WEIGHT = Object.freeze({
  safety: 1.0,
  relationship: 0.9,
  conflict: 0.75,
  preference: 0.7,
  event: 0.6,
  habit: 0.5,
  fact: 0.5,
  smalltalk: 0.5
});

/**
 * 所有阈值的兜底默认值。
 * 规格要求「所有阈值 cfg.x ?? 默认」——集中放这里，避免每个调用点各写一份默认值
 * 导致以后调参漏改。config.js 里同名项优先。
 */
const DEFAULTS = Object.freeze({
  memoryAlwaysCount: 10,
  memoryAlwaysChars: 260,
  memoryRecallCount: 5,
  memoryRecallChars: 220,
  memoryDormantThreshold: 0.55,
  memoryForgetThreshold: 0.20,
  memorySurfaceStyle: 'implicit',
  memoryGrudgeMultiplier: 3.0,
  memoryGrudgeSurfaceChance: 0.20,
  memoryGrudgeCooldownHours: 6,
  memoryGrudgeMaxPerTurn: 1,
  // 以下为规格未列、但内核需要的内部阈值（同样可被 cfg 覆盖）
  memoryMergeThreshold: 0.82,       // ≥ 此相似度 → 强化合并而不是新增
  memoryConflictThreshold: 0.6,     // 有否定/替换语义时的「同一件事」判定线
  memoryRecallSimilarity: 0.15,     // 唤醒块的最低相关度
  memoryDiversityThreshold: 0.6,    // 两条 keys 相似度超过它只留一条
  memoryForgottenAfterDays: 90,     // 低于遗忘线还要「这么久没提」才真遗忘
  memorySafetyFloor: 0.6,           // safety/protected 的强度下限
  memoryConflictFloor: 0.4,         // 未解决冲突的强度下限
  memoryReinforceSimilarity: 0.2    // 本轮文本与旧记忆达到这个相似度才微强化
});

// ── 小工具 ──────────────────────────────────────────────────────────────

const clamp01 = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
};

/** 取数值型配置：cfg.x ?? 默认。null/undefined/NaN 都回退，避免坏配置把公式算成 NaN */
function pick(cfg, key, fallback) {
  const raw = cfg?.[key];
  if (raw === undefined || raw === null) {
    return fallback === undefined ? DEFAULTS[key] : fallback;
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback === undefined ? DEFAULTS[key] : fallback;
  return n;
}

/** 文案统一口径：单行、去首尾空白。记忆 text 落盘前/注入前都走这里 */
function itemText(e) {
  return String(e?.text ?? '').replace(/\s+/g, ' ').trim();
}

function isSafety(e) {
  return e?.type === 'safety' || e?.protected === true;
}

// ── 分词 / 相似度 ────────────────────────────────────────────────────────

const ASCII_WORD_RE = /[a-z0-9][a-z0-9_+#.\-]*/g;
const CJK_RUN_RE = /[\u4e00-\u9fa5]+/g;

/**
 * 中文没有空格，用 bigram 当检索单位；英文/数字按整词。
 *
 * 为什么保留 ≤4 字的整个中文串：
 *   "芒果" 这种两字词的 bigram 就是它自己（去重后一样）；但 "吃芒果" 的 bigram 是
 *   吃芒/芒果，跟 key "芒果" 只重合一个，Jaccard 会被拉低。短串补一份整词，
 *   能让两三个字的 key 跟自然语句更稳地匹配上。
 * 为什么去重：
 *   这里的分词结果只用于集合运算（Jaccard/打分），重复词项不提供额外信息，
 *   提前去重可以省掉每个调用点的 Set 转换。
 */
export function tokenize(text) {
  const s = String(text ?? '').toLowerCase();
  const out = [];
  const seen = new Set();
  const push = (t) => {
    if (t && !seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  };

  // 英文/数字：从第 2 个字符起算，避免 "a"/"5" 这种单字符噪声
  for (const m of s.matchAll(ASCII_WORD_RE)) {
    if (m[0].length >= 2) push(m[0]);
  }

  // 中文串 → bigram（单字串保留单字，否则 "辣" 这种 key 永远匹配不上）
  for (const m of s.matchAll(CJK_RUN_RE)) {
    const run = m[0];
    if (run.length === 1) {
      push(run);
      continue;
    }
    for (let i = 0; i + 1 < run.length; i++) push(run.slice(i, i + 2));
    if (run.length <= 4) push(run);
  }

  return out;
}

/**
 * key 字符串 → token 集合。
 * 为什么给 keys 分词而不是直接下划线比较：
 *   keys 可能是整句短语（比如 "喜欢猫但不养"），直接整串比会永远不相似；
 *   走同一套分词后，"喜欢猫" 和 "喜欢猫但不养" 才有交集。
 * 带缓存：检索每轮要对上千条记忆算相似度，key 本身重复度很高
 * （"过敏"/"芒果" 会出现在很多条里），缓存能省掉重复的正则开销。
 */
const KEY_TOKEN_CACHE = new Map();
const KEY_TOKEN_CACHE_MAX = 20000;

function keyTokenSet(keys) {
  if (keys == null) return new Set();
  let cacheKey;
  if (Array.isArray(keys)) {
    // 手写拼接而不是 map+join：检索热路径每轮要对上千条记忆做这个，
    // 少一次中间数组分配，1000 条上能省下可观测的毫秒数。
    let s = '';
    for (let i = 0; i < keys.length; i++) {
      s += (i ? '\u0001' : '') + (typeof keys[i] === 'string' ? keys[i] : String(keys[i] ?? ''));
    }
    cacheKey = s;
  } else {
    cacheKey = String(keys);
  }

  const hit = KEY_TOKEN_CACHE.get(cacheKey);
  if (hit) return hit;

  const set = new Set();
  if (Array.isArray(keys)) {
    for (const k of keys) {
      if (typeof k !== 'string') continue;
      for (const t of tokenize(k)) set.add(t);
    }
  } else {
    for (const t of tokenize(cacheKey)) set.add(t);
  }

  // 缓存无上限会随着用户数据一直长，超过阈值整体清空（比 LRU 简单，够用）
  if (KEY_TOKEN_CACHE.size >= KEY_TOKEN_CACHE_MAX) KEY_TOKEN_CACHE.clear();
  KEY_TOKEN_CACHE.set(cacheKey, set);
  return set;
}

/** 两个集合的 Jaccard：|交| / |并|。返回 0..1 */
function jaccard(a, b) {
  if (!a || !b || a.size === 0 || b.size === 0) return 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  let inter = 0;
  for (const t of small) {
    if (large.has(t)) inter++;
  }
  if (inter === 0) return 0;
  return inter / (a.size + b.size - inter);
}

/**
 * 两组 key 的相似度（0..1，Jaccard）。
 * 规格签名要求传 keys 数组，但也接受字符串（内部先分词），方便调用方少写一层。
 */
export function similarity(keysA, keysB) {
  return jaccard(keyTokenSet(keysA), keyTokenSet(keysB));
}

// ── 半衰期与衰减 ────────────────────────────────────────────────────────

/**
 * 半衰期（天）= H0[type] × (1 + 0.4×ln(1+mentions)) × 记仇系数。
 *
 * 为什么提一次就变长：
 *   反复出现的信息说明它重要，遗忘应该变慢（间隔重复效应）。
 *   ln 而不是线性，是为了不让 "聊了 100 次" 的记忆变成永不衰减。
 * 为什么冲突有记仇系数：
 *   踩过的雷要记更久，否则同一件事会反复踩。带明显负面情绪的记忆同理。
 */
export function halfLife(engram, cfg) {
  const e = engram || {};
  const type = TYPES.includes(e.type) ? e.type : 'fact';

  // 允许 cfg 覆盖内置 H0（测试里经常需要把半衰期调成 1 天）
  const override = cfg?.memoryH0?.[type] ?? cfg?.memoryHalfLife?.[type];
  const base = Number.isFinite(Number(override)) ? Number(override) : H0[type];

  const mentions = Math.max(0, Math.floor(Number(e.mentions ?? 0)));
  let h = base * (1 + 0.4 * Math.log(1 + mentions));

  if (type === 'conflict' || hasNegative(e)) {
    h *= pick(cfg, 'memoryGrudgeMultiplier', 3.0);
  }

  // 半衰期必须 >0，否则 2^(-Δt/H) 会除零/翻转
  return Number.isFinite(h) && h > 0 ? h : 1;
}

/**
 * 是否带负面情绪。
 * 为什么用词表而不是模型判定：离线、零依赖、可测试；宁可漏判（少记仇）也不能
 * 把普通陈述误判成负面（会把半衰期无故放大 3 倍）。
 * 注意不要把 "不" 放进词表——"他对芒果不过敏" 里的 "不" 是修正语义，不是负面情绪。
 */
const NEGATIVE_RE = /讨厌|生气|愤怒|难过|伤心|失望|吵架|冷战|背叛|骗|害怕|恐惧|烦躁|烦死|恨/;

function hasNegative(engram) {
  if (!engram) return false;
  if (engram.negative === true || engram.sentiment === 'negative') return true;
  return NEGATIVE_RE.test(String(engram.text ?? ''));
}

/**
 * 衰减基准时间：从"上次强度同步"算起。
 * 优先 decayedAt；没有这个字段的老数据，退回到最近一次提及/访问/创建时间。
 * 取最大值是为了兼容早期没有 decayedAt 的手写数据（取最接近现在的时间点，宁可少衰减）。
 */
function decayBaseMs(engram) {
  const e = engram || {};
  const synced = Date.parse(e.decayedAt);
  if (Number.isFinite(synced)) return synced;

  let best = NaN;
  for (const raw of [e.lastAccessAt, e.lastMentionAt, e.createdAt]) {
    const ms = Date.parse(raw);
    if (Number.isFinite(ms) && (!Number.isFinite(best) || ms > best)) best = ms;
  }
  return Number.isFinite(best) ? best : Date.now();
}

/**
 * 衰减：strength × 2^(-Δt/H)，返回新对象（不修改入参）。
 *
 * 注意：这个函数只计算「当前应有的强度」，不负责把结果写回磁盘。
 * 检索时用它做即时打分（不落盘），巩固时由 maintain 统一落盘并推进 decayedAt。
 */
export function applyDecay(engram, nowISO, cfg) {
  const e = engram || {};
  const now = nowISO || new Date().toISOString();
  const nowMs = Date.parse(now);

  let strength = clamp01(Number(e.strength ?? 0.6));
  const pinned = e.pinned === true;

  // 规则 3：pinned 常驻，跳过衰减（无论如何都不会掉强度）
  if (!pinned && Number.isFinite(nowMs)) {
    const dtDays = Math.max(0, (nowMs - decayBaseMs(e)) / DAY_MS);
    const h = halfLife(e, cfg);
    if (dtDays > 0) strength = strength * Math.pow(2, -dtDays / h);
  }

  // 规则 4：被取代的记忆强度减半（只减一次，halvedForSupersede 是持久标记）
  let halvedNow = false;
  if (e.supersededBy && e.halvedForSupersede !== true) {
    strength *= 0.5;
    halvedNow = true;
  }

  // 规则 1：safety/protected 下限 0.6，永不掉到 dormant/forgotten
  if (isSafety(e)) strength = Math.max(strength, pick(cfg, 'memorySafetyFloor', 0.6));
  // 规则 2：未解决冲突下限 0.4
  if (e.type === 'conflict' && e.resolved !== true) {
    strength = Math.max(strength, pick(cfg, 'memoryConflictFloor', 0.4));
  }

  const out = { ...e, strength: clamp01(strength) };
  if (halvedNow) out.halvedForSupersede = true;
  out.status = statusOf(out, cfg);
  return out;
}

/**
 * 状态机：active / dormant / forgotten。
 *
 * 为什么遗忘要「强度低」且「90 天没提」两个条件：
 *   只看强度的话，一个月没聊的普通事实会被立刻判死，但只要用户又提起一次
 *   就应该能唤醒。加时间条件等于给「沉睡」留了缓冲，符合人脑「想不起来但
 *   被提醒还能记起」的直觉。
 * 保护规则在状态层再兜一次底：即使外部传进来的是手写数据（强度已经很低），
 * 也不能把 safety/未解决冲突判成忘记。
 */
export function statusOf(engram, cfg) {
  const e = engram || {};

  // 规则 1：safety/protected 永远 active（永不进入 dormant/forgotten）
  if (isSafety(e)) return 'active';
  // 规则 3：pinned 常驻
  if (e.pinned === true) return 'active';

  // 用户手动 forget / 已经写回的状态要尊重（否则 maintain 会把它们复活）
  if (e.status === 'forgotten') return 'forgotten';

  let s = clamp01(Number(e.strength ?? 0.6));

  // 规则 2：未解决冲突的强度下限 0.4（影响状态判定，避免被判遗忘）
  if (e.type === 'conflict' && e.resolved !== true) {
    s = Math.max(s, pick(cfg, 'memoryConflictFloor', 0.4));
  }

  const dormantThreshold = pick(cfg, 'memoryDormantThreshold', 0.55);
  const forgetThreshold = pick(cfg, 'memoryForgetThreshold', 0.20);

  if (s >= dormantThreshold) {
    // 规则 4：被取代的记忆即使分数还高，也不进「常驻/活跃」
    return e.supersededBy ? 'dormant' : 'active';
  }

  if (s < forgetThreshold) {
    const ref = e.lastMentionAt ?? e.lastAccessAt ?? e.createdAt;
    const refMs = Date.parse(ref);
    const days = Number.isFinite(refMs) ? (Date.now() - refMs) / DAY_MS : Infinity;
    const limit = pick(cfg, 'memoryForgottenAfterDays', 90);
    return days >= limit ? 'forgotten' : 'dormant';
  }

  return 'dormant';
}

// ── 强化 ────────────────────────────────────────────────────────────────

/**
 * 强化：ΔS = (1-S) × (0.25 + 0.35×importance)，S = min(1, S+ΔS)，mentions+1。
 *
 * 为什么是「朝 1 靠拢的比例」而不是固定加值：
 *   越强的记忆越难再涨（边际收益递减），新记忆一次重提就明显变强。
 * 为什么要同时重置 decayedAt/lastAccessAt：
 *   强化后的强度是从「现在」开始重新衰减的，否则下一轮会把刚加的量按旧时间差再扣掉。
 */
export function reinforceEngram(engram, { nowISO, importance } = {}) {
  const e = engram || {};
  const now = nowISO || new Date().toISOString();
  const imp = clamp01(Number(importance ?? e.importance ?? 0.5));
  const s = clamp01(Number(e.strength ?? 0.6));
  const delta = (1 - s) * (0.25 + 0.35 * imp);
  const strength = clamp01(s + delta);

  const out = {
    ...e,
    strength,
    importance: imp,
    mentions: Math.max(0, Math.floor(Number(e.mentions ?? 0))) + 1,
    lastMentionAt: now,
    lastAccessAt: now,
    decayedAt: now,
    revision: Math.max(1, Math.floor(Number(e.revision ?? 1))) + 1
  };
  out.status = statusOf(out, {});
  return out;
}

// ── 打分 ────────────────────────────────────────────────────────────────

/** 打分核心：0.40×S + 0.30×相似度 + 0.20×重要性 + 0.10×类型权重 */
function scoreWithSets(e, querySet) {
  const s = clamp01(Number(e.strength ?? 0.6));
  const sim = jaccard(querySet, keyTokenSet(e.keys));
  const imp = clamp01(Number(e.importance ?? 0.5));
  const tw = TYPE_WEIGHT[e.type] ?? 0.5;
  return clamp01(0.40 * s + 0.30 * sim + 0.20 * imp + 0.10 * tw);
}

/**
 * 对单条记忆打分。queryTokens 应是 tokenize(...) 的结果（也接受原始字符串）。
 * 注意：strength 取入参当前值——retrieve 会先统一 applyDecay 再打分，这里不重复衰减，
 * 否则一次检索会把同一段时间扣两遍。
 */
export function scoreEngram(engram, queryTokens, { nowISO, cfg } = {}) {
  const e = engram || {};
  const querySet = Array.isArray(queryTokens)
    ? new Set(queryTokens.map((t) => String(t)))
    : new Set(tokenize(queryTokens));
  // nowISO/cfg 目前不参与公式（规格把权重写死），保留在签名里是为了调用方统一传参；
  // 这里不重复衰减——retrieve 已经先统一 applyDecay 过，重复算会把同一段时间扣两遍。
  void nowISO;
  void cfg;
  return scoreWithSets(e, querySet);
}

// ── 检索 ────────────────────────────────────────────────────────────────

function byScoreDesc(a, b) {
  const d = (b.score ?? 0) - (a.score ?? 0);
  if (d !== 0) return d;
  const di = (b.importance ?? 0.5) - (a.importance ?? 0.5);
  if (di !== 0) return di;
  return String(a.id ?? '').localeCompare(String(b.id ?? ''));
}

/** 预算截断：先按条数，再按字符。safety 豁免字符预算（也豁免计数占用） */
function packBudget(sorted, maxCount, maxChars) {
  const picked = [];
  let used = 0;
  for (const e of sorted) {
    if (picked.length >= maxCount) break;
    const len = itemText(e).length;
    const exempt = isSafety(e);
    if (!exempt && used + len > maxChars) continue; // 放不下就跳过，后面更短的还能填
    picked.push(e);
    if (!exempt) used += len;
  }
  return picked;
}

/**
 * 多样性去冗余：选中集合里两条 keys 相似度 > 阈值，只留 score 高的。
 * 为什么必须在「预算打包」之前做：先去重再装预算，才不会出现
 * 「预算被两条重复记忆吃掉，第三条真正有用的挤不进来」。
 * safety 特殊处理：它跟谁像都保留——安全提醒重复无害，漏掉有害。
 */
function dedupeBySimilarity(sorted, cfg) {
  const threshold = pick(cfg, 'memoryDiversityThreshold', 0.6);
  const kept = [];
  for (const e of sorted) {
    let hit = -1;
    for (let i = 0; i < kept.length; i++) {
      if (isSafety(kept[i]) || isSafety(e)) continue;
      if (similarity(kept[i].keys, e.keys) > threshold) {
        hit = i;
        break;
      }
    }
    if (hit === -1) {
      kept.push(e);
      continue;
    }
    // 因为输入已按 score 降序，理论上不会出现后来者更高；仍保留替换逻辑防止调用方乱序
    if ((e.score ?? 0) > (kept[hit].score ?? 0)) kept[hit] = e;
  }
  return kept;
}

/**
 * 记仇闸门：冲突类记忆不能每轮都翻旧账，否则会显得记仇又烦人。
 * 三道闸：每轮上限 → 冷却时间 → 概率漏出。
 * cfg.memoryRandom 可注入（测试用它把概率变确定；生产不传就是 Math.random）。
 */
function makeGrudgeGate(nowMs, cfg, state) {
  const maxPerTurn = Math.max(0, Math.floor(pick(cfg, 'memoryGrudgeMaxPerTurn', 1)));
  const cooldownMs = Math.max(0, pick(cfg, 'memoryGrudgeCooldownHours', 6)) * HOUR_MS;
  const chance = clamp01(pick(cfg, 'memoryGrudgeSurfaceChance', 0.2));
  const rand = typeof cfg?.memoryRandom === 'function' ? cfg.memoryRandom : Math.random;

  return function allow(e) {
    // 已解决的冲突不再带刺，走普通记忆通道
    if (e.type !== 'conflict' || e.resolved === true) return true;
    if (state.surfaced >= maxPerTurn) {
      state.suppressed++;
      return false;
    }
    const last = Date.parse(e.lastSurfacedAt);
    if (Number.isFinite(last) && nowMs - last < cooldownMs) {
      state.suppressed++;
      return false;
    }
    if (rand() >= chance) {
      state.suppressed++;
      return false;
    }
    state.surfaced++;
    return true;
  };
}

/**
 * 检索入口。
 *
 * 流程：全量即时衰减 → 打分 → 常驻块（active/pinned，按分数、条数、字符预算）
 *      → 唤醒块（其余 active/dormant，相似度 ≥ 0.15）→ 多样性去重 → 记仇闸门
 *      → 保底至少一条 safety。
 * 返回值里的 always/recall 是记忆对象数组（带 score），交给 formatBlock 拼文案。
 * 这里不写盘：检索是每轮都要跑的热路径，落盘只应该在巩固/强化时发生。
 */
export function retrieve(engrams, userText, { nowISO, cfg } = {}) {
  const started = performance.now();
  const now = nowISO || new Date().toISOString();
  const nowMs = Date.parse(now);
  const list = Array.isArray(engrams) ? engrams : [];

  const qTokens = tokenize(userText);
  const querySet = new Set(qTokens);

  // 先统一衰减，后面全部用衰减后的分数（避免每个函数自己再算一遍）
  const decayed = list.map((e) => {
    const d = applyDecay(e, now, cfg);
    d.score = scoreWithSets(d, querySet);
    return d;
  });

  const alwaysCount = Math.max(0, Math.floor(pick(cfg, 'memoryAlwaysCount', 10)));
  const alwaysChars = Math.max(0, pick(cfg, 'memoryAlwaysChars', 260));
  const recallCount = Math.max(0, Math.floor(pick(cfg, 'memoryRecallCount', 5)));
  const recallChars = Math.max(0, pick(cfg, 'memoryRecallChars', 220));
  const recallMin = clamp01(pick(cfg, 'memoryRecallSimilarity', 0.15));

  // 常驻块候选：active 或 pinned；被取代的不进常驻
  const activePool = decayed.filter(
    (e) => !e.supersededBy && (e.status === 'active' || e.pinned === true)
  );
  const always = packBudget(
    dedupeBySimilarity(activePool.slice().sort(byScoreDesc), cfg),
    alwaysCount,
    alwaysChars
  );
  const pickedIds = new Set(always.map((e) => e.id));

  // 唤醒块候选：其余 active/dormant，且与用户这句话有最低相关性
  // 查询侧的 token 集合只算一次，避免每过滤一条记忆就重新分词一遍 query
  const queryKeySet = keyTokenSet(qTokens);
  const recallPool = decayed.filter((e) => {
    if (e.supersededBy || pickedIds.has(e.id)) return false;
    if (!(e.status === 'active' || e.status === 'dormant')) return false;
    return jaccard(queryKeySet, keyTokenSet(e.keys)) >= recallMin;
  });
  const recall = packBudget(
    dedupeBySimilarity(recallPool.slice().sort(byScoreDesc), cfg),
    recallCount,
    recallChars
  );

  // 记仇闸门（always 和 recall 合并计数，保证「每轮最多 N 条」是真的每轮）
  const grudgeState = { surfaced: 0, suppressed: 0 };
  const gate = makeGrudgeGate(nowMs, cfg, grudgeState);
  const applyGate = (arr) => arr.filter((e) => (e.type === 'conflict' ? gate(e) : true));

  let alwaysFinal = applyGate(always);
  let recallFinal = applyGate(recall);

  // 保底：只要有 safety 记忆，就必须至少出现一条（哪怕预算/条数已经满）
  if (![...alwaysFinal, ...recallFinal].some(isSafety)) {
    const safetyPool = decayed
      .filter((e) => !e.supersededBy && isSafety(e) && e.status !== 'forgotten')
      .sort(byScoreDesc);
    if (safetyPool.length) {
      if (safetyPool[0].status === 'active' || safetyPool[0].pinned === true) {
        alwaysFinal = [...alwaysFinal, safetyPool[0]].sort(byScoreDesc);
      } else {
        recallFinal = [...recallFinal, safetyPool[0]].sort(byScoreDesc);
      }
    }
  }

  const stats = {
    total: list.length,
    active: decayed.filter((e) => e.status === 'active').length,
    selected: alwaysFinal.length + recallFinal.length,
    alwaysCount: alwaysFinal.length,
    recallCount: recallFinal.length,
    grudgeSurfaced: grudgeState.surfaced,
    grudgeSuppressed: grudgeState.suppressed,
    ms: Number((performance.now() - started).toFixed(2))
  };

  return { always: alwaysFinal, recall: recallFinal, stats };
}

// ── 注入文案 ────────────────────────────────────────────────────────────

/**
 * 注入口径。
 * 为什么 implicit 要写"不是本轮对话，不要逐条回应"：
 *   模型看到列表会当成新消息挨个回答，必须明确它只是背景。
 * natural 允许她说"我记得"，语气更像真人；off 直接返回空串（用户可关闭）。
 */
const HEADERS = Object.freeze({
  implicit: '【已知信息】以下是你们过去聊过、你记得的事（不是本轮对话，不要逐条回应）：',
  natural: '【你还记得的事】以下是你记得的、你们之前聊过的事（不是本轮对话；可以自然地说"我记得"，但不要逐条复述）：'
});

function renderBlock(items, style) {
  const lines = (Array.isArray(items) ? items : [])
    .map((e) => itemText(e))
    .filter(Boolean);
  if (!lines.length) return '';
  const header = HEADERS[style] ?? HEADERS.implicit;
  return [header, ...lines.map((t) => `- ${t}`)].join('\n');
}

export function formatBlock(always, recall, cfg) {
  const style = String(cfg?.memorySurfaceStyle ?? 'implicit').toLowerCase();
  if (style === 'off') return { always: '', recall: '' };
  const s = style === 'natural' ? 'natural' : 'implicit';
  return { always: renderBlock(always, s), recall: renderBlock(recall, s) };
}

// ── 合并 / 冲突 ─────────────────────────────────────────────────────────

/** 同一件事最大 8 个 key、20 条证据，防止 append 久了把单条记忆撑爆 */
const MAX_KEYS = 8;
const MAX_EVIDENCE = 20;

function unionStrings(a, b, max) {
  const out = [];
  const seen = new Set();
  for (const x of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
    const s = String(x ?? '').trim();
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * 冲突语义标记：候选里出现「否定/替换」词、而旧记忆里没有。
 * 为什么必须这么判：similarity 只说明"说的是同一件事"，不说明"结论反了"。
 * 如果直接把否定句按相似度合并，旧事实会被悄悄改写，比不合并更糟。
 */
const CONFLICT_CUE_RE = /不再|不是|没有|改成|换成|戒了|分手|取消|过期|现在不|已经不|其实不|以前/;

function hasConflictCue(candText, oldText) {
  const cand = String(candText ?? '');
  const old = String(oldText ?? '');
  return CONFLICT_CUE_RE.test(cand) && !CONFLICT_CUE_RE.test(old);
}

/** 生成下一条 id：e_YYYYMMDD_0001 */
function nextId(list, nowISO) {
  const day = new Date(nowISO).toISOString().slice(0, 10).replace(/-/g, '');
  const re = /^e_\d{8}_(\d+)$/;
  let maxSeq = 0;
  for (const e of list) {
    const m = re.exec(String(e?.id ?? ''));
    if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
  }
  const taken = new Set(list.map((e) => String(e?.id ?? '')));
  let seq = Math.max(maxSeq + 1, list.length + 1);
  let id = `e_${day}_${String(seq).padStart(4, '0')}`;
  while (taken.has(id)) {
    seq++;
    id = `e_${day}_${String(seq).padStart(4, '0')}`;
  }
  return id;
}

/** 候选校验/归一化。consolidate 已做严格校验，这里再兜一层，坏候选直接 skipped */
function normalizeCandidate(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const text = itemText(c);
  if (!text) return null;
  const type = TYPES.includes(c.type) ? c.type : 'fact';
  const importance = clamp01(Number(c.importance ?? 0.5));
  let keys = Array.isArray(c.keys)
    ? c.keys.map((k) => String(k ?? '').trim()).filter(Boolean).slice(0, MAX_KEYS)
    : [];
  if (!keys.length) keys = tokenize(text).slice(0, MAX_KEYS);
  const evidence = Array.isArray(c.evidence)
    ? c.evidence.map((x) => String(x)).filter(Boolean).slice(0, MAX_EVIDENCE)
    : [];
  return { text, type, importance, keys, evidence };
}

/**
 * 新记忆的初始强度。
 * 规格没写初始值；这里让重要性参与（0.5~0.8），避免"顺手记的一句废话"和
 * "用户明确强调的事"一开始就一样强。基础值 0.5 介于遗忘线(0.2)和活跃线(0.55)之间，
 * 意味着一条新事实需要再被提一次才算"常驻"——符合"第一次听到先记下，确认后才当真"。
 */
function initialStrength(importance) {
  return clamp01(0.5 + 0.3 * clamp01(importance));
}

function createEngram(cand, id, nowISO) {
  return {
    id,
    type: cand.type,
    text: cand.text,
    keys: cand.keys,
    importance: cand.importance,
    strength: initialStrength(cand.importance),
    mentions: 1,
    createdAt: nowISO,
    lastMentionAt: nowISO,
    lastAccessAt: nowISO,
    lastSurfacedAt: null,
    status: 'active',
    pinned: false,
    protected: false,
    evidence: cand.evidence,
    revision: 1,
    supersededBy: null,
    validUntil: null,
    resolved: false,
    decayedAt: nowISO
  };
}

/**
 * 把一条候选并入记忆库。返回新数组（不改入参），action 说明做了什么：
 *
 *   reinforced —— 相似度 ≥ 0.82：同一件事，强化旧记忆并补 keys/证据
 *   superseded —— 有否定/替换语义：旧记忆减半 + 指向新记忆（规则 4）
 *   created    —— 新记忆
 *   skipped    —— 候选非法（空 text 等）
 *
 * 为什么冲突判断放在相似度合并之前：
 *   "他不过敏了" 与 "他过敏" 相似度极高，若先合并就永远发现不了结论被推翻，
 *   用户纠正过的信息会一直错下去。
 */
export function mergeCandidate(list, candidate, { nowISO, cfg } = {}) {
  const items = Array.isArray(list) ? list.slice() : [];
  const now = nowISO || new Date().toISOString();
  const cand = normalizeCandidate(candidate);
  if (!cand) return { list: items, action: 'skipped', id: null };

  // 找最像的旧记忆（已遗忘/已被取代的不参与合并，避免把新信息并进"坟场"）
  let best = null;
  let bestSim = 0;
  for (const e of items) {
    if (e.status === 'forgotten' || e.supersededBy) continue;
    const sim = similarity(cand.keys, e.keys);
    if (sim > bestSim) {
      bestSim = sim;
      best = e;
    }
  }

  const mergeThreshold = pick(cfg, 'memoryMergeThreshold', 0.82);
  const conflictThreshold = pick(cfg, 'memoryConflictThreshold', 0.6);

  // ── 冲突：旧结论被推翻，旧记忆减半并标记 supersededBy ──
  if (best && hasConflictCue(cand.text, best.text) && bestSim >= conflictThreshold) {
    const newId = nextId(items, now);
    const created = createEngram(cand, newId, now);
    const idx = items.findIndex((e) => e.id === best.id);
    const half = clamp01(clamp01(Number(best.strength ?? 0.6)) * 0.5);
    const oldNext = {
      ...best,
      strength: half,
      supersededBy: newId,
      supersededAt: now,
      // 减半只做一次：applyDecay 看到这个标记就不会再砍一半
      halvedForSupersede: true,
      revision: Math.max(1, Math.floor(Number(best.revision ?? 1))) + 1
    };
    oldNext.status = statusOf(oldNext, cfg);
    // 规则 4：被取代的不进 active 常驻（safety 例外，安全信息永远是活跃的）
    if (oldNext.status === 'active' && !isSafety(oldNext)) oldNext.status = 'dormant';
    items[idx] = oldNext;
    items.push(created);
    return { list: items, action: 'superseded', id: newId, superseded: best.id };
  }

  // ── 合并：同一件事，就强化旧的，新的只补 key/证据 ──
  if (best && bestSim >= mergeThreshold) {
    const idx = items.findIndex((e) => e.id === best.id);
    const merged = reinforceEngram(best, {
      nowISO: now,
      importance: Math.max(clamp01(Number(best.importance ?? 0.5)), cand.importance)
    });
    merged.keys = unionStrings(best.keys, cand.keys, MAX_KEYS);
    merged.evidence = unionStrings(best.evidence, cand.evidence, MAX_EVIDENCE);
    merged.decayedAt = now;
    items[idx] = merged;
    return { list: items, action: 'reinforced', id: merged.id };
  }

  // ── 新增 ──
  const created = createEngram(cand, nextId(items, now), now);
  items.push(created);
  return { list: items, action: 'created', id: created.id };
}

// ── 存取 ────────────────────────────────────────────────────────────────

/**
 * 存储归一化。
 * 为什么加载时就归一而不是用的时候再兜底：
 *   磁盘上的 JSONL 可能被手改过/旧版本写坏，如果坏字段一路流到衰减公式里，
 *   NaN 会污染整条记忆（strength 变 NaN 后永远无法恢复）。在入口一次性修好。
 */
function normalizeStored(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  if (typeof o.id !== 'string' || !o.id.trim()) return null;
  if (typeof o.text !== 'string' || !o.text.trim()) return null;

  return {
    ...o,
    id: o.id.trim(),
    type: TYPES.includes(o.type) ? o.type : 'fact',
    text: o.text.trim(),
    keys: Array.isArray(o.keys)
      ? o.keys.map((k) => String(k ?? '').trim()).filter(Boolean).slice(0, MAX_KEYS)
      : [],
    importance: clamp01(Number(o.importance ?? 0.5)),
    strength: clamp01(Number(o.strength ?? 0.6)),
    mentions: Math.max(0, Math.floor(Number(o.mentions ?? 0) || 0)),
    createdAt: typeof o.createdAt === 'string' ? o.createdAt : null,
    lastMentionAt: typeof o.lastMentionAt === 'string' ? o.lastMentionAt : null,
    lastAccessAt: typeof o.lastAccessAt === 'string' ? o.lastAccessAt : null,
    lastSurfacedAt: typeof o.lastSurfacedAt === 'string' ? o.lastSurfacedAt : null,
    status: typeof o.status === 'string' ? o.status : 'active',
    pinned: o.pinned === true,
    protected: o.protected === true,
    evidence: Array.isArray(o.evidence) ? o.evidence.map((x) => String(x)).slice(0, MAX_EVIDENCE) : [],
    revision: Math.max(1, Math.floor(Number(o.revision ?? 1) || 1)),
    supersededBy: typeof o.supersededBy === 'string' && o.supersededBy ? o.supersededBy : null,
    validUntil: typeof o.validUntil === 'string' ? o.validUntil : null,
    resolved: o.resolved === true,
    halvedForSupersede: o.halvedForSupersede === true
  };
}

/**
 * 读取记忆库（同步）。
 * 为什么同步：调用方（memoryblock/consolidate/CLI）都要先拿到列表才能继续，
 * 且数据量小（单用户几百条），同步读不会成为瓶颈；同步还能让 `const list = loadStore(f)`
 * 这种自然写法直接可用（await 一个非 Promise 也兼容）。
 * 坏行跳过，绝不让单行损坏导致整个文件读不出来。
 */
export function loadStore(file) {
  let raw;
  try {
    raw = readFileSync(file, 'utf8');
  } catch {
    return []; // 文件不存在 = 新用户
  }
  // 某些编辑器保存会带 UTF-8 BOM，JSON.parse 会把首行当坏行丢掉——先剥掉
  raw = raw.replace(/^\uFEFF/, '');

  const out = [];
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    let obj;
    try {
      obj = JSON.parse(t);
    } catch {
      continue; // 坏行：跳过，不影响其它记忆
    }
    const e = normalizeStored(obj);
    if (e) out.push(e);
  }
  return out;
}

/**
 * 原子写：先写同目录 .tmp，再 rename 覆盖。
 * 为什么必须原子：微信进程随时可能被杀，如果直接覆盖主文件写到一半，
 * 下次启动整库记忆就没了。rename 在同一分区上是原子的，要么旧内容要么新内容。
 * 失败时向上抛，由调用方决定是否吞掉（memoryblock 会吞，CLI 会报错）。
 */
export async function saveStore(file, list) {
  const dir = path.dirname(file);
  await mkdir(dir, { recursive: true });

  const rows = (Array.isArray(list) ? list : []).map((e) => JSON.stringify(e));
  const body = rows.length ? rows.join('\n') + '\n' : '';
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;

  try {
    await writeFile(tmp, body, 'utf8');
    await rename(tmp, file);
  } catch (e) {
    try {
      await unlink(tmp); // 清理半成品，避免下次启动被误读
    } catch { /* 清理失败就算了 */ }
    throw e;
  }
}

// ── 巩固维护 ────────────────────────────────────────────────────────────

/**
 * 每日维护：全量衰减 + 状态迁移。
 *
 * 为什么状态迁移也放这里：检索只做「即时计算」不落盘，如果状态永远不写回，
 * dormant→forgotten 就只存在于内存里，重启后全是旧状态。每日巩固是唯一
 * 允许把衰减结果持久化的地方。
 * 返回 forgotten 列表让 consolidate 写报告 / audit。
 */
export function maintain(list, { nowISO, cfg } = {}) {
  const now = nowISO || new Date().toISOString();
  const forgotten = [];
  const arr = Array.isArray(list) ? list : [];

  const next = arr.map((e) => {
    const before = typeof e?.status === 'string' ? e.status : 'active';
    const decayed = applyDecay(e, now, cfg);
    const out = {
      ...decayed,
      // 强度已经同步到 now，下次衰减从这里继续算
      decayedAt: now,
      revision: Math.max(1, Math.floor(Number(e?.revision ?? 1))) + 1
    };
    if (out.status === 'forgotten' && before !== 'forgotten') forgotten.push(out);
    return out;
  });

  const stats = {
    total: next.length,
    active: next.filter((e) => e.status === 'active').length,
    dormant: next.filter((e) => e.status === 'dormant').length,
    forgotten: next.filter((e) => e.status === 'forgotten').length,
    forgottenNow: forgotten.length
  };

  return { list: next, forgotten, stats };
}
