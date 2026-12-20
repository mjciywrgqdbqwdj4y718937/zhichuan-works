# 百川动态管理 · 可运行演示（README）

> 把「百川动态管理」从**单文件静态落地页**升级成**真正能跑、能点、能刷新、重启不丢状态**的本地演示产品：
> 零依赖 Node 服务 + `data/` 持久化 JSON + 真实 API 驱动看板 + 实时模拟事件 + 可下载报告。
>
> **一句话边界**：这是一个「演示种子 + 本地模拟事件」的 demo，**没有接入抖音 / 视频号 / 小红书 / 公众号等任何真实社媒平台**，不会发真实私信、不会发邮件、不会扣费。页面中的客户口碑、价格与部分宣传数字是演示文案。

---

## 1. 一分钟启动

环境：Node.js ≥ 18（本机验证 `v24.20.0`），**零第三方依赖，不需要 `npm install`**。

```powershell
cd D:\DSH视频\landing

# 正常启动（首次会自动生成 data/ 种子）
node server.mjs

# 重置为初始种子并启动（会清空新增账号 / 线索 / 追加日报 / 事件）
node server.mjs --reset
```

打开：**http://127.0.0.1:8796/**

- 当前本机验证时服务已运行在 `8796`（后台任务）；若端口被占用：`node server.mjs --port 8797`。
- 其他参数：`--host 127.0.0.1`（默认 `0.0.0.0`，便于反代/公网）、`--help`。
- 环境变量：`PORT`（默认 `8796`）、`HOST`、`BAICHUAN_DATA_DIR`（默认 `./data`）、`DEMO_TZ`（默认 `Asia/Shanghai`）。
- **单进程约束**：请勿同时启动多个 `server.mjs` 写同一个 `data/` 目录；同一实例内的所有写操作串行落盘。

部署到阿里云只需要：`landing/` 目录 + Node ≥ 18，进程常驻 `node server.mjs`，反代到 `127.0.0.1:8796`；`data/` 需可写。无需构建步骤。`verify/`、`test/`、`.backup/` 可不随部署包发布（保留也不影响运行）。

---

## 2. 这次改了什么

| 原来（单文件落地页） | 现在（可运行 demo） |
| --- | --- |
| 看板硬编码：37 账号 / 1,284 响应 / 3.2s / 7 日曲线 / 雷达 5 条 / 日报全文 | 全部来自 `GET /api/overview`、`/api/replies`、`/api/radar`、`/api/reports`；HTML 中不再写死看板数字（已 grep 核对：`1,284`、`128,600`、`99.98`、`2026-11-18`、`2,400` 在 `index.html` 中 0 命中） |
| 按钮只做锚点跳转 / 纯前端假动作 | 「免费接入」打开接入表单并真实写入账号 + 欢迎私信；「看一次真实运行」触发真实模拟事件；「暂停/继续」「刷新」「重置」「生成日报」「下载 MD/CSV」「接管会话」「人工回复」「领接入清单」全部走 API 并落盘 |
| 订阅表单只改文案，不发请求 | `POST /api/leads` 写入 `data/leads.json`（幂等、脱敏读取），成功后提供 Markdown 接入清单下载；「已有 2,400+ 团队」改为真实的线索计数 |
| 日报、接入清单、原始事件无处可取 | 日报落盘 `data/reports/*.md` 并可下载；`/api/export/accounts.csv`、`/api/export/events.csv`、`/api/events`、`/api/onboarding-kit.md` 均可用 |
| 无状态，刷新即回原样 | 服务端 `data/` 持久化 + 后台 3 秒 tick 模拟器；刷新页面看到同一份状态，重启服务后状态延续；暂停状态也会保留 |
| 没有账号列表、不能新增 | 「查看全部 37 个账号」弹窗展示 `/api/accounts`；接入表单提交后 37 → 38，账号进入泳道/列表/新会话并开始收到模拟私信 |

**保留**：原有视觉语言（青蓝水色、暗色玻璃、loader、Canvas 水流、逐字标题、打字机、3D 倾斜、磁吸按钮、Bento、横向流程、双轨口碑、定价切换、FAQ、响应式）与大部分文案、区块顺序（Hero → 平台墙 → 四指标 → Bento → Tabs → 横向流程 → 对比 → 口碑 → 定价 → FAQ → CTA → 页脚）。

**新增的小 UI**：Hero 看板上的 `DEMO`/暂停按钮；控制台顶部的「演示环境」控制条（最近事件 + 触发一次事件 / 暂停模拟 / 刷新数据 / 重置演示）；私信中心的消息 meta、状态条、输入框与接管/补发按钮；日报下载区；接入弹窗、全部账号弹窗、说明/条款弹窗；Toast 与断连提示。

---

## 3. 页面交互对照表（每个按钮点过）

| 位置 / 按钮 | 点击后发生什么 | 后端 / 落盘 |
| --- | --- | --- |
| 导航「免费接入」、移动菜单「免费接入」、Hero「免费接入账号」、定价「免费开始 / 选专业版 / 联系开通」、页脚「联系我们」 | 打开接入弹窗，按来源预填方案（起步版/专业版/团队版）；校验失败在弹窗内报错 | 打开 `#onboardModal` |
| 接入弹窗「提交接入申请」 | 账号数 +1、生成一条欢迎私信（下一次 tick 自动回复）、线索 +1、成功页显示 `37 → 38` | `POST /api/accounts` → `accounts.json`、`conversations.json`、`leads.json`、`events.jsonl` |
| 接入成功页「查看新账号会话」 | 关闭弹窗，切到私信中心并选中新账号会话；约 1 轮 tick 后看到欢迎私信被自动回复 | 刷新 `/api/replies` |
| 接入成功页「下载接入清单」「再接入一个账号」 | 下载 `/api/onboarding-kit.md`；或回到表单继续接 | 见 API |
| Hero「看一次真实运行」/ 控制台「触发一次事件」 | 立刻制造一组「新私信 + 自动回复」，切到私信中心并选中对应会话；若当前已停流会先自动恢复模拟 | `POST /api/demo/run` → 消息、事件、今日响应 +1 |
| 控制台「暂停模拟 / 继续模拟」、Hero 看板「暂停 / 继续」 | 停流后：LIVE→PAUSED、Hero 眉标变「已停流」、泳道变「已停流」、待发自动回复标记为取消、计数不再增长；继续后恢复 3 秒 tick | `POST /api/stream` → `metrics.json`（暂停状态持久化） |
| 控制台「刷新数据」 | 重新拉取 overview/replies/radar/reports 并重渲染，Toast「已同步最新数据」 | 4 个 GET |
| 控制台「重置演示」 | 两步确认（第一次变「再点一次确认重置」，4 秒后自动还原），第二次清空并恢复 37 账号 / 1,284 响应 / 4 会话 / 0 线索 / 种子日报 | `POST /api/demo/reset {confirm:true}` |
| 私信列表项 | 切换会话、已读清零、消息滚到底；新消息带未读点 / 「待回」标签 | `POST /api/replies {action:"read"}` |
| 「接管会话 / 恢复自动」 | 接管后 `auto=false`，模拟不再自动回复该会话，可人工输入；恢复后 `auto=true`，待回消息下一轮自动处理 | `POST /api/replies {action:"takeover"\|"resume"}` |
| 「补发自动回复」 | 仅在停流取消过待发消息时出现；把 `cancelled` 重新排队，下一轮 tick 自动回复 | `POST /api/replies {action:"requeue"}` |
| 输入框 +「发送」 | 发送人工回复（中文/空格/emoji 校验）、自动切为人工接管、待回消息记为 `repliedBy=human`、今日响应与人工接管 +1 | `POST /api/replies {action:"send"}` |
| 日报 Tab | 进入时拉取最新报告并渲染 5 条结论 + 3 个指标 | `GET /api/reports` |
| 「生成今日报告」 | 基于**当前**状态重新生成报告、写 `data/reports/rep_YYYYMMDD_NN.md`、新报告置顶、Toast 显示单号；内容随响应/涨粉/限额/热点变化 | `POST /api/reports` |
| 「下载 Markdown 报告」 | 浏览器下载 `.md`（服务端 `Content-Disposition: attachment`，同时文件已落盘 `data/reports/`） | `GET /api/reports/:id.md` |
| 「导出账号 CSV / 导出事件 CSV」 | 下载 UTF-8 BOM CSV（Excel 可直接打开）；账号 CSV 含新增账号，事件 CSV 含 `account.onboard` 等原始事件 | `/api/export/accounts.csv`、`/api/export/events.csv` |
| Hero 浮标「日报已生成」 | 切到「每日复盘」Tab 并滚动到控制台 | — |
| 「查看全部 37 个账号」 | 弹窗列出 `/api/accounts` 全量：账号、角色、平台、今日涨粉、限额水位；新接入账号带「新接入」标签；≥80% 标黄 | `GET /api/accounts` |
| 底部「领接入清单」 | 非法邮箱内联报错；合法邮箱写入线索、隐藏旧说明、显示下载链接；重复邮箱幂等并提示 | `POST /api/leads` → `leads.json` |
| 页脚「接入清单 / 文档图标」 | 直接下载接入清单 Markdown | `/api/onboarding-kit.md` |
| 页脚「关于我们 / 服务条款 / 隐私政策 / 社区」 | 打开说明弹窗，明确说明这是演示环境、数据只存本机、不真实接入 | 前端静态说明 |
| 定价月付/年付、FAQ 折叠、移动菜单、回到顶部、锚点导航 | 保留原有行为（已回归） | — |

---

## 4. 数据说明：哪些是种子，哪些是实时状态

### 4.1 文件

```
landing/
├─ index.html                 # 页面（保留原视觉；数据绑定 + 交互接线）
├─ server.mjs                 # 零依赖 HTTP 服务 + 模拟器 + 报告/导出
├─ README.md
├─ data/                      # 运行期持久化（首次启动自动生成；--reset 重建）
│  ├─ accounts.json           # 37 个种子账号 + 新增账号
│  ├─ conversations.json      # 4 条种子会话 + 新增账号会话（含消息、answered、responseMs）
│  ├─ radar.json              # 5 个热点话题（热度/变化/建议）
│  ├─ metrics.json            # 流状态、计数器、统计、7 日曲线、累计值
│  ├─ reports.json            # 日报（最新在前，最多保留 14 份）
│  ├─ leads.json              # 接入线索（完整邮箱只在此文件；API 读取会脱敏）
│  ├─ events.jsonl            # 追加式原始事件流（seed / inbound / auto_reply / human_reply / stream / report / onboard / lead / demo.run …）
│  └─ reports/rep_*.md        # 已落盘的 Markdown 日报
├─ test/smoke.mjs             # 零依赖 API/持久化冒烟测试（自己起 8797 + 临时数据目录，不碰 data/）
├─ verify/                    # 真实浏览器截图、下载副本、smoke.log
└─ .backup/index.original.html# 改版前原始单文件备份（回滚用）
```

### 4.2 初始种子（`--reset` 后；时间以首次启动当天为准）

| 项 | 种子值 | 说明 |
| --- | --- | --- |
| 账号 | 37 个（全部在线；`@山野食记` 主号、`@周三不加班` 矩阵 02、`@旧书店的猫` 矩阵 03 限额 82%） | 产品名/平台/人设/粉丝/今日涨粉均为演示数据 |
| 会话 | 4 条（林间有雾 / 阿豆不加冰 / 夜里三点睡 / 旧书店的猫），消息含原页面布偶猫对话 | 初始全部已读；首轮 tick 后开始有新入站 |
| 今日响应 | 1,284（自动 1,199 + 人工 85，自动响应率 93.4%） | 每次 tick / 人工回复 / 演示事件都会累加 |
| 累计处理 | 128,600（页面显示 `128,600+`） | 每次回复 +1 |
| 平均首响 | 3.2s（昨日 4.6s → 环比快 1.4s） | 按当日 `firstResponseMsSum / count` 实时计算 |
| 7 日曲线 | 742 / 861 / 934 / 1010 / 1096 / 1084 / 1284（最后一天为今日） | 每次回复累加到今日；高度按最大值归一 |
| 链路稳定率 | 99.98%（4999/5000） | 每次 tick 记一次成功同步；目前无故障注入，稳定率保持 99.98% |
| 同步耗时 | 0.42s（20 个样本滑动平均，种子均值 0.416→0.42） | 每次 tick 追加 0.34–0.52 的样本 |
| 热点 | 城市夜骑 +312%（92）、旧物改造 +188%（74）、一人食 +96%（58）、通勤穿搭 持平（36）、老相机测评 回落（21） | 每 tick 在基准 ±6 内波动、变化幅度小幅变化，排名保持稳定 |
| 日报 | 首次启动自动生成 1 份种子日报（`rep_YYYYMMDD_01`） | 种子快照；后续点「生成今日报告」基于实时状态重算 |
| 线索 | 0 | 表单提交后累加 |

### 4.3 实时状态如何变化（全部落盘，重启可复现）

- **模拟器**：服务端每 `3s` 执行一次 tick（暂停时跳过）：
  1. 向某条会话插入一条新的「访客私信」（`status: pending`，未读 +1）；
  2. 把上一条等待 ≥1s 的待回消息自动回复（记录真实 `responseMs`，累加今日响应/自动数/首响/累计/涨粉；涨粉为 1–3 的确定性伪随机）；
  3. 更新链路成功数、同步耗时滑动窗口、5 个热点热度与扫描条数、高限额账号水位（80–84%）。
- **「看一次真实运行」**：立即在某个会话里生成一组完整「问 + 答」（`demo.run` 事件；首响按 2.7–3.6s 的模拟节奏写入；若已停流会先恢复模拟）。
- **暂停**：`running=false` 写入 `metrics.json`；自动会话里 `pending` 的待发消息改为 `cancelled`（之后不会自动补发，页面显示「待人工接管 · 自动回复已取消」）；暂停期间不再产生新事件。继续后新消息正常；可在会话里点「补发自动回复」把取消的消息重新排队。
- **人工接管 / 人工回复**：接管后该会话不再自动回复；发送人工回复会自动关闭自动、把该会话所有未回消息记为人工已回，并计入今日人工响应；点「恢复自动」后待回消息在下一轮自动处理。
- **未读 / 漏回**：未读 = 各会话 `unread` 之和；「漏回」= 未回消息超过 60 秒的数量（`pending` 总数包含超时与未超时）。看板顶栏和「私信自动响应」浮标按此实时显示。
- **跨天**：`getTodayRecord()` 会在首次访问/首次 tick 时检测日期变化，保留最近 7 天并追加新的一天（当日计数归零、账号今日涨粉归零）。跨天逻辑已实现，**未通过改系统时钟做端到端测试**。
- **重启**：所有写操作后原子写 JSON（临时文件 + rename）并追加 `events.jsonl`；重启直接读回；暂停状态也保留。锁文件不存在；单进程使用。
- **重置**：`--reset` 或页面两步确认的「重置演示」→ 清空 `data/` 下本服务管理的文件与 `reports/`，按当天重新生成种子并生成 1 份种子日报（`lead` / 新增账号 / 追加报告 / 事件全部清空）。

### 4.4 哪些「不是真实」的（必须知道）

- 账号、私信、自动回复、热点、粉丝增长、响应时长、限额水位、7 日曲线、累计处理、链路稳定率：**全部是本地演示种子 + 模拟事件**，不来自任何真实平台。
- 接入表单：只在本地 `accounts.json` 新增一条演示账号 + 一条欢迎会话，不会向任何平台发起授权；邮箱只用于本地线索记录与接入清单下载，**不会发邮件**。
- 「看一次真实运行」= 本地模拟引擎真实执行一次事件，不是真实平台流量。
- 客户口碑（林间有雾 / 阿豆不加冰 / 夜里三点睡 / 山野食记 / 周三不加班 / 旧书店的猫）、价格套餐、「5 分钟接入」「40 秒/号」「200 条规则并行」「提前 6 小时」「07:00 自动推送」等属于**演示文案/产品设定**；其中可验证的行为（首响、自动响应率、日报生成、停流取消、Markdown/CSV 导出）已按本地演示数据实现。
- 不是生产系统：**无登录/权限/多租户、无速率限制、无支付**；邮箱明文存 `data/leads.json`（`GET /api/leads` 只返回脱敏）；公网演示请勿填写真实敏感信息。

---

## 5. API 一览

基础：`http://127.0.0.1:8796`。除静态页外全部返回 JSON（`Cache-Control: no-store`），错误统一 `{ok:false,error,message}` 并带合适状态码（400/404/405/409/413/500）。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查：`ok/demo/version/uptimeSec/stream` |
| GET | `/api/overview` | 看板总览：stream、accounts、today、totals、kpis、compare、series(7)、swimlane(3)、latestReport、lastEvent、leads.count、radar.top |
| GET | `/api/accounts` | 全部账号（含 source/plan/quota/followersGainToday）；`total/online/warned` |
| POST | `/api/accounts` | 接入新账号：`{platform,handle,persona,email,plan}` → 201 + `account/conversationId/total/online/leadCount/downloadUrl`；重复 handle 409，非法平台/邮箱 400 |
| GET | `/api/replies` | 会话列表（按最后消息倒序）+ 每条消息的 `from/answered/status/auto/human/responseMs`、`pending/cancelledPending/unread` |
| POST | `/api/replies` | `{conversationId,action,text?}`；`action`：`read` / `takeover` / `resume` / `requeue` / `send` |
| GET | `/api/radar` | 热点：`scanned/updatedAt/items[{rank,topic,heat,changePct,direction,label,advice}]` |
| GET | `/api/reports` | 日报列表（最新在前，含完整报告与 markdown 文本），`latestId` |
| POST | `/api/reports` | 生成今日报告 → 201 + `report`（写 `reports.json` 与 `data/reports/<id>.md`） |
| GET | `/api/reports/:id` | 单份报告 JSON |
| GET | `/api/reports/:id.md` | 下载 Markdown（`Content-Disposition: attachment`；`?inline=1` 可在线查看） |
| GET | `/api/leads` | 线索数 + 最近 5 条脱敏邮箱（`sm***@example.com`），不回完整邮箱 |
| POST | `/api/leads` | `{email,plan?,source?}` → 201；重复邮箱幂等（`duplicate:true` 不重复计数）；非法邮箱 400 |
| GET | `/api/events?limit=50` | 原始事件尾部（最大 500）：`seq/at/type/actor/summary/data` |
| GET | `/api/export/accounts.csv` | 账号 CSV（UTF-8 BOM，`attachment`） |
| GET | `/api/export/events.csv` | 最近 500 条原始事件 CSV（UTF-8 BOM，`attachment`） |
| GET | `/api/onboarding-kit.md` | 接入清单/规则模板 Markdown（`attachment`；`?inline=1` 在线看） |
| POST | `/api/stream` | `{running:true\|false}` 暂停/继续模拟；返回 `stream` 与 `cancelled` 数 |
| POST | `/api/demo/run` | 触发一次完整实时演示事件；返回 `conversationId/peer/question/answer/responseMs/lastEvent/overview`；停流时会自动恢复（`resumed:true`） |
| POST | `/api/demo/reset` | 必须 `{confirm:true}`，否则 400；重置种子并返回 `overview` |

安全与健壮性：`data/` 不对外静态暴露（`/data/*` → 404）；HTML 响应带 CSP（`default-src 'self'`，禁止外链与内联事件处理器之外的脚本）、`X-Content-Type-Options: nosniff`、`Referrer-Policy: same-origin`；请求体上限 64KB；所有输入做长度/字符清洗与白名单校验；前端所有服务端文本经 `esc()` 转义或 `textContent` 写入；ID 仅允许 `[A-Za-z0-9_-]`。

```powershell
# 快速自检
curl.exe -s http://127.0.0.1:8796/api/health
curl.exe -s http://127.0.0.1:8796/api/overview
curl.exe -s -X POST http://127.0.0.1:8796/api/stream -H "Content-Type: application/json" -d "{\"running\":false}"
curl.exe -s -X POST http://127.0.0.1:8796/api/reports -H "Content-Type: application/json" -d "{}"
curl.exe -sI http://127.0.0.1:8796/api/reports/<id>.md
```

> PowerShell 5.1 的 `Invoke-RestMethod` 直接发中文字符串会按本地代码页编码导致乱码；测试/脚本里请用 Node `fetch`（如 `test/smoke.mjs`）或 `curl.exe` 传 UTF-8。浏览器端无此问题（已实测中文人工回复与中文接入）。

---

## 6. 验证记录（真实执行，不是口头）

环境：Windows / Node `v24.20.0` / 真实 Edge（`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`，通过 `agent-browser 0.45.1` 驱动）；桌面 `1440×900`、移动 `390×844`。

### 6.1 API + 持久化冒烟：79 项全过

```powershell
cd D:\DSH视频\landing
node test/smoke.mjs        # 自起 8797 端口 + 临时数据目录，不碰 8796 / data/
# 结果：79 通过 / 0 失败；完整日志见 verify/smoke.log
```

覆盖：静态页/CSP/`data/` 不暴露；37 账号 / 1,284 响应 / 3.2s / 99.98% / 7 日曲线 / 5 热点 / 种子日报 5 条结论；暂停 4.2s 不增长 + 取消待发；继续后增长；`demo/run`；接管/人工中文回复/空回复 400/未知会话 404/恢复自动；暂停取消→补发→自动回复；线索幂等/脱敏/落盘；接入新账号（37→38、新会话、欢迎自动回复、重复 409、非法平台/邮箱 400）；生成日报（38 账号、5 条结论、落盘、下载、`latestId`）；账号/事件 CSV（BOM）；事件接口；**重启后账号/线索/日报/人工回复/暂停状态全部保留**；重置（缺 confirm 400 → 37 账号 / 0 线索 / 种子日报 / 新账号与线索清空）。

### 6.2 真实浏览器逐项验证（桌面 1440×900 + 移动 390×844）

| 验证点 | 实际观察（来自浏览器 DOM / 截图） |
| --- | --- |
| 页面加载 | 标题 `百川动态管理 · 让每一条动态都落进同一条河道`；`agent-browser errors` 为空；控制台零 JS 报错；`scrollWidth 1440 = innerWidth` |
| 看板取数 | 页面加载后 37 账号 → 接入后 38；今日响应 1,284 → 随 tick 增长（实测 1,341 / 1,350 / 1,407 / 1,423 等）；首响 3.2s；7 根柱高 `53/62/67/72/78/78/96%`、最后一根高亮；泳道 3 行含 `限额 82%`；`最近事件` 随 tick 更新 |
| 看一次真实运行 | 点击后 `scrollY=2371` 定位控制台；Toast「触发一次实时模拟：林间有雾 发来「视频里那家店叫什么？」，已自动回复（3.2s）」；会话自动选中并出现 `them`+`me` 两条新消息；`lastEvent` 为 `demo.run` |
| 暂停 / 继续 | 点击后 `liveText=PAUSED`、`c-live paused`、Hero 眉标「37 个账号在线 · 已停流」、泳道三行「已停流」、按钮变「继续模拟」；等待 4.2s 今日响应保持 `1,350` 不变；Toast「待发自动回复已取消 1 条」；再点恢复 `LIVE` 且计数增长（1,350→1,351） |
| 取消 → 补发 | 停流后会话 `夜里三点睡` 显示「待人工接管 · 自动回复已取消」，出现「补发自动回复」按钮；点击后 note 变「等待自动回复…」、按钮隐藏；恢复模拟后自动回复到达、note 消失 |
| 接管 → 人工回复 → 恢复自动 | 选中 `阿豆不加冰` 点「接管会话」→ 状态「已人工接管 · @山野食记 · 主号 · 自动回复暂停」，按钮变「恢复自动」；输入中文「人工回复：报价单和档期已发你邮箱，请查收。」点发送 → 输入框清空、消息显示 `人工回复` meta、Toast「已发送人工回复：自动回复已暂停…」；再点恢复自动成功 |
| 动态雷达 | Tab 切换正常；标题「动态雷达 · 扫描 13,363 条公开内容」；5 条 legend（城市夜骑 +312% / 旧物改造 +188% / 一人食 +96% / 通勤穿搭 持平 / 老相机测评 回落），4 个 SVG 光点，热度条宽度随 API 变化 |
| 每日复盘 | 种子报告 5 条结论：涨粉 +1,842（@山野食记 61%）/ 私信 1,284 条（93.4%，人工 85）/ 内容 / 风险 矩阵 03 82% / 建议；生成新报告后变为 `rep_20261221_02`：涨粉 +1,996（60%）、私信 1,360 条、自动 93.7%、人工 86、风险 84%；Toast 显示单号；`生成耗时 0.01 秒`；`href=/api/reports/rep_20261221_02.md` |
| 下载 | 真实点击「下载 Markdown 报告」→ 文件落到 `C:\Users\MN\Downloads\baichuan-report-2026-12-21-rep_20261221_02.md`（2,470 字节，内容含标题/关键结论/Top5/雷达；副本 `verify/report-browser-download.md`）；点击「导出账号 CSV」5506 字节、「导出事件 CSV」90,239 字节（292 行）、页脚接入清单 2,785 字节（副本 `verify/onboarding-kit-browser-download.md`）；均已清理 Downloads 测试文件。`agent-browser download` 子命令自身报 `Download was canceled`（工具行为，会另开空标签），但普通点击确实下载成功且文件内容正确；服务器响应为 `200 text/markdown; charset=utf-8` + `Content-Disposition: attachment` |
| 接入表单 | 定价「选专业版」→ 弹窗显示「当前方案：专业版」；空提交 → 内联错误「请填写 2–30 个字符的账号名」；填 `夜航船笔记` / `视频号` / `温和克制 · 夜读` / `demo@example.com` → 成功页「@夜航船笔记 已加入演示账号池（37 → 38）…」+ 标签；Toast「接入成功…（38 个账号）」；点「查看新账号会话」→ 自动定位控制台并选中 `第一位访客` 会话，约 1 轮后欢迎私信被自动回复（`谢谢关注～…`）；Hero 眉标变「38 个账号在线」；账号总数 38 |
| 全部账号弹窗 | 显示「共 38 个账号 · 在线 38 个 · 限额告警 1 个…」；38 行；`@夜航船笔记 新接入 01` 带「新接入」标签、平台视频号、涨粉 +4、限额 33%；`@旧书店的猫` 限额 84% 标黄 |
| 领接入清单 | 非法邮箱 → 内联「邮箱格式不正确，请检查后再试」；合法 `visitor@example.com` → 成功行「已记录到本地演示数据（data/leads.json），接入清单可直接下载。」+ 下载链接；线索数 0→2；旧说明隐藏；Toast「已记录接入线索，可下载接入清单」 |
| 说明弹窗 | 页脚「服务条款」→ 标题「服务条款（演示说明）」+ 演示声明正文；Esc 关闭正常 |
| 浮标 / 重置 | Hero「日报已生成」点击 → 切到 `report` Tab 并滚动到控制台（`scrollY=2371`）；「重置演示」第一次变「再点一次确认重置」，第二次 → Toast「演示数据已重置为初始种子（37 个账号 / 今日 1,284 条响应）」，页面回到 37 账号 / 1,284 / 0 线索 / 4 会话 / `rep_20261221_01`；API 核对新账号已消失 |
| 移动端 390×844 | 无横向溢出（`scrollWidth=390=innerWidth`，body 390）；Hero/看板/控制台/弹窗正常排布；`chatList` 横向滚动、聊天主区堆叠；弹窗 342×655 在 844 视口内；对话、接入弹窗截图正常 |
| 重启持久化（真实 8796 服务） | 状态为 38 账号 / 2 线索 / 最新 `rep_20261221_02` / 人工回复在 `conv_02` 时停止进程 → `node server.mjs`（不加 `--reset`）重启 → 38 账号、今日 1,422→继续增长、2 线索、报告 02、`@夜航船笔记` 仍在、人工回复仍在、事件 seq 连续；随后通过 UI 重置回种子 |
| 硬编码复查 | `index.html` 中 `1,284` / `128,600` / `99.98` / `2026-11-18` / `2,400` / `37 个` / `12,400` / `18.4%` / `1,842` 均 0 命中；剩余 `3.2` 仅为 CSS/SVG 坐标；123 个 `id` 无重复 |

### 6.3 截图与产物（`landing/verify/`）

- `01-hero.png` 首屏（重置后 37 账号）；`02-run-console.png` 看一次真实运行后；`03-paused.png` 停流；`04-manual-reply.png` 人工回复；`05-radar.png` 动态雷达；`06-report-before.png` / `07-report-after.png` 生成日报前后；`08-onboard-modal.png` / `09-onboard-success.png` 接入表单与成功页；`10-new-account-inbox.png` 新账号自动回复；`11-accounts-modal.png` 全部账号；`12-lead-form.png` 线索表单成功态；`13-mobile-hero.png` / `14-mobile-console.png` / `15-mobile-modal.png` 移动端；`16-final-console-inbox.png` / `17-final-report.png` 重置后最终态；`report-browser-download.md`、`onboarding-kit-browser-download.md` 浏览器下载副本；`smoke.log` 冒烟日志。

### 6.4 当前状态

- 本机 `http://127.0.0.1:8796/` 正在运行（后台任务 `pwsh-f89c721d6339495a`，可能随会话结束停止；用 `node server.mjs` 可随时重启）。
- `data/` 已于验证结束后通过页面重置回初始种子（37 账号 / 1,284 基线 / 4 会话 / 0 线索 / `rep_20261221_01`）；因模拟器持续运行，今天的响应数会继续增长（截稿时约 1,312）；种子日报仍是生成时的 1,284 快照，点「生成今日报告」可刷新。
- 未做任何 `git push` / 部署 / 真实社媒授权；未改动 `D:\DSH视频\zhichuan-studio`；未产生密钥。

---

## 7. 仍然存在的演示边界 / 已知限制（如实列出）

1. **没有真实社媒接入**：所有账号、私信、热点、涨粉、首响、稳定率均为本地种子 + 模拟器生成；接入表单不调用任何平台 OAuth/API，不发送真实私信。页面已用 `DEMO` 标记、演示环境控制条、页脚说明和说明弹窗明确标注。
2. **不发邮件**：`POST /api/leads` 只落盘；接入清单是直接下载的 Markdown；`sub` 文案已改为「立即下载…不会真的发邮件」。
3. **无认证/权限/限流**：公网演示时任何人都能接入新账号、记录线索、暂停/重置、生成/下载报告；`reset` 是两步确认而非权限控制；`leads.json` 明文存邮箱（API 脱敏）。公开分享时建议只给可信对象，或部署前用反代加访问控制，并考虑隐藏「重置演示」按钮。
4. **单实例、单进程**：`data/` 是文件存储，未做锁与多实例一致性；不要多个进程同时写同一目录。
5. **跨天滚动未做时钟穿越测试**：逻辑存在（保留 7 天、今日清零、生成新一天），但未改系统时间端到端验证；若跨天，今日计数从 0 开始、昨日对比可能显示大负值，属预期。
6. **重启时待回消息**：停服期间未回的 pending 在重启后会被自动补回，`responseMs` 含停机时长（实测一次 12.4s；因样本量大，平均首响仍为 3.2s）。若要严格排除停机时间，需要额外的暂停时长扣减逻辑（未做）。
7. **报告耗时**：`generateMs` 是真实服务端生成耗时（约 0.01–0.9 秒），不是原页面的 2.1 秒文案；`涨粉/内容` 中的日增与均播来自种子 + 模拟，不是真实平台数据。
8. **浏览器验证范围**：仅 Edge（Chromium）+ `agent-browser`；未验证 Safari / Firefox / 微信内置浏览器；未做并发/压力测试；未做无障碍全量审计（弹窗已有 role/aria/Esc 关闭，但未做完整 focus trap）。
9. **`agent-browser download` 工具怪癖**：该子命令点击下载链接会报 `Download was canceled` 并开空标签；普通点击实际成功下载（文件已核对）。不影响真实用户浏览器。
10. **演示文案**：口碑六条、价格三档、部分能力数字（如「200 条规则并行」「提前 6 小时」「5 分钟接入」）仍是演示文案；「已有 2,400+ 团队」已替换为真实线索计数。若对外正式发布，建议由业务方替换/确认这些文案。
11. **`verify/` 与 `data/`**：`verify/` 是验证产物（截图/日志/下载副本），部署时可剔除；`data/` 若要干净开场，部署后执行 `node server.mjs --reset` 或删掉 `data/` 让其自动重建。

---

## 8. 回滚

```powershell
cd D:\DSH视频\landing

# 仅回滚页面到改版前单文件（103 KB）
Copy-Item .backup\index.original.html index.html -Force

# 彻底回滚：删除新增文件与数据（先确认路径）
Remove-Item server.mjs, README.md -Force
Remove-Item data, test, verify -Recurse -Force
# .backup 保留与否按需
```

回滚后原页面仍是纯静态单文件，但注意：已删除的 `/api/*` 与表单行为将不存在（原版本本来也没有）。

---

## 9. 给部署 / 验收的快速清单

1. `node server.mjs --reset`（或直接 `node server.mjs` 保留当前 `data/`）；访问 `http://<host>:8796/`。
2. 首屏应看到 37 个账号在线、今日响应 1,284 起、首响 3.2s、7 根柱、3 行泳道（含限额 82%）；3 秒内「最近事件」开始跳动。
3. 点「暂停模拟」→ LIVE 变 PAUSED、计数停住；点「继续模拟」→ 恢复。
4. 点「看一次真实运行」→ 滚动到控制台、会话里出现一问一答、Toast 提示。
5. 切「每日复盘」→ 5 条结论；「生成今日报告」→ 新单号；「下载 Markdown 报告」→ 文件下载。
6. 点「免费接入」→ 提交 → 账号数 +1、出现新会话与欢迎自动回复；「查看全部账号」可看到新账号。
7. 底部填邮箱「领接入清单」→ 成功行 + 下载链接。
8. 重启进程（不重置）→ 上述新增账号/线索/日报/人工回复仍在。
9. 部署侧只需保证：Node ≥ 18、`8796` 可监听、`data/` 可写、反代正确转发 `Host`/HTTPS；无外部依赖、无环境变量密钥。

—— 完 ——
