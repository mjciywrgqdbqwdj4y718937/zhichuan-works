# 祎路繁花 · 陪伴控制台

AI 陪伴聊天产品：Node 零依赖后端 + 控制台 + C# 桌面壳 + Android APK。  
本目录是**脱敏源码与交接文档**；`desktop/`（约 417MB 发布物 / APK / 壳）不放进 Git，见 `handoff/02-电脑端壳`、`03-手机端壳`。

## 目录

- `app/` — `chat-companion-console` 主工程：`server/`、`src/`、`console/`、`test/`、`personas/`、`data/`（合成演示数据）、`previews/`
- `handoff/` — 交接文档：01 服务端与前端 / 02 电脑端壳 / 03 手机端壳 / 04 运维文档
- 不含：`.env`（真实 DeepSeek / WxPusher 凭据）、桌面壳发布物、`05-凭据（私密）`。

## 状态：B → 可运行 / 可演示

- 测试：`node --test` → **70 / 70 通过**（约 1 秒）。
- 本地运行：
  ```bash
  cd app
  node server/web.js --host 127.0.0.1 --port 8788     # 聊天 + 陪伴
  CONSOLE_PORT=8790 COMPANION_UPSTREAM=http://127.0.0.1:8788 node console/server.mjs
  ```
- 验证：`/` 200、`/api/status` → 人设=小杉杉 / deepseek-chat / memoryCount=10；`/api/companion` 27 条消息 / 3 篇日记 / 4 未读；真实 DeepSeek 聊天 POST 200；控制台 `/api/overview` → upstreamAlive=true、memory.total=10。
- 修复的关键 B 短板：`data/config.json` BOM 导致配置静默回退；`server/web.js` 不读 `.env`；人设 410B 占位；记忆错位；测试隔离/时钟依赖；坏编码演示数据。

## 仍未完成（诚实边界）

1. 正式人设正文缺失：当前 `personas/xiaoshanshan.md` 是演示扩写版，待负责人提供后整份替换。
2. 本地 `.env` 无 `WEB_TOKEN`：默认只绑 127.0.0.1；公网 / 手机访问前必须设置，之后走登录门页。
3. 真实 WxPusher 推送、识图/联网搜索未实测；验证实例关闭了后台调度。
4. 桌面壳发布物 / APK 未重编；UI 仍是脱敏通用名，未做「祎路繁花」品牌化。
5. 演示数据时间线 2026-11-09～11-23；可重跑 `scripts/seed-demo.mjs`。

完整证据：`handoff/04-运维文档/本地演示验证记录-2026-12-21.md`。
