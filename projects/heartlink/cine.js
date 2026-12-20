/* 心链 · 电影化引擎（cine.js）
   独立 IIFE，挂载 window.HL_CINEMA：
   init(stage) / shot(scene, time) / type(el, str, opts) / mood(type) / sfx(name) / ambient(on)
   全部效果由原生 Web API 实时合成，无外部库、无网络请求。 */
(function () {
  'use strict';

  if (window.HL_CINEMA) return;

  /* ---------- 参数 ---------- */
  var KB = { duration: 30000, scale: 1.06 };       // 推镜：30s，1.0 → 1.06
  var CUT = { inMs: 280, outMs: 520, blur: 8 };    // 转场：黑入 280ms，黑出 520ms
  var TYPE = { step: 38, punct: 180 };             // 逐字：每字 38ms，标点后 +180ms
  var MOOD_MS = 900;                               // 调色过渡
  var PARALLAX = 2.5;                              // 视差幅度 ±2.5px
  var LERP = 0.08;                                 // 视差每帧靠近 8%
  var SOUND_KEY = 'hl-sound';

  // 标点集合：命中后多停顿一拍
  var PUNCT = /[，。！？、；：,.!?;:…—·「」『』（）()《》〈〉“”‘’"'\[\]]/;

  // 选择类型对应调色（累积相乘）
  var MOODS = {
    avoid: { sat: 0.88, bri: 0.96 },
    probe: { sat: 0.95, bri: 1 },
    delegate: { sat: 1, bri: 1.02 },
    act: { con: 1.06, bri: 1.04 }
  };

  /* ---------- 状态 ---------- */
  var inited = false;
  var stageEl = null;
  var veil = null;
  var bases = [];
  var lights = [];
  var portrait = null;

  var busy = false;        // 转场中：屏蔽点击与键盘
  var cutToken = 0;

  var kbOn = false, kbStart = 0, kbScale = 1;

  var px = 0, py = 0, tx = 0, ty = 0, rafId = 0;

  var moodSat = 1, moodBri = 1, moodCon = 1;

  var typeToken = 0, typeTimer = 0;

  var audioCtx = null, audioReady = false, ambientWanted = false, ambientNodes = null;

  /* ---------- 小工具 ---------- */
  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }

  function fmt(n) {
    return String(Math.round(n * 1000) / 1000);
  }

  function soundOn() {
    try {
      return window.localStorage.getItem(SOUND_KEY) !== '0';
    } catch (e) {
      return true;
    }
  }

  /* ---------- 样式注入 ---------- */
  function injectStyle() {
    if (document.getElementById('hl-cine-style')) return;
    var css = [
      // 黑幕层
      '.hl-cine-veil{position:absolute;inset:0;z-index:30;background:#000;opacity:0;pointer-events:none;will-change:opacity}',
      // 打字光标：⏐ 闪 900ms 一个周期
      '.hl-cine-cursor{display:inline-block;margin-left:.1em;color:inherit;animation:hlCineBlink 900ms linear infinite}',
      '@keyframes hlCineBlink{0%,49%{opacity:1}50%,100%{opacity:0}}',
      // 立绘呼吸：只缩放包住立绘的容器，不干扰立绘自身的入场位移
      '.hl-cine-breath{position:absolute;inset:0;pointer-events:none;transform-origin:50% 100%;animation:hlCineBreath 4.2s ease-in-out infinite}',
      '@keyframes hlCineBreath{0%,100%{transform:scale(1)}50%{transform:scale(1.006)}}',
      // 图层缩放原点
      '.slide .base,.slide .light{transform-origin:50% 50%}'
    ].join('\n');
    var style = document.createElement('style');
    style.id = 'hl-cine-style';
    style.textContent = css;
    document.head.appendChild(style);
  }

  /* ---------- 初始化 ---------- */
  function init(el) {
    if (inited || !el) return api;
    stageEl = el;
    inited = true;

    injectStyle();
    collectLayers();
    createVeil();
    wrapBreath();
    bindGuards();
    bindParallax();
    bindHover();
    bindAudioUnlock();
    bindEndingWatch();
    return api;
  }

  function collectLayers() {
    bases = Array.prototype.slice.call(stageEl.querySelectorAll('#shots .base'));
    lights = Array.prototype.slice.call(stageEl.querySelectorAll('#shots .light'));
    portrait = stageEl.querySelector('#portrait');
  }

  function createVeil() {
    veil = document.createElement('div');
    veil.className = 'hl-cine-veil';
    veil.setAttribute('aria-hidden', 'true');
    stageEl.appendChild(veil);
  }

  // 给立绘套一层容器做呼吸，避免覆盖 #portrait 自身的 transform 过渡
  function wrapBreath() {
    if (!portrait || !portrait.parentNode) return;
    var parent = portrait.parentNode;
    if (parent.classList && parent.classList.contains('hl-cine-breath')) return;
    var wrap = document.createElement('div');
    wrap.className = 'hl-cine-breath';
    wrap.setAttribute('aria-hidden', 'true');
    parent.insertBefore(wrap, portrait);
    wrap.appendChild(portrait);
  }

  /* ---------- 转场期间屏蔽交互 ---------- */
  function guard(e) {
    if (!busy) return;
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    e.stopPropagation();
    e.preventDefault();
  }

  function bindGuards() {
    stageEl.addEventListener('pointerdown', guard, true);
    stageEl.addEventListener('click', guard, true);
    document.addEventListener('keydown', guard, true);
  }

  /* ---------- 缓慢推镜 + 视差（共用一条 rAF 循环） ---------- */
  function applyCamera() {
    var scale = 'scale(' + kbScale.toFixed(4) + ')';
    var i;
    for (i = 0; i < bases.length; i++) bases[i].style.transform = scale;
    var light = 'translate3d(' + px.toFixed(2) + 'px,' + py.toFixed(2) + 'px,0) ' + scale;
    for (i = 0; i < lights.length; i++) lights[i].style.transform = light;
  }

  function ensureLoop() {
    if (!rafId) rafId = window.requestAnimationFrame(render);
  }

  function render(now) {
    rafId = 0;
    var need = false;

    if (kbOn) {
      var t = (now - kbStart) / KB.duration;
      if (t >= 1) {
        t = 1;
        kbOn = false;
      } else {
        need = true;
      }
      kbScale = 1 + (KB.scale - 1) * t;
    }

    var dx = tx - px;
    var dy = ty - py;
    if (Math.abs(dx) > 0.02 || Math.abs(dy) > 0.02) {
      px += dx * LERP;
      py += dy * LERP;
      need = true;
    } else {
      px = tx;
      py = ty;
    }

    applyCamera();
    if (need) rafId = window.requestAnimationFrame(render);
  }

  function resetCamera() {
    kbOn = false;
    kbStart = 0;
    kbScale = 1;
    applyCamera();
  }

  function startCamera() {
    kbStart = window.performance.now();
    kbScale = 1;
    kbOn = true;
    ensureLoop();
  }

  function bindParallax() {
    stageEl.addEventListener('pointermove', onPointerMove);
    stageEl.addEventListener('pointerleave', recenter);
    window.addEventListener('pointerup', recenter);
    window.addEventListener('pointercancel', recenter);
    if ('DeviceOrientationEvent' in window) {
      window.addEventListener('deviceorientation', onTilt, { passive: true });
    }
  }

  function onPointerMove(e) {
    var r = stageEl.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var nx = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
    var ny = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1);
    tx = nx * PARALLAX;
    ty = ny * PARALLAX;
    ensureLoop();
  }

  function onTilt(e) {
    var gx = typeof e.gamma === 'number' ? e.gamma : 0;
    var gy = typeof e.beta === 'number' ? e.beta - 45 : 0;
    tx = clamp(gx / 30, -1, 1) * PARALLAX;
    ty = clamp(gy / 45, -1, 1) * PARALLAX;
    ensureLoop();
  }

  // 指针离开后目标归零，靠 lerp 在约 600ms 内缓慢回中
  function recenter() {
    tx = 0;
    ty = 0;
    ensureLoop();
  }

  /* ---------- 调色 ---------- */
  function moodFilter() {
    var parts = [];
    if (Math.abs(moodSat - 1) > 0.0005) parts.push('saturate(' + fmt(moodSat) + ')');
    if (Math.abs(moodCon - 1) > 0.0005) parts.push('contrast(' + fmt(moodCon) + ')');
    if (Math.abs(moodBri - 1) > 0.0005) parts.push('brightness(' + fmt(moodBri) + ')');
    return parts.join(' ');
  }

  function composeFilter(blur) {
    var parts = [];
    if (blur > 0) parts.push('blur(' + blur + 'px)');
    var m = moodFilter();
    if (m) parts.push(m);
    return parts.length ? parts.join(' ') : 'blur(0px)';
  }

  function setFilterMs(ms) {
    if (stageEl) stageEl.style.transition = 'filter ' + ms + 'ms ease';
  }

  function mood(type) {
    var m = MOODS[type];
    if (!m || !stageEl) return;
    moodSat = Number((moodSat * (m.sat == null ? 1 : m.sat)).toFixed(4));
    moodBri = Number((moodBri * (m.bri == null ? 1 : m.bri)).toFixed(4));
    moodCon = Number((moodCon * (m.con == null ? 1 : m.con)).toFixed(4));
    setFilterMs(MOOD_MS);
    stageEl.style.filter = moodFilter();
  }

  function resetMood() {
    moodSat = 1;
    moodBri = 1;
    moodCon = 1;
    setFilterMs(MOOD_MS);
    if (stageEl) stageEl.style.filter = '';
  }

  // 结局出现时整场调色归位
  function bindEndingWatch() {
    if (typeof window.MutationObserver !== 'function') return;
    var mo = new window.MutationObserver(function () {
      if (stageEl.classList.contains('ending')) resetMood();
    });
    mo.observe(stageEl, { attributes: true, attributeFilter: ['class'] });
  }

  /* ---------- 切镜 ---------- */
  function shot() {
    if (!stageEl) return;

    // 启动阶段的第一次切镜发生在载入层还亮着时，跳过黑场，避免糊掉标题
    var loader = stageEl.querySelector('#loader');
    var booting = loader && !loader.hidden && !loader.classList.contains('done');
    if (booting) {
      resetCamera();
      startCamera();
      return;
    }

    var my = ++cutToken;
    busy = true;
    if (veil) veil.style.pointerEvents = 'auto';

    // 黑幕 0 → 1，画面整体模糊
    if (veil) veil.style.transition = 'opacity ' + CUT.inMs + 'ms ease';
    if (veil) veil.style.opacity = '1';
    setFilterMs(CUT.inMs);
    stageEl.style.filter = composeFilter(CUT.blur);

    window.setTimeout(function () {
      if (my !== cutToken) return;

      // 全黑时重置镜位并重新开始推镜
      resetCamera();
      startCamera();

      // 黑幕 1 → 0，模糊散去
      if (veil) veil.style.transition = 'opacity ' + CUT.outMs + 'ms ease';
      if (veil) veil.style.opacity = '0';
      setFilterMs(CUT.outMs);
      stageEl.style.filter = composeFilter(0);

      window.setTimeout(function () {
        if (my !== cutToken) return;
        busy = false;
        if (veil) veil.style.pointerEvents = 'none';
        setFilterMs(MOOD_MS);
        stageEl.style.filter = moodFilter();
      }, CUT.outMs);
    }, CUT.inMs);
  }

  /* ---------- 逐字字幕 ---------- */
  function type(el, str, opts) {
    if (!el) return;

    // 每次调用都换一个 token，旧循环在下一步自动失效
    typeToken += 1;
    var my = typeToken;
    if (typeTimer) {
      window.clearTimeout(typeTimer);
      typeTimer = 0;
    }

    var text = str == null ? '' : String(str);
    el.textContent = '';

    if (opts && opts.instant) {
      el.textContent = text;
      return;
    }
    if (!text) return;

    var cursor = document.createElement('span');
    cursor.className = 'hl-cine-cursor';
    cursor.textContent = '▌';
    cursor.setAttribute('aria-hidden', 'true');
    el.appendChild(cursor);

    var chars = Array.from(text);
    var i = 0;

    function step() {
      typeTimer = 0;
      if (my !== typeToken) return; // 已被新的打字中断

      if (i >= chars.length) {
        if (cursor.parentNode) cursor.parentNode.removeChild(cursor);
        return;
      }

      var ch = chars[i];
      i += 1;
      el.insertBefore(document.createTextNode(ch), cursor);
      if (i % 3 === 0) sfx('type');

      typeTimer = window.setTimeout(step, TYPE.step + (PUNCT.test(ch) ? TYPE.punct : 0));
    }

    step();
  }

  /* ---------- 声音（Web Audio 实时合成） ---------- */
  function ensureCtx() {
    if (!audioReady || !soundOn()) return null;
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        audioCtx = new AC();
      } catch (e) {
        audioCtx = null;
        return null;
      }
    }
    if (audioCtx.state === 'suspended' && audioCtx.resume) {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  // AudioContext 只允许在用户手势里创建
  function bindAudioUnlock() {
    var events = ['pointerdown', 'touchstart', 'mousedown', 'keydown'];
    function unlock() {
      if (audioReady) return;
      audioReady = true;
      for (var i = 0; i < events.length; i++) {
        window.removeEventListener(events[i], unlock, true);
      }
      ensureCtx();
      if (ambientWanted) startAmbient();
    }
    for (var i = 0; i < events.length; i++) {
      window.addEventListener(events[i], unlock, { capture: true, passive: true });
    }
  }

  function startAmbient() {
    var c = ensureCtx();
    if (!c || ambientNodes) return;

    var rate = c.sampleRate || 44100;
    var len = Math.floor(rate * 2);
    var buffer = c.createBuffer(1, len, rate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    var src = c.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    var lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 400;

    var gain = c.createGain();
    var t = c.currentTime;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.018, t + 0.8);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(c.destination);
    src.start(t);

    ambientNodes = { src: src, gain: gain };
  }

  function stopAmbient() {
    if (!audioCtx || !ambientNodes) {
      ambientNodes = null;
      return;
    }
    var nodes = ambientNodes;
    ambientNodes = null;
    var t = audioCtx.currentTime;
    try {
      nodes.gain.gain.cancelScheduledValues(t);
      nodes.gain.gain.setValueAtTime(Math.max(nodes.gain.gain.value, 0.0001), t);
      nodes.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      nodes.src.stop(t + 0.55);
    } catch (e) { /* 已停止 */ }
  }

  function ambient(on) {
    if (on) {
      ambientWanted = true;
      if (audioReady && soundOn()) startAmbient();
    } else {
      ambientWanted = false;
      stopAmbient();
    }
  }

  function sfx(name) {
    if (!audioReady || !soundOn()) return;
    var c = ensureCtx();
    if (!c) return;

    var t = c.currentTime;
    var o, g;

    if (name === 'cut') {
      // 闷响：62Hz 正弦，380ms 指数衰减
      o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = 62;
      g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      o.connect(g);
      g.connect(c.destination);
      o.start(t);
      o.stop(t + 0.4);
    } else if (name === 'type') {
      // 打字：820Hz 方波，12ms
      o = c.createOscillator();
      o.type = 'square';
      o.frequency.value = 820;
      g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.008, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
      o.connect(g);
      g.connect(c.destination);
      o.start(t);
      o.stop(t + 0.03);
    } else if (name === 'hover') {
      // 悬停：1200Hz 正弦，40ms
      o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = 1200;
      g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.01, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      o.connect(g);
      g.connect(c.destination);
      o.start(t);
      o.stop(t + 0.05);
    }
  }

  // 选项按钮悬停的极轻提示音（事件委托，动态按钮也能命中）
  function bindHover() {
    stageEl.addEventListener('pointerover', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var btn = t.closest('.choice');
      if (!btn) return;
      if (e.relatedTarget && btn.contains(e.relatedTarget)) return;
      sfx('hover');
    });
  }

  /* ---------- 导出 ---------- */
  var api = {
    init: init,
    shot: shot,
    type: type,
    mood: mood,
    sfx: sfx,
    ambient: ambient
  };
  window.HL_CINEMA = api;

  // 脚本在 body 末尾加载，画框已存在，直接接管
  var auto = document.getElementById('stage');
  if (auto) {
    init(auto);
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      init(document.getElementById('stage'));
    });
  } else {
    init(document.getElementById('stage'));
  }
})();
