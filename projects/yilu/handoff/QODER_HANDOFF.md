# 祎路繁花 · Qoder 交接指令

> 项目：AI 聊天陪伴软件「祎路繁花」
> 交接日期：2026-12-02
> 交接人：DSH 助手（小鲸娘）
> 接任：Qoder

> **2026-12-21 本地推进更新**：主工程 `chat-companion-console` 的本地演示链路已跑通——`node --test` **70/70**；`data/config.json` 的 UTF-8 BOM 导致人设/模型静默回退、`server/web.js` 不读 `.env`、测试受免打扰时段影响、人设 410B 占位等问题已修；`personas/xiaoshanshan.md` 已扩写为演示人设（**非负责人原始正式人设**，待替换）。本地验证用 8788（聊天/陪伴）+ 8790（控制台），详见 `04-运维文档/本地演示验证记录-2026-12-21.md`。

---

## 一、一句话说明

这是一个**单人 AI 聊天陪伴软件**：用户和 AI 角色「小杉杉」聊天，AI 有长期记忆、会主动发消息、能推送到手机；前端是群友（小杉杉）原版，后端是他写的 Node 服务（零第三方依赖），我们在这之上加了控制和安装包。

---

## 二、当前状态（做完的）

| 模块 | 状态 | 说明 |
|---|---|---|
| 群友前端 | ✅ 100% 原样 | 聊天页 + 陪伴页，SHA256 未变 |
| 群友后端 | ✅ 可用 | 14 个 API；2026-12-21 本地复测 70/70 |
| 独立控制台（桌面） | ✅ 完成 | 深色微信风，8790 端口 |
| 手机控制台 | ✅ 完成 | `/public/console-mobile.html` |
| Windows 安装包 | ✅ 完成 | Inno Setup，71MB |
| Android APK | ✅ 完成 | WebView 壳，底部三栏 |
| 公网部署 | ✅ 在线 | `your-domain.example.com` |
| 手机推送 | ✅ 已验证 | WxPusher，真实推送成功 |
| AI 聊天 | ✅ 已验证 | DeepSeek，200 |

---

## 三、架构

```
用户
 ├─ Windows 安装包 ──> 桌面壳(WebView2) ──> 控制台 8790
 │                                         └─ iframe: 聊天 8787 / 陪伴 8787
 ├─ Android APK    ──> WebView ──> 底部三栏
 │                                   ├─ 聊天   → https://域名/
 │                                   ├─ 陪伴   → https://域名/companion
 │                                   └─ 控制台 → https://域名/public/console-mobile.html
 └─ 浏览器          ──> https://域名

服务器 <YOUR_SERVER_IP>
 ├─ Caddy（容器 ddl-caddy）──> 172.18.0.1:8787 → Node 服务
 ├─ Node 服务（8787）──> 群友 web.js（聊天/陪伴/记忆/陪伴状态机）
 └─ 控制台（8790）──> 本地桌面用
```

**注意**：服务器上只有 8787 对公网开放（经 Caddy），8790 仅本机。

---

## 四、代码结构

### 4.1 服务端与前端（`01-服务端与前端/`）

| 目录/文件 | 内容 | 能不能改 |
|---|---|---|
| `server/web.js` | 群友主服务（73KB，HTTP + 路由 + 鉴权） | ⚠️ 尽量不改 |
| `server/public/index.html` | 聊天页（35KB，单文件） | ❌ **禁止改动** |
| `server/public/companion.html` | 陪伴页 | ❌ **禁止改动** |
| `server/public/console-mobile.html` | 手机控制台（我们加的） | ✅ 可改 |
| `src/*.js` | 群友核心逻辑（chat/memory/engram/companion 等 12 个文件） | ⚠️ 尽量不改 |
| `console/server.mjs` | 独立控制台后端（8790） | ✅ 可改 |
| `console/ui/index.html` | 桌面控制台前端 | ✅ 可改 |
| `personas/xiaoshanshan.md` | 人设（占位） | ✅ 可替换 |
| `test/` | 群友测试（70 项） | ✅ 可加 |

### 4.2 电脑端壳（`02-电脑端壳/`）

| 文件 | 内容 |
|---|---|
| `Program.cs` | C# WinForms + WebView2，启动时 spawn `start.mjs`，加载 8790 |
| `YiluFanhua.csproj` | .NET 8，self-contained |
| `installer.iss` | Inno Setup 安装脚本 |
| `app.ico` | 图标 |

编译：`dotnet publish -c Release -r win-x64 --self-contained true -o publish`

### 4.3 手机端壳（`03-手机端壳/`）

| 文件 | 内容 |
|---|---|
| `AndroidManifest.xml` | 包名 `cn.leo.yilufanhua`，minSdk 24 |
| `src/cn/leo/yilufanhua/MainActivity.java` | WebView + 底部三栏 + 文件选择 |
| `res/mipmap-*/ic_launcher.png` | 5 个尺寸图标 |
| `build-apk.ps1` | aapt2 + javac + d8 + apksigner 全流程 |
| `yff.keystore` | 签名密钥（密码 `<YOUR_KEYSTORE_PASSWORD>`）⚠️ 保密 |
| `logo.svg` | 图标源文件 |

编译：`powershell -File build-apk.ps1`（需要 JDK 17 + Android SDK build-tools 34）

---

## 五、关键技术细节

### 5.1 服务器

```
IP：<YOUR_SERVER_IP>
系统：Ubuntu（VM-0-15-ubuntu，内核 6.8）
架构：Docker + Caddy
```

### 5.2 域名与反代

```
域名：your-domain.example.com
DNS：A 记录 → <YOUR_SERVER_IP>
Caddy：/opt/ddl/Caddyfile 末尾加了
  your-domain.example.com {
      encode zstd gzip
      reverse_proxy 172.18.0.1:8787
  }
```

### 5.3 SSH

```
账号：<YOUR_SSH_USER>
端口：22
授权：仅密钥（私钥不在本交付包，需向项目负责人索取）
权限：无 sudo、无 Docker 权限、不能写 /opt
到期：2026-12-01（需重新申请）
```

### 5.4 服务端运行

```
目录：/home/<YOUR_SSH_USER>/yilufanhua
Node：同目录 node/bin/node（v20.20.2，用户态安装）
启动：start-web.sh（读 .env，监听 0.0.0.0:8787）
自启：crontab @reboot
日志：web.log
```

### 5.5 环境变量（`.env`）

```
DEEPSEEK_API_KEY=      # 模型 key（群友提供）
WXPUSHER_APP_TOKEN=    # 推送应用令牌
WXPUSHER_UID=          # 接收人 UID
WEB_TOKEN=             # 访问令牌（登录用）
```

**访问令牌**：`<YOUR_ACCESS_TOKEN>`（会变，以服务器 .env 为准）

---

## 六、已知问题与待办

### 6.1 已知问题

| # | 问题 | 影响 | 建议 |
|---|---|---|---|
| 1 | ~~测试 69/70（`companion-web.test.mjs` 日期依赖）~~ ✅ 2026-12-21 已修 | 实际是默认免打扰时段 23:00–07:00 导致 | 已注入固定本机 10:00 时钟，现 70/70 |
| 2 | 群友前端只支持发图片，不支持文档 | 用户想要发文件 | 需改前端 + 后端 |
| 3 | 控制台 8790 未公网暴露 | 手机看不到桌面版控制台 | 已用 console-mobile 替代 |
| 4 | 单人架构（固定 userId） | 多人会共享数据 | 要多人需改造后端 |
| 5 | Windows 安装包无代码签名 | 显示"未知发布者" | 需买证书 |
| 6 | APK 图标/包名可再优化 | — | 可选 |

### 6.2 待办（按优先级）

1. **人设正文**：群友提供真实人设，替换 `personas/xiaoshanshan.md`（2026-12-21 已先扩写演示版，正式版仍待负责人确认）
2. **发文件功能**：前端加通用文件按钮 + 后端加接收接口（需群友同意）
3. **多人支持**（如果要做）：
   - 方案 A：改造后端多用户（3-5 天）
   - 方案 B：多实例部署（1-2 天）
4. **代码签名**：Windows 证书（可选）
5. **上架准备**：软著、ICP 备案、隐私政策（如果要上应用商店）

---

## 七、硬约束（必须遵守）

1. **前端禁止改动**：`index.html` / `companion.html` 是群友的，**只能加强（追加），不能改动原有逻辑/样式**
2. **人设私有**：人设文件不进公开仓库，由群友自己维护
3. **凭据保密**：`.env`、`yff.keystore`、SSH 私钥不能进公开仓库
4. **不碰其他站点**：服务器上还有 app/demo/chat 等站点，不要动
5. **AI 输出用中文**，术语可保留原文

---

## 八、Qoder 接手建议

### 第一步：跑起来

```bash
# 1. 装依赖（零依赖，只需 Node 18+）
cd 01-服务端与前端
cp .env.example .env      # 填 key
cp config.example.json data/config.json

# 2. 启动
node start.mjs            # 起 8787 + 8790

# 3. 访问
http://127.0.0.1:8787     # 聊天
http://127.0.0.1:8790     # 控制台
```

### 第二步：读代码顺序

1. `server/web.js` 的路由部分（搜 `pathname === '/api/`）
2. `src/companion.js`（陪伴状态机）
3. `src/memory.js` + `src/engram.js`（记忆）
4. `console/server.mjs`（我们加的控制台）

### 第三步：验证

```bash
node --test               # 应该 69/70 通过
curl http://127.0.0.1:8787/api/version
```

### 第四步：确定方向

| 方向 | 工作量 | 建议 |
|---|---|---|
| 只做单人版打磨 | 1-2 天 | 修测试、加文件、优化 UI |
| 支持多人 | 3-5 天 | 改后端架构 |
| 上架应用商店 | 2-4 周 | 等软著/备案 |

---

## 九、交付清单

```
yilufanhua-handoff/
├── QODER_HANDOFF.md          ← 本文件
├── 01-服务端与前端/
│   ├── server/              群友后端 + 前端
│   ├── src/                 群友核心逻辑
│   ├── console/             控制台（我们加的）
│   ├── personas/            人设
│   ├── test/                测试
│   ├── start.mjs            一键启动
│   ├── package.json
│   ├── config.example.json  配置样例
│   └── .env.example         环境变量样例
├── 02-电脑端壳/              C# WebView2 + Inno Setup
├── 03-手机端壳/              Android WebView + build 脚本
└── 04-运维文档/
    ├── 服务器信息.md
    ├── 部署说明.md
    └── 已知问题与待办.md
```

---

## 十、凭据说明（已脱敏）

本交付包**不包含任何真实凭据**，所有敏感值已替换为占位符。

| 项 | 获取方式 |
|---|---|
| 服务器 IP / SSH 账号 | 向项目负责人索取 |
| 域名 | 向项目负责人索取 |
| 模型 Key | 自己在 DeepSeek 平台创建 |
| 推送凭据 | 自己在 WxPusher 后台创建 |
| 访问令牌 | 部署时自己生成（`openssl rand -hex 24`） |
| APK 签名 keystore | 用 `03-手机端壳/make-keystore.ps1.md` 生成 |

> 真实凭据通过安全渠道单独传递，不要写进代码、文档或公开仓库。
> 交付包内的 `.env.example`、`config.example.json` 都是空白模板。
