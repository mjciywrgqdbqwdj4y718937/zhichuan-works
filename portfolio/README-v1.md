# 止川 ZHICHUAN — SPATIAL ARCHIVE 2026

一个**可交互的作品集产品**，不是 PPT、不是一个长滚动静态页。
新目录：`D:\DSH视频\zhichuan-studio`；旧 `D:\DSH视频\项目集`、`D:\GitHub-AIFilm\travel-site` 均未改动。

- 品牌：**止川 / ZHICHUAN**（不再使用「小鲸娘」）
- 形态：React + Vite + Three.js 单页应用
- 项目：**8 个**（≤10；已按要求去掉 Campus Events）
- 当前运行：`http://127.0.0.1:5173/`（Vite dev server 运行中）
- VSC：已在新窗口打开 `zhichuan-studio`，未动原来的 `travel-site` 窗口

---

## 1. 这次选了什么（8 个）

| # | 项目 | 类型 | 来源 / 依据 | 选它的理由 |
|---|---|---|---|---|
| 01 | **行迹 ATLAS** | Web 产品 / 数据 | `D:\GitHub-AIFilm\travel-site`；README v7.3 | 153,986 条地理记录、250 国家/地区、4,994 州省、146,742 城市；804 篇城市志、1,705 张本地城市图；零依赖 Node、PWA、10 条产品路径。体量最大、产品完整度最高 |
| 02 | **野火 WILDFIRE 3D** | Web 3D 产品 | `D:\GitHub-AIFilm\wildfire-3d`；README | 2,157 件模型 / 约 15.7GB；Objaverse / PolyHaven / glTF 等来源；WebGL 查看器 + OBJ/GLB/STL/PLY 导出；3D 转台 hero |
| 03 | **对望三章** | 品牌 / 包装 / 提案 | `D:\DSH视频\对望三章`；交付说明 | 12 页提案、3 款 SKU、瓶贴/盒面/刀版、A4 300dpi 印刷稿；品牌策略 → 印刷稿完整链路 |
| 04 | **妄** | Web / 互动叙事 | `D:\DSH视频\publish`、`day0`；线上地址 | 12 场景、70 个可交互点、8 人物、12 真相碎片、浏览器 TTS/音效；单文件可离线；线上可玩 |
| 05 | **三笔税** | 动态影像 / 分镜 | `D:\DSH视频\output` | 19 格分镜、1 分 46 秒、1080p 60fps、纯动画 + 女声 + 男声多版本 |
| 06 | **StableGen × 苏晚** | AI 3D / R&D | `D:\DSH视频\StableGen作品` | TRELLIS.2 int8 + 1024 cascade + 49k token；149,952 面 / 2,149 UV charts / 2048 贴图 / 9.37MB GLB；Godot 4.7.2 演示。诚实标注人脸仍在迭代 |
| 07 | **鲸鱼娘桌宠** | 开源产品 / Live2D | `C:\Users\MN\Documents\dsh-whale-girl-live2d`；`AUTHORS.md` | DSH Web 桌宠插件 + 网页版；MIT 代码；美术 CC BY-NC-SA 4.0，**非商业**，页内已标注 |
| 08 | **别墅区 3D 重建** | AI / 3D 重建 | `D:\DSH视频\别墅区3D_深度重建`；`说明.md` | 单图 → 深度 → 点云 554,434 → 542,456 面 → 简化 119,999 面；GLB 2.3MB；浏览器高模查看器（149,999 面版本） |

### 没放进去的

- **Campus Events / 校园 App**：按你这次的要求去掉，新项目里没有它。
- **Jellyfish / ArcReel / Toonflow-app**：检查了 `git remote`，是上游开源仓库（`Forget-C/Jellyfish`、`ArcReel/ArcReel`、`HBAI-Ltd/Toonflow-app`），不是你的 DSH 原创项目，没算进 8 个。
- **晚晚不睡**：成人向小说/文字 IP，不适合放进对外商业作品集；如果你要写作样章可以另做。
- **夏未闻破甲 / 工具箱**：涉及绕过安全规则，合规风险高，不对外。
- **StableGen 小鲸娘**：生成效果失败，未采用。
- **TripoSR / Hunyuan3D 实验**：没有形成可展示成品，未放。

> 8 个项目都在作品集里可打开看详情；`行迹 ATLAS`、`野火 WILDFIRE 3D` 目前是本机项目（无公网链接），`妄`、`鲸鱼娘`有公网地址；`三笔税`可在详情里直接播放。

---

## 2. 审美方向：不拿之前的作品当整体审美

### 拉取的前沿参考（2026 当前）
- **Recent（原 Godly）**：<https://recent.design/> — 当前 feed 的高对比、粗字、Y2K/编辑混合、3D/软塑料质感、微型交互；截图 `references/recent.png`。
- **Awwwards Portfolio**：<https://www.awwwards.com/websites/portfolio/> — 10048 个作品集样本；截图 `references/awwwards-portfolio.png`。
- **Google Antigravity**：<https://antigravity.google/> — 粒子场 + 超大字 + 大留白；截图 `references/antigravity.png`（上一轮），本轮参考其“场”与“字”的关系。
- **2026 趋势资料**：Interactive 3D / Kinetic Typography / Spatial UX / 3D product previews / Custom cursor（[Coalition 2026 trends](https://coalitiontechnologies.com/blog/2026-web-design-trends)、[NetworkSolutions 2026 trends](https://www.networksolutions.com/blog/website-design-trends/)）。
- 还实际运行并截图了你本机的 `行迹 ATLAS`、`野火 WILDFIRE 3D`，以及 `别墅区` 浏览器查看器（见 `references/travel-*.png`、`wildfire-*.png`、`villa-browser.png`）。

### 这版做了什么，和上一版有什么不同
- **浅色空间档案**：暖灰纸底 `#f0efe9` + 墨黑 + 电光蓝 `#1f3bff` + 酸性荧光 `#d9ff3f` + 橙 `#ff5a2e`；**不再用上一版的墨绿/骨白/朱砂/暗场**，也没有拿对望三章、妄的旧视觉当整体审美；旧项目只作为内容图片出现。
- **3D 轨道**：8 个项目卡片排成一个可拖拽的 3D 圆环，实时 WebGL 渲染；中央是一颗**铬合金扭结**（Three.js Physical Material + RoomEnvironment），带轨道环、粒子、深度与遮挡。
- **大黑体 + 等宽字体**：`Noto Sans SC 900` 巨号「止川」，`ZHICHUAN` 等宽字；没有衬线、没有暗金、没有旧的中式编辑风。
- **产品化信息架构**：ORBIT / INDEX / STUDIO / CONTACT 四个真实视图，不是单页章节堆叠。
- **真实页面截图当素材**：ATLAS、WILDFIRE 首屏/探索页，别墅查看器，妄、对望、三笔税、StableGen、鲸鱼娘；不是抽象占位图。

---

## 3. 产品交互（这是重点，不是“翻页”）

### ORBIT
- **拖拽**旋转 3D 轨道（Pointer Events，松手吸附最近项目）。
- **滚轮 / 触控板**切换项目；**← →** 键切换；**Enter** 打开当前案例。
- 点击任意 3D 卡片（Raycaster）打开对应案例；拖动距离 <6px 视为点击，不误触。
- 自动轮播（5.2s），悬停/拖拽/打开案例时暂停。
- 实时 HUD：当前序号 / 标题 / 类型 / 年份 / 文案；底部进度刻度可点。
- 分类筛选：ALL / WEB / BRAND / MOTION / AI·3D / OPEN；切换后 3D 环重排（1–3 个时自动收束）。
- 自定义光标：轨道上变「DRAG」，索引/预览变「VIEW」，链接/按钮变「OPEN」。
- 每张卡片用 Three.js 纹理、边框高亮（当前项目蓝框）、透明度随角度衰减；左侧 30–42% 用 CSS mask 让出文案区。

### INDEX
- 8 行项目索引；鼠标悬停整行反色、缩略图旋转、箭头位移。
- 实时搜索（标题 / 英文名 / 分类 / 标签）；分类筛选；空状态可一键清空。
- 点击任意行打开案例抽屉；`/` 搜索，`⌘K` 打开全局命令面板。

### 案例抽屉（Case Panel）
- 从右侧滑入的深色全高面板；大标题、大图、事实清单、标签、链接、上/下一案例。
- ESC / 点击遮罩关闭；`← →` 在面板内可切换；上一页/下一页保持当前视图；URL 记 `#case/<id>`，可分享/刷新回跳。
- 焦点落在关闭按钮；打开时锁滚动。

### STUDIO
- 大字宣言 + 4 项真实指标（08 项目 / 03 Web 产品 / 15W+ 数据 / 1:46 短片）。
- 原则、能力、流程、工具云；流程四步；工具 hover 反色。
- 回到 CONTACT 的 CTA。

### CONTACT
- **30 秒需求构建器**：类型 / 时间 / 预算三组 chips，实时生成可复制的 brief 文案；`复制需求摘要` 带成功反馈。
- GitHub 链接；微信/邮箱占位（待你补）；常驻时区。
- 深色页面顶部栏同步切换为暗色。

### 全局
- 全局命令面板：`⌘K` / `Ctrl+K` 或 `/`；搜索页面 + 8 个项目；↑↓ 选择、Enter 打开、ESC 关闭。
- 移动端全屏菜单；3D 舞台触控拖动；移动端 HUD 精简；`prefers-reduced-motion` 降级；`has-cursor` 只对精细指针启用。
- Hash 路由：`#orbit` / `#index` / `#studio` / `#contact` / `#case/<id>`；浏览器前进后退/刷新可用。

---

## 4. 技术栈 & 运行

- **React 19.3** + **Vite 8.4** + **Three.js 0.187**（`RoomEnvironment` 环境光 + `TorusKnotGeometry` + `MeshPhysicalMaterial`）；无 UI 框架、无外部字体、无外部图片；全部本地素材。
- 构建：`npm run build` 已通过；`dist/index.html` + `assets/index-*.css`（36.3KB）+ `assets/index-*.js`（811KB / gzip 220KB）+ `media/`。
- 开发：
  ```powershell
  cd D:\DSH视频\zhichuan-studio
  npm run dev        # http://127.0.0.1:5173/
  npm run build      # 产物在 dist/
  npm run preview    # http://127.0.0.1:4173/
  ```
- 当前 dev server 已运行（`127.0.0.1:5173`）；VSC 新窗口已打开 `zhichuan-studio`；旧的 `travel-site`、`项目集` 未改。
- 目录：
  ```text
  zhichuan-studio/
  ├─ index.html
  ├─ package.json / vite.config.js
  ├─ src/
  │  ├─ main.jsx
  │  ├─ App.jsx                 # 四个视图 + 案例 + 命令面板 + 需求构建器
  │  ├─ styles.css              # 浅色空间档案视觉
  │  ├─ components/OrbitScene.jsx  # WebGL 3D 轨道
  │  └─ data/projects.js        # 8 个项目 / 工作室 / 工具
  ├─ public/media/              # 16 张卡片/案例图 + kaizhi.mp4
  ├─ references/                # 前沿参考截图 + 运行截图
  ├─ scripts-make-media.py      # 素材裁切/压缩脚本
  └─ README.md
  ```

---

## 5. 验证记录

**渲染**
- 桌面 1440×1000：ORBIT / INDEX / STUDIO / CONTACT / CASE 五屏截图（`references/app-*.png`）；WebGL canvas 1440×1000；无控制台错误。
- 移动 390×844：ORBIT 与 CASE 截图（`references/app-mobile-orbit.png`、`app-mobile-case.png`）；HUD 可见、无横向溢出。
- 图片：全部 `card-*.jpg` / `case-*.jpg` 1600×1000；视频 `kaizhi.mp4` 21.85MB，1:45.90 / 1920×1080 / 60fps。

**交互实测**
- 筛选 WEB：3 张卡，HUD `01 / 03`，计数 `03 / 08 IN ORBIT`；点「下一个」→ 野火 WILDFIRE 3D；点「打开案例」→ 案例面板 1080px 宽；ESC 关闭。
- 点击 3D 卡片中心 → 打开「行迹 ATLAS」案例。
- 拖拽（合成 Pointer 事件，-260px）→ 从 01 行迹 转到 03 对望三章；滚轮 → 01 → 02 野火。
- 命令面板：点击 SEARCH 打开；ESC 关闭。
- 移动菜单：打开 `true` → 点击 INDEX → `false / #index`；点击行打开案例，移动端案例截图正常。
- 联系：点击「动态影像 / 短片」chip → 摘要更新为对应类型；复制按钮逻辑接入 Clipboard API（本机 headless 未验证系统剪贴板实际写入）。
- `npm run build` 成功；`npm run dev` 热更新正常。

**未验证 / 已知**
- 微信/邮箱仍「待补充」（等你给）；`git` 仓库尚未初始化/未部署公网。
- `行迹 ATLAS` / `野火 WILDFIRE 3D` 是本地项目，作品集里只有本机运行截图、没有在线 demo 链接；我为截图临时启动的 8788 / 8795 服务已停止（8787 原有进程未动），不影响项目本身。
- 鲸鱼娘美术是 CC BY-NC-SA 4.0、项目非商业；页内明确标注；如果要拿它做付费卖点，需要先拿授权。
- StableGen 人脸质量仍在迭代；别墅区 3D 查看器 149,999 面版本与交付 119,999 面版本是不同文件（页面已分别标注）。
- 8 个项目中 5 个是课程/自选/R&D/开源；没有付费客户案例；页脚与 Studio 已写明。
- 3D 场景在极低端设备/禁用 WebGL 时会退化为空白舞台；没有做静态 fallback（可加）。
- 没有 PDF/PPT（按你要求做成产品）；如需“可下载 deck”，可后续加打印视图或 route。

---

## 6. 事实来源

- 行迹 ATLAS：`D:\GitHub-AIFilm\travel-site\README.md`（v7.3）；服务端口 8787/8788。
- 野火 WILDFIRE 3D：`D:\GitHub-AIFilm\wildfire-3d\README.md`；服务端口 8795。
- 对望三章：`D:\DSH视频\对望三章\交付\交付说明.md`（12 页、3 SKU、64×64×182mm、38×28mm、A4 300dpi）。
- 妄：`D:\DSH视频\day0\README.md`（12 场景、70 可交互点、8 人物、12 真相碎片、约 40 秒开场）。
- 三笔税：`D:\DSH视频\output` 文件；`ffmpeg -i` 实测 1:45.90 / 1920×1080 / 60fps。
- StableGen：`D:\DSH视频\StableGen作品\README.md` 与 `项目集\止川作品集说明.md`；产物 149,952 面 / 2,149 UV charts / 2048 贴图 / 9.37MB；ComfyUI 199.14s；Godot 4.7.2。
- 鲸鱼娘：`C:\Users\MN\Documents\dsh-whale-girl-live2d\AUTHORS.md`、`package.json`；插件代码 MIT；美术 CC BY-NC-SA 4.0、项目非商业。
- 别墅区：`D:\DSH视频\别墅区3D_深度重建\说明.md`；查看器截图顶部显示 149,999 面。
- 参考图：`references/`（Recent / Awwwards / Antigravity / travel / wildfire / villa / app 截图）。

---

## 7. 下一步

1. **微信 / 邮箱 / 对外称呼** 给我，替换 CONTACT 与 README 的「待补充」。
2. 部署：`npm run build` 后把 `dist/` 上传到 GitHub Pages / Vercel / Cloudflare Pages；或 `npm run preview` 本地看生产包。
3. 若要“可下载 PDF/Deck”：另加打印样式或 route（不影响当前交互产品）。
4. 若要把 8 个项目的在线 demo 都接上：需要把 `travel-site` / `wildfire-3d` 部署或加公网地址；`妄` / 鲸鱼娘已有公网。
5. 3D 场景可继续加：项目切换时相机推进、卡片 hover 预览、移动端手势惯性；以及 WebGL 不可用时的静态 fallback。
