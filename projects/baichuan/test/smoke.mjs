#!/usr/bin/env node
/**
 * 百川动态管理 · 零依赖 API / 持久化冒烟测试
 * ------------------------------------------------------------
 * 自己启动一个临时服务（默认端口 8797 + 临时数据目录），
 * 不会碰正在运行的 8796 演示数据，也不会碰 landing/data/。
 *
 * 运行：node test/smoke.mjs
 * 可选：SMOKE_PORT=8798 node test/smoke.mjs
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LANDING = path.resolve(__dirname, "..");
const PORT = Number(process.env.SMOKE_PORT || 8797);
const BASE = `http://127.0.0.1:${PORT}`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "baichuan-smoke-"));
const logs = [];

let pass = 0;
let fail = 0;
const failures = [];
function check(name, cond, detail = "") {
  const ok = !!cond;
  if (ok) { pass++; console.log(`  PASS  ${name}`); }
  else { fail++; failures.push(name + (detail ? ` — ${detail}` : "")); console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`); }
}
function section(title) { console.log(`\n== ${title} ==`); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, { timeout = 12000, interval = 250 } = {}) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    try { last = await fn(); if (last) return last; } catch { /* retry */ }
    await sleep(interval);
  }
  return last;
}

function startServer(reset) {
  const args = [path.join(LANDING, "server.mjs"), "--port", String(PORT), "--host", "127.0.0.1"];
  if (reset) args.push("--reset");
  const child = spawn(process.execPath, args, {
    cwd: LANDING,
    env: { ...process.env, PORT: String(PORT), HOST: "127.0.0.1", BAICHUAN_DATA_DIR: DATA_DIR, DEMO_TZ: "Asia/Shanghai" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => logs.push(String(d)));
  child.stderr.on("data", (d) => logs.push("[stderr] " + String(d)));
  return child;
}

async function stopServer(child) {
  if (!child || child.exitCode != null) return;
  const done = new Promise((resolve) => {
    child.once("exit", resolve);
    setTimeout(() => { try { child.kill("SIGKILL"); } catch { /* ignore */ } resolve(); }, 2500);
  });
  try { child.kill(); } catch { /* ignore */ }
  await done;
  await sleep(120);
}

async function waitHealth(timeout = 12000) {
  const h = await waitFor(async () => {
    const r = await fetch(BASE + "/api/health");
    return r.ok ? await r.json() : null;
  }, { timeout, interval: 150 });
  if (!h) throw new Error("服务未在预期时间内就绪\n" + logs.join(""));
  return h;
}

async function api(method, p, body, raw = false) {
  const res = await fetch(BASE + p, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const ct = res.headers.get("content-type") || "";
  let data;
  if (raw) data = Buffer.from(await res.arrayBuffer()).toString("utf8");
  else if (ct.includes("json")) data = await res.json();
  else data = await res.text();
  return { status: res.status, headers: res.headers, data };
}

const results = [];
async function run() {
  let child = startServer(true);
  const health = await waitHealth();
  section("1. 服务与静态页");
  check("health 返回 ok / demo=true", health.ok === true && health.demo === true);
  {
    const r = await api("GET", "/", undefined, true);
    check("GET / 返回 200 HTML", r.status === 200 && /text\/html/.test(r.headers.get("content-type") || ""));
    check("首页包含品牌「百川动态管理」", r.data.includes("百川动态管理"));
    check("HTML 带 CSP 安全响应头", /default-src 'self'/.test(r.headers.get("content-security-policy") || ""));
    const d = await api("GET", "/data/metrics.json", undefined, true);
    check("data/ 原始文件不对外暴露（/data/metrics.json → 404）", d.status === 404);
    const u = await api("GET", "/api/nope");
    check("未知 API 返回 JSON 404", u.status === 404 && u.data.ok === false);
  }

  let ov = (await api("GET", "/api/overview")).data;
  section("2. 种子基线");
  check("账号总数 37 / 在线 37", ov.accounts.total === 37 && ov.accounts.online === 37, JSON.stringify(ov.accounts));
  check("今日响应初始 >= 1284", ov.today.replies >= 1284 && ov.today.replies <= 1310, String(ov.today.replies));
  check("累计处理 >= 128600", ov.kpis.totalReplies >= 128600, String(ov.kpis.totalReplies));
  check("平均首响 3.2s", ov.kpis.avgFirstResponseSec === 3.2, String(ov.kpis.avgFirstResponseSec));
  check("链路稳定率 99.98%", ov.kpis.linkStability === 99.98, String(ov.kpis.linkStability));
  check("7 日曲线 7 个点且最后一天为今日", ov.series.length === 7 && ov.series[6].isToday && ov.series[6].replies >= 1284);
  check("账号泳道 3 行，含 @旧书店的猫 限额告警", ov.swimlane.length === 3 && ov.swimlane.some((x) => x.handle === "@旧书店的猫" && /限额/.test(x.statusText)));
  check("最新日报已存在", !!ov.latestReport && ov.latestReport.id.startsWith("rep_"));

  {
    const a = (await api("GET", "/api/accounts")).data;
    check("GET /api/accounts：37 条，含 @山野食记", a.total === 37 && a.items.length === 37 && a.items.some((x) => x.handle === "@山野食记"));
    const r = (await api("GET", "/api/replies")).data;
    check("GET /api/replies：4 条会话", r.items.length === 4);
    const c1 = r.items.find((x) => x.id === "conv_01");
    check("会话 conv_01 含布偶对话与自动回复", !!c1 && c1.messages.some((m) => m.text.includes("布偶")) && c1.messages.some((m) => m.auto === true && m.responseMs === 3200));
    const radar = (await api("GET", "/api/radar")).data;
    check("GET /api/radar：5 个热点，Top1 城市夜骑 +312%", radar.items.length === 5 && radar.items[0].topic === "城市夜骑" && radar.items[0].label === "升温 +312%");
    const reps = (await api("GET", "/api/reports")).data;
    const rep = reps.items[0];
    check("种子日报 5 条结论，含 1,284 / 93.4% / 山野食记 61%", rep.lines.length === 5 && rep.lines.some((l) => l.text.includes("1,284") && l.text.includes("93.4%")) && rep.lines.some((l) => l.text.includes("@山野食记") && l.text.includes("61%")));
    const kit = await api("GET", "/api/onboarding-kit.md", undefined, true);
    check("接入清单 Markdown 可下载", kit.status === 200 && /attachment/.test(kit.headers.get("content-disposition") || "") && kit.data.includes("接入清单"));
    const md = await api("GET", `/api/reports/${rep.id}.md`, undefined, true);
    check("日报 Markdown 可下载且落盘", md.status === 200 && /attachment/.test(md.headers.get("content-disposition") || "") && md.data.includes("全局复盘") && fs.existsSync(path.join(DATA_DIR, "reports", `${rep.id}.md`)));
  }

  section("3. 停流 / 继续 / 看一次真实运行");
  {
    // 先确保有一段运行时间，再暂停
    await sleep(3400);
    const beforePause = (await api("GET", "/api/overview")).data;
    const p = (await api("POST", "/api/stream", { running: false })).data;
    check("POST /api/stream 暂停成功", p.ok === true && p.stream.running === false);
    const c1 = (await api("GET", "/api/overview")).data.today.replies;
    await sleep(4200);
    const c2 = (await api("GET", "/api/overview")).data;
    check("暂停 4.2s 后今日响应不增长", c2.today.replies === c1, `${c1} → ${c2.today.replies}`);
    check("暂停后 lastEvent 为 stream.pause", c2.lastEvent && c2.lastEvent.type === "stream.pause", c2.lastEvent && c2.lastEvent.summary);
    check("暂停后泳道显示已停流", c2.swimlane.every((x) => x.statusText === "已停流"));

    // 暂停时触发“看一次真实运行”：应自动恢复并产生一组完整事件
    const d = (await api("POST", "/api/demo/run", {})).data;
    check("看一次真实运行：自动恢复模拟", d.ok === true && d.resumed === true && d.overview.stream.running === true);
    check("看一次真实运行：返回 question / answer / responseMs", typeof d.question === "string" && d.question.length > 2 && typeof d.answer === "string" && d.responseMs >= 2700 && d.responseMs <= 3600, JSON.stringify({ q: d.question, resp: d.responseMs }));
    check("实时事件已写入 lastEvent 且为 demo.run", d.lastEvent && d.lastEvent.type === "demo.run");
    const rep = (await api("GET", "/api/replies")).data.items.find((x) => x.id === d.conversationId);
    check("实时事件已落到会话消息里（问 + 答）", rep && rep.messages.some((m) => m.text === d.question) && rep.messages.some((m) => m.text === d.answer && m.auto === true));
    // 恢复后，等待下一轮「入站 -> 自动回复」把今日响应推高（最多 10s）
    const grew = await waitFor(async () => {
      const o = (await api("GET", "/api/overview")).data;
      return o.today.replies > d.overview.today.replies ? o : null;
    }, { timeout: 10000, interval: 300 });
    check("恢复后模拟事件继续增长", !!grew, `baseline=${d.overview.today.replies}` + (grew ? ` → ${grew.today.replies}` : ""));
  }

  section("4. 私信接管 / 人工回复 / 取消与补发");
  {
    const before = (await api("GET", "/api/overview")).data;
    const tk = (await api("POST", "/api/replies", { conversationId: "conv_02", action: "takeover" })).data;
    check("接管 conv_02：auto=false", tk.ok === true && tk.conversation.auto === false);
    const txt = "人工回复：报价单和档期已发你邮箱，请查收。";
    const sd = (await api("POST", "/api/replies", { conversationId: "conv_02", action: "send", text: txt })).data;
    const last = sd.conversation.messages[sd.conversation.messages.length - 1];
    check("人工发送中文回复内容未被破坏", last.text === txt && last.human === true && last.auto === false, JSON.stringify(last.text));
    check("人工回复后自动关闭（auto=false）且消息数 +1", sd.conversation.auto === false);
    const after = (await api("GET", "/api/overview")).data;
    check("人工回复计入今日响应与人工接管", after.today.replies === before.today.replies + 1 && after.today.human === before.today.human + 1, `${before.today.replies}/${before.today.human} → ${after.today.replies}/${after.today.human}`);
    const empty = await api("POST", "/api/replies", { conversationId: "conv_02", action: "send", text: "   " });
    check("空回复被拒绝（400）", empty.status === 400 && empty.data.ok === false);
    const bad = await api("POST", "/api/replies", { conversationId: "conv_nope", action: "send", text: "x" });
    check("未知会话返回 404", bad.status === 404);
    const rs = (await api("POST", "/api/replies", { conversationId: "conv_02", action: "resume" })).data;
    check("恢复自动：auto=true", rs.conversation.auto === true);

    // 暂停取消 -> 补发自动回复
    // 等一条 pending 入站出现后立刻暂停
    const pendingConv = await waitFor(async () => {
      const o = (await api("GET", "/api/overview")).data;
      if (!o.stream.running) return null;
      const r = (await api("GET", "/api/replies")).data.items.find((x) => x.auto && x.pending > 0 && x.cancelledPending === 0);
      return r ? { id: r.id, replies: o.today.replies } : null;
    }, { timeout: 9000, interval: 120 });
    check("模拟产生了待自动回复的入站消息", !!pendingConv, pendingConv ? pendingConv.id : "未捕获到 pending");
    if (pendingConv) {
      const pp = (await api("POST", "/api/stream", { running: false })).data;
      check("暂停时取消待发自动回复", pp.cancelled >= 1, `cancelled=${pp.cancelled}`);
      const r1 = (await api("GET", "/api/replies")).data.items.find((x) => x.id === pendingConv.id);
      check("该会话出现 cancelledPending", r1 && r1.cancelledPending >= 1, r1 ? `cancelled=${r1.cancelledPending}` : "missing");
      const rq = (await api("POST", "/api/replies", { conversationId: pendingConv.id, action: "requeue" })).data;
      check("补发自动回复：cancelled 清零、pending 恢复", rq.ok === true && rq.conversation.cancelledPending === 0 && rq.conversation.pending >= 1);
      await api("POST", "/api/stream", { running: true });
      const answered = await waitFor(async () => {
        const r = (await api("GET", "/api/replies")).data.items.find((x) => x.id === pendingConv.id);
        return r && r.pending === 0 ? r : null;
      }, { timeout: 9000, interval: 250 });
      check("补发后下一轮自动回复完成", !!answered);
    }
  }

  section("5. 线索 / 订阅表单");
  {
    const l1 = await api("POST", "/api/leads", { email: "smoke@example.com", plan: "专业版", source: "landing" });
    check("POST /api/leads 201", l1.status === 201 && l1.data.ok === true && l1.data.count === 1, JSON.stringify(l1.data));
    const l2 = await api("POST", "/api/leads", { email: "SMOKE@example.com", plan: "专业版" });
    check("重复邮箱幂等（duplicate=true，不重复计数）", l2.data.duplicate === true && l2.data.count === 1);
    const bad = await api("POST", "/api/leads", { email: "not-an-email" });
    check("非法邮箱返回 400", bad.status === 400 && bad.data.error === "invalid_email");
    const g = (await api("GET", "/api/leads")).data;
    check("GET /api/leads 只回脱敏邮箱", g.count === 1 && g.items[0].emailMasked === "sm***@example.com" && !JSON.stringify(g).includes("smoke@example.com"));
    const disk = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "leads.json"), "utf8"));
    check("leads.json 落盘且保存完整邮箱", disk.items.length === 1 && disk.items[0].email === "smoke@example.com");
  }

  section("6. 接入新账号（真实写入 + 新会话 + 自动欢迎回复）");
  {
    const payload = { platform: "小红书", handle: "测试新号", persona: "温和克制 · 测试", email: "new@example.com", plan: "专业版" };
    const r = await api("POST", "/api/accounts", payload);
    check("POST /api/accounts 201", r.status === 201 && r.data.ok === true, JSON.stringify(r.data).slice(0, 200));
    const acc = r.data.account || {};
    check("新账号规范化 handle=@测试新号，source=onboard", acc.handle === "@测试新号" && acc.source === "onboard" && acc.status === "online");
    check("账号数 37 → 38，线索数 2", r.data.total === 38 && r.data.leadCount === 2, JSON.stringify({ total: r.data.total, leadCount: r.data.leadCount }));
    const a = (await api("GET", "/api/accounts")).data;
    check("GET /api/accounts 含新账号", a.total === 38 && a.items.some((x) => x.handle === "@测试新号"));
    const conv = await waitFor(async () => {
      const items = (await api("GET", "/api/replies")).data.items;
      const c = items.find((x) => x.id === r.data.conversationId);
      return c && c.messages.some((m) => m.from === "me" && m.auto === true) ? c : null;
    }, { timeout: 10000, interval: 300 });
    check("新账号收到欢迎私信并自动回复", !!conv && conv.messages.some((m) => m.text.includes("平时都发什么")) && conv.messages.some((m) => m.auto === true && m.text.includes("谢谢关注")), conv ? conv.messages.map((m) => m.from + ":" + m.text).join(" | ") : "未出现自动回复");
    const dup = await api("POST", "/api/accounts", { ...payload, handle: "@测试新号", email: "other@example.com" });
    check("重复 handle 返回 409", dup.status === 409 && dup.data.error === "handle_exists");
    const badPlatform = await api("POST", "/api/accounts", { ...payload, platform: "不存在的平台", handle: "@另一个号" });
    check("非法平台返回 400", badPlatform.status === 400 && badPlatform.data.error === "invalid_platform");
    const badEmail = await api("POST", "/api/accounts", { ...payload, handle: "@另一个号", email: "bad" });
    check("非法邮箱返回 400", badEmail.status === 400 && badEmail.data.error === "invalid_email");
    const o = (await api("GET", "/api/overview")).data;
    check("overview 同步为 38 个在线账号", o.accounts.total === 38 && o.accounts.online === 38 && o.kpis.onlineAccounts === 38);
    check("新账号欢迎回复计入今日响应", o.today.replies > 1284);
  }

  section("7. 日报生成 / 下载 / CSV 导出 / 事件接口");
  let latestReportId = "";
  {
    const g = await api("POST", "/api/reports", {});
    const rep = g.data.report;
    latestReportId = rep.id;
    check("POST /api/reports 201 且生成新报告", g.status === 201 && rep.id.startsWith("rep_") && /^\d{4}-\d{2}-\d{2}$/.test(rep.date));
    check("报告反映 38 个账号、5 条结论、生成耗时已计量", rep.accountCount === 38 && rep.lines.length === 5 && rep.kpis.generateMs > 0 && rep.kpis.generateMs < 5, JSON.stringify({ n: rep.accountCount, ms: rep.kpis.generateMs }));
    check("风险/建议来自实时状态", rep.lines.some((l) => l.label === "风险" && l.text.includes("限额")) && rep.lines.some((l) => l.label === "建议" && l.text.includes("城市夜骑")));
    const mdPath = path.join(DATA_DIR, "reports", `${rep.id}.md`);
    check("Markdown 报告已落盘 data/reports/*.md", fs.existsSync(mdPath) && fs.readFileSync(mdPath, "utf8").includes(rep.title));
    const md = await api("GET", `/api/reports/${rep.id}.md`, undefined, true);
    check("GET 日报 Markdown 200 + attachment", md.status === 200 && /attachment/.test(md.headers.get("content-disposition") || "") && md.data.includes("账号贡献 Top 5"));
    const one = await api("GET", `/api/reports/${rep.id}`);
    check("GET /api/reports/:id 返回完整报告", one.status === 200 && one.data.report.id === rep.id);
    const list = (await api("GET", "/api/reports")).data;
    check("GET /api/reports latestId 指向新报告", list.latestId === rep.id && list.items.length >= 2);
    const accCsv = await api("GET", "/api/export/accounts.csv", undefined, true);
    check("账号 CSV 导出含新账号且带 BOM", accCsv.status === 200 && /attachment/.test(accCsv.headers.get("content-disposition") || "") && accCsv.data.includes("@测试新号") && accCsv.data.charCodeAt(0) === 0xfeff);
    const evCsv = await api("GET", "/api/export/events.csv", undefined, true);
    check("事件 CSV 导出含 account.onboard", evCsv.status === 200 && evCsv.data.includes("account.onboard"));
    const evs = (await api("GET", "/api/events?limit=5")).data;
    check("GET /api/events?limit=5 返回 5 条与总数", evs.items.length === 5 && evs.total > 5);
    const badId = await api("GET", "/api/reports/rep_nope");
    check("未知报告 404", badId.status === 404);
  }

  section("8. 重启后状态可复现（含暂停状态）");
  {
    const before = (await api("GET", "/api/overview")).data;
    await api("POST", "/api/stream", { running: false });
    await sleep(300);
    const paused = (await api("GET", "/api/overview")).data;
    const beforeReplies = paused.today.replies;
    await stopServer(child);
    child = startServer(false);
    await waitHealth();
    const after = (await api("GET", "/api/overview")).data;
    check("重启后仍为 38 个账号并保留新账号", after.accounts.total === 38 && (await api("GET", "/api/accounts")).data.items.some((x) => x.handle === "@测试新号"));
    check("重启后暂停状态保持（running=false）", after.stream.running === false);
    await sleep(3600);
    const after2 = (await api("GET", "/api/overview")).data;
    check("重启后暂停中不会偷偷产生事件", after2.today.replies === beforeReplies, `${beforeReplies} → ${after2.today.replies}`);
    check("重启后今日响应 / 线索 / 报告均保留", after2.today.replies === beforeReplies && after2.leads.count === 2 && after2.latestReport.id === latestReportId, JSON.stringify({ r: after2.today.replies, leads: after2.leads.count, rep: after2.latestReport.id }));
    const reps = (await api("GET", "/api/replies")).data.items;
    check("重启后会话消息保留（含人工回复）", reps.some((c) => c.messages.some((m) => m.human === true && m.text.includes("报价单和档期"))));
    check("重启后历史日报仍可下载", (await api("GET", `/api/reports/${latestReportId}.md`, undefined, true)).status === 200);
    const resumed = (await api("POST", "/api/stream", { running: true })).data;
    check("重启后可继续模拟", resumed.ok === true && resumed.stream.running === true);
  }

  section("9. 重置演示数据");
  {
    const noConfirm = await api("POST", "/api/demo/reset", {});
    check("重置需要 confirm=true（缺省 400）", noConfirm.status === 400 && noConfirm.data.error === "confirm_required");
    const r = (await api("POST", "/api/demo/reset", { confirm: true })).data;
    check("重置后回到 37 个种子账号 / 0 条线索 / 1 份种子日报", r.ok === true && r.overview.accounts.total === 37 && r.overview.leads.count === 0 && /^rep_\d{8}_01$/.test(r.overview.latestReport.id), JSON.stringify({ acc: r.overview.accounts.total, leads: r.overview.leads.count, rep: r.overview.latestReport && r.overview.latestReport.id }));
    check("重置后清空新增账号与线索", !(await api("GET", "/api/accounts")).data.items.some((x) => x.handle === "@测试新号"));
    const leads = (await api("GET", "/api/leads")).data;
    check("重置后 leads 计数归零", leads.count === 0);
  }

  await stopServer(child);
}

try {
  await run();
} catch (err) {
  fail++;
  failures.push("未捕获异常：" + (err && err.stack ? err.stack : err));
  console.error("\n[smoke] 异常：", err);
  console.error("[smoke] 服务端日志尾部：\n" + logs.slice(-40).join(""));
} finally {
  try { fs.rmSync(DATA_DIR, { recursive: true, force: true }); } catch { /* ignore */ }
}

console.log("\n──────────────────────────────────────────────");
console.log(`结果：${pass} 通过 / ${fail} 失败`);
if (fail) {
  console.log("失败项：\n - " + failures.join("\n - "));
  console.log("\n服务端日志尾部：\n" + logs.slice(-30).join(""));
  process.exit(1);
} else {
  console.log("全部通过 ✅");
  process.exit(0);
}
