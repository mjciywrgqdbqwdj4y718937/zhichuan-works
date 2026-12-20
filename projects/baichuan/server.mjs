#!/usr/bin/env node
/**
 * 百川动态管理 · 本地演示服务
 * ------------------------------------------------------------
 * 零第三方依赖（只用 Node 内置模块），提供：
 *   - 静态站点（index.html）
 *   - 真实 JSON API（overview / accounts / replies / radar / reports / leads / events / stream / exports）
 *   - data/ 持久化（JSON 文件 + events.jsonl + reports/*.md）
 *   - 后台模拟器：定时产生「新私信 -> 自动回复」事件，全部落盘
 *
 * 重要边界：本服务不连接任何真实社媒平台，所有账号与事件均为
 * 「演示种子 + 实时模拟事件」。详见 README.md。
 *
 * 启动：node server.mjs [--port 8796] [--host 0.0.0.0] [--reset]
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = __dirname;
const INDEX_FILE = path.join(ROOT, "index.html");

const VERSION = "1.0.0";
const DEMO = true;
const TZ = process.env.DEMO_TZ || "Asia/Shanghai";

/* ============================================================
 * 一、通用工具
 * ============================================================ */

const dateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
});
const dateTimeFmt = new Intl.DateTimeFormat("zh-CN", {
  timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
});

function dateKey(d = new Date()) {
  return dateFmt.format(d); // YYYY-MM-DD
}
function addDays(key, delta) {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  t.setUTCDate(t.getUTCDate() + delta);
  return t.toISOString().slice(0, 10);
}
function nowIso() { return new Date().toISOString(); }
function fmtInt(n) { return Math.round(Number(n) || 0).toLocaleString("en-US"); }
function round(n, digits = 0) {
  const p = 10 ** digits;
  return Math.round((Number(n) + Number.EPSILON) * p) / p;
}
function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
function formatDateTime(iso) {
  try { return dateTimeFmt.format(new Date(iso)); } catch { return String(iso); }
}
function sanitizeText(v, max = 200) {
  return String(v == null ? "" : v)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}
function sanitizeHandle(v) {
  let s = sanitizeText(v, 48).replace(/\s+/g, "");
  s = s.replace(/[<>|"'`\\]/g, "");
  if (!s) return "";
  if (!s.startsWith("@")) s = "@" + s;
  return s.slice(0, 31);
}
function maskEmail(email) {
  const s = String(email || "");
  const at = s.indexOf("@");
  if (at <= 0) return "***";
  const name = s.slice(0, at);
  return (name.length <= 2 ? name[0] : name.slice(0, 2)) + "***" + s.slice(at);
}
function isEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim());
}
function buildQuery(url) {
  const out = {};
  for (const [k, v] of url.searchParams.entries()) out[k] = v;
  return out;
}

class ApiError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

/* ============================================================
 * 二、配置（端口 / 数据目录 / 可选 CLI 参数）
 * ============================================================ */

const argv = process.argv.slice(2);
function argValue(flag, fallback) {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : fallback;
}
const PORT = Number(argValue("--port", process.env.PORT || 8796));
const HOST = argValue("--host", process.env.HOST || "0.0.0.0");
const DATA_DIR = process.env.BAICHUAN_DATA_DIR
  ? path.resolve(process.env.BAICHUAN_DATA_DIR)
  : path.join(ROOT, "data");
const REPORTS_DIR = path.join(DATA_DIR, "reports");
const EVENTS_FILE = path.join(DATA_DIR, "events.jsonl");
const FILES = {
  accounts: "accounts.json",
  conversations: "conversations.json",
  radar: "radar.json",
  metrics: "metrics.json",
  reports: "reports.json",
  leads: "leads.json",
};

const PLATFORMS = ["抖音矩阵", "视频号", "小红书", "公众号", "私域社群"];
const PLANS = ["起步版", "专业版", "团队版"];
const TICK_MS = 3000;

/* ============================================================
 * 三、演示种子内容
 * ============================================================ */

/** 问答对：模拟私信的问题与自动回复话术。第 0 条用于新接入账号的第一位访客。 */
const QA = [
  { q: "刚看到你的新号，先关注了。平时都发什么？", a: "谢谢关注～ 这里主要更日常和幕后，每周四晚八点见。" },
  { q: "那发我看看呀", a: "稍等，我翻一下相册，找到就发你。" },
  { q: "这期用的什么滤镜？", a: "用的暖调胶片，参数我整理在置顶评论里，直接抄。" },
  { q: "链接能发我一下吗？", a: "可以，我放在主页置顶了，点进去就能看到。" },
  { q: "周末还营业吗？", a: "周末正常营业，下午两点到晚上九点，来之前不用预约。" },
  { q: "求一份完整清单", a: "清单我整理好了，稍后发你一份，照着买不会踩坑。" },
  { q: "可以合作吗，怎么收费？", a: "可以合作。报价和档期我发你，方便留个邮箱吗？" },
  { q: "下次更新是什么时候？", a: "周四晚上八点更新，这期拍的是旧物改造。" },
  { q: "视频里那家店叫什么？", a: "叫巷口咖啡，地址在视频简介里，报我名字有折扣。" },
  { q: "新手入门要先买什么？", a: "先买机身和一支定焦，别的都能后补，别一次买齐。" },
  { q: "还有库存吗？", a: "还有少量库存，我让仓库帮你留一份，今天下单能发。" },
];

/** 37 个种子账号：名称、平台、人设。前三个与首屏「账号泳道」/日报风险文案对应。 */
const SEED_ACCOUNTS = [
  ["山野食记", "抖音矩阵", "温和克制"],
  ["周三不加班", "视频号", "理性松弛"],
  ["旧书店的猫", "小红书", "文艺慢热"],
  ["林间有雾", "小红书", "温柔细腻"],
  ["阿豆不加冰", "抖音矩阵", "直率专业"],
  ["夜里三点睡", "视频号", "克制叙事"],
  ["山野食记·厨房", "抖音矩阵", "温和克制"],
  ["周三不加班·职场", "公众号", "理性松弛"],
  ["旧书店的猫·夜读", "公众号", "文艺慢热"],
  ["林间有雾·手作", "小红书", "温柔细腻"],
  ["城市夜骑指南", "抖音矩阵", "清爽直给"],
  ["一人食研究所", "小红书", "温柔细腻"],
  ["通勤穿搭笔记", "小红书", "干练克制"],
  ["老相机修理铺", "视频号", "慢条斯理"],
  ["周末去露营", "抖音矩阵", "松弛自然"],
  ["巷口咖啡", "私域社群", "亲切克制"],
  ["阳台种菜记", "小红书", "耐心细致"],
  ["猫狗观察员", "抖音矩阵", "活泼克制"],
  ["旧物改造局", "视频号", "务实直给"],
  ["小城慢生活", "公众号", "温和克制"],
  ["深夜食堂地图", "小红书", "烟火气"],
  ["胶片摄影志", "公众号", "文艺慢热"],
  ["职场充电站", "公众号", "理性松弛"],
  ["山野食记·探店", "小红书", "温和克制"],
  ["周三不加班·副业", "视频号", "理性松弛"],
  ["旧书店的猫·书单", "公众号", "文艺慢热"],
  ["林间有雾·旅行", "小红书", "温柔细腻"],
  ["阿豆不加冰·评测", "抖音矩阵", "直率专业"],
  ["夜里三点睡·分镜", "视频号", "克制叙事"],
  ["城市夜骑指南·装备", "抖音矩阵", "清爽直给"],
  ["一人食研究所·便当", "小红书", "温柔细腻"],
  ["通勤穿搭笔记·男装", "小红书", "干练克制"],
  ["老相机修理铺·冲扫", "私域社群", "慢条斯理"],
  ["周末去露营·营地", "私域社群", "松弛自然"],
  ["巷口咖啡·豆单", "私域社群", "亲切克制"],
  ["阳台种菜记·四季", "小红书", "耐心细致"],
  ["猫狗观察员·领养", "视频号", "活泼克制"],
];

const SEED_RADAR = [
  { rank: 1, topic: "城市夜骑", heat: 92, baseHeat: 92, changePct: 312, direction: "up", advice: "21:00 后起量，明日主推后移一小时" },
  { rank: 2, topic: "旧物改造", heat: 74, baseHeat: 74, changePct: 188, direction: "up", advice: "改造前后对比封面点击更高" },
  { rank: 3, topic: "一人食", heat: 58, baseHeat: 58, changePct: 96, direction: "up", advice: "工作日晚间 19:00 前后发布更稳" },
  { rank: 4, topic: "通勤穿搭", heat: 36, baseHeat: 36, changePct: 0, direction: "flat", advice: "热度持平，维持常规排期" },
  { rank: 5, topic: "老相机测评", heat: 21, baseHeat: 21, changePct: 12, direction: "down", advice: "热度回落，建议减少同类排期" },
];

/** 把 total 按确定性权重拆成 count 个整数，保证总和精确。 */
function distribute(total, count) {
  if (count <= 0) return [];
  const weights = Array.from({ length: count }, (_, i) => 5 + ((i * 7 + 3) % 9));
  const sum = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => (total * w) / sum);
  const floors = raw.map((v) => Math.floor(v));
  let rem = total - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; k < rem; k++) floors[order[k % order.length].i] += 1;
  return floors;
}

/* ============================================================
 * 四、种子构造
 * ============================================================ */

function buildSeedAccounts(nowStr) {
  const extraGains = distribute(718, 36); // 1124 + 718 = 1842，主号贡献 61%
  const baseFollowers = [124000, 58000, 81000];
  return SEED_ACCOUNTS.map(([name, platform, persona], i) => {
    const quotaWarn = i === 2;
    return {
      id: `acc_${String(i + 1).padStart(2, "0")}`,
      handle: "@" + name,
      name,
      role: i === 0 ? "主号" : `矩阵 ${String(i + 1).padStart(2, "0")}`,
      platform,
      persona,
      status: "online",
      quotaPct: quotaWarn ? 82 : 12 + ((i * 13 + 7) % 62),
      quotaWarn,
      followers: baseFollowers[i] != null ? baseFollowers[i] : 24000 + ((i * 37 + 11) % 80) * 1000,
      followersGainToday: i === 0 ? 1124 : extraGains[i - 1] || 0,
      source: "seed",
      plan: i === 0 ? "团队版" : "专业版",
      seeded: true,
      createdAt: nowStr,
      lastActiveAt: nowStr,
    };
  });
}

function buildSeedConversations(nowMs) {
  const iso = (sec) => new Date(nowMs + sec * 1000).toISOString();
  let n = 0;
  const mk = (from, text, sec, extra = {}) => ({
    id: `msg_seed_${String(++n).padStart(2, "0")}`,
    from, text, at: iso(sec), ...extra,
  });
  const items = [
    {
      id: "conv_01",
      accountId: "acc_01",
      peer: { name: "林间有雾", verified: true },
      auto: true,
      unread: 0,
      createdAt: iso(-300),
      messages: [
        mk("sys", "会话已按规则接管 · 人设：温和克制", -300),
        mk("them", "那条视频里的猫是布偶吗？", -260, { answered: true }),
        mk("me", "是布偶，蓝双色，两岁半。眼线偏深的那只。", -256.8, { auto: true, responseMs: 3200 }),
        mk("them", "你居然记得这么细", -120, { answered: true }),
        mk("me", "看过的都记着。想看它小时候的样子吗，我翻一下相册。", -116.8, { auto: true, responseMs: 3200 }),
      ],
    },
    {
      id: "conv_02",
      accountId: "acc_01",
      peer: { name: "阿豆不加冰", verified: false },
      auto: true,
      unread: 0,
      createdAt: iso(-260),
      messages: [
        mk("sys", "会话已按规则接管 · 人设：温和克制", -260),
        mk("them", "合作报价发我一份", -190, { answered: true }),
        mk("me", "收到，我把报价单和档期一起发你，稍等。", -186.9, { auto: true, responseMs: 3100 }),
      ],
    },
    {
      id: "conv_03",
      accountId: "acc_02",
      peer: { name: "夜里三点睡", verified: false },
      auto: true,
      unread: 0,
      createdAt: iso(-360),
      messages: [
        mk("sys", "会话已按规则接管 · 人设：理性松弛", -360),
        mk("them", "第三期的分镜有吗", -280, { answered: true }),
        mk("me", "有，第三期分镜昨晚定稿，我发你确认。", -276.9, { auto: true, responseMs: 3100 }),
      ],
    },
    {
      id: "conv_04",
      accountId: "acc_02",
      peer: { name: "旧书店的猫", verified: false },
      auto: true,
      unread: 0,
      createdAt: iso(-440),
      messages: [
        mk("sys", "会话已按规则接管 · 人设：理性松弛", -440),
        mk("them", "明天几点发比较好", -360, { answered: true }),
        mk("me", "按最近的数据，明晚 21:00 后起量更稳。", -356.9, { auto: true, responseMs: 3100 }),
      ],
    },
  ];
  for (const c of items) c.lastAt = c.messages[c.messages.length - 1].at;
  return items;
}

function buildSeedDaily(today) {
  const shape = [
    { offset: -6, replies: 742, auto: 690, human: 52, gain: 980, avgMs: 5300, posts: 5, avgViews: 31000, highlight: "" },
    { offset: -5, replies: 861, auto: 800, human: 61, gain: 1120, avgMs: 4900, posts: 5, avgViews: 33000, highlight: "" },
    { offset: -4, replies: 934, auto: 870, human: 64, gain: 1260, avgMs: 4800, posts: 6, avgViews: 35000, highlight: "" },
    { offset: -3, replies: 1010, auto: 942, human: 68, gain: 1390, avgMs: 4700, posts: 5, avgViews: 37000, highlight: "" },
    { offset: -2, replies: 1096, auto: 1020, human: 76, gain: 1510, avgMs: 4500, posts: 6, avgViews: 39000, highlight: "" },
    { offset: -1, replies: 1084, auto: 1002, human: 82, gain: 1650, avgMs: 4600, posts: 5, avgViews: 36000, highlight: "" },
    { offset: 0, replies: 1284, auto: 1199, human: 85, gain: 1842, avgMs: 3200, posts: 6, avgViews: 42000, highlight: "第 3 条在 21:40 后二次起量" },
  ];
  return shape.map((s) => ({
    date: addDays(today, s.offset),
    replies: s.replies,
    auto: s.auto,
    human: s.human,
    followersGain: s.gain,
    firstResponseMsSum: s.replies * s.avgMs,
    firstResponseCount: s.replies,
    posts: s.posts,
    avgViews: s.avgViews,
    highlight: s.highlight,
    seeded: s.offset === 0,
  }));
}

function buildSeedState() {
  const nowMs = Date.now();
  const nowStr = new Date(nowMs).toISOString();
  const today = dateKey(new Date(nowMs));
  const syncSamples = [0.40, 0.42, 0.39, 0.44, 0.41, 0.38, 0.43, 0.42, 0.40, 0.45, 0.41, 0.39, 0.44, 0.43, 0.40, 0.42, 0.46, 0.41, 0.38, 0.44];
  return {
    accounts: buildSeedAccounts(nowStr),
    conversations: buildSeedConversations(nowMs),
    radar: { scanned: 12400, items: SEED_RADAR.map((r) => ({ ...r })), updatedAt: nowStr },
    metrics: {
      version: 1,
      demo: true,
      tz: TZ,
      seededAt: nowStr,
      updatedAt: nowStr,
      stream: { running: true, tickMs: TICK_MS, startedAt: nowStr, lastTickAt: null, pausedAt: null, resumedAt: null },
      stats: {
        totalReplies: 128600,
        link: { success: 4999, total: 5000 },
        syncSamples,
      },
      daily: buildSeedDaily(today),
      counters: { account: 37, conversation: 4, message: 0, event: 0, lead: 0, report: 0, tick: 0, inbound: 1, demo: 0 },
    },
    reports: [],
    leads: [],
    lastEvent: null,
  };
}

/* ============================================================
 * 五、持久化
 * ============================================================ */

let db = null;

function ensureDir(p) { fs.mkdirSync(p, { recursive: true }); }

function writeJson(fileName, value) {
  ensureDir(DATA_DIR);
  const target = path.join(DATA_DIR, fileName);
  const tmp = target + "." + process.pid + "." + crypto.randomBytes(4).toString("hex") + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n", "utf8");
  fs.renameSync(tmp, target);
}

function readJson(fileName) {
  try {
    const txt = fs.readFileSync(path.join(DATA_DIR, fileName), "utf8");
    return JSON.parse(txt);
  } catch {
    return null;
  }
}

function writeAll() {
  if (!db) return;
  const now = nowIso();
  writeJson(FILES.accounts, { version: 1, updatedAt: now, items: db.accounts });
  writeJson(FILES.conversations, { version: 1, updatedAt: now, items: db.conversations });
  writeJson(FILES.radar, { version: 1, updatedAt: db.radar.updatedAt || now, scanned: db.radar.scanned, items: db.radar.items });
  db.metrics.updatedAt = now;
  writeJson(FILES.metrics, db.metrics);
  writeJson(FILES.reports, { version: 1, updatedAt: now, items: db.reports });
  writeJson(FILES.leads, { version: 1, updatedAt: now, items: db.leads });
}

/** saveAll 是 writeAll 的语义别名：每次状态变更后把六份 JSON 原子落盘。 */
function saveAll() { writeAll(); }

function readEvents(limit = 50) {
  try {
    if (!fs.existsSync(EVENTS_FILE)) return [];
    const lines = fs.readFileSync(EVENTS_FILE, "utf8").split(/\r?\n/).filter(Boolean);
    const n = clamp(Number(limit) || 50, 1, 500);
    return lines.slice(-n).map((line) => {
      try { return JSON.parse(line); } catch { return null; }
    }).filter(Boolean);
  } catch {
    return [];
  }
}

function readLastEvent() {
  const items = readEvents(1);
  return items.length ? items[0] : null;
}

function trimConversation(c) {
  while (c.messages.length > 80) {
    const first = c.messages[0];
    if (first.from === "them" && first.answered === false) break;
    c.messages.shift();
  }
}

function appendEvent(type, actor, data, summary) {
  const ev = {
    seq: ++db.metrics.counters.event,
    at: nowIso(),
    type,
    actor,
    summary: sanitizeText(summary, 220),
    data: data || {},
  };
  ensureDir(DATA_DIR);
  fs.appendFileSync(EVENTS_FILE, JSON.stringify(ev) + "\n", "utf8");
  db.lastEvent = ev;
  return ev;
}

/* ============================================================
 * 六、领域逻辑
 * ============================================================ */

function getTodayRecord() {
  const key = dateKey();
  const arr = db.metrics.daily;
  let last = arr[arr.length - 1];
  if (!last || last.date !== key) {
    const fresh = {
      date: key, replies: 0, auto: 0, human: 0, followersGain: 0,
      firstResponseMsSum: 0, firstResponseCount: 0, posts: 0, avgViews: 0,
      highlight: "", seeded: false,
    };
    arr.push(fresh);
    while (arr.length > 7) arr.shift();
    for (const a of db.accounts) a.followersGainToday = 0;
    appendEvent("day.rollover", "system", { date: key }, `新的一天开始：${key}，当日计数已归零`);
    saveAll();
    last = arr[arr.length - 1];
  }
  return last;
}

function prevRecord() {
  const arr = db.metrics.daily;
  const t = arr[arr.length - 1];
  const prev = arr[arr.length - 2];
  return t && prev && prev.date < t.date ? prev : null;
}

function warnAccounts() {
  return db.accounts.filter((a) => a.status === "online" && a.quotaPct >= 80);
}

function pendingStats() {
  let pending = 0;
  let missed = 0;
  let unread = 0;
  const now = Date.now();
  for (const c of db.conversations) {
    unread += c.unread || 0;
    for (const m of c.messages) {
      if (m.from === "them" && m.answered === false) {
        pending++;
        if (now - Date.parse(m.at) > 60000) missed++;
      }
    }
  }
  return { pending, missed, unread };
}

function sortedRadar() {
  const items = (db.radar.items || []).slice().sort((a, b) => b.heat - a.heat);
  return items.map((it, i) => ({
    rank: i + 1,
    topic: it.topic,
    heat: Math.round(it.heat),
    baseHeat: it.baseHeat,
    changePct: Math.round(it.changePct),
    direction: it.direction,
    advice: it.advice || "",
    label: it.direction === "up" ? `升温 +${Math.round(it.changePct)}%` : it.direction === "down" ? "回落" : "持平",
  }));
}

function buildRadarView() {
  return {
    ok: true,
    scanned: db.radar.scanned,
    updatedAt: db.radar.updatedAt || nowIso(),
    items: sortedRadar(),
  };
}

function latestReport() {
  return db.reports && db.reports.length ? db.reports[0] : null;
}

function publicAccount(a) {
  return {
    id: a.id, handle: a.handle, name: a.name, role: a.role, platform: a.platform,
    persona: a.persona, status: a.status, quotaPct: Math.round(a.quotaPct),
    followers: a.followers, followersGainToday: a.followersGainToday || 0,
    source: a.source || "seed", plan: a.plan || "", seeded: !!a.seeded,
    createdAt: a.createdAt, lastActiveAt: a.lastActiveAt,
  };
}

function buildAccountsView() {
  const online = db.accounts.filter((a) => a.status === "online").length;
  return {
    ok: true,
    total: db.accounts.length,
    online,
    warned: warnAccounts().length,
    items: db.accounts.map(publicAccount),
  };
}

function buildOverview() {
  const t = getTodayRecord();
  const prev = prevRecord();
  const stream = db.metrics.stream;
  const running = !!stream.running;
  const online = db.accounts.filter((a) => a.status === "online").length;
  const pending = pendingStats();
  const avgFirstMs = t.firstResponseCount > 0 ? t.firstResponseMsSum / t.firstResponseCount : null;
  const prevAvgMs = prev && prev.firstResponseCount > 0 ? prev.firstResponseMsSum / prev.firstResponseCount : null;
  const autoRate = t.replies > 0 ? (t.auto / t.replies) * 100 : 0;
  const link = db.metrics.stats.link;
  const linkRate = link.total > 0 ? (link.success / link.total) * 100 : 100;
  const samples = db.metrics.stats.syncSamples || [];
  const syncMs = samples.length ? samples.reduce((a, b) => a + b, 0) / samples.length : 0.42;
  const repliesPct = prev && prev.replies > 0 ? ((t.replies - prev.replies) / prev.replies) * 100 : 0;
  const firstDeltaMs = avgFirstMs != null && prevAvgMs != null ? avgFirstMs - prevAvgMs : null;
  const latest = latestReport();
  const swimlane = db.accounts.filter((a) => a.status === "online").slice(0, 3).map((a) => {
    const warn = !running || a.quotaPct >= 80;
    return {
      id: a.id, handle: a.handle, role: a.role,
      quotaPct: Math.round(a.quotaPct),
      warn,
      statusText: !running ? "已停流" : a.quotaPct >= 80 ? `限额 ${Math.round(a.quotaPct)}%` : "运行中",
    };
  });
  return {
    ok: true,
    demo: DEMO,
    serverTime: nowIso(),
    stream: { ...stream },
    accounts: { total: db.accounts.length, online, warned: warnAccounts().length },
    today: {
      date: t.date,
      replies: t.replies,
      auto: t.auto,
      human: t.human,
      autoRate: round(autoRate, 1),
      followersGain: t.followersGain,
      pending: pending.pending,
      missed: pending.missed,
      unread: pending.unread,
    },
    totals: { replies: db.metrics.stats.totalReplies },
    kpis: {
      onlineAccounts: online,
      totalReplies: db.metrics.stats.totalReplies,
      avgFirstResponseSec: avgFirstMs != null ? round(avgFirstMs / 1000, 1) : null,
      linkStability: round(linkRate, 2),
      autoRate: round(autoRate, 1),
      syncMs: round(syncMs, 2),
      leadsCount: db.leads.length,
      pending: pending.pending,
      missed: pending.missed,
    },
    compare: {
      repliesPct: round(repliesPct, 1),
      prevReplies: prev ? prev.replies : null,
      firstResponseDeltaSec: firstDeltaMs != null ? round(firstDeltaMs / 1000, 1) : null,
      prevAvgFirstResponseSec: prevAvgMs != null ? round(prevAvgMs / 1000, 1) : null,
    },
    series: db.metrics.daily.map((d) => ({
      date: d.date.slice(5),
      fullDate: d.date,
      replies: d.replies,
      isToday: d.date === t.date,
    })),
    swimlane,
    latestReport: latest ? {
      id: latest.id, date: latest.date, title: latest.title, generatedAt: latest.generatedAt, kpis: latest.kpis,
    } : null,
    lastEvent: db.lastEvent ? {
      seq: db.lastEvent.seq, at: db.lastEvent.at, type: db.lastEvent.type, actor: db.lastEvent.actor, summary: db.lastEvent.summary,
    } : null,
    leads: { count: db.leads.length },
    radar: { scanned: db.radar.scanned, updatedAt: db.radar.updatedAt, top: sortedRadar()[0] || null },
  };
}

function publicConversation(c) {
  const acc = db.accounts.find((a) => a.id === c.accountId);
  const messages = c.messages.map((m) => ({
    id: m.id,
    from: m.from,
    text: m.text,
    at: m.at,
    auto: !!m.auto,
    human: !!m.human,
    responseMs: m.responseMs != null ? Math.round(m.responseMs) : null,
    answered: m.from === "them" ? m.answered !== false : true,
    status: m.from === "them" ? (m.answered !== false ? "answered" : (m.status || "pending")) : "answered",
    repliedBy: m.repliedBy || null,
  }));
  const unanswered = messages.filter((m) => m.from === "them" && !m.answered);
  const last = messages[messages.length - 1];
  return {
    id: c.id,
    peer: { name: c.peer.name, verified: !!c.peer.verified },
    accountId: c.accountId,
    accountHandle: acc ? acc.handle : null,
    accountRole: acc ? acc.role : null,
    accountPersona: acc ? acc.persona : null,
    auto: !!c.auto,
    unread: c.unread || 0,
    pending: unanswered.length,
    cancelledPending: unanswered.filter((m) => m.status === "cancelled").length,
    lastMessage: last ? last.text : "",
    lastFrom: last ? last.from : null,
    lastAt: c.lastAt || c.createdAt || nowIso(),
    messages,
  };
}

function buildRepliesView() {
  const items = db.conversations
    .map(publicConversation)
    .sort((a, b) => Date.parse(b.lastAt) - Date.parse(a.lastAt));
  return { ok: true, updatedAt: nowIso(), items };
}

/* ---------- 模拟器 ---------- */

function nextMessageId() {
  return "msg_" + String(++db.metrics.counters.message).padStart(4, "0");
}

function setStream(want, actor = "operator") {
  const running = !!db.metrics.stream.running;
  if (want === running) return { ok: true, unchanged: true, stream: db.metrics.stream, cancelled: 0 };
  const now = nowIso();
  if (want) {
    db.metrics.stream.running = true;
    db.metrics.stream.pausedAt = null;
    db.metrics.stream.resumedAt = now;
    appendEvent("stream.resume", actor, {}, "模拟已继续：恢复接收新私信与自动响应");
    saveAll();
    return { ok: true, unchanged: false, stream: db.metrics.stream, cancelled: 0 };
  }
  db.metrics.stream.running = false;
  db.metrics.stream.pausedAt = now;
  let cancelled = 0;
  for (const c of db.conversations) {
    if (!c.auto) continue;
    for (const m of c.messages) {
      if (m.from === "them" && m.answered === false && m.status === "pending") {
        m.status = "cancelled";
        cancelled++;
      }
    }
  }
  appendEvent(
    "stream.pause", actor, { cancelled },
    cancelled ? `模拟已暂停：待发自动回复已取消 ${cancelled} 条` : "模拟已暂停：不再产生新事件",
  );
  saveAll();
  return { ok: true, unchanged: false, stream: db.metrics.stream, cancelled };
}

function bumpFollowers(c, gain) {
  const acc = db.accounts.find((a) => a.id === c.accountId);
  if (!acc) return null;
  acc.followersGainToday = (acc.followersGainToday || 0) + gain;
  acc.followers = (acc.followers || 0) + gain;
  acc.lastActiveAt = nowIso();
  return acc;
}

/**
 * 一次模拟 tick：
 *   1) 先产生一条新的入站私信（进入 pending）
 *   2) 再把上一轮待回的消息自动回复（首响按真实时间差计量）
 *   3) 更新热点、同步耗时、链路稳定率、高限额账号水位
 * 由 interval 每 3 秒调用一次；暂停时由 interval 跳过。
 */
function tick(nowMs = Date.now()) {
  if (!db.metrics.stream.running) return { events: [] };
  const t = getTodayRecord();
  const events = [];

  // 1) 新入站
  if (db.conversations.length) {
    const c = db.conversations[db.metrics.counters.tick % db.conversations.length];
    const qIdx = db.metrics.counters.inbound % QA.length;
    db.metrics.counters.inbound++;
    const at = new Date(nowMs).toISOString();
    const inbound = {
      id: nextMessageId(), from: "them", text: QA[qIdx].q, at,
      answered: false, status: "pending", replyIndex: qIdx,
    };
    c.messages.push(inbound);
    c.lastAt = at;
    c.unread = Math.min(9, (c.unread || 0) + 1);
    const acc = db.accounts.find((a) => a.id === c.accountId);
    if (acc) acc.lastActiveAt = at;
    const ev = appendEvent(
      "message.inbound", "simulator",
      { conversationId: c.id, peer: c.peer.name, text: inbound.text, account: acc ? acc.handle : null },
      `${c.peer.name} 发来新私信：「${inbound.text}」`,
    );
    events.push(ev);
    trimConversation(c);
  }

  // 2) 自动回复（等待 >= 1s 的 pending；被暂停取消的不会自动补发）
  for (const c of db.conversations) {
    if (!c.auto) continue;
    for (const m of c.messages) {
      if (m.from !== "them" || m.answered !== false || m.status !== "pending") continue;
      const age = nowMs - Date.parse(m.at);
      if (age < 1000) continue;
      const replyAt = new Date(nowMs).toISOString();
      const replyText = QA[(m.replyIndex == null ? 0 : m.replyIndex) % QA.length].a;
      const reply = { id: nextMessageId(), from: "me", text: replyText, at: replyAt, auto: true, responseMs: Math.round(age) };
      c.messages.push(reply);
      m.answered = true;
      m.status = "answered";
      m.repliedBy = "auto";
      m.responseMs = Math.round(age);
      m.repliedAt = replyAt;
      c.lastAt = replyAt;
      t.replies++;
      t.auto++;
      t.firstResponseMsSum += age;
      t.firstResponseCount++;
      db.metrics.stats.totalReplies++;
      const gain = 1 + ((db.metrics.counters.tick + 1) % 3);
      const acc = bumpFollowers(c, gain);
      t.followersGain += gain;
      const ev = appendEvent(
        "message.auto_reply", "simulator",
        { conversationId: c.id, peer: c.peer.name, question: m.text, answer: replyText, responseMs: Math.round(age), account: acc ? acc.handle : null },
        `${c.peer.name} 的私信已自动回复（${(age / 1000).toFixed(1)}s）· ${acc ? acc.handle : "未知账号"}`,
      );
      events.push(ev);
      trimConversation(c);
    }
  }

  // 3) 同步、热点、限额水位
  db.metrics.counters.tick++;
  db.metrics.stats.link.total++;
  db.metrics.stats.link.success++;
  const sample = 0.34 + ((db.metrics.counters.tick * 13) % 19) / 100;
  db.metrics.stats.syncSamples.push(round(sample, 2));
  if (db.metrics.stats.syncSamples.length > 20) db.metrics.stats.syncSamples.shift();
  db.metrics.stream.lastTickAt = new Date(nowMs).toISOString();

  for (const it of db.radar.items) {
    const jitter = ((db.metrics.counters.tick * 7 + it.rank * 11) % 5) - 2;
    const base = it.baseHeat != null ? it.baseHeat : it.heat;
    it.heat = clamp(it.heat + jitter, Math.max(1, base - 6), Math.min(99, base + 6));
    if (it.direction === "up") {
      it.changePct = clamp(Math.round(it.changePct) + ((db.metrics.counters.tick + it.rank) % 3) - 1, 20, 420);
    } else if (it.direction === "down") {
      it.changePct = clamp(Math.round(it.changePct) + (db.metrics.counters.tick % 3) - 1, 3, 40);
    }
  }
  db.radar.scanned += 6 + ((db.metrics.counters.tick * 7) % 15);
  db.radar.updatedAt = new Date(nowMs).toISOString();

  const warnAcc = db.accounts.find((a) => a.quotaWarn);
  if (warnAcc) warnAcc.quotaPct = 80 + ((db.metrics.counters.tick * 7) % 5);

  return { events, tick: db.metrics.counters.tick };
}

/**
 * “看一次真实运行”：立即在指定会话里制造一组完整事件（入站 + 自动回复）。
 * 若当前处于停流状态，会先恢复模拟再执行。
 */
function runDemoEvent() {
  let resumed = false;
  if (!db.metrics.stream.running) {
    setStream(true, "operator");
    resumed = true;
  }
  const nowMs = Date.now();
  const t = getTodayRecord();
  const c = db.conversations[db.metrics.counters.demo % db.conversations.length];
  db.metrics.counters.demo++;
  const qIdx = db.metrics.counters.inbound % QA.length;
  db.metrics.counters.inbound++;
  const question = QA[qIdx].q;
  const answer = QA[qIdx].a;
  // 模拟事件：首响时长按 2.7–3.6s 生成（与后台 tick 的 3s 节奏一致）
  const responseMs = 2700 + ((db.metrics.counters.tick * 37 + qIdx * 113) % 900);
  const at = new Date(nowMs - responseMs).toISOString();
  const replyAt = new Date(nowMs).toISOString();

  const inbound = { id: nextMessageId(), from: "them", text: question, at, answered: false, status: "pending", replyIndex: qIdx, demo: true };
  c.messages.push(inbound);
  const reply = { id: nextMessageId(), from: "me", text: answer, at: replyAt, auto: true, responseMs };
  c.messages.push(reply);
  inbound.answered = true;
  inbound.status = "answered";
  inbound.repliedBy = "auto";
  inbound.responseMs = responseMs;
  inbound.repliedAt = replyAt;
  c.lastAt = replyAt;
  c.unread = Math.min(9, (c.unread || 0) + 1);

  t.replies++;
  t.auto++;
  t.firstResponseMsSum += responseMs;
  t.firstResponseCount++;
  db.metrics.stats.totalReplies++;
  const gain = 2 + ((db.metrics.counters.tick + 5) % 2);
  const acc = bumpFollowers(c, gain);
  t.followersGain += gain;

  db.metrics.counters.tick++;
  db.metrics.stats.link.total++;
  db.metrics.stats.link.success++;
  db.metrics.stats.syncSamples.push(round(0.36 + ((db.metrics.counters.tick * 11) % 15) / 100, 2));
  if (db.metrics.stats.syncSamples.length > 20) db.metrics.stats.syncSamples.shift();
  db.metrics.stream.lastTickAt = replyAt;

  appendEvent(
    "demo.run", "operator",
    { conversationId: c.id, peer: c.peer.name, question, answer, responseMs, account: acc ? acc.handle : null, resumed },
    `实时演示：${c.peer.name} 发来「${question}」，已自动回复（${(responseMs / 1000).toFixed(1)}s）`,
  );
  trimConversation(c);
  saveAll();
  return {
    ok: true,
    resumed,
    conversationId: c.id,
    peer: c.peer.name,
    account: acc ? acc.handle : null,
    question,
    answer,
    responseMs,
    lastEvent: db.lastEvent,
    overview: buildOverview(),
  };
}

/* ---------- 私信操作 ---------- */

function postReply(body) {
  const id = sanitizeText(body.conversationId, 60);
  const c = db.conversations.find((x) => x.id === id);
  if (!c) throw new ApiError(404, "conversation_not_found", "会话不存在或已被清理");
  const action = sanitizeText(body.action || "send", 20);
  const now = Date.now();

  if (action === "read") {
    c.unread = 0;
    saveAll();
    return { ok: true, conversation: publicConversation(c) };
  }

  if (action === "takeover") {
    if (c.auto) {
      c.auto = false;
      c.unread = 0;
      appendEvent("conversation.takeover", "operator", { conversationId: c.id, peer: c.peer.name }, `已人工接管 ${c.peer.name} 的会话，自动回复暂停`);
      saveAll();
    }
    return { ok: true, conversation: publicConversation(c) };
  }

  if (action === "resume" || action === "requeue") {
    if (action === "resume") c.auto = true;
    let requeued = 0;
    for (const m of c.messages) {
      if (m.from === "them" && m.answered === false && m.status === "cancelled") {
        m.status = "pending";
        requeued++;
      }
    }
    c.unread = 0;
    appendEvent(
      "conversation.resume", "operator",
      { conversationId: c.id, peer: c.peer.name, action, requeued },
      action === "requeue"
        ? `已为 ${c.peer.name} 补发自动回复排队（${requeued} 条）`
        : `已恢复 ${c.peer.name} 的自动回复${requeued ? `，补发 ${requeued} 条` : ""}`,
    );
    saveAll();
    return { ok: true, conversation: publicConversation(c), requeued };
  }

  if (action === "send") {
    const text = sanitizeText(body.text, 300);
    if (!text) throw new ApiError(400, "empty_message", "回复内容不能为空");
    const at = new Date(now).toISOString();
    const msg = { id: nextMessageId(), from: "me", text, at, auto: false, human: true };
    c.messages.push(msg);
    c.auto = false; // 人工回复即接管
    let resolved = 0;
    for (const m of c.messages) {
      if (m.from === "them" && m.answered === false) {
        m.answered = true;
        m.status = "answered";
        m.repliedBy = "human";
        m.repliedAt = at;
        m.responseMs = now - Date.parse(m.at);
        resolved++;
      }
    }
    c.lastAt = at;
    c.unread = 0;
    const t = getTodayRecord();
    t.replies++;
    t.human++;
    db.metrics.stats.totalReplies++;
    appendEvent(
      "message.human_reply", "operator",
      { conversationId: c.id, peer: c.peer.name, text, resolved },
      `已人工回复 ${c.peer.name}：「${text.slice(0, 40)}」`,
    );
    trimConversation(c);
    saveAll();
    return { ok: true, conversation: publicConversation(c), resolved };
  }

  throw new ApiError(400, "unknown_action", "不支持的会话操作");
}

/* ---------- 接入 / 线索 ---------- */

function createLead(body, options = {}) {
  const email = String(body.email || "").trim().toLowerCase();
  if (!isEmail(email)) throw new ApiError(400, "invalid_email", "邮箱格式不正确，请检查后重试");
  const plan = PLANS.includes(body.plan) ? body.plan : "起步版";
  const source = sanitizeText(body.source, 24) || options.source || "landing";
  const now = nowIso();
  const existing = db.leads.find((l) => l.email === email);
  if (existing) {
    existing.updatedAt = now;
    existing.plan = plan || existing.plan;
    saveAll();
    return { ok: true, id: existing.id, duplicate: true, count: db.leads.length, downloadUrl: "/api/onboarding-kit.md" };
  }
  const lead = {
    id: "lead_" + String(++db.metrics.counters.lead).padStart(3, "0"),
    email, plan, source,
    createdAt: now, updatedAt: now,
  };
  db.leads.push(lead);
  appendEvent("lead.created", "visitor", { leadId: lead.id, plan, source }, `收到一条接入线索（${plan} / ${source}）· 当前 ${db.leads.length} 条`);
  saveAll();
  return { ok: true, id: lead.id, duplicate: false, count: db.leads.length, downloadUrl: "/api/onboarding-kit.md" };
}

function onboardAccount(body) {
  const platform = sanitizeText(body.platform, 20);
  if (!PLATFORMS.includes(platform)) throw new ApiError(400, "invalid_platform", "请选择支持的平台（抖音矩阵 / 视频号 / 小红书 / 公众号 / 私域社群）");
  const handle = sanitizeHandle(body.handle);
  if (!handle || handle.length < 2) throw new ApiError(400, "invalid_handle", "请填写账号名（2–30 个字符）");
  if (db.accounts.some((a) => a.handle.toLowerCase() === handle.toLowerCase())) {
    throw new ApiError(409, "handle_exists", `账号 ${handle} 已在演示数据中，换一个账号名试试`);
  }
  const persona = sanitizeText(body.persona, 40) || "温和克制";
  const email = String(body.email || "").trim().toLowerCase();
  if (!isEmail(email)) throw new ApiError(400, "invalid_email", "请填写有效邮箱，用于接收接入清单");
  const plan = PLANS.includes(body.plan) ? body.plan : "起步版";

  const before = db.accounts.length;
  const n = ++db.metrics.counters.account;
  const now = nowIso();
  const id = `acc_${String(n).padStart(2, "0")}`;
  const acc = {
    id, handle, name: handle.replace(/^@/, ""),
    role: `新接入 ${String(n - before).padStart(2, "0")}`,
    platform, persona, status: "online",
    quotaPct: 12 + ((n * 13 + 7) % 24),
    quotaWarn: false,
    followers: 1200 + ((n * 37) % 8000),
    followersGainToday: 0,
    source: "onboard", plan, seeded: false,
    createdAt: now, lastActiveAt: now,
  };
  db.accounts.push(acc);

  // 新账号自带一条欢迎私信，下一轮 tick 会自动回复
  const convId = `conv_${String(++db.metrics.counters.conversation).padStart(2, "0")}`;
  const c = {
    id: convId,
    accountId: id,
    peer: { name: "第一位访客", verified: false },
    auto: true,
    unread: 1,
    createdAt: now,
    lastAt: now,
    messages: [
      { id: nextMessageId(), from: "sys", text: `会话已按规则接管 · 人设：${persona}`, at: now },
      { id: nextMessageId(), from: "them", text: QA[0].q, at: now, answered: false, status: "pending", replyIndex: 0 },
    ],
  };
  db.conversations.push(c);

  const leadResult = createLead({ email, plan, source: "onboard" }, { source: "onboard" });
  appendEvent(
    "account.onboard", "visitor",
    { accountId: id, handle, platform, persona, plan, accountCount: db.accounts.length, conversationId: convId },
    `新账号 ${handle} 接入成功（${platform}）· 账号数 ${before} → ${db.accounts.length}`,
  );
  saveAll();
  return {
    ok: true,
    account: publicAccount(acc),
    conversationId: convId,
    total: db.accounts.length,
    online: db.accounts.filter((a) => a.status === "online").length,
    leadId: leadResult.id,
    leadCount: db.leads.length,
    downloadUrl: "/api/onboarding-kit.md",
    message: `${handle} 已加入演示账号池（${before} → ${db.accounts.length}），欢迎私信将在下一轮自动回复`,
  };
}

/* ---------- 日报 ---------- */

function buildReportMarkdown(report, t, topAcc, warn, topTopic) {
  const stats = db.metrics.stats;
  const linkRate = stats.link.total > 0 ? (stats.link.success / stats.link.total) * 100 : 100;
  const top5 = db.accounts.slice().sort((a, b) => (b.followersGainToday || 0) - (a.followersGainToday || 0)).slice(0, 5);
  const radar = sortedRadar();
  const avgFirst = t.firstResponseCount > 0 ? (t.firstResponseMsSum / t.firstResponseCount / 1000).toFixed(1) + " 秒" : "—";
  const lines = report.lines.map((l) => `- **${l.label}**：${l.text}`).join("\n");
  const topRows = top5.map((a, i) => `| ${i + 1} | ${a.handle} | ${a.role} | ${a.platform} | +${fmtInt(a.followersGainToday || 0)} | ${Math.round(a.quotaPct)}% |`).join("\n");
  const radarRows = radar.map((r) => `| ${r.rank} | ${r.topic} | ${r.heat} | ${r.label} | ${r.advice} |`).join("\n");
  return [
    `# ${report.title}`,
    "",
    `> 生成时间：${formatDateTime(report.generatedAt)}（${TZ}）`,
    `> 数据来源：本地演示种子 + 实时模拟事件，未接入真实社媒平台`,
    `> 报告编号：${report.id}`,
    "",
    `- 账号：${report.accountCount} 个（在线 ${report.onlineAccounts} 个）`,
    `- 数据完整度：${report.dataCompleteness}% · ${report.stable}`,
    `- 今日响应：${fmtInt(t.replies)} 条（自动 ${fmtInt(t.auto)} / 人工 ${fmtInt(t.human)}）`,
    `- 自动响应率：${report.kpis.autoRate}% · 日增粉丝：+${fmtInt(t.followersGain)}`,
    "",
    "## 关键结论",
    "",
    lines,
    "",
    "## 核心指标",
    "",
    "| 指标 | 数值 |",
    "| --- | --- |",
    `| 今日响应 | ${fmtInt(t.replies)} 条 |`,
    `| 自动响应率 | ${report.kpis.autoRate}% |`,
    `| 平均首响 | ${avgFirst} |`,
    `| 日增粉丝 | +${fmtInt(t.followersGain)} 人 |`,
    `| 链路稳定率 | ${linkRate.toFixed(2)}%（${stats.link.success}/${stats.link.total}） |`,
    `| 待处理私信 | ${pendingStats().pending} 条（超 60s 未回 ${pendingStats().missed} 条） |`,
    `| 报告生成耗时 | ${report.kpis.generateMs} 秒 |`,
    "",
    "## 账号贡献 Top 5",
    "",
    "| # | 账号 | 角色 | 平台 | 今日涨粉 | 限额 |",
    "| --- | --- | --- | --- | --- | --- |",
    topRows || "| - | - | - | - | - | - |",
    "",
    "## 热点雷达",
    "",
    "| # | 话题 | 热度 | 变化 | 建议 |",
    "| --- | --- | --- | --- | --- |",
    radarRows || "| - | - | - | - | - |",
    "",
    "## 数据说明",
    "",
    "- 本报告由 `server.mjs` 根据 `data/` 下的本地演示数据即时生成；数字来自种子 + 实时模拟事件，不是真实平台数据。",
    "- 标记为「待人工」的会话不会自动回复，可在页面的私信中心接管后手动回复。",
    `- 重新生成：\`POST /api/reports\`；下载本报告：\`GET /api/reports/${report.id}.md\`；明细导出：\`/api/export/accounts.csv\`、\`/api/export/events.csv\`。`,
    "",
  ].join("\n");
}

function generateReport(source = "manual") {
  const started = performance.now();
  const now = new Date();
  const nowStr = now.toISOString();
  const today = dateKey(now);
  const t = getTodayRecord();
  const online = db.accounts.filter((a) => a.status === "online").length;
  const linkRate = db.metrics.stats.link.total > 0 ? (db.metrics.stats.link.success / db.metrics.stats.link.total) * 100 : 100;
  const pending = pendingStats();
  const autoRate = t.replies > 0 ? (t.auto / t.replies) * 100 : 0;
  const topAcc = db.accounts.slice().sort((a, b) => (b.followersGainToday || 0) - (a.followersGainToday || 0))[0] || null;
  const share = t.followersGain > 0 && topAcc ? Math.round(((topAcc.followersGainToday || 0) / t.followersGain) * 100) : 0;
  const warn = warnAccounts().slice().sort((a, b) => b.quotaPct - a.quotaPct)[0] || null;
  const radar = sortedRadar();
  const topTopic = radar[0] || null;
  const completeness = db.accounts.length ? Math.round((online / db.accounts.length) * 100) : 100;
  const stable = pending.missed === 0 && linkRate >= 99.9 ? "无异常中断" : `待处理 ${pending.pending} 条 · 超 60s 未回 ${pending.missed} 条`;

  const lines = [
    {
      label: "涨粉",
      text: t.followersGain > 0 && topAcc
        ? `净增 +${fmtInt(t.followersGain)}，其中 ${topAcc.handle} 贡献 ${share}%`
        : "今日暂无涨粉记录",
    },
    {
      label: "私信",
      text: t.replies > 0
        ? `处理 ${fmtInt(t.replies)} 条，自动响应占 ${autoRate.toFixed(1)}%，人工接管 ${fmtInt(t.human)} 条`
        : "今日暂无响应记录",
    },
    {
      label: "内容",
      text: t.posts > 0
        ? `发布 ${t.posts} 条，均播 ${(t.avgViews / 10000).toFixed(1)} 万，${t.highlight || "暂无二次起量"}`
        : "今日暂无发布记录",
    },
    {
      label: "风险",
      text: warn
        ? `${warn.role}（${warn.handle}）触发限额 ${Math.round(warn.quotaPct)}%，已自动降速`
        : "暂无账号触发限额",
    },
    {
      label: "建议",
      text: topTopic
        ? `「${topTopic.topic}」${topTopic.label}，${topTopic.advice || "建议明日主推跟进"}`
        : "暂无热点建议",
    },
  ];

  db.metrics.counters.report++;
  const id = `rep_${today.replace(/-/g, "")}_${String(db.metrics.counters.report).padStart(2, "0")}`;
  const report = {
    id,
    date: today,
    title: `${today} 全局复盘`,
    generatedAt: nowStr,
    source,
    accountCount: db.accounts.length,
    onlineAccounts: online,
    dataCompleteness: completeness,
    stable,
    lines,
    kpis: {
      followersGain: t.followersGain,
      autoRate: round(autoRate, 1),
      replies: t.replies,
      generateMs: 0.01,
      linkStability: round(linkRate, 2),
    },
    radar: topTopic ? { topic: topTopic.topic, heat: topTopic.heat, label: topTopic.label } : null,
    markdownFile: `data/reports/${id}.md`,
  };

  ensureDir(REPORTS_DIR);
  report.markdown = buildReportMarkdown(report, t, topAcc, warn, topTopic);
  fs.writeFileSync(path.join(REPORTS_DIR, `${id}.md`), report.markdown, "utf8");
  report.kpis.generateMs = Math.max(0.01, round((performance.now() - started) / 1000, 2));

  db.reports.unshift(report);
  while (db.reports.length > 14) {
    const removed = db.reports.pop();
    try { fs.rmSync(path.join(REPORTS_DIR, `${removed.id}.md`), { force: true }); } catch { /* ignore */ }
  }

  appendEvent(
    "report.generated", source === "seed" ? "system" : "operator",
    { reportId: id, date: today, source, lines: lines.length },
    `日报已生成并归档：${report.title}（${id}）`,
  );
  saveAll();
  return report;
}

function onboardingKitMarkdown() {
  const platform = db.accounts.length ? db.accounts[0].platform : "抖音矩阵";
  return [
    "# 百川动态管理 · 接入清单（演示版）",
    "",
    `> 生成时间：${formatDateTime(nowIso())}（${TZ}）`,
    "> 这是本地演示环境生成的清单，不涉及真实平台授权，也不会真的发送邮件。",
    "",
    "## 一、接入前准备",
    "",
    "- [ ] 明确要接入的账号与平台（抖音矩阵 / 视频号 / 小红书 / 公众号 / 私域社群）",
    "- [ ] 给每个账号写一句独立人设（示例：温和克制 · 山野生活）",
    "- [ ] 列出白名单联系人 / 关键词，名单外一律不自动回复",
    "- [ ] 写下三条硬规则：谁能回、说什么、什么时候不许回",
    "- [ ] 约定人工接管范围：报价、合同、承诺类问题一律转人工",
    "",
    "## 二、接入步骤（演示流程）",
    "",
    "1. 打开站点首页，点「免费接入」打开接入表单。",
    "2. 选择平台、填写账号名、人设与邮箱；提交后写入 `data/accounts.json`，账号数 +1。",
    "3. 新账号会自动获得一位访客会话，下一轮模拟事件会自动回复。",
    "4. 在「控制台 → 私信中心」选中会话：可接管、人工回复、恢复自动或补发被取消的自动回复。",
    "5. 在「每日复盘」生成并下载 Markdown 报告；在「账号泳道」查看全部账号与限额水位。",
    "",
    "## 三、规则模板（可粘贴进你的规则库）",
    "",
    "```yaml",
    "persona: 温和克制",
    "whitelist:",
    "  - 已关注 / 互动过的粉丝",
    "  - 带明确合作意向的私信",
    "handoff_to_human:",
    "  - 报价、合同、账期、承诺类问题",
    "  - 情绪激烈或投诉类消息",
    "  - 规则未覆盖的任何问题",
    "quiet_hours: \"23:30 - 07:30 不主动发起，仅响应白名单\"",
    "cooldown: \"同一会话 10 分钟内不重复追问\"",
    "forbidden: [绝对化用语, 未经确认的价格, 站外导流]",
    "```",
    "",
    "## 四、演示 API 速查",
    "",
    `- \`GET /api/overview\` 实时看板（账号数、今日响应、首响、7 日曲线、热点 Top）`,
    "- `GET /api/accounts` 全部账号；`POST /api/accounts` 接入新账号",
    "- `GET /api/replies` 会话与消息；`POST /api/replies` 接管 / 回复 / 恢复自动 / 已读",
    "- `GET /api/radar` 热点雷达；`GET /api/reports` 日报列表；`POST /api/reports` 生成日报",
    "- `POST /api/leads` 记录接入线索；`GET /api/events` 原始事件；`GET /api/export/*.csv` CSV 导出",
    "- `POST /api/stream` 暂停 / 继续模拟；`POST /api/demo/run` 触发一次完整演示事件",
    "",
    "## 五、演示边界（请先读）",
    "",
    "- 账号、私信、热点、粉丝增长全部是**演示种子 + 本地模拟事件**，没有连接任何真实社媒平台。",
    "- 表单提交不会发邮件；邮箱只写入本机 `data/leads.json`，供演示线索计数。",
    "- 页面里的客户口碑与价格是演示文案，不代表真实客户或成交。",
    `- 当前默认平台示例：${platform}；数据目录：\`data/\`；重置：\`node server.mjs --reset\`。`,
    "",
  ].join("\n");
}

/* ---------- 重置 ---------- */

function resetData(reason = "manual") {
  ensureDir(DATA_DIR);
  for (const f of Object.values(FILES)) {
    try { fs.rmSync(path.join(DATA_DIR, f), { force: true }); } catch { /* ignore */ }
  }
  try { fs.rmSync(EVENTS_FILE, { force: true }); } catch { /* ignore */ }
  try { fs.rmSync(REPORTS_DIR, { recursive: true, force: true }); } catch { /* ignore */ }
  ensureDir(REPORTS_DIR);
  db = buildSeedState();
  writeAll();
  appendEvent(
    "seed.created", "system",
    { reason, accounts: db.accounts.length, conversations: db.conversations.length, radar: db.radar.items.length, today: dateKey() },
    `演示数据初始化完成：${db.accounts.length} 个账号、${db.conversations.length} 条会话、${db.radar.items.length} 个热点`,
  );
  generateReport("seed");
}

function loadOrSeed() {
  ensureDir(DATA_DIR);
  const a = readJson(FILES.accounts);
  const c = readJson(FILES.conversations);
  const r = readJson(FILES.radar);
  const m = readJson(FILES.metrics);
  const rep = readJson(FILES.reports);
  const l = readJson(FILES.leads);
  const ok = a && c && r && m && rep && l && Array.isArray(a.items) && Array.isArray(c.items) && Array.isArray(r.items)
    && Array.isArray(m.daily) && m.daily.length > 0 && m.stream && m.stats && m.counters;
  if (!ok) {
    resetData("bootstrap");
    return { seeded: true };
  }
  db = {
    accounts: a.items,
    conversations: c.items,
    radar: { scanned: r.scanned || 12400, items: r.items, updatedAt: r.updatedAt || nowIso() },
    metrics: m,
    reports: rep.items || [],
    leads: l.items || [],
    lastEvent: readLastEvent(),
  };
  ensureDir(REPORTS_DIR);
  // 补齐历史文件
  if (!fs.existsSync(EVENTS_FILE)) fs.writeFileSync(EVENTS_FILE, "", "utf8");
  getTodayRecord(); // 跨天时自动滚动
  if (!db.reports.length) generateReport("seed");
  return { seeded: false };
}

/* ============================================================
 * 七、HTTP 层
 * ============================================================ */

function sendJson(res, status, obj) {
  const body = Buffer.from(JSON.stringify(obj), "utf8");
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": body.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
  });
  res.end(body);
}

function sendDownload(res, filename, contentType, text, inline = false) {
  const body = Buffer.from(text, "utf8");
  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": body.length,
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

function sendText(res, status, text, contentType = "text/plain; charset=utf-8") {
  const body = Buffer.from(text, "utf8");
  res.writeHead(status, {
    "Content-Type": contentType,
    "Content-Length": body.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "font-src 'self' data:",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 64 * 1024) {
        reject(new ApiError(413, "payload_too_large", "请求体过大"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        const v = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        resolve(v && typeof v === "object" && !Array.isArray(v) ? v : {});
      } catch {
        reject(new ApiError(400, "invalid_json", "请求体不是合法 JSON"));
      }
    });
    req.on("error", (e) => reject(e));
  });
}

function csvCell(v) {
  const s = String(v == null ? "" : v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function accountsCsv() {
  const head = ["id", "handle", "name", "role", "platform", "persona", "status", "quotaPct", "followers", "followersGainToday", "source", "plan", "createdAt"];
  const rows = db.accounts.map((a) => [a.id, a.handle, a.name, a.role, a.platform, a.persona, a.status, Math.round(a.quotaPct), a.followers, a.followersGainToday || 0, a.source || "seed", a.plan || "", a.createdAt].map(csvCell).join(","));
  return "\uFEFF" + [head.join(","), ...rows].join("\r\n") + "\r\n";
}
function eventsCsv() {
  const items = readEvents(500);
  const head = ["seq", "at", "type", "actor", "summary", "data"];
  const rows = items.map((e) => [e.seq, e.at, e.type, e.actor, e.summary || "", JSON.stringify(e.data || {})].map(csvCell).join(","));
  return "\uFEFF" + [head.join(","), ...rows].join("\r\n") + "\r\n";
}

function reportDownloadFilename(report) {
  return `baichuan-report-${report.date}-${report.id}.md`;
}

function findReport(id) {
  const report = db.reports.find((r) => r.id === id);
  if (!report) throw new ApiError(404, "report_not_found", "报告不存在或已被清理");
  return report;
}

async function handleApi(req, res, method, pathname, url) {
  try {
    if (method === "GET") {
      if (pathname === "/api/health") {
        return sendJson(res, 200, {
          ok: true, service: "baichuan-dynamic-demo", version: VERSION, demo: DEMO, time: nowIso(),
          uptimeSec: Math.round(process.uptime()), storage: "data/", stream: { running: !!db.metrics.stream.running },
          node: process.version,
        });
      }
      if (pathname === "/api/overview") return sendJson(res, 200, buildOverview());
      if (pathname === "/api/accounts") return sendJson(res, 200, buildAccountsView());
      if (pathname === "/api/replies") return sendJson(res, 200, buildRepliesView());
      if (pathname === "/api/radar") return sendJson(res, 200, buildRadarView());
      if (pathname === "/api/leads") {
        const recent = db.leads.slice(-5).reverse().map((l) => ({
          id: l.id, emailMasked: maskEmail(l.email), plan: l.plan, source: l.source, createdAt: l.createdAt,
        }));
        return sendJson(res, 200, { ok: true, count: db.leads.length, items: recent });
      }
      if (pathname === "/api/events") {
        const limit = Number(url.searchParams.get("limit") || 50);
        const items = readEvents(limit);
        return sendJson(res, 200, { ok: true, total: db.metrics.counters.event, items });
      }
      if (pathname === "/api/reports") {
        return sendJson(res, 200, {
          ok: true,
          latestId: db.reports[0] ? db.reports[0].id : null,
          items: db.reports,
        });
      }
      if (pathname === "/api/onboarding-kit.md") {
        return sendDownload(res, "baichuan-onboarding-kit.md", "text/markdown; charset=utf-8", onboardingKitMarkdown(), url.searchParams.get("inline") === "1");
      }
      if (pathname === "/api/export/accounts.csv") {
        return sendDownload(res, "baichuan-accounts.csv", "text/csv; charset=utf-8", accountsCsv());
      }
      if (pathname === "/api/export/events.csv") {
        return sendDownload(res, "baichuan-events.csv", "text/csv; charset=utf-8", eventsCsv());
      }
      const mdMatch = pathname.match(/^\/api\/reports\/([A-Za-z0-9_-]+)\.md$/);
      if (mdMatch) {
        const report = findReport(mdMatch[1]);
        let md = report.markdown;
        if (!md) {
          const p = path.join(REPORTS_DIR, `${report.id}.md`);
          md = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : `# ${report.title}\n`;
        }
        return sendDownload(res, reportDownloadFilename(report), "text/markdown; charset=utf-8", md, url.searchParams.get("inline") === "1");
      }
      const repMatch = pathname.match(/^\/api\/reports\/([A-Za-z0-9_-]+)$/);
      if (repMatch) {
        return sendJson(res, 200, { ok: true, report: findReport(repMatch[1]) });
      }
      throw new ApiError(404, "not_found", "接口不存在");
    }

    if (method === "POST") {
      const body = await readJsonBody(req);
      if (pathname === "/api/stream") {
        const want = body.running === true || body.running === "true" || body.running === 1;
        return sendJson(res, 200, { ok: true, ...setStream(want, "operator") });
      }
      if (pathname === "/api/replies") {
        return sendJson(res, 200, postReply(body));
      }
      if (pathname === "/api/accounts") {
        return sendJson(res, 201, onboardAccount(body));
      }
      if (pathname === "/api/leads") {
        return sendJson(res, 201, createLead(body, { source: "landing" }));
      }
      if (pathname === "/api/reports") {
        const report = generateReport("manual");
        return sendJson(res, 201, { ok: true, report, latestId: report.id });
      }
      if (pathname === "/api/demo/run") {
        return sendJson(res, 200, runDemoEvent());
      }
      if (pathname === "/api/demo/reset") {
        if (body.confirm !== true) throw new ApiError(400, "confirm_required", "重置演示数据需要 confirm: true");
        resetData("manual");
        return sendJson(res, 200, { ok: true, overview: buildOverview(), message: "演示数据已重置为初始种子" });
      }
      throw new ApiError(404, "not_found", "接口不存在");
    }

    throw new ApiError(405, "method_not_allowed", `不支持的请求方法：${method}`);
  } catch (err) {
    if (err instanceof ApiError) {
      return sendJson(res, err.status, { ok: false, error: err.code, message: err.message });
    }
    throw err;
  }
}

function handleStatic(req, res, method, pathname) {
  if (method !== "GET" && method !== "HEAD") {
    return sendJson(res, 405, { ok: false, error: "method_not_allowed", message: "仅支持 GET / HEAD" });
  }
  if (pathname === "/" || pathname === "/index.html") {
    let html;
    try {
      html = fs.readFileSync(INDEX_FILE);
    } catch {
      return sendText(res, 500, "index.html 不存在，请检查部署目录");
    }
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": html.length,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "Content-Security-Policy": CSP,
    });
    res.end(method === "HEAD" ? undefined : html);
    return;
  }
  if (pathname === "/favicon.ico") {
    res.writeHead(204);
    res.end();
    return;
  }
  if (pathname === "/robots.txt") {
    return sendText(res, 200, "User-agent: *\nDisallow: /api/\n", "text/plain; charset=utf-8");
  }
  return sendText(res, 404, "404 Not Found · 请访问 / 查看百川动态管理演示");
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); } catch { pathname = url.pathname; }
    const method = (req.method || "GET").toUpperCase();
    if (method === "OPTIONS") {
      res.writeHead(204, { "Allow": "GET, HEAD, POST, OPTIONS", "Cache-Control": "no-store" });
      res.end();
      return;
    }
    if (pathname.startsWith("/api/")) {
      await handleApi(req, res, method, pathname, url);
      return;
    }
    handleStatic(req, res, method, pathname);
  } catch (err) {
    console.error(`[error] ${req.method} ${req.url}:`, err && err.stack ? err.stack : err);
    if (!res.headersSent) {
      sendJson(res, 500, { ok: false, error: "internal_error", message: "服务内部错误，请查看服务端日志" });
    } else {
      try { res.end(); } catch { /* ignore */ }
    }
  }
});

/* ============================================================
 * 八、启动 / 定时器 / 优雅退出
 * ============================================================ */

let tickTimer = null;
let closing = false;

function startTicker() {
  if (tickTimer) clearInterval(tickTimer);
  tickTimer = setInterval(() => {
    if (closing || !db || !db.metrics.stream.running) return;
    try {
      const result = tick();
      if (result && result.events && result.events.length) saveAll();
      else writeAll();
    } catch (err) {
      console.error("[tick] 模拟器异常：", err && err.stack ? err.stack : err);
    }
  }, TICK_MS);
  if (tickTimer.unref) tickTimer.unref();
}

function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(`\n[baichuan] 收到 ${signal}，保存数据并退出…`);
  try { if (tickTimer) clearInterval(tickTimer); } catch { /* ignore */ }
  try { if (db) writeAll(); } catch (err) { console.error("[shutdown] 保存失败：", err); }
  try {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1200).unref();
  } catch {
    process.exit(0);
  }
}

function printHelp() {
  console.log(`百川动态管理 · 演示服务 v${VERSION}

用法：
  node server.mjs [选项]

选项：
  --port <n>       监听端口（默认 8796；也可用环境变量 PORT）
  --host <addr>    监听地址（默认 0.0.0.0；本地只看可用 127.0.0.1）
  --reset          清空并重新生成 data/ 演示种子（含日报），然后启动
  --help, -h       显示这段帮助

环境变量：
  PORT / HOST / DEMO_TZ / BAICHUAN_DATA_DIR

示例：
  node server.mjs --reset
  PORT=8796 HOST=127.0.0.1 node server.mjs
  BAICHUAN_DATA_DIR=./data-test node server.mjs --port 8797
`);
}

function main() {
  if (argv.includes("--help") || argv.includes("-h")) {
    printHelp();
    process.exit(0);
  }
  if (!Number.isFinite(PORT) || PORT <= 0 || PORT > 65535) {
    console.error(`无效端口：${PORT}`);
    process.exit(1);
  }
  const wantReset = argv.includes("--reset");
  if (wantReset) {
    resetData("cli");
    console.log("[baichuan] 已重置演示数据（data/ 重新生成）");
  } else {
    const { seeded } = loadOrSeed();
    if (seeded) console.log("[baichuan] 首次启动：已生成演示种子 data/");
  }
  startTicker();

  server.on("error", (err) => {
    if (err && err.code === "EADDRINUSE") {
      console.error(`[baichuan] 端口 ${PORT} 已被占用。换一个端口：node server.mjs --port 8797`);
    } else {
      console.error("[baichuan] 服务启动失败：", err);
    }
    process.exit(1);
  });

  server.listen(PORT, HOST, () => {
    const running = db.metrics.stream.running ? "运行中" : "已停流";
    console.log("──────────────────────────────────────────────");
    console.log(`  百川动态管理 · 演示服务 v${VERSION}`);
    console.log(`  本地访问：http://127.0.0.1:${PORT}/`);
    console.log(`  监听地址：${HOST}:${PORT}`);
    console.log(`  数据目录：${DATA_DIR}`);
    console.log(`  模拟状态：${running}（每 ${TICK_MS / 1000}s 产生新事件）`);
    console.log(`  演示边界：种子 + 本地模拟，未连接真实社媒平台`);
    console.log("──────────────────────────────────────────────");
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

main();
