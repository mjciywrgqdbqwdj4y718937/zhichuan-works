# 止川 ZHICHUAN — SPATIAL ARCHIVE 2026

一个**可交互的作品集产品**：React + Vite + Three.js；不是 PPT，不是长滚动静态页。
新目录：`D:\DSH视频\zhichuan-studio`；旧 `D:\DSH视频\项目集`、`D:\GitHub-AIFilm\travel-site` 未改。

- 线上（主）：**<https://mjciywrgqdbqwdj4y718937.github.io/zhichuan-works/>**（GitHub Pages · 免费 HTTPS · **免备案**）
- 镜像：**<http://101.37.64.151:8090/>**（阿里云 ECS · systemd zhichuan-web）
- 仓库：**<https://github.com/mjciywrgqdbqwdj4y718937/zhichuan-works>**（GitHub 主号：止川 @mjciywrgqdbqwdj4y718937；旧号公开项目已 fork 到止川）
- 联系：微信 `18030472539` · 邮箱 `m18030472539@163.com` · GitHub [止川](https://github.com/mjciywrgqdbqwdj4y718937)
- 品牌：**止川 / ZHICHUAN**
- 项目：**10 个**（≤10）
- 运行：`http://127.0.0.1:5173/`（dev server 运行中；桌面 Edge 已打开）
- VSC：新窗口打开 `zhichuan-studio`（当前 `src/App.jsx`）；旧窗口/旧项目未动

---

## 0. 商业合作 / 接单（2026 开放）

作品集不是"学生作业展示"，是按**可交付的商业项目**准备的：先给范围与报价，再开工；能上线、能交源文件、能按轮次改。

| 方向 | 典型需求 | 交付 |
|---|---|---|
| 网页产品 / 官网 / 落地页 | 品牌官网、产品发布页、活动 H5、互动叙事、作品集 | 可访问链接 + 源码 + 部署说明（可代部署） |
| 品牌视觉 / 包装 / 提案 | 品牌概念、包装、字体系统、主视觉、提案 PPT/PDF | 源文件 + 印刷稿 + PDF 提案 |
| 动态影像 / 短视频 | 分镜、动态图形、字幕节奏、说明片 | 成片（横/竖）、分镜、字幕与素材 |
| 产品 UI / 桌面端 | 控制台、桌面应用、移动端、信息架构 | 高保真 + 设计规范 + 可落地前端/壳 |
| AI 3D / 互动体验 | 3D 资产库、AI 3D 打样、WebGL 互动 | 资产、查看器、网页/引擎集成 |

**合作方式**

- 固定项目价 / 阶段付款 / 平台担保；范围、交付物、修改轮次先文字确认。
- 流程：需求拆解 → 方向样张 → 制作（阶段可看）→ 验收交付。
- 联系：微信 `18030472539` · 邮箱 `m18030472539@163.com` · GitHub [止川](https://github.com/mjciywrgqdbqwdj4y718937) · 作品集 <https://mjciywrgqdbqwdj4y718937.github.io/zhichuan-works/>
- 发邮件请带：**项目类型 + 期望时间 + 预算 + 参考**；有参考图/竞品/上线时间会更快。

**案例口径（重要，不混着说）**

- `心链` 是 2026 Qoder 高校创造力大赛 Hack4Good 参赛作品；`百川` / `祎路` 是自选概念 / 演示产品（百川账号与事件为演示种子 + 模拟，不接真实社媒）；`对望三章` 是课程设计、与同学合作完成；`字体系统设计` 是课程 / 设计研究，字体为展示子集、不用于商业发布；`行迹` / `野火` / `鲸屿` / `妄` / `三笔税` 为自选或实验项目。
- **客户项目会单独标注**；不会把课程 / 合作 / 概念 / 演示项目包装成"商业客户案例"。
- 商业合作中交付的客户项目：按合同约定归属与授权；默认不对外展示，除非客户同意。
- 参考图 / 竞品只作方向沟通，不直接复制；字体 / 第三方素材按各自许可使用。

> 现在主入口是 **GitHub Pages（免费 HTTPS、免备案）**，阿里云 IP 作镜像。要自有品牌域名：学生可薅 Namecheap `.me` / Name.com `.studio` 首年免费；非学生首年便宜选 Spaceship `.com`（约 $9.68）或 Cloudflare `.com`（成本价约 $10–11/年），把域名 CNAME 到 GitHub Pages 即可**免 ICP 备案**；`.top/.xyz` 只适合测试，别当长期主域。详见 `DOMAIN-NOTES.md`。

---

## 1. 这轮按你的反馈改了什么

1. **拿掉** StableGen × 苏晚（残次 3D）与 鲸鱼娘桌宠；Campus 校园 App 继续不在。
2. **补回本机 DSH 的好项目**：心链 HeartLink、百川动态管理、鲸屿 JINGYU 3.0、祎路繁花、字体系统设计；加原有行迹 ATLAS、野火 WILDFIRE 3D、对望三章、妄、三笔税 = **10 个**。
3. **换字体**：标题/品牌用 **得意黑 Smiley Sans**（OFL，`public/fonts/smiley/`）；正文/UI 用 **MiSans**（`public/fonts/MiSans-Regular.otf`）；标签/数字用 Cascadia Mono。不再用 Noto Sans 900 压一切。
4. **按钮放大**：导航/分类/案例/轮播箭头/搜索/联系 chips/复制/GitHub/案例上下页/命令面板全部加大；导航 44px、筛选 pills 44px、主按钮 44px、箭头 44px、案例链接 44px、chips 44px（移动端保持 40–44px）。
5. **保留你认可的审美**：浅色空间档案、墨黑 + 电光蓝 + 酸性荧光 + 橙、铬合金扭结、3D 轨道、大留白；只修字体、按钮、内容与盘点。

---

## 2. 10 个项目

| # | 项目 | 类型 | 为什么选它 | 来源 |
|---|---|---|---|---|
| 01 | **行迹 ATLAS** | Web 产品 / 数据 | 15 万+ 地理记录、250 国家/地区、4,994 州省、804 篇城市志、1,705 张本地城市图；零依赖 Node、PWA、10 条产品路径 | `D:\GitHub-AIFilm\travel-site` |
| 02 | **野火 WILDFIRE 3D** | Web 3D 产品 | 2,157 件模型 / 15.7GB；WebGL 查看器、3D 转台、OBJ/GLB/STL/PLY 导出 | `D:\GitHub-AIFilm\wildfire-3d` |
| 03 | **心链 HeartLink** | Web / PWA · 社会创新 | 6 角色 × 9 节点 / 5 选择 / 45 走法；沉默地图（四维 + 沉默指数 + 代价曲线）；情绪日记/呼吸/班级码；线上 200 | `default-workspace\huilang`；<https://huilang-tphqjwewxy2.qoder.website/> |
| 04 | **百川动态管理** | 产品落地页 / 品牌 | 多账号私信/评论/热点/内容节奏统一控制台；深色水纹 + 青蓝渐变；单文件 103KB 产品官网 | `D:\DSH视频\landing\index.html` |
| 05 | **鲸屿 JINGYU 3.0** | 桌面控制台 / 产品 | Node 零依赖本地内核 + .NET WebView2 原生壳 + Web UI；33 API / 26 页面；控制云端 QQ 机器人；官网 9 页 | `default-workspace\jingyu-3.0-dev`、`jingyu-site-v2` |
| 06 | **祎路繁花** | AI 陪伴产品 | Node 后端 8787 + 控制台 8790 + C# 桌面壳 + Android APK；主动消息/长期记忆/日记/预算/日志 | `default-workspace\chat-companion-console`、`yilufanhua-handoff` |
| 07 | **对望三章** | 品牌 / 包装 / 提案 | 12 页提案、3 款 SKU、瓶贴/盒面/刀版、A4 300dpi 印刷稿 | `D:\DSH视频\对望三章` |
| 08 | **妄** | Web / 互动叙事 | 12 场景、70 可交互点、8 人物、12 真相碎片；单文件可离线；线上可玩 | `D:\DSH视频\publish`、`day0` |
| 09 | **三笔税** | 动态影像 / 分镜 | 19 格分镜、1 分 46 秒、1080p 60fps、纯动画 + 女声 + 男声 | `D:\DSH视频\output` |
| 10 | **字体系统设计** | 字体 / 品牌 / 版式 | 两套 A4 手册 + 3 个可安装展示字体 TTF（101 码位/字体，OFL 1.1） | `default-workspace\coke_font`、`hw_font` |

---

## 3. 本机 DSH 项目盘点：看了什么、为什么是这 10 个

### 两个工作区
- `C:\Users\MN\Documents\deepseek-harness\default-workspace`（「QQ，DSH」）
- `D:\DSH视频`（「DSH视频」）
- 依据：`项目总整理_两工作区_2026-12-10.md`（全量扫描 + 6 路审计）、`心链_作品帖.md`、`心链_用户指令记录.md`（29 条原话）、各项目 README/交付说明。

### 实机打开/截图
- 心链线上首页 + 六幕训练场：`references/heartlink.png`、`heartlink-app.png`、`heartlink-2.png`
- 百川本地落地页：`references/baichuan.png`
- 鲸屿官网 v2：`references/jingyu-site.png`
- 祎路控制台：`chat-companion-console/previews/01-overview.png`、`04-desktop-app.png`
- 字体：`coke_font/shots/p5_now.png`、`hw_font/shots/geo_final.png` + 两本 PDF
- 行迹/野火/别墅：`references/travel-*.png`、`wildfire-*.png`、`villa-browser.png`

### 没进 10 个的
- **Campus 校园 App**：按要求移除，已从产品/素材删除。
- **StableGen × 苏晚**：残次 3D，移除。
- **鲸鱼娘桌宠**：桌宠，移除；**鲸屿**是桌面控制台，不是桌宠插件。
- **别墅区 3D 重建**：单图重建有意思，但展示价值靠后；Demo 仍在 `D:\DSH视频\别墅区3D_深度重建`。
- **AI 办公室 · 七人**（`D:\DSH视频\agentteam`）：7 人编排 / 10 项工具台 / 72 次运行，系统向、视觉素材少；**下一批备选第一**。
- **Spatial Lab**（`D:\DSH视频\spatial-lab`）：18 条管线 / 1,066 模型 / 3D 编辑器；与野火 3D 有重叠，备选。
- **汉州面具公众号**（`hanzhou` + `article`）：长图文改版强，但配图来自网络转载、缺发布证据；不进对外作品集。
- **晚晚不睡 / book**：成人向文字 IP，不适合商业作品集。
- **夏未闻破甲 / 工具箱**：绕过安全规则，合规风险高；不对外。
- **Jellyfish / ArcReel / Toonflow-app**：`git remote` 是上游开源仓库，不算原创。
- **StableGen 小鲸娘 / TripoSR / Hunyuan3D**：失败或未形成成品。

> 两条线：产品线 = 行迹、野火、心链、百川、鲸屿、祎路；视觉/内容线 = 对望、妄、三笔税、字体。10 个正好是一组组合。

---

## 4. 审美 / 参考

- **Recent（原 Godly）** <https://recent.design/>：粗字、高对比、Y2K/编辑混合、3D 软塑料、微型交互（`references/recent.png`）
- **Awwwards Portfolio** <https://www.awwwards.com/websites/portfolio/>（`references/awwwards-portfolio.png`）
- **Google Antigravity** <https://antigravity.google/>：粒子场 + 大字 + 留白（`references/antigravity.png`）
- 2026 趋势：Interactive 3D / Kinetic Typography / Spatial UX / 3D product previews / custom cursor（[Coalition](https://coalitiontechnologies.com/blog/2026-web-design-trends)、[NetworkSolutions](https://www.networksolutions.com/blog/website-design-trends/)）
- 这版没有推翻你认可的审美：浅色空间档案、墨黑 + 电光蓝 + 酸性荧光 + 橙、铬合金扭结、3D 轨道、大留白保留；只换字体、放大按钮、补内容。

### 字体
- 标题：**得意黑 Smiley Sans**（OFL v2.0.1）— 斜切、紧凑、速度感；`止川` / `心链 HeartLink` / `把下一个想法` 都用它。
- 正文：**MiSans** — 比 Noto Sans 900 轻、干净；正文/按钮/说明。
- 标签：**Cascadia Mono** — 技术档案的等宽节奏。

### 按钮 / 尺寸
- 导航 11px / 44px 高；筛选 pills 10.5px / 44px；主按钮 11px / 44px；大按钮 12px；轮播箭头 44px；案例栏按钮 40px；案例链接 44px；chips 13px / 44px；命令面板输入 13px / 行高 44px+。
- 说明/元信息 7–8px → 8.5–10px 区间；不再一堆 7px 小字。

---

## 5. 产品交互

- **ORBIT**：Three.js 3D 轨道；拖拽（Pointer Events）、← →、Enter、Raycaster 点击卡片；滚轮交给页面滚动；自动轮播 5.2s；悬停/拖拽/打开案例暂停；10 个进度刻度可点。
- **筛选**：ALL / WEB 7 / BRAND 3 / MOTION 1 / AI·3D 1；筛选后 3D 轨道重排。
- **INDEX**：10 行索引、实时搜索（标题/英文名/分类/标签）、筛选、悬停反色 + 缩略图旋转。
- **案例抽屉**：`#case/<id>` 可分享；大图、角色、事实、标签、外链、上一/下一；ESC/遮罩关闭；锁滚动。
- **命令面板**：`⌘K` / `Ctrl+K` / `/`；搜 10 项目 + 4 视图；↑↓ / Enter / ESC。
- **CONTACT**：30 秒需求构建器（类型/时间/预算）→ 实时 brief → 复制；深色顶栏切换。
- **移动端**：全屏菜单；3D 触控拖动；HUD 精简；390×844 验证。
- **主页可下滑**：ORBIT 首屏下方新增 ARCHIVE 区（当前筛选的 10 行项目索引）；滚轮、触控板、滚动条、`SCROLL TO ARCHIVE ↓` 都能下滑；点归档行直接开案例，关闭回到原滚动位置；移动端同样可自然滚动。`README-v3.0.md` 保留上一版说明。
- **Hash 路由**：`#orbit`、`#index`、`#studio`、`#contact`、`#case/<id>`。

---

## 6. 技术栈 / 运行

- React 19.3 + Vite 8.4 + Three.js 0.187；本地字体；无外部字体/图片请求。
- `npm run dev` → `http://127.0.0.1:5173/`；`npm run build` 已通过（JS 约 812KB / gzip 220KB；CSS 约 37KB）。
- 目录：`src/App.jsx`、`src/components/OrbitScene.jsx`、`src/data/projects.js`、`src/styles.css`、`public/media/`、`public/fonts/`、`references/`。
- `README-v1.md` 是上一版（8 项目/旧字体）的说明，留作归档。

---

## 7. 验证 / 已知

**已验证**
- 桌面 1440×1000：ORBIT / INDEX / STUDIO / CONTACT / CASE 通过；WebGL 正常；0 控制台错误。
- 移动 390×844：ORBIT 截图正常；全屏菜单 / INDEX / 案例流程通过。
- 交互：筛选 WEB → 3；下一个 → 野火；打开案例 → 1080px 面板；ESC 关闭；点击 3D 卡片 → 行迹；拖拽 → 行迹到对望；滚轮 400px → 页面 y=400；滚动 cue → ARCHIVE 顶部 64px；归档行 → 行迹案例；关闭 → y=936 回到原位；命令面板；移动菜单；brief 更新；构建通过。
- 字体加载：`document.fonts.check('Smiley Sans')=true`、`MiSans=true`；导航/筛选按钮实测 44px 高（部分 38–40px 的旧记录已调大）。
- 心链线上：`https://huilang-tphqjwewxy2.qoder.website/` 返回 200；实机点开六幕训练场截图。
- 百川：`node test/smoke.mjs` 79 通过 / 0 失败；真实浏览器完成接入/暂停/接管/日报/下载/重置/重启验证（公网 8096）。
- 祎路：`node --test` 70/70；8788 聊天 + 8790 控制台；真实 DeepSeek 聊天 200。`n- 字体：3 个 TTF（101 码位/字体）fontTools 静态校验 + Windows GDI/GDI+ + Edge 实测；来源审计一致。`n- 心链：e2e 25/25 全绿；线上 200。`n- 阿里云：8090 / 8096 / 9000 / 8091 / 80 公网 200；GitHub 新仓库 103.5MB 已推送。

**已知 / 没做**
- 微信 `18030472539` / 邮箱 `m18030472539@163.com` 已上线；GitHub 主号：止川 `@mjciywrgqdbqwdj4y718937`（旧号 @Andersen216 的 3 个公开仓库已 fork 到止川；密码日志里没有，私有内容无法迁）；仓库 `@mjciywrgqdbqwdj4y718937/zhichuan-works`；主站 `https://mjciywrgqdbqwdj4y718937.github.io/zhichuan-works/`（GitHub Pages · 免费 HTTPS · 免备案），镜像 `101.37.64.151:8090`。
- 行迹 <http://101.37.64.151:9000/>、野火 <http://101.37.64.151:8091/>、鲸屿官网 <http://101.37.64.151/> 已在阿里云公网可访问（本轮实测 200）；本地 8787 原有进程未动。
- 百川：已升级为 Node 零依赖后端 + JSON API + data 持久化 + 实时模拟（公网 8096）；看板数字来自 API，刷新/重启不丢状态；仍是「演示种子 + 模拟事件」，不接真实社媒。公开 demo 无鉴权，请勿填敏感信息。
- 祎路：已从 B 推进到可运行/可演示（70/70 测试；8788 聊天 + 8790 控制台；真实 DeepSeek 聊天 200）；正式人设与公网 token 待确认，真实 WxPusher 推送未开启。
- 字体：已交付 3 个可安装 TTF（笑面 Regular / Color、可乐；101 码位/字体：2 个自绘汉字 + 完整 ASCII，OFL 1.1），经 fontTools / GDI / GDI+ / Edge 实测；仍是展示用子集，不是完整中文字库。
- 心链 e2e：25/25 全绿（两轮复跑一致）；`integration.js` 14/14 未复跑。
- 3D WebGL 已加静态 fallback（`WEBGL OFF / STATIC ARCHIVE`）；极端环境未实机断网测试。
- 没有 PDF/PPT（产品形态）；要可下载 deck 可另加 route。

---

## 8. 来源

- 心链：`心链_作品帖.md`、`心链_用户指令记录.md`、`huilang\`；线上实测。
- 百川：`D:\DSH视频\landing\`（index.html / server.mjs / data / test / verify / README）；公网 8096。
- 鲸屿：`项目总整理`（33 API/26 页/3.0）、`jingyu-3.0-dev\README.md`、`jingyu-site-v2\index.html`。
- 祎路：`项目总整理`、`chat-companion-console\previews\01-overview.png`、`yilufanhua-handoff`。
- 字体：`D:\DSH视频\font-lab`（3 TTF + 样张 + docs）、`coke_font`、`hw_font` + 两本 PDF。
- 行迹/野火/对望/妄/三笔税：各自 README / 交付说明 / 文件实测（1:45.90 / 1920×1080 / 60fps）。
- 字体许可：Smiley Sans OFL <https://github.com/atelier-anchor/smiley-sans>；MiSans 本机字体。
- 参考图：`references/`。

---

## 9. 下一步

1. 给我**微信 / 邮箱 / 对外称呼**，替换 CONTACT。
2. 行迹/野火若要可点 demo：部署或加公网地址。
3. 下一批：AI 办公室、Spatial Lab、汉州面具、别墅区。
4. 3D 场景加 WebGL fallback；项目切换相机推进。
5. 部署：已上线 GitHub Pages（main `/docs`，`npm run build` 后同步 `docs/`）+ 阿里云镜像；自定义域名 CNAME 到 GitHub Pages 即可免备案。







