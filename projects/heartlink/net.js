/**
 * 心链 · 服务端接口
 * 所有请求同源，走 Sites 的 Function 路由。失败一律静默降级，不影响本地体验。
 */
(function (global) {
  'use strict';

  const BASE = '/functions/v1/app/api';
  const TIMEOUT = 6000;

  async function call(path, opts) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
    try {
      const res = await fetch(BASE + path, Object.assign({ signal: ctrl.signal }, opts || {}));
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function post(path, body) {
    return call(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
  }

  let sessionId = null;
  function sid() {
    if (sessionId) return sessionId;
    try {
      const k = 'hl-sid';
      let v = localStorage.getItem(k);
      const ok = v && /^[0-9a-f-]{36}$/.test(v);
      if (!ok) {
        v = (crypto.randomUUID && crypto.randomUUID()) ||
            'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
              const r = (Math.random() * 16) | 0;
              return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
            });
        localStorage.setItem(k, v);
      }
      sessionId = v;
      return v;
    } catch (e) {
      sessionId = '00000000-0000-4000-8000-' + String(Date.now()).padStart(12, '0').slice(-12);
      return sessionId;
    }
  }

  global.HLNet = {
    sessionId: sid,
    health: () => call('/api/health'),

    submit(payload) {
      return post('/api/submit', Object.assign({ sessionId: sid() }, payload));
    },

    rank(silence) {
      return post('/api/rank', { silence: silence });
    },

    stats() {
      return call('/api/stats');
    },

    createGroup(name) {
      return post('/api/group', { name: name });
    },

    getGroup(code) {
      return call('/api/group/' + encodeURIComponent(code));
    },

    postEcho(text) {
      return post('/api/echo', { text: text });
    },

    drawEcho() {
      return call('/api/echo/random');
    },

    postMood(mood) {
      return post('/api/mood', mood);
    },

    groupFromUrl() {
      try {
        const g = new URLSearchParams(location.search).get('g');
        return g && /^[A-Z0-9]{4,12}$/.test(g) ? g : null;
      } catch (e) { return null; }
    }
  };
})(window);
