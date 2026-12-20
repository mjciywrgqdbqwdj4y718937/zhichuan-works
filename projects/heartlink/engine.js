/**
 * 心链 · 沉默地图评估引擎
 * 纯函数，无依赖，可在浏览器和 Node 中运行。
 *
 * 输入：choices = [{ type, cost, costType, charId, beatId }]
 * type: avoid 回避 / probe 试探 / delegate 求助 / act 介入
 * cost: 0-3
 */

const WEIGHT = { avoid: 1.0, probe: 0.6, delegate: 0.35, act: 0.0 };

const TYPE_NAME = { avoid: '回避', probe: '试探', delegate: '求助', act: '介入' };

function pct(x) { return Math.round(x * 1000) / 10; }

/**
 * 算四维分布 + 沉默指数 + 代价曲线
 */
function evaluate(choices) {
  const n = choices.length;
  if (!n) throw new Error('empty choices');

  // 1. 四维计数
  const count = { avoid: 0, probe: 0, delegate: 0, act: 0 };
  choices.forEach(c => { if (count[c.type] != null) count[c.type]++; });

  const dist = {};
  for (const k of Object.keys(count)) dist[k] = pct(count[k] / n);

  // 2. 沉默指数 0-100
  const raw = choices.reduce((s, c) => s + (WEIGHT[c.type] || 0), 0) / n;
  const silence = Math.round(raw * 100);

  // 3. 代价曲线：每一档代价下的「未介入率」（回避 + 试探）
  const byCost = {};
  for (let k = 0; k <= 3; k++) {
    const g = choices.filter(c => c.cost === k);
    if (g.length) {
      byCost[k] = {
        n: g.length,
        nonIntervene: pct(g.filter(c => c.type === 'avoid' || c.type === 'probe').length / g.length)
      };
    }
  }

  // 4. 代价敏感度：低代价(0) 与 高代价(2-3) 的落差
  const lowGroup = choices.filter(c => c.cost === 0);
  const highGroup = choices.filter(c => c.cost >= 2);
  const rateOf = g => g.length ? g.filter(c => c.type === 'avoid' || c.type === 'probe').length / g.length : null;
  const lowRate = rateOf(lowGroup);
  const highRate = rateOf(highGroup);
  const costSensitivity = (lowRate != null && highRate != null)
    ? pct(highRate - lowRate)
    : null;

  // 5. 主导倾向
  let dominant = 'act';
  for (const k of Object.keys(count)) if (count[k] > count[dominant]) dominant = k;

  // 6. 最常让路的代价类型
  const costTypeHit = {};
  choices.forEach(c => {
    if (!c.costType) return;
    if (c.type === 'avoid' || c.type === 'probe') {
      costTypeHit[c.costType] = (costTypeHit[c.costType] || 0) + 1;
    }
  });
  let topCostType = null, topCostN = 0;
  for (const k in costTypeHit) if (costTypeHit[k] > topCostN) { topCostType = k; topCostN = costTypeHit[k]; }

  // 7. 单条情境内的沉默最深 / 最浅
  const byChar = {};
  choices.forEach(c => {
    if (!byChar[c.charId]) byChar[c.charId] = [];
    byChar[c.charId].push(c);
  });
  let deepest = null, shallowest = null;
  for (const id in byChar) {
    const g = byChar[id];
    const s = g.reduce((a, c) => a + (WEIGHT[c.type] || 0), 0) / g.length;
    if (!deepest || s > deepest.score) deepest = { id, score: s };
    if (!shallowest || s < shallowest.score) shallowest = { id, score: s };
  }

  return {
    n,
    count,
    dist,
    silence,
    byCost,
    costSensitivity,
    dominant,
    dominantName: TYPE_NAME[dominant],
    topCostType,
    topCostN,
    deepest: deepest ? { id: deepest.id, value: Math.round(deepest.score * 100) } : null,
    shallowest: shallowest ? { id: shallowest.id, value: Math.round(shallowest.score * 100) } : null
  };
}

/**
 * 生成一句话结论。规则优先，保证可解释、可复现。
 */
function verdict(r, names) {
  const nameOf = id => (names && names[id]) || id;
  const out = [];

  // 主句：沉默水位
  if (r.silence >= 75) out.push('你几乎每一次都选择了不介入。');
  else if (r.silence >= 55) out.push('你更常站在门外，而不是推门进去。');
  else if (r.silence >= 35) out.push('你会在没代价时开口，但不会为此付出太多。');
  else out.push('你倾向于直接介入，代价拦不住你。');

  // 次句：代价敏感度
  if (r.costSensitivity != null) {
    if (r.costSensitivity >= 40) out.push(`一旦要付出代价，你的介入率掉了 ${Math.round(r.costSensitivity)} 个百分点。`);
    else if (r.costSensitivity >= 15) out.push(`代价会让你的选择变慢，但没有让你停下。`);
    else out.push(`你的选择不太受代价影响，这很少见。`);
  }

  // 三句：盲区
  if (r.topCostType) {
    const map = { safety: '人身安全', relation: '邻里关系', face: '面子', time: '时间精力' };
    out.push(`最容易让你退回去的，是${map[r.topCostType] || r.topCostType}。`);
  }

  // 四句：最深的那个情境
  if (r.deepest && r.deepest.value >= 60) {
    out.push(`在「${nameOf(r.deepest.id)}」那条线上，你沉默得最久。`);
  }

  return out.join('');
}

/**
 * 常模参考（自建，非公开量表，用于对照展示）
 * 数据来源：本项目内部模拟，仅作参照系，不作临床判断。
 */
const NORM = {
  silence: 62,
  dist: { avoid: 41, probe: 33, delegate: 15, act: 11 }
};

function compare(r) {
  return {
    silenceDelta: r.silence - NORM.silence,
    distDelta: {
      avoid: Math.round((r.dist.avoid - NORM.dist.avoid) * 10) / 10,
      probe: Math.round((r.dist.probe - NORM.dist.probe) * 10) / 10,
      delegate: Math.round((r.dist.delegate - NORM.dist.delegate) * 10) / 10,
      act: Math.round((r.dist.act - NORM.dist.act) * 10) / 10
    },
    norm: NORM
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { evaluate, verdict, compare, WEIGHT, TYPE_NAME, NORM };
}
if (typeof window !== 'undefined') {
  window.HL = { evaluate, verdict, compare, WEIGHT, TYPE_NAME, NORM };
}
