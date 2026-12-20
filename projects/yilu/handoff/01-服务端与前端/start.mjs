// 聊天陪伴 · 一键启动器
// 同时拉起：聊天+陪伴服务（8787） + 控制台（8790），任一退出则整体关闭
import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)));

// 1) 加载 .env（若存在），把 KEY=VALUE 注入环境
const envFile = path.join(ROOT, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const node = process.execPath;
const webPort = process.env.WEB_PORT || '8787';
const consolePort = process.env.CONSOLE_PORT || '8790';
const noOpen = process.env.NO_OPEN === '1';

console.log('══════════════════════════════════');
console.log('  聊天陪伴 · 一键启动');
console.log('══════════════════════════════════');

// 2) 聊天 + 陪伴服务
const web = spawn(node, ['server/web.js', '--host', '127.0.0.1', '--port', webPort], {
  cwd: ROOT, env: process.env, stdio: 'inherit'
});

// 3) 控制台（读同一个 data 目录，并指向聊天服务）
const consoleProc = spawn(node, ['console/server.mjs'], {
  cwd: ROOT,
  env: { ...process.env, CONSOLE_PORT: consolePort, COMPANION_UPSTREAM: `http://127.0.0.1:${webPort}` },
  stdio: 'inherit'
});

const children = [web, consoleProc];
for (const p of children) {
  p.on('error', (e) => console.error(`[launcher] 启动失败: ${e.message}`));
  p.on('exit', (code) => {
    console.log(`\n[launcher] 进程退出 (code=${code})，正在关闭全部…`);
    for (const c of children) { try { c.kill(); } catch {} }
    process.exit(code ?? 0);
  });
}

// 4) 打开浏览器到控制台
if (!noOpen && process.platform === 'win32') {
  setTimeout(() => {
    spawn('cmd', ['/c', 'start', `http://127.0.0.1:${consolePort}`], { stdio: 'ignore' });
  }, 2600);
}

console.log(`  聊天 / 陪伴 : http://127.0.0.1:${webPort}`);
console.log(`  控制台      : http://127.0.0.1:${consolePort}`);
console.log(`  数据目录    : ${path.join(ROOT, 'data')}`);
console.log('  按 Ctrl+C 全部退出');
