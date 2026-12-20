/**
 * 心链 · 应用外壳 v2
 * 服务大厅 + 十四个页面。情绪数据默认只存本机。
 */
(function () {
  'use strict';

  /* ==================== 存储 ==================== */
  const K = {
    moods: 'hl-moods', echoes: 'hl-echoes', group: 'hl-group',
    cbt: 'hl-cbt', tests: 'hl-tests', breaths: 'hl-breaths', chat: 'hl-chat',
    plays: 'hl-plays', concepts: 'hl-concepts',
    gratitude: 'hl-gratitude', sleeps: 'hl-sleeps', favs: 'hl-favs'
  };
  function lsGet(key, fb) {
    try { const r = localStorage.getItem(key); if (!r) return fb; const v = JSON.parse(r); return v == null ? fb : v; }
    catch (e) { return fb; }
  }
  function lsSet(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }

  const S = {
    moods: lsGet(K.moods, []),
    echoes: lsGet(K.echoes, []),
    group: lsGet(K.group, null),
    cbt: lsGet(K.cbt, []),
    tests: lsGet(K.tests, []),
    breaths: lsGet(K.breaths, 0),
    chat: lsGet(K.chat, []),
    plays: lsGet(K.plays, []),
    concepts: lsGet(K.concepts, []),
    gratitude: lsGet(K.gratitude, []),
    sleeps: lsGet(K.sleeps, []),
    favs: lsGet(K.favs, []),
    sub: null,
    draft: { word: null, intensity: 5, note: '' }
  };

  /* 对话引擎实例：页面切换不丢上下文 */
  const TALKER = (window.HLTalk ? window.HLTalk.create() : null);
  const save = {
    moods: () => lsSet(K.moods, S.moods),
    echoes: () => lsSet(K.echoes, S.echoes),
    group: () => lsSet(K.group, S.group),
    cbt: () => lsSet(K.cbt, S.cbt),
    tests: () => lsSet(K.tests, S.tests),
    breaths: () => lsSet(K.breaths, S.breaths),
    chat: () => lsSet(K.chat, S.chat),
    gratitude: () => lsSet(K.gratitude, S.gratitude),
    sleeps: () => lsSet(K.sleeps, S.sleeps),
    favs: () => lsSet(K.favs, S.favs)
  };

  /* ==================== 共情档案（游戏写入的数据） ==================== */
  // 每次从本机重读，避免从 play.html 返回后仍用启动时的旧数据
  function getPlays() {
    const v = lsGet(K.plays, null);
    if (Array.isArray(v)) S.plays = v;
    return Array.isArray(S.plays) ? S.plays : [];
  }
  function getConcepts() {
    const v = lsGet(K.concepts, null);
    if (Array.isArray(v)) S.concepts = v;
    return Array.isArray(S.concepts) ? S.concepts : [];
  }
  function lastPlay() {
    let last = null;
    getPlays().forEach((p) => {
      if (!p || !p.charId) return;
      if (!last || (Number(p.at) || 0) >= (Number(last.at) || 0)) last = p;
    });
    return last;
  }
  function playMap() {
    const m = {};
    getPlays().forEach((p) => { if (p && p.charId) m[p.charId] = p; });
    return m;
  }
  function visitedIds() {
    const ids = getConcepts().filter((x) => typeof x === 'string');
    if (ids.length) return ids;
    return getPlays().map((p) => p && p.charId).filter(Boolean);
  }
  function getFavs() {
    const v = lsGet(K.favs, null);
    if (Array.isArray(v)) S.favs = v;
    return Array.isArray(S.favs) ? S.favs : [];
  }

  // dominant → 练习推荐
  const RECOMMEND_MAP = {
    avoid: { title: '三栏表：我为什么退回来', go: 'cbt', desc: '把当时脑子里那句话写下来，看看有没有第二种解释。' },
    probe: { title: '呼吸：让手先稳下来', go: 'breathe', desc: '你习惯先试探。先让身体慢下来，判断会更清楚。' },
    delegate: { title: '情绪自查：先看一个大概位置', go: 'test', desc: '把「不对劲」变成几个可以回答的问题。' },
    act: { title: '着陆练习：别把自己耗空', go: 'landing', desc: '你愿意动。先把自己拉回现在，才有力气继续。' }
  };
  const DOM_NAME = { avoid: '回避', probe: '试探', delegate: '求助', act: '介入' };
  function recommend() {
    const p = lastPlay();
    if (!p) return null;
    return RECOMMEND_MAP[p.dominant] || null;
  }

  /* ==================== 工具 ==================== */
  /* 图标：优先 SVG，缺失时退回等宽空白，绝不留字符 */
  function ic(name, size, stroke) {
    try {
      if (window.HLIcons && window.HLIcons[name]) return window.HLIcons[name](size || 20, stroke);
    } catch (e) {}
    var w = size || 20;
    return '<span style="display:inline-block;width:' + w + 'px;height:' + w + 'px"></span>';
  }

  /* 把页面上所有 [data-icon] 占位填成 SVG */
  function fillIcons(root) {
    var scope = root || document;
    var nodes = scope.querySelectorAll('[data-icon]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.getAttribute('data-filled') === '1') continue;
      var sz = el.classList.contains('ico') ? 20 : (el.classList.contains('g') ? 17 : 20);
      el.innerHTML = ic(el.getAttribute('data-icon'), sz);
      el.setAttribute('data-filled', '1');
    }
  }

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => { const x = d || new Date(); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function toast(msg) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    requestAnimationFrame(() => t.classList.add('on'));
    clearTimeout(t._t);
    t._t = setTimeout(() => t.classList.remove('on'), 2100);
  }
  function copyText(s) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(s).then(() => true, () => false);
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return Promise.resolve(ok);
    } catch (e) { return Promise.resolve(false); }
  }
  function todayLabel() {
    const d = new Date();
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 · 周' + ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  }
  function hourGreet() {
    const h = new Date().getHours();
    if (h < 5) return '这么晚还醒着';
    if (h < 9) return '早上好';
    if (h < 12) return '上午好';
    if (h < 14) return '中午好';
    if (h < 18) return '下午好';
    if (h < 23) return '晚上好';
    return '夜深了';
  }

  // 统计数字：进入页面时 600ms 从 0 滚到目标值（easeOutCubic）
  function animateCounts(root) {
    $$('[data-count]', root).forEach((el) => {
      const target = Number(el.dataset.count) || 0;
      const dur = 600;
      const t0 = performance.now();
      const ease = (t) => 1 - Math.pow(1 - t, 3);
      el.textContent = '0';
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        el.textContent = String(Math.round(ease(p) * target));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  // 空态：插画感提示 + 一个明确按钮
  function emptyState(icon, text, btn) {
    return '<div class="empty-state"><div class="es-ico">' + icon + '</div><div>' + text + '</div>' + (btn || '') + '</div>';
  }

  // 热力图用：每天的活动条数（情绪/感恩/睡眠按 day，其余按时间戳）
  function activityMap() {
    const m = {};
    const add = (key) => { if (key) m[key] = (m[key] || 0) + 1; };
    const ts = (t) => (t ? dayKey(new Date(Number(t))) : null);
    S.moods.forEach((x) => add(x.day));
    S.gratitude.forEach((x) => add(x.day));
    S.sleeps.forEach((x) => add(x.day));
    S.echoes.forEach((x) => add(ts(x.at)));
    S.cbt.forEach((x) => add(ts(x.at)));
    S.tests.forEach((x) => add(ts(x.at)));
    getPlays().forEach((x) => add(ts(x.at)));
    return m;
  }

  /* ==================== 数据 ==================== */
  const ROLES = [
    { id: 'liu-fang', name: '刘芳', clock: '19:40', role: '小卖部老板娘', concept: '旁观者效应', line: '她听见了，也没推开那扇门。' },
    { id: 'li-guifen', name: '李桂芬', clock: '21:10', role: '菜市场摊主', concept: '共情疲劳', line: '自己的日子过不下去，共情是有限的。' },
    { id: 'he-yong', name: '何勇', clock: '22:30', role: '工地带班', concept: '心理距离', line: '隔着一栋楼，人就变成了风景。' },
    { id: 'lao-zheng', name: '老郑头', clock: '00:20', role: '废品站看院的', concept: '未处理的哀伤', line: '十一年前没说完的话，把他留在了原地。' },
    { id: 'xia-xiao', name: '夏晓', clock: '01:40', role: '四楼的租客', concept: '替代性创伤', line: '她只是看见了，可症状一样会来。' },
    { id: 'chen-huilan', name: '陈慧兰', clock: '03:00', role: '301 的母亲', concept: '道德创伤', line: '为了护住一个人，她背叛了自己的判断。' }
  ];

  const CONCEPTS = [
    { t: '旁观者效应', en: 'Bystander Effect', d: '在场的人越多，出手的人越少。不是冷漠，是责任被稀释了——每个人都以为别人会管。破法很简单：指名道姓地求助，把责任重新落到一个人身上。', tag: 'Darley & Latané, 1968' },
    { t: '共情疲劳', en: 'Compassion Fatigue', d: '共情是有配额的。长期照顾别人的人，会先耗尽自己。这不是变冷血，是耗竭。解法不是逼自己更善良，是先给自己留一点。', tag: 'Figley, 1995' },
    { t: '心理距离', en: 'Psychological Distance', d: '事情离你越远，你越难当作真的。隔一栋楼、隔一个屏幕、隔一天，情绪的强度就掉下去。这不是无情，是大脑的节能机制。', tag: '解释水平理论' },
    { t: '未处理的哀伤', en: 'Prolonged Grief', d: '有些话没说完，人就会停在原地。不是不肯走出来，是那件事从来没有被真正说出口过。哀伤需要被见证，才能往前走。', tag: 'DSM-5-TR 参考' },
    { t: '替代性创伤', en: 'Vicarious Trauma', d: '你没参与，你只是看见了。但看见本身就会改变你。目击者、救援者、家属，都可能出现和当事人相似的症状。', tag: 'Pearlman & Saakvitne, 1995' },
    { t: '道德创伤', en: 'Moral Injury', d: '当一个人做了违背自己判断的事——哪怕是为了保护别人——伤口会留在价值层面，而不是情绪层面。它表现为羞耻，不是恐惧。', tag: 'Shay, 1994' }
  ];

  const MOOD_WORDS = ['平静', '疲惫', '空', '焦躁', '委屈', '麻木', '想哭', '绷着', '孤单', '还好', '松了一口气', '被理解了', '说不清'];

  const HEADLINES = [
    { q: '你不是矫情，你只是累了', go: 'mood', cta: '去情绪日记' },
    { q: '说出名字，就已经在往外走了', go: 'library', cta: '去知识库' },
    { q: '六个人，同一夜。你在谁身上醒来？', go: 'see', cta: '去六个故事' }
  ];

  const TEST_ITEMS = [
    '最近两周，我做事时提不起劲，也觉得没什么意思',
    '最近两周，我心里发沉、发闷，怎么都高兴不起来',
    '最近两周，我很难入睡，或者睡了也累',
    '最近两周，我没什么胃口，或者吃得比平时多很多',
    '最近两周，我觉得自己让所有人失望了',
    '最近两周，我很难集中注意力',
    '最近两周，我说话和动作比平时慢，或者烦躁得坐不住',
    '最近两周，我有过"不如算了"的念头'
  ];
  const TEST_OPTS = [['完全没有', 0], ['有几天', 1], ['一半以上', 2], ['几乎每天', 3]];

  const AI_REPLIES = [
    { k: ['累', '疲', '困', '撑不住', '熬'], r: '听起来你已经撑了挺久了。这句"累"背后，是什么让你一直没停下来？' },
    { k: ['没意思', '空', '麻木', '无聊'], r: '空的感觉有时候比疼更难熬，因为它没有具体的形状。这种空，是从什么时候开始的？' },
    { k: ['考试', '作业', '论文', '绩点', '挂科'], r: '学业这件事，压下来的时候是整块的。现在最让你喘不过气的，是哪一件？' },
    { k: ['家里', '爸妈', '父母', '妈', '爸'], r: '家里的事最难说，因为说不清是爱还是压力。你最近和他们之间，发生了什么？' },
    { k: ['朋友', '室友', '同学', '孤独', '没人'], r: '身边有人，却觉得没人能说——这种感觉很常见，也很耗人。你希望有人怎么对你？' },
    { k: ['分手', '喜欢', '恋爱', '他', '她'], r: '关系里的事，往往不是"对错"能解开的。你现在最难受的，是想念，还是不甘心？' },
    { k: ['睡不着', '失眠', '半夜', '醒'], r: '夜里想事情会放大一切。你现在躺着的时候，脑子里循环的是哪一句？' },
    { k: ['死', '不想活', '自杀', '消失', '结束'], r: '你愿意说出来，我很在意。这种念头出现的时候，你身边有人吗？如果现在很危险，请立刻打 12356，24 小时有人接。我会一直在这儿。' },
    { k: ['谢谢', '好', '嗯', '是的'], r: '嗯，我在听。你可以慢慢说，不用组织得很好。' }
  ];
  const AI_FALLBACK = [
    '我在。你可以再多说一点，不用有条理。',
    '这句话我听到了。它让你最难受的部分是什么？',
    '说出来的这一步不容易。你现在身体上有什么感觉？',
    '如果只能改一件事，你最想改哪一件？'
  ];

  /* ==================== 页面：首页 ==================== */
  function pHome() {
    const todayMood = S.moods.filter((m) => m.day === dayKey()).length;
    const total = S.moods.length;

    // 共情档案：已走过几个视角、下一个是谁
    const seen = visitedIds();
    const pm = playMap();
    const isSeen = (id) => seen.indexOf(id) >= 0 || !!pm[id];
    const visitedCount = ROLES.filter((r) => isSeen(r.id)).length;
    const nextRole = ROLES.find((r) => !isSeen(r.id)) || null;

    const recBreathe = { go: 'breathe', t: '4-7-8 呼吸', d: '四分钟，把心跳按下来。适合现在就很紧的时候。', m: '约 4 分钟' };
    const recLanding = { go: 'landing', t: '5-4-3-2-1 着陆', d: '用五个感官把自己拉回现在。适合脑子停不下来的时候。', m: '约 3 分钟' };
    let recCards;
    if (!visitedCount) {
      recCards = [
        recBreathe,
        recLanding,
        { go: 'cbt', t: '三栏表', d: '把"我不行"拆成可以检查的句子。', m: '约 6 分钟' },
        { go: 'see', t: '六个故事', d: '走进六个人的那一夜，看见自己为什么说不出口。', m: '每个 3 分钟' }
      ];
    } else if (nextRole) {
      recCards = [
        { href: 'play.html?c=' + encodeURIComponent(nextRole.id), t: '下一个视角：' + nextRole.name + '（' + nextRole.concept + '）', d: nextRole.line, m: '约 3 分钟' },
        recBreathe,
        recLanding
      ];
    } else {
      recCards = [
        { go: 'grow', t: '回顾：你的共情档案', d: '六条线都走过了。回去看看它们放在一起的样子。', m: '约 1 分钟' },
        recBreathe,
        recLanding
      ];
    }
    const recHtml = (c) => {
      const inner = '<div class="rt">' + c.t + '</div><div class="rd">' + c.d + '</div><div class="rm">' + c.m + '</div>';
      return c.href
        ? '<a class="rec" href="' + c.href + '">' + inner + '</a>'
        : '<div class="rec" data-go="' + c.go + '">' + inner + '</div>';
    };
    const adv = recommend();
    const advCard = adv
      ? '<div class="card clk rec-adv" data-go="' + adv.go + '">' +
        '<div class="ra-label">给你的建议</div>' +
        '<div class="ra-t">' + adv.title + '</div>' +
        '<div class="ra-d">' + adv.desc + '</div>' +
        '</div>'
      : '';

    const grid8 = [
      { t: '情绪急救', icon: 'sos', go: 'cat-sos', d: '呼吸 · 着陆 · 热线' },
      { t: '自助练习', icon: 'cbt', go: 'cat-practice', d: '三栏表 · 日记 · 感恩 · 睡眠' },
      { t: '了解自己', icon: 'library', go: 'cat-know', d: '故事 · 自查 · 知识库' }
    ];

    const played = ROLES.map((r) => pm[r.id]).filter(Boolean);
    const avgSilence = played.length
      ? Math.round(played.reduce((a, p) => a + (Number(p.silence) || 0), 0) / played.length)
      : null;
    const totalRec = S.moods.length + S.echoes.length + S.cbt.length + S.tests.length + S.gratitude.length + S.sleeps.length;
    const lastP = lastPlay();
    const FALLBACK_BARS = [38, 62, 48, 86];
    const costBars = [0, 1, 2, 3].map((c, i) => {
      const b = lastP && lastP.byCost && lastP.byCost[String(c)];
      return b && b.n ? Math.max(12, Math.min(100, Number(b.nonIntervene) || 0)) : FALLBACK_BARS[i];
    });
    const firstRole = nextRole || ROLES[0];

    const hero = '<div class="hero">' +
      '<div class="hero-copy">' +
      '<p class="hero-line">你不是不想帮。<br>你是话到嘴边，<br>又咽回去了。</p>' +
      '<p class="hero-sub">六个人，同一栋楼，同一夜。走进其中一个的三分钟。</p>' +
      '<div class="hero-cta">' +
      '<a class="btn" href="play.html?c=' + encodeURIComponent(firstRole.id) + '">开始第一次体验</a>' +
      '<button class="btn ghost" type="button" data-go="see">看六个人</button>' +
      '</div></div>' +
      '<div class="hero-card" aria-hidden="true">' +
      '<div class="hc-t">我的共情档案</div>' +
      '<div class="hc-nums">' +
      '<div class="hc-n"><b>' + visitedCount + '<i>/6</i></b><span>走过</span></div>' +
      '<div class="hc-n"><b>' + (avgSilence == null ? '—' : avgSilence) + '</b><span>沉默</span></div>' +
      '</div>' +
      '<div class="hc-bars">' + costBars.map((h) => '<i style="height:' + h + '%"></i>').join('') + '</div>' +
      '<div class="hc-dots">' + [0, 1, 2].map((i) => '<i' + (i < visitedCount ? ' class="on"' : '') + '></i>').join('') + '</div>' +
      '</div></div>';

    const statusbar = '<div class="statusbar" data-go="grow" role="button" tabindex="0">' +
      '<span class="sb-stat">走过 <b>' + visitedCount + '/6</b></span><span class="sb-sep">·</span>' +
      '<span class="sb-stat">沉默指数 <b>' + (avgSilence == null ? '—' : avgSilence) + '</b></span><span class="sb-sep">·</span>' +
      '<span class="sb-stat">记录 <b>' + totalRec + '</b> 次</span><span class="sb-sep">·</span>' +
      '<span class="sb-stat">连续 <b>' + streak() + '</b> 天</span>' +
      '</div>';

    const doy = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
    const hd = HEADLINES[doy % HEADLINES.length];
    const headline = '<div class="card clk headline" data-go="' + hd.go + '">' +
      '<div class="hl-q">「' + hd.q + '」</div><div class="hl-cta">' + hd.cta + ' ›</div></div>';

    return [
      hero,

      statusbar,

      '<div class="hello">',
      '  <div class="h1">' + hourGreet() + '。' + (total ? '今天已经记了 ' + todayMood + ' 次。' : '先坐一会儿吧。') + '</div>',
      '  <div class="h2">' + todayLabel() + ' · 这里不用你表现得好</div>',
      '</div>',

      '<div class="whoami">',
      '  <div class="wa-h">你今天是哪一种</div>',
      '  <button class="wa-b" data-go="mood"><b>我自己最近不太好</b><span>记一笔、喘口气、找个人说说</span></button>',
      '  <button class="wa-b wa-b2" data-go="counselor"><b>我看见了别人不太好</b><span>六种「不敢开口」，先练一遍</span></button>',
      '</div>',

      '<div class="searchbar">',
      '  <span class="si">⌕</span>',
      '  <input id="q" placeholder="搜一个练习、一个概念，或者你现在的心情">',
      '  <button id="qGo" type="button">去</button>',
      '</div>',

      '<div class="quick">',
      '  <button class="qk sos" data-go="sos"><span class="qi">' + ic('sos', 24) + '</span><span class="qt">我很难受</span></button>',
      '  <button class="qk" data-go="chat"><span class="qi">' + ic('talk', 24) + '</span><span class="qt">找人聊聊</span></button>',
      '  <button class="qk" data-go="breathe"><span class="qi">' + ic('breathe', 24) + '</span><span class="qt">先呼吸</span></button>',
      '  <button class="qk" data-go="library"><span class="qi">' + ic('library', 24) + '</span><span class="qt">我想了解</span></button>',
      '</div>',

      headline,

      '<div class="section-t">全部功能</div>',
      '<div class="grid8">',
      grid8.map((g) => '<button class="g8" data-go="' + g.go + '"><span class="gi">' + ic(g.icon, 22) + '</span><span class="gt">' + g.t + '</span><span class="gd">' + g.d + '</span></button>').join(''),
      '</div>',

      '<div class="section-t">今天试试这个</div>',
      '<div class="row-scroll">' + recCards.map(recHtml).join('') + '</div>',
      advCard,

      '<div class="section-t">社区</div>',
      '<div class="card clk" data-go="echo">',
      '  <div style="font-size:13.5px;color:var(--ink);margin-bottom:8px">回声墙</div>',
      '  <div style="font-size:12px;color:var(--dim);line-height:1.9">写一句说不出口的话，抽一句陌生人的。已经有人在这里留过话了。</div>',
      '</div>',

      '<div class="hr"></div>',
      '<p class="note">心链不提供诊断、治疗或危机干预。<br>如果有伤害自己的念头，请立刻拨打 12356。</p>'
    ].join('');
  }

  function routeSearch(raw) {
    const v = String(raw || '').trim();
    if (!v) { toast('想找什么？'); return; }
    if (/死|自杀|不想活|消失|结束/.test(v)) { location.hash = 'sos'; return; }
    if (/感恩/.test(v)) { location.hash = 'gratitude'; return; }
    if (/睡眠记录|睡眠/.test(v)) { location.hash = 'sleep'; return; }
    if (/睡|失眠|半夜|醒/.test(v)) { location.hash = 'landing'; return; }
    if (/呼吸|紧|慌|焦虑|心跳|怕/.test(v)) { location.hash = 'breathe'; return; }
    if (/想不|反刍|脑子|自责|没用/.test(v)) { location.hash = 'cbt'; return; }
    if (/测|自查|量表|多少分/.test(v)) { location.hash = 'test'; return; }
    if (/故事|案例|别人/.test(v)) { location.hash = 'see'; return; }
    if (/累|空|难|难受|烦|委屈|孤独/.test(v)) { location.hash = 'chat'; return; }
    location.hash = 'library';
  }

  function bHome(view) {
    const sb = $('.statusbar', view);
    if (sb) sb.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go('grow', true); } });
    const q = $('#q', view);
    const go2 = $('#qGo', view);
    if (q) {
      q.addEventListener('keydown', (e) => { if (e.key === 'Enter') routeSearch(q.value); });
      q.addEventListener('input', () => { const b = $('#qGo', view); if (b) b.disabled = !q.value.trim(); });
    }
    if (go2) {
      go2.disabled = !(q && q.value.trim());
      go2.addEventListener('click', () => routeSearch(q.value));
    }
  }

  /* ==================== 页面：分类二级页 ==================== */
  function catPage(title, sub, items) {
    return [
      '<div class="detail-head"><button class="back" data-go="home">‹</button><h2>' + title + '</h2></div>',
      '<p class="sub">' + sub + '</p>',
      '<div class="card cat-list">',
      items.map((it) => '<div class="li" data-go="' + it.go + '"><span class="lic">' + it.i + '</span><span class="lit"><b>' + it.t + '</b><span>' + it.d + '</span></span><span class="lia">›</span></div>').join(''),
      '</div>'
    ].join('');
  }
  function pCatSos() {
    return catPage('情绪急救', '现在很难受的话，挑一件做，两分钟就好。', [
      { icon: 'breathe', t: '呼吸放松', d: '4-7-8，四分钟把心跳按下来', go: 'breathe' },
      { icon: 'landing', t: '着陆练习', d: '5-4-3-2-1，把自己拉回现在', go: 'landing' },
      { i: '☎', t: '心理热线', d: '12356 · 24 小时 · 免费 · 匿名', go: 'sos' },
      { icon: 'sos', t: '危机三步', d: '收走危险物品 · 找一个人 · 必要时打 120', go: 'sos' }
    ]);
  }
  function pCatPractice() {
    return catPage('自助练习', '不用一次做完。写一栏、记一件，都算。', [
      { icon: 'cbt', t: '三栏表', d: '把脑子里那句话拿出来检查', go: 'cbt' },
      { icon: 'diary', t: '情绪日记', d: '先别管为什么，只说现在的感觉', go: 'mood' },
      { i: '❋', t: '感恩记录', d: '每天三件小事，给注意力换个方向', go: 'gratitude' },
      { i: '☾', t: '睡眠记录', d: '入睡、起床、质量，看见自己的节律', go: 'sleep' }
    ]);
  }
  function pCatKnow() {
    return catPage('了解自己', '知道它叫什么，就已经在往外走了。', [
      { icon: 'story', t: '六个故事', d: '走进六个人的那一夜', go: 'see' },
      { icon: 'test', t: '情绪自查', d: '八道题，看见一个大概的位置', go: 'test' },
      { icon: 'library', t: '知识库', d: '六个心理机制，一张一张解锁', go: 'library' },
      { i: '◈', t: '我的共情档案', d: '走过的视角，放在一起的样子', go: 'grow' }
    ]);
  }

  /* ==================== 页面：感恩记录 ==================== */
  const GRAT_PH = ['比如：今天的一口热水', '比如：有人回了我一句', '比如：一段没下雨的路'];
  function pGratitude() {
    const today = S.gratitude.filter((g) => g.day === dayKey());
    const list = S.gratitude.slice(-5).reverse();
    return [
      '<div class="detail-head"><button class="back" data-go="cat-practice">‹</button><h2>感恩记录</h2></div>',
      '<p class="sub">每天写三件小事。不用是大事，<br>一口热水、一句回复、一段没下雨的路，都算。</p>',
      today.length ? '<div class="card"><div style="font-size:12px;color:var(--dim);margin-bottom:8px">今天已记录</div><div style="font-size:13px;line-height:2">' + today[today.length - 1].items.filter(Boolean).map(esc).join('<br>') + '</div></div>' : '',
      '<div class="card"><div class="three-col">',
      [0, 1, 2].map((i) => '<div><label>第 ' + (i + 1) + ' 件</label><textarea id="g' + i + '" style="min-height:48px" placeholder="' + GRAT_PH[i] + '"></textarea></div>').join(''),
      '</div></div>',
      '<button class="btn" id="gSave">记下今天</button>',
      list.length ? '<div class="section-t">最近写下的</div>' + list.map((g) => '<div class="card" style="font-size:12.5px;color:var(--dim);line-height:1.9"><b style="color:var(--ink);font-weight:400">' + esc(g.day) + '</b><br>' + g.items.filter(Boolean).map(esc).join('<br>') + '</div>').join('')
        : emptyState('❋', '还没有记录。<br>今天哪怕只写一件，也算数。', '<button class="btn ghost es-btn" id="gFirst">写第一件</button>'),
      '<p class="note">这不是要你乐观。是给注意力一个别的落点。</p>'
    ].join('');
  }
  function bGratitude(view) {
    const first = $('#gFirst', view);
    if (first) first.addEventListener('click', () => { const t = $('#g0', view); if (t) t.focus(); });
    const btn = $('#gSave', view);
    if (btn) btn.addEventListener('click', () => {
      const items = [0, 1, 2].map((i) => (($('#g' + i, view) || {}).value || '').trim());
      if (!items.some(Boolean)) { toast('写一件再存'); return; }
      S.gratitude.push({ day: dayKey(), items: items, at: Date.now() });
      save.gratitude();
      toast('记下了');
      render('gratitude');
    });
  }

  /* ==================== 页面：睡眠记录 ==================== */
  function pSleep() {
    const list = S.sleeps.slice(-7).reverse();
    const avg = S.sleeps.length ? S.sleeps.reduce((a, s) => a + (Number(s.hours) || 0), 0) / S.sleeps.length : 0;
    return [
      '<div class="detail-head"><button class="back" data-go="cat-practice">‹</button><h2>睡眠记录</h2></div>',
      '<p class="sub">记入睡和起床的时间，给昨晚打个分。<br>不用精确到分钟，大概就好。</p>',
      '<div class="card">',
      '  <div class="sleep-row"><label>昨晚入睡</label><input type="time" id="slBed" value="23:30"></div>',
      '  <div class="sleep-row"><label>今早起床</label><input type="time" id="slWake" value="07:00"></div>',
      '  <div class="sleep-row"><label>睡得怎么样</label><div class="q-opts" id="slQ">' + [1, 2, 3, 4, 5].map((n) => '<button class="q-o" data-v="' + n + '">' + n + '</button>').join('') + '</div></div>',
      '  <div class="slider-val"><span>1 · 很糟</span><span>5 · 很好</span></div>',
      '</div>',
      '<button class="btn" id="slSave">记下这一晚</button>',
      S.sleeps.length ? '<div class="section-t">平均时长 ' + avg.toFixed(1) + ' 小时</div>' : '',
      list.length ? '<div class="section-t">最近几晚</div>' + list.map((s) => '<div class="metric-row"><span>' + esc(s.day) + '</span><b>' + esc(s.bed) + ' → ' + esc(s.wake) + ' · ' + (Number(s.hours) || 0).toFixed(1) + ' 小时 · 质量 ' + s.quality + '</b></div>').join('')
        : emptyState('☾', '还没有记录。<br>今晚睡前往这儿放一行就好。', '<button class="btn ghost es-btn" id="slFirst">记第一晚</button>'),
      '<p class="note">时长是估算：起床减入睡，跨天自动加 24 小时。</p>'
    ].join('');
  }
  function bSleep(view) {
    let q = 3;
    $$('#slQ .q-o', view).forEach((b) => b.addEventListener('click', () => {
      q = Number(b.dataset.v);
      $$('#slQ .q-o', view).forEach((x) => x.classList.toggle('on', x === b));
    }));
    const d = $('#slQ .q-o[data-v="3"]', view);
    if (d) d.classList.add('on');
    const first = $('#slFirst', view);
    if (first) first.addEventListener('click', () => { const t = $('#slBed', view); if (t) t.focus(); });
    const btn = $('#slSave', view);
    if (btn) btn.addEventListener('click', () => {
      const bed = (($('#slBed', view) || {}).value || '').trim();
      const wake = (($('#slWake', view) || {}).value || '').trim();
      if (!bed || !wake) { toast('填一下时间'); return; }
      const bm = bed.split(':').map(Number), wm = wake.split(':').map(Number);
      let hours = (wm[0] * 60 + wm[1] - (bm[0] * 60 + bm[1])) / 60;
      if (hours <= 0) hours += 24;
      S.sleeps.push({ day: dayKey(), bed: bed, wake: wake, quality: q, hours: Math.round(hours * 10) / 10, at: Date.now() });
      save.sleeps();
      toast('记下了');
      render('sleep');
    });
  }

  /* ==================== 页面：急救 ==================== */
  function pSos() {
    return [
      '<div class="detail-head"><button class="back" data-go="home">‹</button><h2>情绪急救</h2></div>',
      '<p class="sub">如果你现在很难受，先别读太多。<br>挑一件做，两分钟就好。</p>',

      '<div class="card clk" data-go="breathe" style="border-color:#efd4c9;background:var(--clay-soft)">',
      '  <div style="font-size:15px;color:#a85e48;margin-bottom:7px">◍ 跟我呼吸四分钟</div>',
      '  <div style="font-size:12px;color:#b8795f;line-height:1.9">最快把心跳降下来的办法，不用动脑。</div>',
      '</div>',

      '<div class="card clk" data-go="landing">',
      '  <div style="font-size:15px;margin-bottom:7px">◎ 把自己拉回现在</div>',
      '  <div style="font-size:12px;color:var(--dim);line-height:1.9">5-4-3-2-1，用五个感官。脑子转不停的时候用。</div>',
      '</div>',

      '<div class="section-t">直接找人</div>',
      '<a class="hot" href="tel:12356" data-num="12356"><span>全国心理援助热线<small>24 小时 · 免费 · 匿名</small></span><span class="arw"><b>12356</b><small>点击复制号码</small></span></a>',
      '<a class="hot" href="tel:01082951332" data-num="010-82951332"><span>北京心理危机干预中心<small>24 小时</small></span><span class="arw"><b>010-82951332</b><small>点击复制号码</small></span></a>',
      '<a class="hot" href="tel:4001619995" data-num="400-161-9995"><span>希望 24 热线<small>24 小时</small></span><span class="arw"><b>400-161-9995</b><small>点击复制号码</small></span></a>',

      '<div class="section-t">如果你现在就在危险里</div>',
      '<div class="card" style="font-size:12.5px;color:var(--ink-2);line-height:2.05">',
      '1. 把身边的危险物品收起来，或者离开那个地方。<br>',
      '2. 给一个人打电话，说"我现在不太好，你能陪我一会儿吗"。<br>',
      '3. 如果已经做了伤害自己的事，打 120。<br><br>',
      '<span style="color:var(--faint)">这些话不是敷衍。它们是最有效的三件事。</span>',
      '</div>',

      '<div class="section-t">缓过来以后</div>',
      '<div class="card clk" data-go="mood"><div style="font-size:13.5px;margin-bottom:6px">记下这一刻</div><div style="font-size:11.5px;color:var(--dim)">下次难受的时候，你能看见自己是走过来了的。</div></div>'
    ].join('');
  }

  /* ==================== 页面：呼吸 ==================== */
  function pBreathe() {
    return [
      '<div class="detail-head"><button class="back" data-go="home">‹</button><h2>4-7-8 呼吸</h2></div>',
      '<p class="sub">吸气 4 秒 · 屏住 7 秒 · 呼气 8 秒。<br>跟着圆走，不用数得特别准。</p>',
      '<div class="breath-wrap">',
      '  <div class="breath-circle" id="bc"><div class="bt" id="bt">准备好<br>就点开始</div></div>',
      '  <div class="breath-count" id="bcn">已完成 0 轮 · 累计 ' + S.breaths + ' 轮</div>',
      '</div>',
      '<button class="btn" id="bStart">开始</button>',
      '<p class="note">做四轮就够了。做完如果还是紧，就再做四轮。<br>这不是玄学，呼气比吸气长会让副交感神经接管。</p>'
    ].join('');
  }

  let breathTimer = null, breathRunning = false, breathRound = 0;
  function bBreathe(view) {
    const circle = $('#bc', view);
    const label = $('#bt', view);
    const counter = $('#bcn', view);
    const btn = $('#bStart', view);

    function stop() {
      breathRunning = false;
      clearTimeout(breathTimer);
      if (circle) circle.classList.remove('inhale');
      if (btn) btn.textContent = '继续';
      if (breathRound > 0) {
        S.breaths += breathRound;
        save.breaths();
      }
      breathRound = 0;
    }

    function phase(name, ms, next) {
      if (!breathRunning) return;
      if (name === 'inhale') { circle.classList.add('inhale'); label.innerHTML = '吸气<br>4'; }
      if (name === 'hold') { label.innerHTML = '屏住<br>7'; }
      if (name === 'exhale') { circle.classList.remove('inhale'); label.innerHTML = '呼气<br>8'; }
      breathTimer = setTimeout(() => {
        if (!breathRunning) return;
        if (name === 'exhale') {
          breathRound++;
          counter.textContent = '已完成 ' + breathRound + ' 轮 · 累计 ' + (S.breaths + breathRound) + ' 轮';
        }
        next();
      }, ms);
    }

    function cycle() {
      phase('inhale', 4000, () => phase('hold', 7000, () => phase('exhale', 8000, cycle)));
    }

    if (circle) circle.addEventListener('click', () => { if (btn) btn.click(); });

    if (btn) btn.addEventListener('click', () => {
      if (breathRunning) { stop(); return; }
      breathRunning = true;
      btn.textContent = '停下';
      cycle();
    });

    // 离开页面时清理
    window.__onLeave = stop;
  }

  /* ==================== 页面：着陆 ==================== */
  const LAND_STEPS = [
    { n: 5, t: '看见的', d: '环顾四周，找出 5 样你能看见的东西。不用特别，一堵墙、一根线、一个杯子都行。', ph: '比如：桌角、灯、窗外的树、手指、地上的影子' },
    { n: 4, t: '摸到的', d: '找 4 样你能摸到的东西，说出它的温度和质地。', ph: '比如：衣服的布、桌面的凉、椅子的硬、自己的手背' },
    { n: 3, t: '听到的', d: '停下来听，找出 3 种声音。远的近的都算。', ph: '比如：空调声、楼道脚步、自己的呼吸' },
    { n: 2, t: '闻到的', d: '找 2 种气味。没有的话，回忆两个你喜欢的味道。', ph: '比如：洗衣液、雨后的土、饭味' },
    { n: 1, t: '尝到的', d: '找出 1 种味道。喝一口水，或者只是感受口腔里的味道。', ph: '比如：水的淡、牙膏的凉' }
  ];

  function pLanding() {
    return [
      '<div class="detail-head"><button class="back" data-go="home">‹</button><h2>5-4-3-2-1 着陆</h2></div>',
      '<p class="sub">这个方法的作用是：把注意力从脑子里拉回到身体上。<br>一步一步来，写不写都行。</p>',
      LAND_STEPS.map((s, i) => (
        '<div class="card">' +
          '<div style="font-size:11px;color:var(--faint);letter-spacing:.14em;margin-bottom:9px">第 ' + (i + 1) + ' 步 · ' + s.n + ' 样' + s.t + '</div>' +
          '<div style="font-size:13.5px;line-height:1.95;margin-bottom:12px">' + s.d + '</div>' +
          '<textarea placeholder="' + s.ph + '" style="min-height:52px"></textarea>' +
        '</div>'
      )).join(''),
      '<button class="btn" id="landDone">做完了</button>',
      '<p class="note">做完之后，注意一下：肩膀是不是松了一点？<br>如果还是紧，就去「呼吸」那边做四轮。</p>'
    ].join('');
  }

  function bLanding(view) {
    const btn = $('#landDone', view);

    if (btn) btn.addEventListener('click', () => { toast('做完了。慢慢来。'); location.hash = 'home'; });
  }

  /* ==================== 页面：AI 倾听 ==================== */
  function pChat() {
    const msgs = S.chat.slice(-40);
    const quick = ['我最近很累', '我睡不着', '说不清，就是难受', '有件事我不知道该不该说'];

    const body = msgs.length
      ? msgs.map((m) =>
          '<div class="msg ' + (m.me ? 'me' : 'ta') + '">' +
          '<div class="bubble">' + esc(m.text) + '</div>' +
          (m.at ? '<div class="ts">' + timeOf(m.at) + '</div>' : '') +
          '</div>').join('')
      : '<div class="msg ta"><div class="bubble">' + (TALKER ? esc(TALKER.greeting()) : '我在。今天怎么样？') + '</div></div>';

    const starters = msgs.length ? '' :
      '<div class="starters" id="starters">' +
      quick.map((q) => '<button class="starter" type="button">' + q + '</button>').join('') +
      '</div>';

    return [
      '<div class="chatpage">',
      '  <div class="detail-head"><button class="back" data-go="home">‹</button><h2>找人聊聊</h2></div>',
      '  <p class="sub" style="margin-bottom:16px">这里不会评价你，也不会给建议。你说什么都在。</p>',
      '  <div class="chat" id="chatBox">' + body + '</div>',
      starters,
      '  <div class="chat-in">',
      '    <input id="chatInput" placeholder="说点什么…" autocomplete="off">',
      '    <button id="chatSend" aria-label="发送">' + ic('send', 18) + '</button>',
      '  </div>',
      '  <p class="note" style="margin-top:12px">这不是真的咨询师。如果你需要真的有人，去「我」里看热线。</p>',
      '</div>'
    ].join('');
  }

  function timeOf(ts) {
    try {
      const d = new Date(ts);
      return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    } catch (e) { return ''; }
  }

  function bChat(view) {
    const box = $('#chatBox', view);
    const input = $('#chatInput', view);
    const send = $('#chatSend', view);
    const starters = $('#starters', view);

    function toBottom(smooth) {
      if (!box) return;
      requestAnimationFrame(() => {
        box.scrollTo({ top: box.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
      });
    }

    function reply(text) {
      if (TALKER) {
        try { return TALKER.reply(text).text; } catch (e) {}
      }
      // 极端兜底：引擎没加载时也不能冷场
      return '我听到了。可以再多说一点吗？';
    }

    function push(text, me, at) {
      const wrap = document.createElement('div');
      wrap.className = 'msg ' + (me ? 'me' : 'ta');
      wrap.innerHTML = '<div class="bubble">' + esc(text) + '</div>' +
        (at ? '<div class="ts">' + timeOf(at) + '</div>' : '');
      box.appendChild(wrap);
      toBottom(true);
    }

    function showTyping() {
      const el = document.createElement('div');
      el.className = 'msg ta typing';
      el.id = 'typing';
      el.innerHTML = '<div class="bubble"><i></i><i></i><i></i></div>';
      box.appendChild(el);
      toBottom(true);
    }

    function hideTyping() {
      const el = document.getElementById('typing');
      if (el) el.remove();
    }

    function doSend(text) {
      const v = (text != null ? text : (input.value || '')).trim();
      if (!v) return;
      if (input) input.value = '';
      if (starters && starters.parentNode) starters.remove();

      const at = Date.now();
      push(v, true, at);
      S.chat.push({ text: v, me: true, at: at });
      save.chat();

      showTyping();
      const delay = 650 + Math.min(1400, v.length * 55);
      setTimeout(() => {
        hideTyping();
        const r = reply(v);
        push(r, false, Date.now());
        S.chat.push({ text: r, me: false, at: Date.now() });
        save.chat();
      }, delay);
    }

    if (send) send.addEventListener('click', () => doSend());
    if (input) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); }
      });
    }
    if (starters) {
      starters.querySelectorAll('.starter').forEach((b) => {
        b.addEventListener('click', () => doSend(b.textContent));
      });
    }

    // 进页面就滚到底
    setTimeout(() => toBottom(false), 60);
  }

  /* ==================== 页面：回声墙 ==================== */
  function pEcho() {
    const mine = S.echoes || [];
    return [
      '<div class="detail-head"><button class="back" data-go="home">‹</button><h2>回声墙</h2></div>',
      '<p class="sub">写一句你说不出口的话。<br>然后，随机收到一句陌生人的。</p>',
      '<textarea id="echoInput" maxlength="60" placeholder="不用写得好。写出来就行。最多 60 字。"></textarea>',
      '<button class="btn" id="echoSend">放进心链</button>',
      '<div class="section-t">收到的回声</div>',
      '<div class="echo-card empty" id="echoShow">还没抽。点下面。</div>',
      '<button class="btn ghost" id="echoDraw">抽一句陌生人的话</button>',
      mine.length ? '<div class="section-t">你说过的（' + mine.length + '）</div>' +
        mine.slice(-5).reverse().map((e) => '<div class="card" style="font-size:12.5px;color:var(--dim);line-height:1.9">' + esc(e.text) + '</div>').join('')
        : emptyState('“', '你还没留过话。<br>写一句，放进心链。', '<button class="btn ghost es-btn" id="echoFirst">写一句</button>'),
      '<div class="hr"></div>',
      '<p class="note">匿名。不留名字，不做关注。说完就走。</p>'
    ].join('');
  }

  function bEcho(view) {
    const input = $('#echoInput', view), send = $('#echoSend', view);
    const draw = $('#echoDraw', view), show = $('#echoShow', view);
    const first = $('#echoFirst', view);
    if (first) first.addEventListener('click', () => { if (input) input.focus(); });

    const POOL = ['今晚我也一个人在楼道里站了很久。', '我不知道该跟谁说，所以打在这里。', '我妈打电话来，我说我挺好的。', '有时候不是想死，是想停下来。', '今天有一个人对我笑了一下，我记到现在。', '希望明天能好一点吧，就一点。'];
    const localDraw = () => {
      show.classList.remove('empty');
      show.textContent = POOL[Math.floor(Math.random() * POOL.length)];
    };

    if (send) send.addEventListener('click', async () => {
      const t = (input.value || '').trim();
      if (t.length < 2) { toast('再写一点'); return; }
      send.disabled = true;
      S.echoes.push({ text: t, at: Date.now() });
      save.echoes();
      if (window.HLNet) { try { await window.HLNet.postEcho(t); } catch (e) {} }
      input.value = '';
      toast('放进去了');
      render('echo');
    });

    if (draw) draw.addEventListener('click', async () => {
      draw.disabled = true;
      show.classList.add('empty');
      show.textContent = '正在读取…';
      let got = null, failed = false;
      if (window.HLNet) { try { got = await window.HLNet.drawEcho(); } catch (e) { failed = true; } }
      if (got && got.text) {
        show.classList.remove('empty');
        show.textContent = got.text;
      } else if (failed) {
        show.classList.add('empty');
        show.innerHTML = '<div>网络没有接通。<br><button class="btn ghost es-btn" id="echoRetry">重试</button> <button class="btn ghost es-btn" id="echoLocal">抽一句本地的</button></div>';
        const retry = $('#echoRetry', view);
        if (retry) retry.addEventListener('click', () => draw.click());
        const local = $('#echoLocal', view);
        if (local) local.addEventListener('click', localDraw);
      } else {
        localDraw();
      }
      draw.disabled = false;
    });
  }

  /* ==================== 页面：情绪日记 ==================== */
  function pMood() {
    const today = S.moods.filter((m) => m.day === dayKey());
    const last = today.length ? today[today.length - 1] : null;
    return [
      '<div class="detail-head"><button class="back" data-go="home">‹</button><h2>情绪日记</h2></div>',
      '<p class="sub">' + todayLabel() + '<br>先别管为什么，只说你现在的感觉。</p>',
      today.length ? '<div class="card"><div style="font-size:12px;color:var(--dim);margin-bottom:8px">今天第 ' + today.length + ' 次</div><div style="font-size:15px">' + esc(last.word) + ' · 强度 ' + last.intensity + '</div>' + (last.note ? '<div style="font-size:12px;color:var(--dim);margin-top:9px;line-height:1.9">' + esc(last.note) + '</div>' : '') + '</div>' : '',
      '<div class="section-t">现在最接近哪个词</div>',
      '<div class="moodwords">' + MOOD_WORDS.map((w) => '<button class="mw' + (S.draft.word === w ? ' on' : '') + '" data-word="' + w + '">' + w + '</button>').join('') + '</div>',
      '<div class="section-t">有多强</div>',
      '<div class="slider-wrap"><input type="range" id="moodRange" min="1" max="10" step="1" value="' + S.draft.intensity + '"><div class="slider-val"><span>1 · 一点点</span><span>10 · 撑不住</span></div></div>',
      '<div class="section-t">想补一句话就说（可不填）</div>',
      '<textarea id="moodNote" placeholder="没人会看到。只存在你这台设备上。">' + esc(S.draft.note) + '</textarea>',
      '<button class="btn" id="saveMood"' + (S.draft.word ? '' : ' disabled') + '>记下这一刻</button>',
      '<p class="note">记录只存在本机。你随时可以删。</p>'
    ].join('');
  }

  function bMood(view) {
    $$('.mw', view).forEach((b) => b.addEventListener('click', () => {
      S.draft.word = b.dataset.word;
      $$('.mw', view).forEach((x) => x.classList.toggle('on', x === b));
      const btn = $('#saveMood', view);
      if (btn) btn.disabled = false;
    }));
    const range = $('#moodRange', view);
    if (range) range.addEventListener('input', () => { S.draft.intensity = Number(range.value); });
    const note = $('#moodNote', view);
    if (note) note.addEventListener('input', () => { S.draft.note = note.value; });
    const btn = $('#saveMood', view);

    if (btn) btn.addEventListener('click', () => {
      if (!S.draft.word) { toast('先选一个词'); return; }
      S.moods.push({ day: dayKey(), word: S.draft.word, intensity: S.draft.intensity, note: S.draft.note.trim(), at: Date.now() });
      save.moods();
      if (window.HLNet) { try { window.HLNet.postMood({ word: S.draft.word, intensity: S.draft.intensity, day: dayKey() }); } catch (e) {} }
      S.draft = { word: null, intensity: 5, note: '' };
      toast('记下了');
      render('mood');
    });
  }

  /* ==================== 页面：六个故事 ==================== */
  function pSee() {
    return [
      '<div class="detail-head"><button class="back" data-go="home">‹</button><h2>六个故事</h2></div>',
      '<p class="sub">六个普通人，同一栋楼，同一夜。<br>你走进其中一个的三分钟。</p>',
      '<div class="roles">',
      ROLES.map((r) => (
        '<div class="card clk role" data-role="' + r.id + '">' +
          '<img class="thumb" src="assets/chars/' + r.id + '.webp" alt="" loading="lazy">' +
          '<div class="body"><div class="nm">' + r.name + '</div>' +
          '<div class="rl">' + r.clock + ' · ' + r.role + '</div>' +
          '<div class="cd">' + r.concept + '</div>' +
          '<div class="dm">' + r.line + '</div></div></div>'
      )).join(''),
      '</div>',
      '<p class="note">每条线背后都有一个真实的心理机制。走完会给你一张概念卡。</p>'
    ].join('');
  }

  function bSee(view) {
    $$('.role', view).forEach((el) => el.addEventListener('click', () => {
      if (el.dataset.role) location.href = 'play.html?c=' + encodeURIComponent(el.dataset.role);
    }));
  }

  /* ==================== 页面：认知三栏表 ==================== */
  function pCbt() {
    const list = S.cbt.slice(-3).reverse();
    return [
      '<div class="detail-head"><button class="back" data-go="home">‹</button><h2>三栏表</h2></div>',
      '<p class="sub">把脑子里那句话写下来，然后问它三个问题。<br>不用一次做完，写一栏也行。</p>',
      '<div class="card">',
      '  <div class="three-col">',
      '    <div><label>发生了什么</label><textarea id="c1" placeholder="客观一点。只写事实，不写评价。"></textarea></div>',
      '    <div><label>当时脑子里那句话</label><textarea id="c2" placeholder="比如：我搞砸了，所有人都会知道。"></textarea></div>',
      '    <div><label>换成另一种说法</label><textarea id="c3" placeholder="这句话有多少证据？如果是朋友遇到，你会怎么跟他说？"></textarea></div>',
      '  </div>',
      '</div>',
      '<button class="btn" id="cbtSave">存下来</button>',
      list.length ? '<div class="section-t">最近的练习</div>' + list.map((x) => '<div class="card" style="font-size:12px;color:var(--dim);line-height:1.9"><b style="color:var(--ink);font-weight:400">' + esc(x.c1) + '</b><br>→ ' + esc(x.c3) + '</div>').join('')
        : emptyState('▤', '还没有存过练习。<br>写一栏就行，不用做完。', '<button class="btn ghost es-btn" id="cbtFirst">写第一栏</button>'),
      '<p class="note">这个方法叫认知重评，是 CBT 里最基础的一步。<br>它不是"想开点"，是把一句话拿出来检查。</p>'
    ].join('');
  }

  function bCbt(view) {
    const btn = $('#cbtSave', view);
    const first = $('#cbtFirst', view);
    if (first) first.addEventListener('click', () => { const t = $('#c1', view); if (t) t.focus(); });

    if (btn) btn.addEventListener('click', () => {
      const c1 = ($('#c1', view).value || '').trim();
      const c2 = ($('#c2', view).value || '').trim();
      const c3 = ($('#c3', view).value || '').trim();
      if (!c1 && !c2 && !c3) { toast('写一点再存'); return; }
      S.cbt.push({ c1: c1, c2: c2, c3: c3, at: Date.now() });
      save.cbt();
      toast('存好了');
      render('cbt');
    });
  }

  /* ==================== 页面：情绪自查 ==================== */
  function pTest() {
    return [
      '<div class="detail-head"><button class="back" data-go="home">‹</button><h2>情绪自查</h2></div>',
      '<p class="sub">八道题，问的是最近两周。<br>这不是诊断，只是让你看见一个大概的位置。</p>',
      '<div id="testBody">',
      TEST_ITEMS.map((t, i) => (
        '<div class="q-item"><div class="qtx">' + (i + 1) + '. ' + t + '</div>' +
        '<div class="q-opts" data-i="' + i + '">' +
        TEST_OPTS.map((o, j) => '<button class="q-o" data-i="' + i + '" data-v="' + o[1] + '">' + o[0] + '</button>').join('') +
        '</div></div>'
      )).join(''),
      '</div>',
      '<button class="btn" id="testDone">看结果</button>',
      '<p class="note">如果你在第 8 题上选了「一半以上」或「几乎每天」，请直接去「急救」页，或者打 12356。<br>这个自查不能替代专业评估。</p>'
    ].join('');
  }

  function bTest(view) {
    const ans = {};
    $$('.q-o', view).forEach((b) => b.addEventListener('click', () => {
      const i = b.dataset.i;
      ans[i] = Number(b.dataset.v);
      $$('.q-o[data-i="' + i + '"]', view).forEach((x) => x.classList.toggle('on', x === b));
    }));
    const done = $('#testDone', view);
    if (done) done.addEventListener('click', () => {
      const n = Object.keys(ans).length;
      if (n < TEST_ITEMS.length) { toast('还差 ' + (TEST_ITEMS.length - n) + ' 题'); return; }
      const score = Object.values(ans).reduce((a, b) => a + b, 0);
      const danger = Number(ans['7']) >= 2;
      S.tests.push({ score: score, danger: danger, at: Date.now() });
      save.tests();

      let level, advice;
      if (score <= 4) { level = '很轻'; advice = '最近的状态整体还好。可以继续记录，留意变化。'; }
      else if (score <= 9) { level = '轻度'; advice = '有一些信号了。建议每天记一次情绪，练一练呼吸。'; }
      else if (score <= 15) { level = '中度'; advice = '这个程度值得找人聊聊。学校心理中心是免费的，去问问保密范围。'; }
      else { level = '偏重'; advice = '这个程度已经比较消耗了。建议尽快联系专业帮助，不用等到撑不住。'; }
      if (danger) advice += ' 你在第 8 题上选了较高的选项——请现在就打 12356，或者告诉一个你信得过的人。';

      const body = $('#testBody', view);
      if (body) body.innerHTML =
        '<div class="card" style="text-align:center;padding:32px 22px">' +
        '<div style="font-size:11px;color:var(--faint);letter-spacing:.14em;margin-bottom:12px">你的分数</div>' +
        '<div style="font-size:46px;color:var(--sage);line-height:1">' + score + '</div>' +
        '<div style="font-size:13px;color:var(--ink-2);margin-top:12px">' + level + '</div>' +
        '</div>' +
        '<div class="card" style="font-size:13px;line-height:2.05;color:var(--ink-2)">' + advice + '</div>';
      done.style.display = 'none';
    });
  }

  /* ==================== 页面：知识库 ==================== */
  // 概念 → 推荐练习（与 CONCEPTS 顺序一致）
  const KPRACTICE = [
    { go: 'cbt', label: '去练三栏表' },
    { go: 'gratitude', label: '去写感恩记录' },
    { go: 'mood', label: '去记情绪' },
    { go: 'echo', label: '去回声墙' },
    { go: 'breathe', label: '去呼吸' },
    { go: 'cbt', label: '去练三栏表' }
  ];
  function pLibrary() {
    // 六张概念卡按 CONCEPTS 顺序对应 ROLES 顺序
    const seen = visitedIds();
    const pm = playMap();
    const favs = getFavs();
    const isFav = (t) => favs.some((f) => f && f.t === t);
    return [
      '<div class="detail-head"><button class="back" data-go="home">‹</button><h2>知识库</h2></div>',
      '<p class="sub">六个心理机制。<br>知道它叫什么，就已经在往外走了。</p>',
      favs.length ? '<div class="section-t">我的收藏</div>' + favs.map((f) => '<div class="card" style="font-size:12.5px;color:var(--dim);line-height:1.9"><b style="color:var(--ink);font-weight:400">' + esc(f.t) + '</b>' + (f.from ? ' · 来自《' + esc(f.from) + '》' : '') + '<br>你在结局里按下了「这个词我想记住」。</div>').join('') : '',
      CONCEPTS.map((c, i) => {
        const role = ROLES[i];
        const on = seen.indexOf(role.id) >= 0 || !!pm[role.id];
        const kp = KPRACTICE[i];
        return '<div class="kcard' + (on ? ' on' : '') + '">' +
          (on ? '<span class="kbadge">已体验</span>' : '') +
          (isFav(c.t) ? '<span class="kbadge kfav">已收藏</span>' : '') +
          '<div class="kt">' + c.t + '</div><div class="ken">' + c.en + '</div>' +
          '<div class="kd">' + c.d + '</div><div class="kw">' + c.tag + '</div>' +
          (on
            ? '<div class="kfrom">来自《' + role.name + '》那条线</div>'
            : '<a class="kgo" href="play.html?c=' + encodeURIComponent(role.id) + '">未体验 · 去走一遍</a>') +
          '<div class="kact"><button class="btn ghost kpractice" data-go="' + kp.go + '">' + kp.label + ' ›</button></div>' +
          '</div>';
      }).join(''),
      '<p class="note">这些是科普，不是诊断依据。<br>如果你在自己身上看到很多，去「急救」或者找专业的人聊。</p>'
    ].join('');
  }

  /* ==================== 页面：成长 ==================== */
  function last7() {
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = dayKey(d);
      const items = S.moods.filter((m) => m.day === key);
      out.push({ key: key, label: (d.getMonth() + 1) + '/' + d.getDate(), avg: items.length ? items.reduce((a, m) => a + m.intensity, 0) / items.length : 0, n: items.length });
    }
    return out;
  }
  function streak() {
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const has = S.moods.some((m) => m.day === dayKey(d));
      if (has) n++; else if (i > 0) break;
    }
    return n;
  }
  function weekLetter() {
    const days = last7();
    const total = days.reduce((a, d) => a + d.n, 0);
    if (!total) return null;
    const withData = days.filter((d) => d.n);
    const avg = withData.reduce((a, d) => a + d.avg, 0) / withData.length;
    const words = {};
    S.moods.slice(-30).forEach((m) => { words[m.word] = (words[m.word] || 0) + 1; });
    const top = Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
    const L = [];
    L.push('这周你记了 ' + total + ' 次。');
    L.push('最常出现的是「' + (top[0] || '平静') + '」' + (top[1] ? '，其次是「' + top[1] + '」' : '') + '。');
    if (avg >= 7) L.push('平均强度 ' + avg.toFixed(1) + '，这一周不轻。你能记下来，已经是在照顾自己了。');
    else if (avg >= 4) L.push('平均强度 ' + avg.toFixed(1) + '，起起伏伏，但你在看着它。');
    else L.push('平均强度 ' + avg.toFixed(1) + '，这一周还算稳。稳的时候也值得被记住。');
    L.push('');
    L.push('有几天你什么都没写。没关系的，空着也是记录。');
    L.push('下周如果哪天特别难，就只打一个点，别的都不用做。');
    return L.join('\n');
  }

  function sleepBlock() {
    const ss = S.sleeps.slice(-7);
    if (!ss.length) return emptyState('☾', '还没有睡眠记录。<br>记一晚，就能看见自己的节律。', '<button class="btn ghost es-btn" data-go="sleep">去记一晚</button>');
    const avg = S.sleeps.reduce((a, s) => a + (Number(s.hours) || 0), 0) / S.sleeps.length;
    const W = 300, H = 80, max = 12;
    const pts = ss.map((s, i) => {
      const x = ss.length === 1 ? W / 2 : 10 + i * (W - 20) / (ss.length - 1);
      const y = H - 8 - Math.min(Number(s.hours) || 0, max) / max * (H - 16);
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    });
    return '<div class="card"><div style="font-size:12.5px;color:var(--dim);margin-bottom:10px">平均 <b style="color:var(--ink);font-weight:500">' + avg.toFixed(1) + '</b> 小时 · 最近 ' + ss.length + ' 晚</div>' +
      '<svg class="sleep-chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<polyline points="' + pts.map((p) => p.join(',')).join(' ') + '" style="fill:none;stroke:var(--sage);stroke-width:2;stroke-linecap:round;stroke-linejoin:round"/>' +
      pts.map((p) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.5" style="fill:var(--sage)"/>').join('') +
      '</svg></div>';
  }

  function pGrow() {
    const days = last7();
    const letter = weekLetter();
    const st = streak();

    // 我的共情档案
    const seen = visitedIds();
    const pm = playMap();
    const isSeen = (id) => seen.indexOf(id) >= 0 || !!pm[id];
    const visitedRoles = ROLES.filter((r) => isSeen(r.id));
    const played = ROLES.map((r) => pm[r.id]).filter(Boolean);
    const avgSilence = played.length
      ? Math.round(played.reduce((a, p) => a + (Number(p.silence) || 0), 0) / played.length)
      : 0;

    return [
      '<div class="detail-head"><button class="back" data-go="home">‹</button><h2>成长</h2></div>',
      '<p class="sub">不是要你变好。<br>是让你看见自己走过来了。</p>',
      '<div class="section-t">我的共情档案</div>',
      '<div class="hlp-stat">' +
      '<div class="bignum"><b><span data-count="' + visitedRoles.length + '">' + visitedRoles.length + '</span><i> / 6</i></b><span>走过</span></div>' +
      '<div class="bignum"><b><span data-count="' + avgSilence + '">' + avgSilence + '</span></b><span>平均沉默指数</span></div>' +
      '</div>',
      '<div class="puzzle' + (visitedRoles.length === ROLES.length ? ' complete' : '') + '">' + ROLES.map((r, i) => {
        const p = pm[r.id];
        const on = isSeen(r.id);
        const concept = (p && p.concept) || r.concept;
        const silence = p ? (Number(p.silence) || 0) : 0;
        const pos = ((i % 3) * 50) + '% ' + (Math.floor(i / 3) * 100) + '%';
        const tip = on
          ? esc(concept) + '<br>沉默 ' + silence + (p && p.dominant ? ' · ' + (DOM_NAME[p.dominant] || p.dominant) : '')
          : '未走过 · 点进去';
        return '<a class="pz' + (on ? ' on' : '') + '" href="play.html?c=' + encodeURIComponent(r.id) + '" style="background-position:' + pos + '">' +
          '<span class="pz-nm">' + r.name + (on ? ' · 沉默 ' + silence : '') + '</span>' +
          '<span class="pz-tip">' + tip + '</span></a>';
      }).join('') + '</div>',
      visitedRoles.length === ROLES.length ? '<p class="hlp-done">六条线你都走过了。这一夜的全貌，你现在知道了。</p>' : '',
      '<div class="section-t">最近七天</div>',
      '<div class="bars">' + days.map((d) => '<div class="bar' + (d.key === dayKey() ? ' today' : '') + '" style="height:' + (d.n ? Math.max(5, Math.round((d.avg / 10) * 100)) : 3) + '%"></div>').join('') + '</div>',
      '<div class="bar-x">' + days.map((d) => '<span>' + d.label + '</span>').join('') + '</div>',
      '<div class="section-t">这一周的信</div>',
      letter ? '<div class="letter">' + esc(letter) + '</div>' : emptyState('✎', '还没有记录。<br>去打第一个点，下周这里会有一封信。', '<button class="btn ghost es-btn" data-go="mood">去打第一个点</button>'),
      '<div class="section-t">我的练习</div>',
      '<div class="card clk" data-go="cbt"><div style="font-size:13.5px;margin-bottom:6px">三栏表 · 已存 ' + S.cbt.length + ' 条</div><div style="font-size:11.5px;color:var(--dim)">把"我不行"拆成可以检查的句子</div></div>',
      '<div class="card clk" data-go="test"><div style="font-size:13.5px;margin-bottom:6px">情绪自查 · 做过 ' + S.tests.length + ' 次' + (S.tests.length ? '，最近 ' + S.tests[S.tests.length - 1].score + ' 分' : '') + '</div><div style="font-size:11.5px;color:var(--dim)">八道题，看见自己大概的位置</div></div>',
      '<div class="card clk" data-go="breathe"><div style="font-size:13.5px;margin-bottom:6px">呼吸练习 · 累计 ' + S.breaths + ' 轮</div><div style="font-size:11.5px;color:var(--dim)">4-7-8，把心跳按下来</div></div>',
      '<div class="section-t">感恩记录</div>',
      S.gratitude.length ? S.gratitude.slice(-3).reverse().map((g) => '<div class="card" style="font-size:12.5px;color:var(--dim);line-height:1.9"><b style="color:var(--ink);font-weight:400">' + esc(g.day) + '</b><br>' + g.items.filter(Boolean).map(esc).join('<br>') + '</div>').join('')
        : emptyState('❋', '还没有感恩记录。<br>三件小事，给注意力换个落点。', '<button class="btn ghost es-btn" data-go="gratitude">去写一件</button>'),
      '<div class="section-t">睡眠</div>',
      sleepBlock(),
      '<div class="section-t">总览</div>',
      '<div class="metric-row"><span>情绪记录</span><b><span data-count="' + S.moods.length + '">' + S.moods.length + '</span> 次</b></div>',
      '<div class="metric-row"><span>连续天数</span><b><span data-count="' + st + '">' + st + '</span> 天</b></div>',
      '<div class="metric-row"><span>说过的话</span><b><span data-count="' + S.echoes.length + '">' + S.echoes.length + '</span> 句</b></div>',
      '<p class="note">所有数据存在你自己的设备上。<br>卸载应用，它就不存在了。</p>'
    ].join('');
  }


  /* ==================== 页面：给看见了却没开口的人 ==================== */
  function pCounselor() {
    const seen = ROLES.filter((r) => visitedIds().indexOf(r.id) >= 0).length;
    return [
      '<div class="detail-head"><button class="back" data-go="home">‹</button><h2>给看见了、却没开口的人</h2></div>',
      '<p class="sub">这个位置有名字。<br>可能是班级心理委员，可能是朋辈辅导员，也可能只是"那个同学"。</p>',

      '<div class="card" style="background:var(--sage-soft);border-color:#d5e2d3">',
      '  <div style="font-size:13.5px;line-height:2.1;color:var(--ink-2)">',
      '  你不会被要求"必须救谁"。<br>',
      '  这里只练一件事——<b style="font-weight:500;color:var(--ink)">怎么把第一句话说出来</b>。',
      '  </div>',
      '</div>',

      '<div class="section-t">第一步 · 先看六个人怎么没开口</div>',
      '<div class="card clk" data-go="see">',
      '  <div style="font-size:15px;margin-bottom:7px">六幕训练场</div>',
      '  <div style="font-size:12px;color:var(--dim);line-height:1.9">六个人，同一栋楼，同一夜。每一条线都是一种真实的"我没开口"，走完会给你这个机制的说明。</div>',
      '  <div style="font-size:11.5px;color:var(--sage);margin-top:11px">已走过 ' + seen + ' / 6</div>',
      '</div>',

      '<div class="section-t">第二步 · 看自己会在哪一步退回去</div>',
      '<div class="card clk" data-go="grow">',
      '  <div style="font-size:15px;margin-bottom:7px">我的开口倾向</div>',
      '  <div style="font-size:12px;color:var(--dim);line-height:1.9">沉默地图会告诉你：你在什么情况下最容易不开口，代价一高你就退多少。</div>',
      '</div>',

      '<div class="section-t">第三步 · 记住这六个机制</div>',
      '<div class="card clk" data-go="library">',
      '  <div style="font-size:15px;margin-bottom:7px">六种沉默的成因</div>',
      '  <div style="font-size:12px;color:var(--dim);line-height:1.9">旁观者效应、共情疲劳、心理距离、未处理的哀伤、替代性创伤、道德创伤。每个都有出处，可以直接拿去做班会。</div>',
      '</div>',

      '<div class="section-t">带一个班一起做</div>',
      '<div class="card">',
      '  <div style="font-size:13.5px;margin-bottom:9px">建一个班级码</div>',
      '  <div style="font-size:11.5px;color:var(--dim);line-height:1.9;margin-bottom:13px">全班做完六幕，你能看到班级整体的沉默分布。看不到任何个人数据。</div>',
      '  <button class="btn" id="mkGroup" style="margin-top:0">生成班级码</button>',
      '  <div id="mkResult" style="margin-top:12px"></div>',
      '</div>',

      '<div class="hr"></div>',
      '<p class="note">这里不是培训证书，也不替代专业督导。<br>如果对方已经在危险里，请立刻联系学校心理中心或打 12356——第一句话可以是"我陪你去"。</p>'
    ].join('');
  }

  function bCounselor(view) {
    const btn = $('#mkGroup', view);
    const box = $('#mkResult', view);
    if (btn) btn.addEventListener('click', async () => {
      btn.disabled = true;
      btn.textContent = '生成中…';
      let code = null;
      if (window.HLNet) {
        try {
          const r = await window.HLNet.createGroup('我的班级');
          if (r && r.code) code = r.code;
        } catch (e) {}
      }
      btn.textContent = '生成班级码';
      btn.disabled = false;
      if (code) {
        try { localStorage.setItem('hl-group', JSON.stringify({ code: code, name: '我的班级' })); } catch (e) {}
        box.innerHTML = '<div style="font-size:12.5px;color:var(--dim);line-height:1.9">把这个码发给同学，他们做完会自动计入：</div>' +
          '<div style="font-size:26px;letter-spacing:.28em;color:var(--sage);margin:10px 0 4px">' + code + '</div>' +
          '<div style="font-size:11px;color:var(--faint)">已自动加入你的「我」页</div>';
      } else {
        box.innerHTML = '<div style="font-size:12px;color:var(--faint)">网络不通，稍后再试；不影响本地体验。</div>';
      }
    });
  }

  /* ==================== 页面：我的 ==================== */
  function pMe() {
    const g = S.group;
    const seen = visitedIds();
    const pm = playMap();
    const visitedCount = ROLES.filter((r) => seen.indexOf(r.id) >= 0 || !!pm[r.id]).length;
    const last = lastPlay();
    const st = streak();
    const totalRec = S.moods.length + S.echoes.length + S.cbt.length + S.tests.length + S.gratitude.length + S.sleeps.length;
    const practiceN = S.cbt.length + S.tests.length + S.gratitude.length + S.sleeps.length;

    const act = activityMap();
    const cells = [];
    for (let i = 27; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = dayKey(d);
      const n = act[key] || 0;
      cells.push('<span class="hm-cell' + (n ? ' on' : '') + (n >= 3 ? ' hot' : '') + '" title="' + key + ' · ' + n + ' 条"></span>');
    }

    return [
      '<div class="detail-head"><button class="back" data-go="home">‹</button><h2>我</h2></div>',
      '<p class="sub">如果撑不住了，这里有路。<br>不用等到很严重才去。</p>',
      '<div class="section-t">马上能找到人</div>',
      '<a class="hot" href="tel:12356" data-num="12356"><span>全国心理援助热线<small>24 小时 · 免费 · 匿名</small></span><span class="arw"><b>12356</b><small>点击复制号码</small></span></a>',
      '<a class="hot" href="tel:01082951332" data-num="010-82951332"><span>北京心理危机干预中心<small>24 小时</small></span><span class="arw"><b>010-82951332</b><small>点击复制号码</small></span></a>',
      '<a class="hot" href="tel:4001619995" data-num="400-161-9995"><span>希望 24 热线<small>24 小时</small></span><span class="arw"><b>400-161-9995</b><small>点击复制号码</small></span></a>',
      '<div class="section-t">学校里</div>',
      '<div class="card" style="font-size:12.5px;color:var(--dim);line-height:2">校心理健康教育中心通常提供免费咨询，提前预约即可。<br>如果不想被记录，可以先打电话问清楚保密范围。</div>',
      '<div class="section-t">班级</div>',
      g ? '<div class="card"><div style="font-size:13px;margin-bottom:8px">已加入：' + esc(g.name || g.code) + '</div><div style="font-size:11.5px;color:var(--faint);line-height:1.9">你的数据只参与匿名统计，老师看不到你个人。</div><button class="btn ghost" id="leaveGroup" style="margin-top:14px">退出班级</button></div>'
        : '<div class="card"><div style="font-size:13px;margin-bottom:10px">输入班级码</div><textarea id="groupInput" style="min-height:44px" placeholder="6 位班级码"></textarea><button class="btn" id="joinGroup">加入</button></div>',
      '<div class="section-t">最近四周</div>',
      '<div class="card"><div class="heatmap">' + cells.join('') + '</div>',
      '<div class="hm-legend"><span>少</span><span class="hm-cell"></span><span class="hm-cell on"></span><span class="hm-cell hot"></span><span>多</span></div></div>',
      '<div class="section-t">我的数据</div>',
      '<div class="metric-row"><span>记录总数</span><b><span data-count="' + totalRec + '">' + totalRec + '</span> 条</b></div>',
      '<div class="metric-row"><span>连续天数</span><b><span data-count="' + st + '">' + st + '</span> 天</b></div>',
      '<div class="metric-row"><span>练习完成数</span><b><span data-count="' + practiceN + '">' + practiceN + '</span> 次</b></div>',
      '<div class="metric-row"><span>共情档案</span><b><span data-count="' + visitedCount + '">' + visitedCount + '</span> / 6</b></div>',
      last ? '<div class="metric-row"><span>最近一次</span><b>' + esc(last.name || '') + ' · 沉默 <span data-count="' + (Number(last.silence) || 0) + '">' + (Number(last.silence) || 0) + '</span></b></div>' : '',
      '<button class="btn ghost" id="exportData" style="margin-top:16px">导出我的数据</button>',
      '<button class="btn ghost" id="clearAll" style="margin-top:10px">清空本机全部数据</button>',
      '<div class="section-t">关于</div>',
      '<div class="card" style="font-size:11.5px;color:var(--dim);line-height:2.05">',
      '<b style="color:var(--ink);font-weight:400">心链</b> —— 把说不出口的心事，一节一节连起来。<br>',
      '一个人接住另一个人，链条就不会断。<br><br>',
      '心链不提供诊断、治疗或危机干预。<br>',
      '它是一个让你看见自己、说出一点、被接住的地方。<br><br>',
      '情绪记录默认只存在本机。只有你主动提交时，才会上传一份不含任何身份信息的匿名记录。',
      '</div>',
      '<p class="note" style="text-align:center">心链 · 2026 Qoder 高校创造力大赛<br>Hack4Good 技术向善</p>'
    ].join('');
  }

  function bMe(view) {
    const join = $('#joinGroup', view), input = $('#groupInput', view);
    if (join) join.addEventListener('click', async () => {
      const code = (input.value || '').trim().toUpperCase();
      if (!/^[A-Z0-9]{4,12}$/.test(code)) { toast('班级码是 4—12 位字母数字'); return; }
      join.disabled = true;
      let info = { code: code, name: '' };
      if (window.HLNet) {
        try {
          const g = await window.HLNet.getGroup(code);
          if (g && g.code) info.name = g.name || '';
          else { toast('没找到这个班级码'); join.disabled = false; return; }
        } catch (e) {}
      }
      S.group = info; save.group(); toast('加入了'); render('me');
    });
    const leave = $('#leaveGroup', view);
    if (leave) leave.addEventListener('click', () => { S.group = null; save.group(); render('me'); });
    const exp = $('#exportData', view);
    if (exp) exp.addEventListener('click', () => {
      const data = { app: '心链', exportedAt: new Date().toISOString() };
      Object.keys(K).forEach((name) => { data[K[name]] = lsGet(K[name], null); });
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '心链-我的数据-' + dayKey() + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast('已导出');
    });
    const clear = $('#clearAll', view);
    if (clear) clear.addEventListener('click', () => {
      if (!confirm('清空本机全部数据？这一步不可撤销。')) return;
      Object.values(K).forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
      S.moods = []; S.echoes = []; S.cbt = []; S.tests = []; S.breaths = 0; S.chat = []; S.group = null;
      S.plays = []; S.concepts = []; S.gratitude = []; S.sleeps = []; S.favs = [];
      toast('已清空');
      render('me');
    });
  }

  /* ==================== 路由 ==================== */
  const PAGES = {
    home: { r: pHome, b: bHome },
    'cat-sos': { r: pCatSos, b: null },
    'cat-practice': { r: pCatPractice, b: null },
    'cat-know': { r: pCatKnow, b: null },
    sos: { r: pSos, b: null },
    breathe: { r: pBreathe, b: bBreathe },
    landing: { r: pLanding, b: bLanding },
    chat: { r: pChat, b: bChat },
    echo: { r: pEcho, b: bEcho },
    mood: { r: pMood, b: bMood },
    gratitude: { r: pGratitude, b: bGratitude },
    sleep: { r: pSleep, b: bSleep },
    see: { r: pSee, b: bSee },
    counselor: { r: pCounselor, b: bCounselor },
    cbt: { r: pCbt, b: bCbt },
    test: { r: pTest, b: bTest },
    library: { r: pLibrary, b: null },
    grow: { r: pGrow, b: null },
    me: { r: pMe, b: bMe }
  };

  const TABS = { home: 'home', sos: 'sos', echo: 'echo', grow: 'grow', me: 'me' };

  // 下拉刷新（移动端）：首页 / 成长 / 回声
  function bindPTR(view, name) {
    if (!('ontouchstart' in window)) return;
    const ind = document.createElement('div');
    ind.className = 'ptr';
    ind.textContent = '下拉刷新';
    view.prepend(ind);
    let startY = 0, dy = 0, pulling = false;
    view.addEventListener('touchstart', (e) => {
      if (window.scrollY <= 0) { startY = e.touches[0].clientY; pulling = true; dy = 0; }
    }, { passive: true });
    view.addEventListener('touchmove', (e) => {
      if (!pulling) return;
      dy = e.touches[0].clientY - startY;
      if (dy > 8 && window.scrollY <= 0) {
        ind.classList.add('on');
        ind.style.height = Math.min(dy * 0.4, 56) + 'px';
        ind.textContent = dy > 70 ? '松开刷新' : '下拉刷新';
      }
    }, { passive: true });
    view.addEventListener('touchend', () => {
      if (!pulling) return;
      pulling = false;
      if (dy > 70) {
        ind.textContent = '正在刷新…';
        setTimeout(() => { render(name); toast('已刷新'); }, 350);
      } else {
        ind.classList.remove('on');
        ind.style.height = '';
      }
      dy = 0;
    });
  }

  function render(name) {
    const v = $('.view');
    if (!v) return;
    const page = PAGES[name] || PAGES.home;
    if (typeof window.__onLeave === 'function') { try { window.__onLeave(); } catch (e) {} window.__onLeave = null; }
    v.innerHTML = page.r();
    if (page.b) page.b(v);

    // 卡片依次入场：每张延迟 40ms，总时长不超过 400ms
    $$('.card', v).forEach((c, i) => {
      c.style.animationDelay = Math.min(i * 40, 160) + 'ms';
      c.classList.add('card-enter');
    });
    animateCounts(v);
    if (name === 'home' || name === 'grow' || name === 'echo') bindPTR(v, name);

    const active = TABS[name] || null;
    $$('[data-go]').forEach((t) => t.classList.toggle('on', active && t.dataset.go === active));
    fillIcons(v);
    v.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function go(name, push) {
    if (!PAGES[name]) name = 'home';
    if (push && location.hash !== '#' + name) { location.hash = name; return; }
    render(name);
  }

  function splash() {
    try { if (sessionStorage.getItem('hl-splash')) return; } catch (e) { return; }
    const host = document.createElement('div');
    host.id = 'splashHost';
    const f = document.createElement('iframe');
    f.src = 'brand/splash.html';
    f.title = '心链开机动画';
    host.appendChild(f);
    document.body.appendChild(host);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      host.classList.add('out');
      setTimeout(() => { if (host.parentNode) host.parentNode.removeChild(host); }, 950);
    };
    const poll = setInterval(() => {
      let seen = false;
      try { seen = !!sessionStorage.getItem('hl-splash'); } catch (e) { seen = true; }
      if (seen) { clearInterval(poll); finish(); }
    }, 300);
    setTimeout(() => { clearInterval(poll); finish(); }, 12000);
  }

  function boot() {
    splash();
    document.addEventListener('click', (e) => {
      // 桌面或内嵌预览里 tel: 会跳空白页：改为复制号码；真手机浏览器保留直接拨打
      const tel = e.target.closest('a[href^="tel:"]');
      if (tel && (!('ontouchstart' in window) || window.self !== window.top)) {
        e.preventDefault();
        const num = tel.dataset.num || tel.getAttribute('href').slice(4);
        copyText(num).then((ok) => toast(ok ? '号码已复制：' + num : '手机上拨打：' + num));
        return;
      }
      const el = e.target.closest('[data-go]');
      if (!el) return;
      e.preventDefault();
      go(el.dataset.go, true);
    });

    window.addEventListener('hashchange', () => {
      const h = (location.hash || '').replace('#', '');
      render(PAGES[h] ? h : 'home');
    });

    fillIcons(document);

    const start = (location.hash || '').replace('#', '');
    render(PAGES[start] ? start : 'home');

    const top = document.createElement('button');
    top.id = 'toTop';
    top.type = 'button';
    top.setAttribute('aria-label', '返回顶部');
    top.textContent = '↑';
    document.body.appendChild(top);
    window.addEventListener('scroll', () => { top.classList.toggle('on', window.scrollY > 400); }, { passive: true });
    top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.HLShell = { go: go, render: render, S: S };
})();
