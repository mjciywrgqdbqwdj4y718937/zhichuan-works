// 小杉杉聊天陪伴项目 · 独属控制台后端
// 设计：与前端 index.html 同一套深色微信风；只读优先，写操作带备份与并发保护
import http from 'node:http';
import { readFile, readdir, stat, writeFile, rename, mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DATA = path.join(ROOT, 'data');
const UI = path.join(HERE, 'ui');
const PORT = Number(process.env.CONSOLE_PORT || 8790);
const HOST = process.env.CONSOLE_HOST || '127.0.0.1';
const UPSTREAM = (process.env.COMPANION_UPSTREAM || 'http://127.0.0.1:8787').replace(/\/$/, '');
const UPSTREAM_TOKEN = process.env.COMPANION_TOKEN || '';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon'
};

function json(res, code, body) {
  const text = JSON.stringify(body, null, 2);
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff'
  });
  res.end(text);
}

async function readJson(file, fallback = null) {
  try {
    let s = await readFile(file, 'utf8');
    if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
    return JSON.parse(s);
  } catch { return fallback; }
}

async function readBody(req, limit = 64 * 1024) {
  const chunks = []; let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw new Error('请求体过大');
    chunks.push(c);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { throw new Error('JSON 格式错误'); }
}

async function readLines(file, limit = 500) {
  try {
    const s = await readFile(file, 'utf8');
    return s.split('\n').filter(Boolean).slice(-limit);
  } catch { return []; }
}

// ---------- 数据 ----------

async function loadConfig() {
  const cfg = await readJson(path.join(DATA, 'config.json'), {});
  return {
    chatModel: cfg.chatModel || '', memoryEnabled: cfg.memoryEnabled !== false,
    companionMode: cfg.companionMode || 'middle',
    defaultPersona: cfg.defaultPersona || '', webPersona: cfg.webPersona || '',
    limits: {
      chatPerMinute: cfg.webChatPerMinute ?? 12,
      visionPerMinute: cfg.webVisionPerMinute ?? 6,
      searchPerMinute: cfg.webSearchPerMinute ?? 6
    }
  };
}

async function loadCompanion() {
  const c = await readJson(path.join(DATA, 'companion.json'), { settings: {}, messages: [], journal: [], activity: {} });
  const s = c.settings || {}, a = c.activity || {};
  const msgs = Array.isArray(c.messages) ? c.messages : [];
  const journal = Array.isArray(c.journal) ? c.journal : [];
  return {
    settings: {
      mode: s.mode || 'middle', enabled: s.enabled !== false, paused: s.paused === true,
      quietStart: s.quietStart || '23:00', quietEnd: s.quietEnd || '07:00',
      cooldownMinutes: s.cooldownMinutes ?? 90, dailyLimit: s.dailyLimit ?? 6, idleMinutes: s.idleMinutes ?? 90
    },
    activity: {
      lastUserAt: a.lastUserAt || null, lastProactiveAt: a.lastProactiveAt || null,
      sentDay: a.sentDay || null, sentToday: a.sentToday ?? 0
    },
    counts: { messages: msgs.length, journal: journal.length, unread: msgs.filter(m => !m.readAt).length },
    messages: msgs.slice(-20).map(m => ({
      id: m.id, text: m.text, createdAt: m.createdAt, readAt: m.readAt || null,
      push: m.push ? { status: m.push.status, error: m.push.error || '' } : null
    })),
    journal: journal.slice(-20).map(j => ({ id: j.id, kind: j.kind, title: j.title, createdAt: j.createdAt }))
  };
}

async function loadMemory() {
  const memDir = path.join(DATA, 'memory'), engramDir = path.join(memDir, 'engrams');
  let files = [];
  try { files = (await readdir(engramDir)).filter(f => f.endsWith('.jsonl')); } catch {}
  let total = 0, strong = 0, weak = 0; const items = [];
  for (const f of files) {
    for (const line of await readLines(path.join(engramDir, f), 4000)) {
      let e; try { e = JSON.parse(line); } catch { continue; }
      total++;
      const st = Number(e.strength ?? e.score ?? 0);
      if (st >= 0.6) strong++; else if (st <= 0.2) weak++;
      if (items.length < 300 && e.text) {
        items.push({
          id: e.id || null, text: String(e.text).slice(0, 240),
          strength: Number.isFinite(st) ? Math.round(st * 100) / 100 : null,
          createdAt: e.createdAt || e.at || null, status: e.status || null
        });
      }
    }
  }
  let days = [];
  try {
    days = (await readdir(path.join(memDir, 'archive')))
      .filter(f => /^chat-\d{4}-\d{2}-\d{2}\.jsonl$/.test(f)).sort();
  } catch {}
  const cursor = await readJson(path.join(memDir, 'consolidate-cursor.json'), {});
  return {
    engramFiles: files.length, total, strong, weak,
    items: items.sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0)),
    archive: { days: days.length, lastDay: days.at(-1) || null, lastDays: days.slice(-14) },
    consolidate: { cursor: cursor.cursor || cursor.lastArchivedAt || null, lastRunAt: cursor.lastRunAt || null }
  };
}

async function loadBudget() {
  const b = await readJson(path.join(DATA, 'search-budget.json'), {});
  return { hourUsed: b.hourUsed ?? 0, dayUsed: b.dayUsed ?? 0, hour: b.hour || null, day: b.day || null };
}

async function loadPersonas() {
  try {
    const files = (await readdir(path.join(ROOT, 'personas'))).filter(f => f.endsWith('.md') && f.toLowerCase() !== 'readme.md');
    return files.map(f => ({ id: f.replace(/\.md$/i, ''), file: f }));
  } catch { return []; }
}

// 统计聚合：14 天主动消息趋势 + 记忆强度分布 + 日频
async function loadStats() {
  const c = await readJson(path.join(DATA, 'companion.json'), { messages: [], journal: [] });
  const msgs = Array.isArray(c.messages) ? c.messages : [];
  const journal = Array.isArray(c.journal) ? c.journal : [];

  const days = [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    days.push({ day: d.toISOString().slice(0, 10), count: 0, unread: 0 });
  }
  const byDay = Object.fromEntries(days.map(x => [x.day, x]));
  for (const m of msgs) {
    if (!m.createdAt) continue;
    const k = String(m.createdAt).slice(0, 10);
    if (byDay[k]) { byDay[k].count++; if (!m.readAt) byDay[k].unread++; }
  }

  const buckets = { strong: 0, medium: 0, weak: 0, fading: 0 };
  const engramDir = path.join(DATA, 'memory', 'engrams');
  try {
    const files = (await readdir(engramDir)).filter(f => f.endsWith('.jsonl'));
    for (const f of files) {
      for (const line of await readLines(path.join(engramDir, f), 4000)) {
        let e; try { e = JSON.parse(line); } catch { continue; }
        const st = Number(e.strength ?? 0);
        if (st >= 0.8) buckets.strong++;
        else if (st >= 0.5) buckets.medium++;
        else if (st >= 0.2) buckets.weak++;
        else buckets.fading++;
      }
    }
  } catch {}

  // 记忆强度时间分布（按创建周）
  return {
    proactiveByDay: days,
    strengthBuckets: buckets,
    messageTotal: msgs.length,
    journalTotal: journal.length
  };
}

async function upstreamAlive() {
  try {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 1200);
    const r = await fetch(UPSTREAM + '/api/version', { signal: c.signal });
    clearTimeout(t);
    return r.ok;
  } catch { return false; }
}

async function loadOverview() {
  const [cfg, companion, memory, budget, personas, alive, stats] = await Promise.all([
    loadConfig(), loadCompanion(), loadMemory(), loadBudget(), loadPersonas(), upstreamAlive(), loadStats()
  ]);
  const ds = await stat(DATA).catch(() => null);
  return {
    ok: true,
    project: { name: '聊天陪伴', root: ROOT, dataDir: DATA },
    upstream: { url: UPSTREAM, alive },
    config: cfg, companion, memory, budget, personas, stats,
    dataUpdatedAt: ds ? ds.mtime.toISOString() : null,
    generatedAt: new Date().toISOString()
  };
}

// ---------- 写操作：设置 ----------

let writing = false;

async function saveCompanionSettings(patch) {
  if (writing) throw new Error('正在保存，请稍候');
  writing = true;
  try {
    const file = path.join(DATA, 'companion.json');
    const cur = await readJson(file, null) || { version: 1, settings: {}, messages: [], journal: [], activity: {} };
    const MODES = { light: { cooldownMinutes: 180, dailyLimit: 3 }, middle: { cooldownMinutes: 90, dailyLimit: 6 }, high: { cooldownMinutes: 45, dailyLimit: 12 } };
    const base = { mode: 'middle', enabled: true, paused: false, quietStart: '23:00', quietEnd: '07:00', cooldownMinutes: 90, dailyLimit: 6, idleMinutes: 90, ...(cur.settings || {}) };

    const next = { ...base };
    if (patch.mode && MODES[patch.mode]) { next.mode = patch.mode; Object.assign(next, MODES[patch.mode]); }
    if (typeof patch.enabled === 'boolean') next.enabled = patch.enabled;
    if (typeof patch.paused === 'boolean') next.paused = patch.paused;
    if (patch.quietStart) next.quietStart = String(patch.quietStart).slice(0, 5);
    if (patch.quietEnd) next.quietEnd = String(patch.quietEnd).slice(0, 5);
    if (Number.isFinite(Number(patch.cooldownMinutes))) next.cooldownMinutes = Math.max(1, Math.floor(Number(patch.cooldownMinutes)));
    if (Number.isFinite(Number(patch.dailyLimit))) next.dailyLimit = Math.max(0, Math.floor(Number(patch.dailyLimit)));
    if (Number.isFinite(Number(patch.idleMinutes))) next.idleMinutes = Math.max(0, Math.floor(Number(patch.idleMinutes)));

    const out = { ...cur, settings: next };
    await mkdir(DATA, { recursive: true });
    await copyFile(file, file + '.bak').catch(() => {});
    const tmp = file + '.' + process.pid + '.' + Date.now() + '.tmp';
    await writeFile(tmp, JSON.stringify(out, null, 2), 'utf8');
    await rename(tmp, file);
    return { ok: true, settings: next };
  } finally { writing = false; }
}

// ---------- 静态 ----------

async function serveStatic(res, pathname) {
  const rel = pathname === '/' ? '/index.html' : pathname;
  const file = path.join(UI, path.normalize(rel).replace(/^([/\\])+/, ''));
  if (!file.startsWith(UI)) { res.writeHead(403); return res.end('forbidden'); }
  try {
    const buf = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(buf);
  } catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Not Found'); }
}

// ---------- 路由 ----------

const server = http.createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  try {
    if (p === '/api/ping') return json(res, 200, { ok: true, service: 'companion-console' });
    if (p === '/api/overview') return json(res, 200, await loadOverview());
    if (p === '/api/companion') return json(res, 200, { ok: true, ...(await loadCompanion()) });
    if (p === '/api/memory') return json(res, 200, { ok: true, ...(await loadMemory()) });
    if (p === '/api/personas') return json(res, 200, { ok: true, items: await loadPersonas() });
    if (p === '/api/budget') return json(res, 200, { ok: true, ...(await loadBudget()) });

    if (p === '/api/companion/settings' && req.method === 'POST') {
      const body = await readBody(req);
      const r = await saveCompanionSettings(body);
      return json(res, 200, r);
    }

    // 可选的只读/转发：把控制台操作转给原服务（需要 token）
    if (p.startsWith('/upstream/')) {
      const target = UPSTREAM + p.slice('/upstream'.length);
      const headers = { 'content-type': 'application/json' };
      if (UPSTREAM_TOKEN) headers.authorization = 'Bearer ' + UPSTREAM_TOKEN;
      const r = await fetch(target, { method: req.method, headers, body: req.method === 'GET' ? undefined : JSON.stringify(await readBody(req).catch(() => ({}))) });
      const text = await r.text();
      res.writeHead(r.status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(text);
    }

    if (p.startsWith('/api/')) return json(res, 404, { ok: false, error: 'not found' });
    return serveStatic(res, p);
  } catch (e) {
    return json(res, 400, { ok: false, error: String(e?.message || e) });
  }
});

server.listen(PORT, HOST, () => console.log(`[companion-console] http://${HOST}:${PORT}`));
