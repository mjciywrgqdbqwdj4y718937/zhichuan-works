import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createCompanion, createWxPusherSender } from '../src/companion.js';
import { createWebServer } from '../server/web.js';

async function temporary(fn) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'companion-release-'));
  try { await fn(dir); } finally { await rm(dir, { recursive: true, force: true }); }
}

test('frequency changes effective limits and survives restart', () => temporary(async dataDir => {
  const c = createCompanion({ dataDir });
  await c.updateSettings({ mode: 'light' });
  assert.equal(c.getState().settings.dailyLimit, 3);
  assert.equal(c.getState().settings.cooldownMinutes, 180);
  await c.updateSettings({ mode: 'high' });
  assert.equal(createCompanion({ dataDir }).getState().settings.dailyLimit, 12);
  assert.equal(createCompanion({ dataDir }).getState().settings.cooldownMinutes, 45);
}));

test('concurrent proactive attempts reserve only one quota slot', () => temporary(async dataDir => {
  let pushes = 0;
  const c = createCompanion({ dataDir, now: () => new Date('2026-11-15T12:00:00'), sendPush: async () => { pushes++; return { ok: true }; } });
  const results = await Promise.all(Array.from({ length: 6 }, () => c.sendProactive('你好', { dedupeKey: 'same' })));
  assert.equal(pushes, 1);
  assert.equal(results.filter(r => r.sent).length, 1);
  assert.equal(c.getState().activity.sentToday, 1);
}));

test('scheduler skips composition when paused and prevents overlapping ticks', () => temporary(async dataDir => {
  let time = new Date('2026-11-15T09:00:00');
  const c = createCompanion({ dataDir, now: () => time, sendPush: async () => ({ ok: true }) });
  await c.recordUserActivity();
  time = new Date('2026-11-15T12:00:00');
  await c.updateSettings({ paused: true });
  let calls = 0;
  const compose = async () => { calls++; await new Promise(r => setTimeout(r, 20)); return '你好'; };
  await c.tick(compose);
  assert.equal(calls, 0);
  await c.updateSettings({ paused: false });
  await Promise.all([c.tick(compose), c.tick(compose)]);
  assert.equal(calls, 1);
}));

test('WxPusher recipient failures cannot appear accepted', async () => {
  const sender = createWxPusherSender({ appToken: 'synthetic', uid: 'synthetic', fetchImpl: async () => ({ ok: true, json: async () => ({ code: 1000, success: true, data: [{ code: 1001, status: 'failed' }] }) }) });
  await assert.rejects(sender({ title: '测试', content: '测试' }));
});

test('session opens both pages; manifests omit token; CSRF, tampering and expiry fail', () => temporary(async dataDir => {
  let time = Date.now();
  const app = createWebServer({ dataDir, token: 'synthetic-token', apiKey: '', cfg: { memoryEnabled: false }, now: () => time });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  try {
    let res = await fetch(base + '/api/session', { method: 'POST', headers: { Authorization: 'Bearer synthetic-token' } });
    assert.equal(res.status, 200);
    const setCookie = res.headers.get('set-cookie');
    for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict']) assert.ok(setCookie.includes(flag));
    const cookie = setCookie.split(';')[0];
    for (const p of ['/', '/companion', '/api/companion', '/companion-manifest.webmanifest']) {
      res = await fetch(base + p, { headers: { Cookie: cookie } });
      assert.equal(res.status, 200, p);
    }
    res = await fetch(base + '/api/companion/settings', { method: 'POST', headers: { Cookie: cookie, Origin: 'https://attacker.invalid', 'Content-Type': 'application/json' }, body: '{"paused":true}' });
    assert.equal(res.status, 403);
    res = await fetch(base + '/api/companion/settings', { method: 'POST', headers: { Cookie: cookie, Origin: base, 'Content-Type': 'application/json' }, body: '{"paused":true}' });
    assert.equal(res.status, 200);
    res = await fetch(base + '/api/companion/settings', { method: 'POST', headers: { Cookie: cookie, Origin: base, 'Content-Type': 'application/json' }, body: '{"quietStart":"25:90"}' });
    assert.equal(res.status, 400);
    res = await fetch(base + '/api/status?token=synthetic-token');
    assert.equal(res.status, 401);
    res = await fetch(base + '/companion-manifest.webmanifest');
    assert.equal(res.status, 200);
    assert.equal((await res.json()).start_url, '/companion');
    res = await fetch(base + '/api/status', { headers: { Cookie: cookie + 'tampered' } });
    assert.equal(res.status, 401);
    time += 31 * 24 * 3600 * 1000;
    res = await fetch(base + '/api/status', { headers: { Cookie: cookie } });
    assert.equal(res.status, 401);
  } finally { await new Promise(r => app.server.close(r)); }
}));
