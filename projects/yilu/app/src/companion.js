import { readFile, mkdir, writeFile, appendFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const MODES = {
  light: { cooldownMinutes: 180, dailyLimit: 3 },
  middle: { cooldownMinutes: 90, dailyLimit: 6 },
  high: { cooldownMinutes: 45, dailyLimit: 12 }
};
const MAX_MESSAGES = 200;
const MAX_JOURNAL = 200;

function iso(now) { return new Date(now()).toISOString(); }
function localHm(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
function inQuietHours(date, start, end) {
  const s = String(start || '').match(/^(\d{2}):(\d{2})$/);
  const e = String(end || '').match(/^(\d{2}):(\d{2})$/);
  if (!s || !e) return false;
  const hm = localHm(date);
  if (start === end) return false;
  return start < end ? hm >= start && hm < end : hm >= start || hm < end;
}
function dayKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
function defaults(settings = {}) {
  const mode = MODES[settings.mode] ? settings.mode : 'middle';
  const modeCfg = MODES[mode];
  return {
    mode,
    enabled: settings.enabled !== false,
    paused: settings.paused === true,
    quietStart: String(settings.quietStart || '23:00'),
    quietEnd: String(settings.quietEnd || '07:00'),
    cooldownMinutes: Number.isFinite(Number(settings.cooldownMinutes)) ? Math.max(1, Number(settings.cooldownMinutes)) : modeCfg.cooldownMinutes,
    dailyLimit: Number.isFinite(Number(settings.dailyLimit)) ? Math.max(0, Math.floor(Number(settings.dailyLimit))) : modeCfg.dailyLimit,
    idleMinutes: Number.isFinite(Number(settings.idleMinutes)) ? Math.max(0, Number(settings.idleMinutes)) : 90
  };
}
function fresh(settings = {}) {
  return {
    version: 1,
    settings: defaults(settings),
    messages: [],
    journal: [],
    activity: { lastUserAt: null, lastProactiveAt: null, sentDay: null, sentToday: 0 }
  };
}
function normalize(raw, settings = {}) {
  const base = fresh(settings);
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    settings: defaults({ ...base.settings, ...(raw.settings || {}) }),
    messages: Array.isArray(raw.messages) ? raw.messages.slice(-MAX_MESSAGES) : [],
    journal: Array.isArray(raw.journal) ? raw.journal.slice(-MAX_JOURNAL) : [],
    activity: { ...base.activity, ...(raw.activity || {}) }
  };
}

async function load(file, settings) {
  try { return normalize(JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, '')), settings); }
  catch { return fresh(settings); }
}
async function save(file, state) {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, JSON.stringify(state, null, 2), 'utf8');
  // rename is intentionally done through fs/promises import lazily to keep this module tiny.
  const { rename } = await import('node:fs/promises');
  await rename(tmp, file);
}

/**
 * 轻量陪伴状态机。主动额度只在 sendProactive 中消耗；recordUserActivity 永远不消耗额度。
 */
export function createCompanion(options = {}) {
  const dataDir = String(options.dataDir || path.resolve('data'));
  const userId = String(options.userId || 'web-user');
  const now = options.now || (() => new Date());
  const file = path.join(dataDir, 'companion.json');
  const sendPush = options.sendPush || (async () => ({ ok: true, skipped: true }));
  let initial = options.state;
  if (!initial) {
    try { initial = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch { initial = null; }
  }
  let state = normalize(initial, options.settings);
  let loaded = true;
  let queue = Promise.resolve();
  let timer = null;
  let ticking = false;

  async function ensureLoaded() {
    if (!loaded) { state = await load(file, options.settings); loaded = true; }
    return state;
  }
  function update(fn) {
    const task = queue.then(async () => { await ensureLoaded(); const result = fn(state); await save(file, state); return result ?? state; });
    queue = task.catch(() => {});
    return task;
  }
  function getState() { return state; }
  function getLimits() { return defaults(state.settings); }
  function refreshDay(d) {
    const key = dayKey(d);
    if (state.activity.sentDay !== key) { state.activity.sentDay = key; state.activity.sentToday = 0; }
  }
  function canSendAt(date = new Date(now())) {
    const settings = getLimits();
    refreshDay(date);
    if (!settings.enabled) return { allowed: false, reason: 'disabled' };
    if (inQuietHours(date, settings.quietStart, settings.quietEnd)) return { allowed: false, reason: 'quiet_hours' };
    if (settings.paused) return { allowed: false, reason: 'paused' };
    if (state.activity.sentToday >= settings.dailyLimit) return { allowed: false, reason: 'daily_limit' };
    if (state.activity.lastProactiveAt) {
      const elapsed = date.getTime() - Date.parse(state.activity.lastProactiveAt);
      if (elapsed < settings.cooldownMinutes * 60_000) return { allowed: false, reason: 'cooldown', retryAfterMs: settings.cooldownMinutes * 60_000 - elapsed };
    }
    return { allowed: true };
  }
  async function recordUserActivity() {
    return update((s) => { s.activity.lastUserAt = iso(now); });
  }
  async function updateSettings(patch = {}) {
    return update((s) => {
      const modeLimits = patch.mode && patch.mode !== s.settings.mode ? MODES[patch.mode] : {};
      s.settings = defaults({ ...s.settings, ...modeLimits, ...patch });
    });
  }
  async function appendArchive(entry) {
    const day = dayKey(new Date(now()));
    const dir = path.join(dataDir, 'archive');
    await mkdir(dir, { recursive: true });
    await appendFile(path.join(dir, `chat-${day}.jsonl`), JSON.stringify({
      at: iso(now), userId, question: `[陪伴${entry.kind === 'checkin' ? '签到' : '日记'}] ${entry.title}`,
      answer: entry.content
    }) + '\n', 'utf8');
  }
  async function addJournal({ kind = 'journal', title = '', content = '' } = {}) {
    const t = String(title).trim(); const c = String(content).trim();
    if (!t || !c) throw new Error('标题和内容不能为空');
    const entry = { id: randomUUID(), kind: kind === 'checkin' ? 'checkin' : 'journal', title: t.slice(0, 120), content: c.slice(0, 4000), createdAt: iso(now) };
    await update((s) => { s.journal.push(entry); s.journal = s.journal.slice(-MAX_JOURNAL); });
    try { await appendArchive(entry); } catch { /* 日记已落盘，归档失败不阻断页面 */ }
    return entry;
  }
  async function sendProactive(text, opts = {}) {
    const dedupeKey = String(opts.dedupeKey || '').trim();
    const reservation = await update((s) => {
      const old = dedupeKey && s.messages.find((m) => m.dedupeKey === dedupeKey);
      if (old) return { sent: false, duplicate: true, message: old };
      const date = new Date(now());
      const check = canSendAt(date);
      if (!check.allowed) return { sent: false, reason: check.reason, retryAfterMs: check.retryAfterMs || 0 };
      const message = { id: randomUUID(), text: String(text || '').trim().slice(0, 1000), source: 'proactive', dedupeKey: dedupeKey || null, createdAt: date.toISOString(), readAt: null, push: { status: 'pending', error: '' } };
      if (!message.text) return { sent: false, reason: 'empty' };
      refreshDay(date); s.messages.push(message); s.messages = s.messages.slice(-MAX_MESSAGES);
      s.activity.sentToday += 1; s.activity.lastProactiveAt = message.createdAt;
      return { sent: true, message };
    });
    if (!reservation.sent) return reservation;
    const { message } = reservation;
    try {
      const result = await sendPush({ title: '陪伴消息', content: message.text, url: '/companion', tag: dedupeKey || message.id });
      await update((s) => { const m = s.messages.find((x) => x.id === message.id); if (m) m.push = { status: result?.ok === false ? 'failed' : 'accepted', error: result?.error || '' }; });
      return { sent: true, message };
    } catch (e) {
      await update((s) => { const m = s.messages.find((x) => x.id === message.id); if (m) m.push = { status: 'failed', error: String(e?.message || e).slice(0, 300) }; });
      return { sent: true, pushFailed: true, message };
    }
  }
  async function markRead(id) { return update((s) => { const m = s.messages.find((x) => x.id === String(id)); if (m) m.readAt = iso(now); }); }
  function listMessages() { return state.messages.slice().reverse(); }
  async function tick(compose) {
    if (ticking) return { sent: false, reason: 'busy' };
    ticking = true;
    try {
      await queue;
      await ensureLoaded();
      const date = new Date(now());
      const check = canSendAt(date);
      if (!check.allowed) return { sent: false, reason: check.reason };
      const last = state.activity.lastUserAt ? Date.parse(state.activity.lastUserAt) : 0;
      if (!last || date.getTime() - last < getLimits().idleMinutes * 60_000) return { sent: false, reason: 'not_idle' };
      const activityAt = state.activity.lastUserAt;
      const text = await (compose ? compose({ state, now: date }) : '刚刚想到你，今天过得还好吗？');
      if (activityAt !== state.activity.lastUserAt) return { sent: false, reason: 'not_idle' };
      return await sendProactive(text, { dedupeKey: `${activityAt}:${Math.floor(date.getTime() / (getLimits().cooldownMinutes * 60_000))}` });
    } finally { ticking = false; }
  }
  function start({ intervalMs = 60_000, compose } = {}) { if (timer) return; timer = setInterval(() => tick(compose).catch(() => {}), intervalMs); timer.unref?.(); }
  function stop() { if (timer) clearInterval(timer); timer = null; }
  return { file, getState, canSendAt, recordUserActivity, updateSettings, addJournal, sendProactive, markRead, listMessages, tick, start, stop };
}

export function createWxPusherSender({ appToken = '', uid = '', baseUrl = 'https://wxpusher.zjiecode.com/api', publicBaseUrl = '', fetchImpl = fetch } = {}) {
  return async ({ title, content, url }) => {
    if (!appToken || !uid) return { ok: false, error: 'WxPusher 未配置' };
    let targetUrl = '';
    if (publicBaseUrl && url) {
      const target = new URL(url, publicBaseUrl);
      if (target.protocol === 'https:' && target.origin === new URL(publicBaseUrl).origin) targetUrl = target.href;
    }
    const response = await fetchImpl(`${String(baseUrl).replace(/\/$/, '')}/send/message`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ appToken, summary: title, content: `${title}\n${content}`, contentType: 1, uids: [uid], ...(targetUrl ? { url: targetUrl } : {}) })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.code !== 1000 || data.success !== true || !Array.isArray(data.data) || !data.data.length || data.data.some(r => r.code !== 1000)) {
      throw new Error(String(data.data?.find(r => r.code !== 1000)?.status || data.msg || `WxPusher HTTP ${response.status}`).slice(0, 300));
    }
    return { ok: true };
  };
}

export { MODES, inQuietHours };
