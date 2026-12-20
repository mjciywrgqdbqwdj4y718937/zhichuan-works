# 祎路繁花 · 自建聊天陪伴项目（本地演示部署版）

本目录是「脱敏源码副本」接入本地人设、合成演示数据与 `.env` 后的可运行版本。
**含私有人设、运行数据与真实凭据，禁止整体提交、外发或上传公开仓库**；原始脱敏边界见 `SANITIZATION.md`。

## 当前状态（2026-12-21 核实）

| 项 | 状态 | 证据 |
|---|---|---|
| 测试 | ✅ 70/70 通过 | `npm.cmd test` / `node --test`（约 1.1s） |
| 主服务 | ✅ 可启动 | `node server/web.js --host 127.0.0.1 --port 8788` → `/api/version` 200 |
| 人设 | ✅ 已接入（扩写版） | `/api/status` → `persona=小杉杉`、`personaName=xiaoshanshan` |
| 配置 | ✅ 已生效 | `data/config.json`：`chatModel=deepseek-chat`、`defaultPersona/webPersona=xiaoshanshan` |
| 真实模型聊天 | ✅ 实测 1 次 | `POST /api/chat` → 200，`persona=小杉杉`，`usage.total_tokens=639` |
| 控制台 | ✅ 可启动 | 8790 `/api/overview` → `upstreamAlive=true`，27 条主动消息 / 10 条长期记忆 |
| 登录 / Cookie / CSRF | ✅ 隔离实例 14/14 | 令牌模式：`/` 401 门页、`/api/session` 发 Cookie、跨站 POST 403 |
| 数据 | ✅ 合成演示数据已清理 | 见下方「数据说明」 |

### 本次修复的 B 状态问题

1. `data/config.json` 带 UTF-8 BOM，导致 `src/config.js` 解析失败并静默回退默认值（人设显示「未设置」、模型回退 `deepseek-flash`）。已去掉 BOM，并让 config / companion / memory / searchbudget / persona 的读取逻辑容忍 BOM。
2. `server/web.js` 命令行入口不读 `.env`，导致 `npm start` / `node server/web.js` 时 `.env` 里的 key 不生效。已在命令行入口自动加载 `.env`（不覆盖已有环境变量、不打印值）。
3. `test/companion-web.test.mjs` 依赖真实时钟：默认免打扰 23:00–07:00，凌晨跑会失败。已注入固定本机 10:00 时钟。
4. `test/persona-contract.test.mjs` 仍按「脱敏包无人设」断言。已改为核对本地已接入的小杉杉人设。
5. 人设 410B 占位 → 扩写为完整人设（见 `personas/xiaoshanshan.md`）。
6. 清理编码损坏的 `??` 演示数据（历史 / 归档 / 签到），并把 10 条合成长期记忆迁到当前用户 `web-user` 名下，使 `/api/status` 的 `memoryCount` 与记忆库一致。
7. `test/web.test.mjs` 的 `startApp` 在未传 `dataDir` 时误用了真实 `data/`，运行测试会改写 `data/companion.json`（`lastUserAt`），在没有 `data/` 的副本里还会新建 `data/companion.json`。已改为默认使用临时目录并在 `close()` 清理；修复后跑完测试 `data/` 15 个文件哈希不变。

## 本地启动

环境要求：Node.js 18+；零第三方依赖，不需要 `npm install`。

聊天 / 陪伴服务（自动读取项目根目录 `.env`）：

```powershell
node server/web.js --host 127.0.0.1 --port 8788
# 或：npm start（默认 8787；注意 8787 可能被其他程序占用）
```

控制台（另开终端，指向聊天服务）：

```powershell
$env:CONSOLE_PORT='8790'; $env:COMPANION_UPSTREAM='http://127.0.0.1:8788'; node console/server.mjs
```

一键启动两者（自带 `.env` 加载、可自动打开浏览器）：

```powershell
$env:WEB_PORT='8788'; $env:CONSOLE_PORT='8790'; $env:NO_OPEN='1'; node start.mjs
```

访问：`http://127.0.0.1:8788`（聊天）、`http://127.0.0.1:8788/companion`（陪伴）、`http://127.0.0.1:8790`（控制台）。

> 本地 `.env` 未设置 `WEB_TOKEN`，服务只允许 `127.0.0.1` 访问；手机 / 局域网 / 公网访问前必须在 `.env` 或私有终端设置 `WEB_TOKEN`。
> 后台定时（主动消息、每日记忆巩固）可用 `WEB_BACKGROUND_ENABLED=false` 关闭；本次验证实例为避免误发真实推送使用了关闭模式。

## 数据说明（合成演示数据）

- `data/companion.json`：27 条主动消息、3 条签到 / 日记（合成）。
- `data/memory/engrams/82115cd52e8905a7.jsonl`：10 条合成长期记忆（对应用户 `web-user`）。
- `data/memory/82115cd52e8905a7.json`：1 轮合成短期历史；已清理之前的 `??` 乱码记录。
- `data/archive/chat-2026-11-22.jsonl`：与短期历史对应的合成归档。
- 以上均为演示用合成内容，不含真实用户隐私；`data/memory/archive/` 里的 `demo-user` 归档来自 `scripts/seed-demo.mjs`，不参与当前 `web-user` 运行时。

## 测试

```powershell
node --test        # 或 npm.cmd test（若 PowerShell 禁止 npm.ps1，用 npm.cmd）
```

测试默认使用临时目录和合成内容，不读取 `data` 中的私人数据，也不调用真实模型。当前结果：**70 tests / 70 pass / 0 fail**（2026-12-21）。

## 已知缺口（未在本次验证内）

- **正式人设**：磁盘上未找到负责人原始完整人设；当前 `xiaoshanshan.md` 是基于原占位、陪伴页主动消息文案、合成记忆线索扩写的本地演示版，正式人设提供后应整份替换。
- **后台调度 / 真实推送**：本次运行实例用 `WEB_BACKGROUND_ENABLED=false` 关闭，未触发真实 WxPusher 推送；完整模式由 `node start.mjs`（或不带该变量）启用。
- **识图 / 联网搜索**：`.env` 未配置 `ARK_API_KEY`，视觉识别未实测；搜索预算与接口仅由自动化测试覆盖。
- **桌面壳 / APK**：`desktop/publish` 已同步本次修复的代码、人设与演示数据，但未重新编译安装包，也未在 8787 / 8790 被占用的情况下重跑 exe；`D:\DSH视频` 等外部目录未改动。
- 原脱敏包的「不含人设 / 数据 / 凭据」描述不再适用于本目录；外发前请按 `SANITIZATION.md` 重新脱敏。

## 禁止提交

- `personas/*.md` 私有人设文件。
- `data` 下的配置、聊天、归档、记忆和陪伴状态。
- `.env`、API Key、访问令牌、推送凭据和服务器访问材料。
- 生产截图、运行日志、备份包和真实用户数据。

## 建议的外部开发顺序

1. 先阅读 `PARTS.md` 和 `SANITIZATION.md`。
2. 运行全部测试并记录基线。
3. 优先拆分 `server/web.js`，保持接口和数据格式兼容。
4. 把 UI 标题、通知标题和角色展示统一接到私有人设接口。
5. 增加结构化日志，但不要记录提示词、对话正文、Cookie 或凭据。
