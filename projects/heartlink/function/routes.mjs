// 回廊 · 业务路由
// 匿名可用：不调用 requireUser。数据访问全部在服务端，浏览器不碰数据库。
// 只保存匿名行为数据，不采集姓名、学校、IP 等任何可识别信息。

export function application({ db, BackendError }) {
  const fail = (code, status) => { throw new BackendError(code, status); };
  const rows = (result) => { if (result.error) fail(result.error.code, result.error.status); return result.data; };
  const uuid = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
  const TYPES = new Set(['avoid', 'probe', 'delegate', 'act']);
  const COSTS = new Set(['safety', 'relation', 'face', 'time', null]);

  async function input(request) {
    if (!request.headers.get('content-type')?.startsWith('application/json')) fail('invalid_input', 400);
    const reader = request.body?.getReader();
    if (!reader) fail('invalid_input', 400);
    let size = 0;
    const chunks = [];
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 16384) { await reader.cancel(); fail('payload_too_large', 413); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    try {
      return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    } catch { fail('invalid_input', 400); }
  }

  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

  return async (ctx) => {
    const request = ctx.request;
    const pathname = new URL(request.url).pathname;
    const match = pathname.match(/^\/(?:functions\/v1\/)?(?:app|app-d[0-9a-f]{32})(\/.*)?$/);
    if (!match) fail('not_found', 404);
    const path = match[1] || '/';

    // ---------- 健康检查 ----------
    if (path === '/api/health' && request.method === 'GET') {
      return Response.json({ ok: true, service: 'huilang' });
    }

    // ---------- 提交一次完整的选择序列 ----------
    if (path === '/api/submit' && request.method === 'POST') {
      const body = await input(request);
      if (!uuid(body?.sessionId)) fail('invalid_input', 400);
      if (typeof body.charId !== 'string' || body.charId.length > 40) fail('invalid_input', 400);
      if (!int(body.silence, 0, 100)) fail('invalid_input', 400);
      if (!(body.costSensitivity === null || int(body.costSensitivity, -100, 100))) fail('invalid_input', 400);
      if (!TYPES.has(body.dominant)) fail('invalid_input', 400);
      if (!int(body.nChoices, 1, 60)) fail('invalid_input', 400);
      const group = typeof body.groupCode === 'string' && /^[A-Z0-9]{4,12}$/.test(body.groupCode) ? body.groupCode : null;
      const choices = Array.isArray(body.choices) ? body.choices.slice(0, 30) : [];
      if (!choices.length) fail('invalid_input', 400);

      const existing = rows(await db.from('sessions').select('id').eq('id', body.sessionId).limit(1));
      if (existing?.length) return Response.json({ ok: true, duplicate: true });

      rows(await db.from('sessions').insert({
        id: body.sessionId,
        char_id: body.charId,
        group_code: group,
        silence: body.silence,
        cost_sensitivity: body.costSensitivity,
        dominant: body.dominant,
        n_choices: body.nChoices,
        created_at: new Date().toISOString()
      }).select('id'));

      for (let i = 0; i < choices.length; i++) {
        const c = choices[i];
        if (!TYPES.has(c?.type)) continue;
        if (!int(c.cost, 0, 3)) continue;
        rows(await db.from('choices').insert({
          id: crypto.randomUUID(),
          session_id: body.sessionId,
          beat_id: String(c.beatId || ('b' + i)).slice(0, 40),
          type: c.type,
          cost: c.cost,
          cost_type: COSTS.has(c.costType) ? c.costType : null
        }).select('id'));
      }

      return Response.json({ ok: true, saved: choices.length });
    }

    // ---------- 真实常模 ----------
    if (path === '/api/stats' && request.method === 'GET') {
      const all = rows(await db.from('sessions').select('silence,dominant,char_id').limit(1000)) || [];
      const total = all.length;
      if (!total) return Response.json({ total: 0, ready: false });

      const silences = all.map((r) => r.silence).sort((a, b) => a - b);
      const pctOf = (v) => {
        let lo = 0, hi = silences.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (silences[mid] < v) lo = mid + 1; else hi = mid; }
        return Math.round((lo / silences.length) * 100);
      };
      const avg = Math.round(silences.reduce((a, b) => a + b, 0) / total);
      const domCount = {};
      all.forEach((r) => { domCount[r.dominant] = (domCount[r.dominant] || 0) + 1; });
      const charCount = {};
      all.forEach((r) => { charCount[r.char_id] = (charCount[r.char_id] || 0) + 1; });

      return Response.json({
        total,
        ready: total >= 20,
        avg,
        median: silences[Math.floor(silences.length / 2)],
        dominantDist: domCount,
        charDist: charCount,
        pctOf: { min: silences[0], max: silences[silences.length - 1] }
      });
    }

    // ---------- 我的位置 ----------
    if (path === '/api/rank' && request.method === 'POST') {
      const body = await input(request);
      if (!int(body?.silence, 0, 100)) fail('invalid_input', 400);
      const all = rows(await db.from('sessions').select('silence').limit(1000)) || [];
      const total = all.length;
      if (!total) return Response.json({ total: 0, ready: false });
      const below = all.filter((r) => r.silence < body.silence).length;
      const equal = all.filter((r) => r.silence === body.silence).length;
      return Response.json({
        total,
        ready: total >= 20,
        rank: below + 1,
        percentile: Math.round(((below + equal * 0.5) / total) * 100)
      });
    }

    // ---------- 创建班级 ----------
    if (path === '/api/group' && request.method === 'POST') {
      const body = await input(request);
      const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 40) : '';
      if (!name) fail('invalid_input', 400);
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
      rows(await db.from('groups').insert({ code, name, created_at: new Date().toISOString() }).select('code'));
      return Response.json({ ok: true, code, name });
    }

    // ---------- 班级报告 ----------
    const groupMatch = path.match(/^\/api\/group\/([A-Z0-9]{4,12})$/);
    if (groupMatch && request.method === 'GET') {
      const code = groupMatch[1];
      const found = rows(await db.from('groups').select('code,name,created_at').eq('code', code).limit(1));
      if (!found?.length) fail('group_not_found', 404);
      const list = rows(await db.from('sessions').select('silence,dominant,char_id,n_choices').eq('group_code', code).limit(1000)) || [];
      const total = list.length;
      const avg = total ? Math.round(list.reduce((a, r) => a + r.silence, 0) / total) : 0;
      const domCount = {};
      list.forEach((r) => { domCount[r.dominant] = (domCount[r.dominant] || 0) + 1; });
      const charCount = {};
      list.forEach((r) => { charCount[r.char_id] = (charCount[r.char_id] || 0) + 1; });
      const sorted = [...list].sort((a, b) => a.silence - b.silence);
      return Response.json({
        code,
        name: found[0].name,
        total,
        avg,
        lowest: sorted.slice(0, 3).map((r) => r.silence),
        highest: sorted.slice(-3).reverse().map((r) => r.silence),
        dominantDist: domCount,
        charDist: charCount
      });
    }

    // ---------- 回声墙：放一句 ----------
    if (path === '/api/echo' && request.method === 'POST') {
      const body = await input(request);
      const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 120) : '';
      if (text.length < 2) fail('invalid_input', 400);
      rows(await db.from('echoes').insert({
        id: crypto.randomUUID(),
        text: text,
        created_at: new Date().toISOString()
      }).select('id'));
      return Response.json({ ok: true });
    }

    // ---------- 回声墙：抽一句 ----------
    if (path === '/api/echo/random' && request.method === 'GET') {
      const list = rows(await db.from('echoes').select('id,text').limit(200)) || [];
      if (!list.length) return Response.json({ text: null });
      const pick = list[Math.floor(Math.random() * list.length)];
      return Response.json({ text: pick.text, id: pick.id });
    }

    // ---------- 情绪打点 ----------
    if (path === '/api/mood' && request.method === 'POST') {
      const body = await input(request);
      const word = typeof body?.word === 'string' ? body.word.trim().slice(0, 20) : '';
      if (!word) fail('invalid_input', 400);
      if (!int(body?.intensity, 1, 10)) fail('invalid_input', 400);
      const day = typeof body?.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.day) ? body.day : new Date().toISOString().slice(0, 10);
      rows(await db.from('moods').insert({
        id: crypto.randomUUID(),
        word: word,
        intensity: body.intensity,
        day: day,
        created_at: new Date().toISOString()
      }).select('id'));
      return Response.json({ ok: true });
    }

    fail('not_found', 404);
  };
}
