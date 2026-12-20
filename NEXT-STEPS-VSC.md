# 交给 VSC 继续的细节清单（2026-12-21）

> 主代理这轮已经做完的：联系方式、拖拽/按钮、心链 e2e、祎路 B、百川可运行 Demo、字体展示字库、阿里云部署、GitHub 新仓库。
> 下面这些是**需要 VSC 侧继续写代码 / 有外部依赖**的细节；不是没做完的借口，是接手入口。

## 1. 百川动态管理（`D:\DSH视频\landing`）

- **真实平台接入**：当前是「演示种子 + 本地模拟事件」，不接抖音 / 视频号 / 小红书 / 公众号。要接真实平台，需平台开放平台资质与 OAuth；接入后把 `server.mjs` 的模拟 tick 换成真实 webhook/轮询。
- **鉴权 / 限流 / 防滥用**：公网 `http://101.37.64.151:8096/` 目前**无登录**，任何人可接入、暂停、重置、写线索；`leads.json` 明文。上线正式版前：加登录/口令、限流、把「重置演示」仅管理员可见、leads 加密或转存。
- **邮件通知**：目前只落 `data/leads.json`，不发邮件；需要 SMTP/企业邮配置。
- **并发**：单进程写 `data/`；多实例需要锁或换 SQLite。
- 入口：`server.mjs`、`index.html`、`test/smoke.mjs`、`README.md`；启动 `node server.mjs --port 8096`。

## 2. 祎路繁花（`default-workspace\chat-companion-console`）

- **正式人设**：`personas/xiaoshanshan.md` 现在是演示扩写版（约 2KB），等负责人给正式全文后整份替换。
- **公网访问**：本地 `.env` 无 `WEB_TOKEN`，目前只绑 `127.0.0.1`；公网/手机前必须设 `WEB_TOKEN`，之后走登录门页。
- **品牌化**：UI 仍是脱敏通用名「聊天 / 陪伴控制台」，未上「祎路繁花 / 小杉杉」品牌字与 logo。
- **发布物**：桌面壳 `desktop/publish` 未重编、`YiluFanhua.exe` 未重跑（8787 被占）、APK 未重编；`desktop/` 417MB 未进 Git。
- **真实推送**：WxPusher 后台调度关闭；需确认后再开真实推送。
- 验证证据：`yilufanhua-handoff/04-运维文档/本地演示验证记录-2026-12-21.md`；70/70 测试。

## 3. 字体（`D:\DSH视频\font-lab`）

- 现在是 **Display subset**：3 个 TTF（笑面 Regular / Color、可乐），每个 101 码位 = 2 个自绘汉字 + 完整 ASCII。**不是完整中文字库**。
- 继续扩字表：建议先补「汉、州、具、文、创」等 8–12 个品牌字；再做 kerning / hinting / 小字号可读性。
- 未实测：真实安装到系统字体目录、Word / WPS / Adobe / 印刷 RIP、macOS / Linux / Chrome / Firefox / Safari、Word 彩色字。
- 来源红线：`hw_font/glyph/笑_fill.svg`、`面_fill.svg` 与 SimSun 逐字符一致；`coke_font/svg/gen_red.svg` 与 SimHei 一致；**不能**进可分发字库。手册的毛笔成品来自 MaShanZheng 栅格，未进字库。详见 `font-lab/docs/SOURCES_AND_LICENSES.md`。
- 入口：`font-lab/build/*.py`、`specimen/standalone.html`、`README.md`。

## 4. 心链（`default-workspace\huilang` + `huilang-build`）

- `e2e.js` **25/25 全绿**（两轮复跑）；但 `integration.js` 14/14 未复跑；`e2e.js` 的「控制台无异常」只抓 `Runtime.exceptionThrown`，未覆盖 `console.error` / 网络 4xx。
- 线上 `https://huilang-tphqjwewxy2.qoder.website/` 仍由 Qoder 托管；阿里云没有单独镜像（需要时 `python -m http.server` 或放进本仓库 `projects/heartlink`）。
- 入口：`huilang-build/e2e.js`、`ACCEPTANCE.md`；8899 服务本轮 PID 44296（可能随会话回收）。

## 5. GitHub / 部署

- **免费 HTTPS 主入口**：GitHub Pages https://mjciywrgqdbqwdj4y718937.github.io/zhichuan-works/（main /docs，Enforce HTTPS，已验证 200 / 字体 / 图片 / WebGL）；构建已改 ase: './' + 媒体相对路径，阿里云镜像继续用同一份 dist。
- **自定义域名（免备案）**：买 .com（Spaceship 首年约 .68 / Cloudflare 成本价约 –11/年）或学生 .me/.studio，CNAME 到 mjciywrgqdbqwdj4y718937.github.io，GitHub Pages 自动 HTTPS；**不要**把未备案域名直接挂阿里云 80/443。
- **待补**：GitHub user scope（bio/blog/hireable）、头像上传 ssets/avatar.png；GitHub 置顶只能网页操作（GraphQL 无 pinRepository）。
- **旧号**：@Andersen216 密码日志里没有；3 个公开仓库已 fork 到止川，私有内容无法迁。

- **账号**：对外统一用「止川」`@mjciywrgqdbqwdj4y718937`；`zhichuan-works` 在止川名下。旧号 `@Andersen216` 忘记密码、日志里没有密码/恢复码；它的 3 个公开仓库已 fork 到止川（dsh-bili-whale / dsh-whale-girl-live2d / awesome-dsh-plugin）；私有内容无法迁。个人资料 bio/blog/hireable 需要 `user` scope（当前 token 只有 repo/workflow/gist/read:org），可在 VSC 里 `gh auth refresh -h github.com -s user` 后补。
- **重资产拆仓**：`travel-site`（1.08GB）/ `wildfire-3d`（1.29GB）完整素材没进 Git；本仓库只有说明 + 线上入口。要 GitHub 源码：按「源码 + Release/外部素材」拆仓，或 `git lfs`。
- **域名 / HTTPS**：当前是 IP + 端口（8090 / 8096 / 9000 / 8091 / 80），没有域名、没有 TLS；有域名后建议 nginx 反代 + Let's Encrypt。
- **阿里云安全**：`/opt/atlas` `/opt/wildfire` 之前已部署；本轮只补了 `/opt/zhichuan-works` + `zhichuan-web`（8090）、`baichuan-web`（8096）两个 systemd 服务。旧进程未动。

- **GitHub 打不开**：Steam++ 加速器把 github.com 指到 127.0.0.1 + 证书不受信。临时方案：专用 Edge 配置 + 本机代理 18888（当前可用）；彻底修：管理员运行 `scripts/fix-github-hosts.ps1`，或 Steam++ 里关掉 GitHub 加速。
- **个人资料**：账号名已是「止川」；bio/blog/hireable 需 `gh auth refresh -h github.com -s user` 后再 PATCH。

## 6. 作品集本身（`D:\DSH视频\zhichuan-studio`）

- 已加：滚轮可下滑、ARCHIVE 区、案例画廊/视频/键盘/复制链接、Orbit hover、WebGL fallback、BENCH、联系区、拖拽惯性与按钮反馈。
- 还可做：项目切换时相机推进；案例内图片灯箱；WebGL 极端环境实测；减少动效 `prefers-reduced-motion` 完整覆盖；案例 `integration` 类自动化测试。
- 入口：`src/App.jsx`、`src/components/OrbitScene.jsx`、`src/data/projects.js`、`src/styles.css`。

## 7. 快速命令

```powershell
cd D:\DSH视频\zhichuan-studio; npm run dev      # 5173
cd D:\DSH视频\zhichuan-studio; npm run build    # dist
cd D:\DSH视频\landing; node server.mjs --port 8796
cd C:\Users\MN\Documents\deepseek-harness\default-workspace\huilang-build; node e2e.js   # 需 8899 静态服务
cd C:\Users\MN\Documents\deepseek-harness\default-workspace\chat-companion-console; node --test
```



