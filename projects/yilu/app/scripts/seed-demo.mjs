// 生成演示用合成数据（非真实用户数据），让控制台图表有内容可看
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'data');
mkdirSync(path.join(DATA, 'memory', 'engrams'), { recursive: true });
mkdirSync(path.join(DATA, 'memory', 'archive'), { recursive: true });

const now = new Date();
const day = (i) => { const d = new Date(now); d.setDate(d.getDate() - i); return d.toISOString(); };
const dayKey = (i) => { const d = new Date(now); d.setDate(d.getDate() - i); return d.toISOString().slice(0,10); };

// 主动消息：最近 14 天分布
const seeds = [
  '刚刚想到你，今天过得还好吗？',
  '记得多喝点水呀～',
  '今晚的月亮很好看，去阳台看看吧。',
  '别忘了明天的事，早点休息。',
  '分享给你一个今天看到的小确幸。',
  '今天有没有什么想和我说的？'
];
const messages = [];
let id = 1;
for (let i = 13; i >= 0; i--) {
  const n = 1 + (i % 3); // 每天 1-3 条
  for (let k = 0; k < n; k++) {
    const at = day(i).slice(0, 11) + `${String(18 + k * 2).padStart(2,'0')}:${String(10 + k * 7).padStart(2,'0')}:00.000Z`;
    messages.push({
      id: 'm' + (id++), text: seeds[(i + k) % seeds.length], source: 'proactive', dedupeKey: null,
      createdAt: at, readAt: (i > 2 || k === 1) ? day(i) : null,
      push: { status: (i % 5 === 0 && k === 2) ? 'failed' : 'accepted', error: '' }
    });
  }
}
messages.reverse(); // companion 里时间正序

const journal = [
  { id:'j1', kind:'checkin', title:'今日签到', content:'完成阅读', createdAt: day(1) },
  { id:'j2', kind:'journal', title:'随手记', content:'心情不错', createdAt: day(3) },
  { id:'j3', kind:'checkin', title:'今日签到', content:'早睡打卡', createdAt: day(5) },
];

const companion = {
  version: 1,
  settings: { mode:'middle', enabled:true, paused:false, quietStart:'23:00', quietEnd:'07:00', cooldownMinutes:90, dailyLimit:6, idleMinutes:90 },
  messages, journal,
  activity: { lastUserAt: day(0), lastProactiveAt: messages[messages.length-1]?.createdAt || null, sentDay: dayKey(0), sentToday: messages.filter(m => m.createdAt.slice(0,10) === dayKey(0)).length }
};

// 记忆条目：强度分层
const memPool = [
  ['用户喜欢在晚上聊当天发生的事', 0.88],
  ['用户最近在准备一场考试，偶尔会焦虑', 0.74],
  ['用户偏好简短、温柔的回复', 0.66],
  ['用户提到周末会去公园散步', 0.55],
  ['用户喜欢吃甜的，尤其是提拉米苏', 0.48],
  ['用户不太喜欢被打断', 0.33],
  ['用户以前喜欢在睡前听歌', 0.24],
  ['用户曾经提过想学吉他', 0.18],
  ['用户对某部旧电影念念不忘', 0.11],
  ['用户很久前提过一次旅行计划', 0.06]
];
const engramLines = memPool.map(([text, strength], i) => JSON.stringify({
  id: 'e' + (i+1), text, strength, createdAt: day(i*3 + 2), status: strength < 0.2 ? 'fading' : 'active'
})).join('\n') + '\n';

const archiveLines = Array.from({length: 6}, (_, i) => JSON.stringify({
  at: day(i), userId: 'demo-user', question: `第 ${i+1} 轮对话`, answer: '合成对话回复，用于演示归档结构。'
})).join('\n') + '\n';

writeFileSync(path.join(DATA, 'companion.json'), JSON.stringify(companion, null, 2), 'utf8');
writeFileSync(path.join(DATA, 'memory', 'engrams', 'demo-user.jsonl'), engramLines, 'utf8');
writeFileSync(path.join(DATA, 'memory', 'archive', `chat-${dayKey(1)}.jsonl`), archiveLines, 'utf8');
writeFileSync(path.join(DATA, 'memory', 'consolidate-cursor.json'), JSON.stringify({ cursor: dayKey(1), lastRunAt: day(0) }, null, 2), 'utf8');
writeFileSync(path.join(DATA, 'search-budget.json'), JSON.stringify({ hour: dayKey(0)+'T22', day: dayKey(0), hourUsed: 2, dayUsed: 9 }, null, 2), 'utf8');

console.log('seeded', messages.length, 'messages,', memPool.length, 'memories');
