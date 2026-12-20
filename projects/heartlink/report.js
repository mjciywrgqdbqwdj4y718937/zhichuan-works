/**
 * 心链 · 沉默地图渲染
 * 依赖 engine.js 的 evaluate / verdict / compare
 * 负责：四维雷达、代价曲线、报告卡片导出
 */
(function (global) {
  'use strict';

  const C = {
    bg: '#0a0a0c',
    ink: '#e9e3d7',
    dim: '#8b8478',
    gold: '#d8b47e',
    line: 'rgba(216,180,126,0.35)',
    lineDim: 'rgba(233,227,215,0.14)'
  };

  const TYPE_ORDER = ['act', 'probe', 'delegate', 'avoid'];
  const TYPE_LABEL = { act: '介入', probe: '试探', delegate: '求助', avoid: '回避' };

  function setupCanvas(canvas, cssW, cssH) {
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    return { ctx, w: cssW, h: cssH };
  }

  /** 四维雷达：介入在顶，顺时针 试探 → 求助 → 回避 */
  function drawRadar(canvas, dist, size) {
    const { ctx, w, h } = setupCanvas(canvas, size, size);
    const cx = w / 2, cy = h / 2 + 4;
    const R = Math.min(w, h) * 0.34;
    const axes = TYPE_ORDER;
    const angleOf = i => -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;

    // 网格
    for (let ring = 1; ring <= 4; ring++) {
      const r = (R * ring) / 4;
      ctx.beginPath();
      axes.forEach((_, i) => {
        const a = angleOf(i);
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.closePath();
      ctx.strokeStyle = C.lineDim;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // 轴
    axes.forEach((_, i) => {
      const a = angleOf(i);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      ctx.strokeStyle = C.lineDim;
      ctx.stroke();
    });

    // 数据面
    const vals = axes.map(k => Math.max(0, Math.min(100, dist[k] || 0)) / 100);
    ctx.beginPath();
    axes.forEach((_, i) => {
      const a = angleOf(i), r = R * vals[i];
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(216,180,126,0.20)';
    ctx.fill();
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 顶点
    axes.forEach((k, i) => {
      const a = angleOf(i), r = R * vals[i];
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = C.gold;
      ctx.fill();
    });

    // 标签
    ctx.font = '12px "Noto Serif SC", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    axes.forEach((k, i) => {
      const a = angleOf(i);
      const lx = cx + Math.cos(a) * (R + 22);
      const ly = cy + Math.sin(a) * (R + 20);
      ctx.fillStyle = C.ink;
      ctx.fillText(TYPE_LABEL[k], lx, ly - 7);
      ctx.fillStyle = C.dim;
      ctx.font = '11px "Noto Serif SC", "Songti SC", serif';
      ctx.fillText(Math.round(dist[k] || 0) + '%', lx, ly + 8);
      ctx.font = '12px "Noto Serif SC", "Songti SC", serif';
    });
  }

  /** 代价曲线：横轴 代价 0→3，纵轴 未介入率 */
  function drawCostCurve(canvas, byCost, wCss, hCss) {
    const { ctx, w, h } = setupCanvas(canvas, wCss, hCss);
    const padL = 34, padR = 12, padT = 14, padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    // 网格
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.strokeStyle = C.lineDim;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = C.dim;
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText((100 - i * 25) + '%', padL - 6, y);
    }

    const pts = [];
    for (let k = 0; k <= 3; k++) {
      if (!byCost[k]) continue;
      const x = padL + (plotW * k) / 3;
      const y = padT + plotH * (1 - byCost[k].nonIntervene / 100);
      pts.push({ x, y, k, v: byCost[k] });
    }

    // 折线
    if (pts.length) {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      pts.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = C.bg;
        ctx.fill();
        ctx.strokeStyle = C.gold;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      });
    }

    // 横轴刻度
    ctx.fillStyle = C.dim;
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ['无代价', '轻', '中', '重'].forEach((t, k) => {
      ctx.fillText(t, padL + (plotW * k) / 3, h - padB + 8);
    });
  }

  /** 生成整张报告卡（用于导出 PNG） */
  function renderCard(canvas, payload, cssW, cssH) {
    const r = payload.result;
    const { ctx, w, h } = setupCanvas(canvas, cssW, cssH);

    // 背景
    ctx.fillStyle = '#0a0a0c';
    ctx.fillRect(0, 0, w, h);

    // 细边框
    ctx.strokeStyle = 'rgba(216,180,126,0.20)';
    ctx.lineWidth = 1;
    ctx.strokeRect(16.5, 16.5, w - 33, h - 33);

    // 标题
    ctx.fillStyle = C.gold;
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('回 廊 · 沉 默 地 图', 40, 40);

    // 角色
    ctx.fillStyle = C.ink;
    ctx.font = '26px "Noto Serif SC", "Songti SC", serif';
    ctx.fillText(payload.characterName, 40, 66);

    ctx.fillStyle = C.dim;
    ctx.font = '12px "Noto Serif SC", "Songti SC", serif';
    ctx.fillText(payload.characterClock + ' · ' + payload.characterRole, 40, 102);

    // 沉默指数
    ctx.textAlign = 'right';
    ctx.fillStyle = C.dim;
    ctx.font = '11px sans-serif';
    ctx.fillText('沉默指数', w - 40, 46);
    ctx.fillStyle = C.gold;
    ctx.font = '54px "Noto Serif SC", "Songti SC", serif';
    ctx.fillText(String(r.silence), w - 40, 62);

    // 雷达图（离屏）
    const radar = document.createElement('canvas');
    drawRadar(radar, r.dist, 240);
    ctx.drawImage(radar, 40, 130, 240, 240);

    // 代价曲线（离屏）
    const curve = document.createElement('canvas');
    drawCostCurve(curve, r.byCost, 300, 150);
    ctx.drawImage(curve, w - 340, 150, 300, 150);

    // 结论
    ctx.textAlign = 'left';
    ctx.fillStyle = C.ink;
    ctx.font = '13px "Noto Serif SC", "Songti SC", serif';
    wrapText(ctx, payload.verdict, 40, 396, w - 80, 24);

    // 页脚
    ctx.fillStyle = C.dim;
    ctx.font = '10px sans-serif';
    ctx.fillText('共做出 ' + r.n + ' 次判断 · 心链 · 2026 Qoder 高校创造力大赛', 40, h - 50);
    ctx.textAlign = 'right';
    ctx.fillText(payload.dateStr, w - 40, h - 50);
  }

  function wrapText(ctx, text, x, y, maxW, lh) {
    const chars = String(text).split('');
    let line = '', yy = y;
    for (const ch of chars) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, yy);
        line = ch;
        yy += lh;
      } else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
  }

  global.HLReport = { drawRadar, drawCostCurve, renderCard, TYPE_LABEL, TYPE_ORDER };
})(typeof window !== 'undefined' ? window : globalThis);
