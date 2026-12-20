/**
 * 记忆注入块组装：把「遗忘记忆库」接进聊天主流程的那一层
 *
 * 为什么单独一个文件、不塞进 engram.js：
 *   engram.js 是纯内核（无 IO、无文件路径概念），可以单独测试和复用；
 *   这里负责"按用户找文件 → 读库 → 检索 → 拼文案"以及"这一轮提到了什么 → 微强化写回"。
 *   把 IO 隔离在上层，内核就不会因为磁盘异常污染计算逻辑。
 *
 * 两条铁律：
 *   1. 任何异常都不能抛到聊天主流程——记忆坏了顶多这轮没有记忆注入，不能让人没法聊天。
 *   2. 测试只认传入的 dataDir，绝不隐式落到真实 data/（否则跑测试会污染线上记忆）。
 */
import { createHash } from 'node:crypto';
import path from 'node:path';

import {
  loadStore,
  saveStore,
  retrieve,
  formatBlock,
  tokenize,
  similarity,
  statusOf
} from './engram.js';

const clamp01 = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
};

/** 取数值配置：cfg.x ?? 默认（与 engram.js 同一口径，避免两处默认值漂移） */
function pick(cfg, key, fallback) {
  const raw = cfg?.[key];
  if (raw === undefined || raw === null) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

const EMPTY_STATS = Object.freeze({ total: 0, active: 0, selected: 0 });

/**
 * 用户 id 里有 @ 和特殊字符，不能直接当文件名。
 * 必须与 memory.js 的 memPath() 一致：sha1(userId).slice(0,16)，
 * 否则同一个用户在"短期历史"和"长期记忆"下会落到两个不同的哈希，排查时对不上账。
 */
function uidHash(userId) {
  return createHash('sha1').update(String(userId)).digest('hex').slice(0, 16);
}

/** 记忆库路径：<dataDir>/memory/engrams/<uidHash>.jsonl */
function storePath(dataDir, userId) {
  return path.join(dataDir, 'memory', 'engrams', `${uidHash(userId)}.jsonl`);
}

/**
 * 组装注入块。
 *
 * @returns {Promise<{always:string, recall:string, stats:{total:number,active:number,selected:number}}>}
 *          失败/未启用时返回空串（不抛）。
 */
export async function buildMemoryBlock({ userId, userText, cfg, dataDir, nowISO } = {}) {
  try {
    // 调用方（index.js）也会判断 memoryEnabled，这里再判一次：函数单独被调用/被测试时
    // 也不该在关闭记忆的情况下白白读盘。
    if (cfg?.memoryEnabled === false) return { always: '', recall: '', stats: { ...EMPTY_STATS } };
    if (userId === undefined || userId === null || !dataDir) {
      return { always: '', recall: '', stats: { ...EMPTY_STATS } };
    }

    const file = storePath(dataDir, userId);
    const list = loadStore(file);
    if (!list.length) return { always: '', recall: '', stats: { ...EMPTY_STATS } };

    const now = nowISO || new Date().toISOString();
    const { always, recall, stats } = retrieve(list, String(userText ?? ''), { nowISO: now, cfg });
    const blocks = formatBlock(always, recall, cfg);

    // 冲突记忆"记仇闸门"依赖 lastSurfacedAt：这轮真的漏出来了才更新冷却时间。
    // 只更新 conflict 类，避免每轮都因为普通记忆而重写整个文件。
    const surfacedConflicts = [...always, ...recall].filter((e) => e.type === 'conflict');
    if (surfacedConflicts.length) {
      const ids = new Set(surfacedConflicts.map((e) => e.id));
      const nextList = list.map((e) =>
        ids.has(e.id)
          ? {
              ...e,
              lastSurfacedAt: now,
              revision: Math.max(1, Math.floor(Number(e.revision ?? 1))) + 1
            }
          : e
      );
      // 写盘失败不影响本轮注入（已经拼好文案了），静默吞掉
      await saveStore(file, nextList).catch(() => {});
    }

    return { always: blocks.always, recall: blocks.recall, stats };
  } catch (e) {
    // 记忆是增强项，坏了不能影响聊天：记一条 warn 然后当没有记忆
    console.warn('[memoryblock] 组装记忆块失败:', e?.message ?? e);
    return { always: '', recall: '', stats: { ...EMPTY_STATS } };
  }
}

/**
 * 本轮微强化：用户这句话提到了哪些旧记忆，就给对应记忆 +0.03 强度。
 *
 * 为什么要做"每轮微强化"：
 *   巩固是每 24 轮才跑一次的批处理，两次巩固之间的"被提起"完全没被记录。
 *   提取微强化让"今天又聊到芒果"这件事立刻反映到强度上，同时量很小（0.03），
 *   不会因为一次闲聊就把弱记忆顶成常驻。
 *
 * 注意：这里只加 S，不加 mentions——mentions 代表"被巩固抽取确认过"的次数，
 * 微强化只是"顺带想起"，两者语义不同（半衰期公式吃的是 mentions）。
 *
 * @returns {Promise<{reinforced:number}>} 失败返回 0，不抛。
 */
export async function reinforceFromTurn({ userId, userText, cfg, dataDir, nowISO } = {}) {
  try {
    if (userId === undefined || userId === null || !dataDir) return { reinforced: 0 };

    const file = storePath(dataDir, userId);
    const list = loadStore(file);
    if (!list.length) return { reinforced: 0 };

    const queryTokens = tokenize(userText);
    if (!queryTokens.length) return { reinforced: 0 };

    const now = nowISO || new Date().toISOString();
    const minSim = clamp01(pick(cfg, 'memoryReinforceSimilarity', 0.2));
    // 一句话最多强化几条：防止长消息把全库都蹭一遍，变成"说啥都记得"
    const maxPerTurn = Math.max(1, Math.floor(pick(cfg, 'memoryReinforceMax', 5)));

    const hits = list
      .map((e) => ({ e, sim: similarity(e.keys, queryTokens) }))
      .filter((x) => x.sim >= minSim && x.e.status !== 'forgotten')
      .sort((a, b) => b.sim - a.sim)
      .slice(0, maxPerTurn);

    if (!hits.length) return { reinforced: 0 };

    const hitIds = new Set(hits.map((h) => h.e.id));
    const nextList = list.map((e) => {
      if (!hitIds.has(e.id)) return e;
      const out = {
        ...e,
        strength: clamp01(clamp01(Number(e.strength ?? 0.6)) + 0.03),
        lastAccessAt: now,
        // 强度变了，衰减基准也要同步到现在，否则这次增量会被下一轮按旧时间差扣掉
        decayedAt: now,
        revision: Math.max(1, Math.floor(Number(e.revision ?? 1))) + 1
      };
      out.status = statusOf(out, cfg);
      return out;
    });

    await saveStore(file, nextList);
    return { reinforced: hits.length };
  } catch (e) {
    console.warn('[memoryblock] 微强化失败:', e?.message ?? e);
    return { reinforced: 0 };
  }
}
