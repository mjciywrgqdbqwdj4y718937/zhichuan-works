/**
 * 离线巩固（consolidation）：把聊天归档「压」成长久记忆
 *
 * 为什么单独一个模块、并且离线跑：
 *   在线回复时只做「微强化」（reinforceFromTurn），真正的抽取、去重、合并、
 *   衰减淘汰都放这里 —— 不阻塞回复，失败了下次还能重试，也不占用户的等待时间。
 *
 * 关键设计（对应 02-实现规格 §5）：
 *   1. 游标 `data/memory/consolidate-cursor.json` 记录「archive 读到哪一行的第几行」，
 *      模型超时 / 返回坏 JSON 一律**不前进游标**；每成功一批就落一次盘，
 *      中途挂掉也不会丢已经做完的批次，剩下的下次重试。
 *   2. `chatComplete` 由调用方注入（index.js 传 chat.js 的真实实现，单测传假函数）。
 *      本模块**不 import 任何联网代码**，保证测试可以全离线跑。
 *   3. 模型输出必须过校验（text 长度 / type 枚举 / importance 区间 / keys 数量），
 *      不合格的丢弃并计数，不让模型幻觉污染记忆库。
 *   4. 所有阈值都从 cfg 取、带默认值（`cfg.x ?? 默认`）；所有写盘失败只 warn 不抛，
 *      异常永远不冒泡到聊天主流程。
 *   5. 记忆数据结构、衰减、合并语义全都在 engram.js 里，这里只调用、不重复实现。
 */
import { readFile, writeFile, mkdir, appendFile, readdir, rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  TYPES,
  loadStore,
  saveStore,
  mergeCandidate,
  maintain
} from './engram.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
/** 默认数据目录：<repo>/data（调用方一般会显式传 dataDir） */
const DEFAULT_DATA_DIR = path.resolve(__dirname, '..', 'data');

// ── 默认参数（cfg 没配也能跑，见规格 §6） ──
const DEFAULT_BATCH = 24;                       // memoryConsolidateEveryTurns
const DEFAULT_MODEL = 'deepseek-flash';      // memoryExtractModel
const DEFAULT_MAX_TURNS_PER_RUN = 400;          // 单轮最多处理多少条，防一次跑飞（内存/费用护栏）

// ── 候选校验阈值（规格 §5.4） ──
const MAX_TEXT_CHARS = 120;   // text ≤120 字
const MAX_KEYS = 8;           // keys 非空且 ≤8
const MAX_EVIDENCE = 8;       // evidence 最多留 8 条
const MAX_TURN_CHARS = 400;   // 组装提示词时单条消息截断，防止提示词爆炸

/** type 枚举兜底：engram.js 的 TYPES 形态不可用时的取值（规格 §2） */
const FALLBACK_TYPES = [
  'safety', 'conflict', 'relationship', 'preference',
  'habit', 'fact', 'event', 'smalltalk'
];

// mergeCandidate 返回的 action 可能是这几种叫法，做一层宽松映射，
// 免得 engram.js 换个词就统计错。
const CREATE_ACTIONS = new Set(['created', 'create', 'new', 'added', 'add', 'insert', 'inserted']);
const REINFORCE_ACTIONS = new Set(['reinforced', 'reinforce', 'strengthen', 'strengthened', 'boost', 'boosted']);
const MERGE_ACTIONS = new Set(['merged', 'merge', 'superseded', 'supersede', 'replaced', 'replace', 'conflict', 'updated', 'update']);
// engram 对「候选非法」会返回 skipped（我们已严格校验，正常不会走到；真走到也不能算成合并）
const SKIP_ACTIONS = new Set(['skipped', 'skip', 'ignored', 'ignore', 'duplicate', 'dup', 'noop', 'no-op']);

let _typeSet = null;
/** 取 type 枚举集合：优先用 engram.js 导出的 TYPES，缺失时用兜底表 */
function typeEnum() {
  if (_typeSet) return _typeSet;
  const t = TYPES;
  if (Array.isArray(t) && t.length) _typeSet = new Set(t.map((x) => String(x)));
  else if (t && typeof t === 'object' && Object.keys(t).length) _typeSet = new Set(Object.keys(t));
  else _typeSet = new Set(FALLBACK_TYPES);
  return _typeSet;
}

/** 与 memory.js 的 memPath() 同一规则：sha1(userId) 前 16 位，保证两处指向同一个用户 */
export function uidHash(userId) {
  return createHash('sha1').update(String(userId)).digest('hex').slice(0, 16);
}

// ────────────────────────────────────────────────────────────────
// 提示词
// ────────────────────────────────────────────────────────────────

/** 单条消息压成一行并截断（提示词只用来判断「值不值得记」，不需要全文） */
function oneLine(text, limit = MAX_TURN_CHARS) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  const chars = [...s];
  return chars.length > limit ? chars.slice(0, limit).join('') + '…（截断）' : s;
}

/**
 * 组装抽取提示词。
 *
 * 为什么把规则写死在 system 里：抽取质量全靠这几条约束（第三人称、不许照抄原文、
 * type 必须是枚举值），换模型时不用改代码。
 *
 * @param {Array<{evidence?:string, at?:string, question?:string, answer?:string}>} turns
 * @returns {{system:string, user:string}}
 */
export function buildExtractionPrompt(turns) {
  const list = Array.isArray(turns) ? turns : [];

  const system = [
    '你是一个离线记忆巩固器。输入是「用户（我）」和「陪伴者（你）」的历史聊天记录，',
    '任务：从中抽取值得长期记住的稳定信息，输出严格的 JSON。',
    '',
    '抽取规则：',
    '1. 只记用户的长期信息：事实、偏好、习惯、关系、重要事件、心结/冲突、安全红线。',
    '2. 寒暄、一次性情绪、无信息量的闲聊不要记；拿不准就不记。',
    '3. text 必须是第三人称陈述句（主语用「他」或「她」），不超过 120 个字。',
    '   禁止照抄原文对话，禁止出现「我」「你」这类对话人称。',
    '4. type 只能是以下之一：',
    '   safety | conflict | relationship | preference | habit | fact | event | smalltalk',
    '5. importance 是 0 到 1 的小数：越长期、越影响关系、越不能忘的越高。',
    '6. keys 是 1 到 8 个检索关键词（名词为主，中文词或英文单词），不能为空。',
    '7. evidence 从输入里每条记录前的 [evidence:xxx] 原样抄，至少 1 个。',
    '8. 没有值得记的内容时，输出 {"candidates":[]}。',
    '',
    '只输出 JSON，不要解释、不要 markdown 代码块：',
    '{"candidates":[{"text":"…","type":"fact","importance":0.6,"keys":["…"],"evidence":["…"]}]}'
  ].join('\n');

  const lines = [];
  lines.push(`以下是待巩固的聊天记录，共 ${list.length} 条：`);
  lines.push('');
  for (const t of list) {
    const ev = t && t.evidence ? `[evidence:${t.evidence}]` : '';
    const at = t && t.at ? String(t.at) : '';
    lines.push(`${ev} ${at}`.trim());
    lines.push(`我：${oneLine(t && t.question)}`);
    lines.push(`你：${oneLine(t && t.answer)}`);
    lines.push('');
  }

  return { system, user: lines.join('\n').trim() };
}

// ────────────────────────────────────────────────────────────────
// 解析 + 校验
// ────────────────────────────────────────────────────────────────

/** 从 start 处按括号配对切出一段完整 JSON（跳过字符串里的括号） */
function sliceBalancedJson(text, start) {
  const open = text[start];
  const close = open === '{' ? '}' : open === '[' ? ']' : null;
  if (!close) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/**
 * 尽量宽松地把模型输出解析成 JSON 对象。
 * 模型偶尔会加「好的，结果如下：」或者裹 ```json 围栏，这里都兜一下；
 * 实在解析不了返回 null（= 坏 JSON，调用方据此不前进游标）。
 */
function parseJsonLoose(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return null;

  const tries = [];
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1]) tries.push(fence[1].trim());
  tries.push(raw);

  for (const s of tries) {
    if (!s) continue;
    try { return JSON.parse(s); } catch { /* 继续尝试 */ }
    // 从第一个 { 或 [ 起，配对切出 JSON 片段再解
    const starts = [s.indexOf('{'), s.indexOf('[')]
      .filter((i) => i >= 0)
      .sort((a, b) => a - b);
    for (const st of starts) {
      const slice = sliceBalancedJson(s, st);
      if (!slice) continue;
      try { return JSON.parse(slice); } catch { /* 下一个起点 */ }
    }
  }
  return null;
}

/** 文本字段规范化：压空白、去首尾 */
function normText(v) {
  return String(v ?? '').replace(/\s+/g, ' ').trim();
}

/** 字符数按码点算（中文一个字算 1，emoji 算 1） */
function charLen(s) {
  return [...s].length;
}

/** 字符串数组规范化：去空、去重（保序）、截断 */
function normList(v, limit) {
  if (!Array.isArray(v)) return [];
  const out = [];
  const seen = new Set();
  for (const item of v) {
    const s = normText(item);
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * 候选校验（规格 §5.4）：
 *   - text 非空且 ≤120 字
 *   - type 必须在枚举内
 *   - importance ∈ [0,1]（缺省按 0.5，越界夹回区间）
 *   - keys 非空且 ≤8 个
 * 不合格的直接丢弃，返回丢弃条数用于报告。
 */
function normalizeCandidates(arr) {
  const out = [];
  const seenText = new Set();
  const typeSet = typeEnum();
  let dropped = 0;

  for (const item of Array.isArray(arr) ? arr : []) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) { dropped++; continue; }

    const text = normText(item.text);
    if (!text || charLen(text) > MAX_TEXT_CHARS) { dropped++; continue; }

    const type = String(item.type ?? '').trim().toLowerCase();
    if (!typeSet.has(type)) { dropped++; continue; }

    // importance：没给就按中位数；给了但不是数字 → 丢弃；越界夹到 [0,1]
    let importance = 0.5;
    if (item.importance !== undefined && item.importance !== null && item.importance !== '') {
      const n = Number(item.importance);
      if (!Number.isFinite(n)) { dropped++; continue; }
      importance = Math.min(1, Math.max(0, n));
    }

    const keys = normList(item.keys, MAX_KEYS);
    if (!keys.length) { dropped++; continue; }

    const evidence = normList(item.evidence, MAX_EVIDENCE);

    // 同一批里重复的候选（模型常见抖动）只留第一条
    const dedupe = text.toLowerCase();
    if (seenText.has(dedupe)) { dropped++; continue; }
    seenText.add(dedupe);

    out.push({ text, type, importance, keys, evidence });
  }

  return { list: out, dropped };
}

/**
 * 内部版抽取：要区分「坏 JSON」和「模型确实认为没啥可记」，
 * 前者不能前进游标，后者可以。
 * @returns {{ok:boolean, candidates:Array, dropped:number, reason:string}}
 */
function extractCandidates(text) {
  const parsed = parseJsonLoose(text);
  if (parsed === null || parsed === undefined) {
    return { ok: false, candidates: [], dropped: 0, reason: '模型输出不是合法 JSON' };
  }
  let arr = null;
  if (Array.isArray(parsed)) arr = parsed;
  else if (parsed && typeof parsed === 'object') {
    if (Array.isArray(parsed.candidates)) arr = parsed.candidates;
    else if (Array.isArray(parsed.memories)) arr = parsed.memories;
  }
  if (arr === null) {
    return { ok: false, candidates: [], dropped: 0, reason: '模型 JSON 里缺少 candidates 数组' };
  }
  const { list, dropped } = normalizeCandidates(arr);
  return { ok: true, candidates: list, dropped, reason: '' };
}

/**
 * 解析模型输出为候选数组（严格校验，坏 JSON 返回 []）。
 * 对外主用这个；内部流程用 extractCandidates 以便区分失败类型。
 * @param {string} text
 * @returns {Array<{text:string,type:string,importance:number,keys:string[],evidence:string[]}>}
 */
export function parseCandidateArray(text) {
  return extractCandidates(text).candidates;
}

// ────────────────────────────────────────────────────────────────
// 文件工具（全部原子写 / 失败只 warn）
// ────────────────────────────────────────────────────────────────

/** 原子写：先写 .tmp 再 rename，避免进程被砍留下半个文件 */
async function writeFileAtomic(file, content) {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, content, 'utf8');
  await rename(tmp, file);
}

/** 追加若干行（audit 用；追加本身是单次写，失败下次不补也不影响记忆库正确性） */
async function appendLines(file, lines) {
  if (!Array.isArray(lines) || !lines.length) return;
  await mkdir(path.dirname(file), { recursive: true });
  await appendFile(file, lines.join('\n') + '\n', 'utf8');
}

/**
 * 读游标；文件缺失/坏 JSON 一律当空游标（从 archive 头开始）。
 *
 * 注意剥 BOM：Windows 记事本 / PowerShell 的 `Out-File` 默认可能写 UTF-8 BOM，
 * 手改过游标文件后 `JSON.parse('\uFEFF{...}')` 会直接抛，等于默默把游标清零重跑
 * （重复巩固同一批归档，浪费 token 还可能重复新增），所以必须先去掉 BOM。
 */
async function readCursor(file) {
  try {
    const raw = await readFile(file, 'utf8');
    const text = String(raw).replace(/^\uFEFF/, '');
    const j = JSON.parse(text);
    return j && typeof j === 'object' && !Array.isArray(j) ? j : {};
  } catch {
    return {};
  }
}

/**
 * 取某个用户的游标位置。
 *
 * 说明：规格只写了 `{file, line}`，但 archive 是**所有用户共用一个文件**，
 * 单用户游标必然会让另一个用户的轮次被跳过且永远补不回来。
 * 所以这里写成「顶层 file/line（兼容单用户读法）+ users 映射（按 uidHash 区分）」，
 * 两者同时维护，单用户场景读到的仍是规格里的 `{file, line}`。
 */
function cursorFrom(all, uid) {
  const users = all && all.users;
  if (users && typeof users === 'object' && !Array.isArray(users) && users[uid]) {
    return {
      file: users[uid].file ?? null,
      line: Math.max(0, Number(users[uid].line) || 0)
    };
  }
  if (users && typeof users === 'object') return { file: null, line: 0 }; // 多人文件里没有我 → 从头开始
  return {
    file: all?.file ?? null,
    line: Math.max(0, Number(all?.line) || 0)
  };
}

/** 写游标（顶层 + users 两份） */
async function writeCursor(file, all, uid, pos, nowISO) {
  const next = { ...(all && typeof all === 'object' ? all : {}) };
  const f = pos?.file ?? null;
  const line = Math.max(0, Number(pos?.line) || 0);
  next.file = f;
  next.line = line;
  next.updatedAt = nowISO;
  const users = (next.users && typeof next.users === 'object' && !Array.isArray(next.users))
    ? { ...next.users }
    : {};
  users[uid] = { file: f, line, updatedAt: nowISO };
  next.users = users;
  await writeFileAtomic(file, JSON.stringify(next, null, 2) + '\n');
}

// ────────────────────────────────────────────────────────────────
// 读归档、定位未处理轮次
// ────────────────────────────────────────────────────────────────

const ARCHIVE_RE = /^chat-\d{4}-\d{2}-\d{2}\.jsonl$/;

/**
 * 按游标读出该用户在 archive 里还没巩固的轮次。
 *
 * - 文件按名字排序（chat-YYYY-MM-DD 天然按时间序）；
 * - cursor.file 之前的文件整体跳过，cursor.file 从 cursor.line 行（0 基花费行数）之后读；
 * - 坏行 / 别人的行也计入「已消费」，否则一个坏行会永远卡住游标；
 * - evidence 用 `archive:<日期>#<行号>`，和规格 §2 的例子一致。
 *
 * @returns {{turns:Array, end:{file:string|null,line:number}, truncated:boolean}}
 */
async function readArchiveTurns({ archiveDir, userId, cursor, maxTurns }) {
  const turns = [];
  let end = { file: cursor.file ?? null, line: cursor.line ?? 0 };

  let files;
  try {
    files = await readdir(archiveDir);
  } catch {
    return { turns, end, truncated: false }; // 还没归档过，正常情况
  }
  files = files.filter((name) => ARCHIVE_RE.test(name)).sort();

  const startFile = cursor.file || '';
  for (const name of files) {
    if (startFile && name < startFile) continue; // 整个文件已经处理过
    let raw;
    try {
      raw = await readFile(path.join(archiveDir, name), 'utf8');
    } catch {
      continue; // 读不了就当没有，下次再试
    }
    const lines = raw.split(/\r?\n/);
    const fromRaw = (startFile && name === startFile) ? (Number(cursor.line) || 0) : 0;
    const from = Math.max(0, Math.min(fromRaw, lines.length)); // 文件被轮换过也别越界
    let consumed = from;

    for (let i = from; i < lines.length; i++) {
      const line = lines[i];
      const lineNo = i + 1; // 1 基行号，给 evidence 用
      if (!line.trim()) { consumed = lineNo; continue; }

      let rec = null;
      try {
        rec = JSON.parse(line);
      } catch {
        consumed = lineNo; // 坏行跳过，但算已消费，避免反复卡死
        continue;
      }
      if (!rec || typeof rec !== 'object') { consumed = lineNo; continue; }
      if (rec.userId !== userId) { consumed = lineNo; continue; }

      if (turns.length >= maxTurns) {
        // 到本轮处理上限：游标停在上一行，剩下的下次继续
        return { turns, end: { file: name, line: consumed }, truncated: true };
      }

      const day = name.replace(/^chat-/, '').replace(/\.jsonl$/, '');
      turns.push({
        file: name,
        line: lineNo,
        at: rec.at ?? '',
        question: rec.question ?? '',
        answer: rec.answer ?? '',
        evidence: `archive:${day}#${lineNo}`
      });
      consumed = lineNo;
    }
    end = { file: name, line: consumed };
  }

  return { turns, end, truncated: false };
}

// ────────────────────────────────────────────────────────────────
// 合并 / 审计 / 报告
// ────────────────────────────────────────────────────────────────

/**
 * 把一批候选逐条交给 engram.mergeCandidate 处理。
 * 阈值（≥0.82 合并、冲突降权）和字段维护都在 engram.js 里，这里只负责计数与审计。
 */
async function mergeInto(list, candidates, { nowISO, cfg }) {
  const out = { list, created: 0, merged: 0, reinforced: 0, skipped: 0, items: [] };

  for (const cand of candidates) {
    const beforeLen = out.list.length;
    let r = null;
    try {
      // 用 await 包一层：engram.js 无论同步还是异步实现都能兼容
      r = await mergeCandidate(out.list, cand, { nowISO, cfg });
    } catch (e) {
      out.items.push({ kind: 'error', id: null, cand, error: e?.message || String(e) });
      continue;
    }
    if (r && Array.isArray(r.list)) out.list = r.list;

    const action = String(r?.action ?? '').toLowerCase();
    let kind;
    if (CREATE_ACTIONS.has(action)) kind = 'created';
    else if (REINFORCE_ACTIONS.has(action)) kind = 'reinforced';
    else if (MERGE_ACTIONS.has(action)) kind = 'merged';
    else if (SKIP_ACTIONS.has(action)) kind = 'skipped';
    else kind = out.list.length > beforeLen ? 'created' : 'merged'; // 未知动作：按条数变化兜底

    if (kind === 'created') out.created++;
    else if (kind === 'reinforced') out.reinforced++;
    else if (kind === 'skipped') out.skipped++;
    else out.merged++;

    out.items.push({ kind, id: r?.id ?? null, action: action || kind, cand });
  }

  return out;
}

/** 一批候选处理完的审计行（一行一条，JSONL） */
function auditLinesFor(items, { nowISO, uid }) {
  const lines = [];
  for (const it of items) {
    lines.push(JSON.stringify({
      at: nowISO,
      op: 'consolidate',
      uid,
      action: it.action,
      id: it.id,
      type: it.cand?.type ?? null,
      importance: it.cand?.importance ?? null,
      text: it.cand?.text ?? null,
      evidence: Array.isArray(it.cand?.evidence) ? it.cand.evidence.slice(0, MAX_EVIDENCE) : [],
      error: it.error ?? undefined
    }));
  }
  return lines;
}

function reportDay(nowISO) {
  const s = String(nowISO ?? '');
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  try { return new Date(s || Date.now()).toISOString().slice(0, 10); } catch { return new Date().toISOString().slice(0, 10); }
}

/** 写 markdown 报告（同名文件覆盖，原子写） */
async function writeReport({ memDir, uid, nowISO, cursor, ctx, list, maintainStats, truncated }) {
  const day = reportDay(nowISO);
  const file = path.join(memDir, `consolidate-report-${day}.md`);

  const byStatus = {};
  for (const e of list) {
    const s = e?.status || 'active';
    byStatus[s] = (byStatus[s] || 0) + 1;
  }

  const lines = [];
  lines.push(`# 记忆巩固报告 · ${day}`);
  lines.push('');
  lines.push(`- 生成时间：${nowISO}`);
  lines.push(`- 用户哈希：${uid}`);
  lines.push(`- 本次处理轮次：${ctx.processedTurns}（分 ${ctx.batches} 批调用模型）`);
  lines.push(`- 新增：${ctx.created}　强化：${ctx.reinforced}　合并/冲突替代：${ctx.merged}　遗忘：${ctx.forgotten}`);
  lines.push(`- 候选校验丢弃：${ctx.dropped}`);
  if (ctx.skipped) lines.push(`- 候选无操作（engram 判定无需变更）：${ctx.skipped}`);
  lines.push(`- 游标：${cursor?.file ?? '（无）'}#${cursor?.line ?? 0}${truncated ? '（本轮达到条数上限，剩余下次继续）' : ''}`);
  lines.push('');

  lines.push('## 记忆库现状');
  lines.push('');
  lines.push(`- 总数：${list.length}`);
  lines.push(`- active：${byStatus.active || 0}`);
  lines.push(`- dormant：${byStatus.dormant || 0}`);
  lines.push(`- forgotten：${byStatus.forgotten || 0}`);
  if (maintainStats && typeof maintainStats === 'object') {
    const parts = [];
    for (const k of ['total', 'active', 'dormant', 'forgotten']) {
      if (Number.isFinite(Number(maintainStats[k]))) parts.push(`${k}=${maintainStats[k]}`);
    }
    if (parts.length) lines.push(`- 维护统计：${parts.join('，')}`);
  }
  lines.push('');

  const section = (title, items, render) => {
    lines.push(`## ${title}`);
    lines.push('');
    if (!items.length) lines.push('（无）');
    else for (const it of items) lines.push(render(it));
    lines.push('');
  };

  section('新增记忆', ctx.createdItems, (it) =>
    `- \`${it.id ?? '?'}\` [${it.cand?.type ?? '?'}] ${it.cand?.text ?? ''}`);
  section('强化 / 合并', ctx.mergedItems, (it) =>
    `- \`${it.id ?? '?'}\`（${it.action}）${it.cand?.text ?? ''}`);
  if (ctx.forgetItems.length) {
    section('遗忘（只置状态，未物理删除）', ctx.forgetItems, (it) =>
      `- \`${it.id ?? '?'}\` [${it.type ?? '?'}] ${it.text ?? ''}`);
  }

  lines.push('## 本次问题');
  lines.push('');
  if (!ctx.errors.length) lines.push('（无）');
  else for (const e of ctx.errors) lines.push(`- ${e}`);
  lines.push('');

  await writeFileAtomic(file, lines.join('\n'));
  return file;
}

// ────────────────────────────────────────────────────────────────
// 主流程
// ────────────────────────────────────────────────────────────────

/**
 * 跑一次离线巩固。
 *
 * @param {object} opts
 * @param {string} opts.userId       微信用户 id（原始 id，内部再哈希）
 * @param {object} [opts.cfg]        配置（memory* 项，缺省用默认值）
 * @param {string} [opts.dataDir]    数据根目录，默认 <repo>/data
 * @param {Function} opts.chatComplete 模型调用（**必须注入**，签名同 chat.js：
 *        `({model, temperature, messages}) => {ok, text, error?, ms?}`）
 * @param {string} [opts.nowISO]     当前时间（测试可注入固定值）
 * @param {Function} [opts.log]      日志函数（默认 console.warn）
 * @returns {Promise<{processedTurns:number, created:number, merged:number,
 *                    reinforced:number, forgotten:number, reportPath:string|null}>}
 */
export async function runConsolidation({ userId, cfg, dataDir, chatComplete, nowISO, log }) {
  const result = {
    processedTurns: 0,
    created: 0,
    merged: 0,
    reinforced: 0,
    forgotten: 0,
    reportPath: null
  };

  const c = (cfg && typeof cfg === 'object') ? cfg : {};
  const now = (typeof nowISO === 'string' && nowISO) ? nowISO : new Date().toISOString();
  const say = (msg) => {
    if (typeof log === 'function') { try { log(String(msg)); } catch { /* 日志本身不能炸 */ } }
  };
  const warn = (msg) => {
    if (typeof log === 'function') { try { log('WARN ' + msg); } catch { /* 同上 */ } }
    else console.warn('[consolidate] ' + msg);
  };

  // 失败绝不抛：整段兜住，只返回部分结果
  try {
    const uid = uidHash(userId);
    const root = path.resolve(String(dataDir ?? DEFAULT_DATA_DIR));
    const archiveDir = path.join(root, 'archive');
    const memDir = path.join(root, 'memory');
    const storeFile = path.join(memDir, 'engrams', `${uid}.jsonl`);
    const cursorFile = path.join(memDir, 'consolidate-cursor.json');
    const auditFile = path.join(memDir, 'audit.jsonl');

    if (!userId) {
      warn('缺少 userId，跳过巩固');
      return result;
    }
    if (typeof chatComplete !== 'function') {
      warn('缺少 chatComplete（必须由调用方注入），跳过巩固');
      return result;
    }

    await mkdir(memDir, { recursive: true }).catch(() => {});

    const batchSize = Math.max(1, Number(c.memoryConsolidateEveryTurns ?? DEFAULT_BATCH) || DEFAULT_BATCH);
    const model = c.memoryExtractModel ?? DEFAULT_MODEL;
    const maxTurns = Math.max(1, Number(c.memoryConsolidateMaxTurns ?? DEFAULT_MAX_TURNS_PER_RUN) || DEFAULT_MAX_TURNS_PER_RUN);

    const cursorAll = await readCursor(cursorFile);
    const cursor0 = cursorFrom(cursorAll, uid);

    // 1) 定位未处理轮次
    const { turns, end, truncated } = await readArchiveTurns({
      archiveDir, userId, cursor: cursor0, maxTurns
    });

    // 2) 读现有记忆库（坏了就当空库，不让整个巩固挂掉）
    let list = [];
    try {
      // 同步/异步实现都兼容
      const loaded = await loadStore(storeFile);
      list = Array.isArray(loaded) ? loaded : [];
    } catch (e) {
      warn(`读取记忆库失败，按空库处理：${e?.message || e}`);
    }

    // 累计上下文（报告 + 计数用）
    const ctx = {
      processedTurns: 0,
      batches: 0,
      created: 0,
      merged: 0,
      reinforced: 0,
      dropped: 0,
      skipped: 0,
      errors: [],
      createdItems: [],
      mergedItems: [],
      forgetItems: []
    };
    let cursorNow = { file: cursor0.file, line: cursor0.line };

    /** 落盘：记忆库 + 游标（每成功一批都写，失败也不丢已完成部分） */
    const persistState = async () => {
      try {
        await mkdir(path.dirname(storeFile), { recursive: true });
        // 同步/异步实现都兼容（engram.saveStore 是原子写）
        await saveStore(storeFile, list);
      } catch (e) {
        warn(`保存记忆库失败：${e?.message || e}`);
      }
      try {
        await writeCursor(cursorFile, cursorAll, uid, cursorNow, now);
      } catch (e) {
        warn(`保存游标失败：${e?.message || e}`);
      }
    };

    // 3) 按批抽取
    for (let i = 0; i < turns.length; i += batchSize) {
      const batch = turns.slice(i, i + batchSize);
      const { system, user } = buildExtractionPrompt(batch);
      let res;
      try {
        res = await chatComplete({
          model,
          temperature: 0.1,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user }
          ]
        });
      } catch (e) {
        ctx.errors.push(`模型调用异常：${e?.message || e}`);
        break; // 本批不算，游标停在上一批末尾
      }

      // 模型返回兼容 string / {ok,text} / {ok:false,error}
      if (res && typeof res === 'object' && res.ok === false) {
        ctx.errors.push(`模型返回失败：${res.error || res.code || '未知错误'}`);
        break;
      }
      const text = typeof res === 'string'
        ? res
        : String(res?.text ?? res?.content ?? '');
      if (!text.trim()) {
        ctx.errors.push('模型返回空内容');
        break;
      }

      const ex = extractCandidates(text);
      if (!ex.ok) {
        ctx.errors.push(`${ex.reason}（本批不前进游标，下次重试）`);
        break;
      }
      ctx.dropped += ex.dropped;

      // 4) 合并 + 强化（阈值逻辑在 engram.js）
      const merged = await mergeInto(list, ex.candidates, { nowISO: now, cfg: c });
      list = merged.list;
      ctx.created += merged.created;
      ctx.merged += merged.merged;
      ctx.reinforced += merged.reinforced;
      ctx.skipped += merged.skipped;
      ctx.batches++;
      for (const it of merged.items) {
        if (it.kind === 'created') ctx.createdItems.push(it);
        else if (it.kind === 'merged' || it.kind === 'reinforced') ctx.mergedItems.push(it);
        else if (it.kind === 'error') ctx.errors.push(`候选合并失败：${it.error || '未知'}`);
      }

      // 5) 本批成功 → 游标前进到这批最后一条，然后落盘 + 审计
      const last = batch[batch.length - 1];
      cursorNow = { file: last.file, line: last.line };
      ctx.processedTurns += batch.length;
      await persistState();
      try {
        await appendLines(auditFile, auditLinesFor(merged.items, { nowISO: now, uid }));
      } catch (e) {
        warn(`写 audit 失败：${e?.message || e}`);
      }
    }

    // 全部轮次处理完且没被上限截断 → 游标推到扫描末尾，
    // 把「别人的行 / 坏行 / 空行」也消费掉，避免下次反复扫同一段。
    if (!ctx.errors.length && !truncated) {
      cursorNow = end;
      await persistState();
    }

    // 6) 全量维护：衰减 + 状态迁移（即使模型失败也照做，衰减是按时间走的）
    let maintainStats = null;
    if (list.length) {
      try {
        const m = await maintain(list, { nowISO: now, cfg: c });
        if (m && Array.isArray(m.list)) list = m.list;
        maintainStats = m?.stats ?? null;
        const forgottenList = Array.isArray(m?.forgotten) ? m.forgotten : [];
        result.forgotten = forgottenList.length;
        for (const f of forgottenList) {
          ctx.forgetItems.push({ id: f?.id ?? null, type: f?.type ?? null, text: f?.text ?? null });
          try {
            await appendLines(auditFile, [JSON.stringify({
              at: now, op: 'forget', uid, id: f?.id ?? null,
              type: f?.type ?? null, text: f?.text ?? null
            })]);
          } catch { /* audit 失败不影响主流程 */ }
        }
      } catch (e) {
        warn(`维护失败：${e?.message || e}`);
        ctx.errors.push(`维护失败：${e?.message || e}`);
      }
    }

    // 7) 最终落盘 + 报告
    await persistState();
    try {
      result.reportPath = await writeReport({
        memDir, uid, nowISO: now, cursor: cursorNow, ctx, list, maintainStats, truncated
      });
    } catch (e) {
      warn(`写报告失败：${e?.message || e}`);
    }

    result.processedTurns = ctx.processedTurns;
    result.created = ctx.created;
    result.merged = ctx.merged;
    result.reinforced = ctx.reinforced;

    say(
      `巩固完成：处理 ${ctx.processedTurns} 轮，新增 ${ctx.created}，` +
      `强化 ${ctx.reinforced}，合并 ${ctx.merged}，遗忘 ${result.forgotten}` +
      (ctx.errors.length ? `，异常 ${ctx.errors.length} 条` : '')
    );
    return result;
  } catch (e) {
    // 兜底：巩固是后台任务，任何异常都不能冒到聊天主流程
    warn(`巩固流程异常：${e?.message || e}`);
    return result;
  }
}
