# 止川空间档案 · 迭代记录

## v3.6 — 免费 HTTPS 主入口 + GitHub 主页强化（2026-12-21）

- **可移植构建**：`vite base: './'`；媒体/字体改相对路径；同一份 `dist` 同时跑 GitHub Pages 子路径与阿里云根路径。
- **GitHub Pages 上线**：<https://mjciywrgqdbqwdj4y718937.github.io/zhichuan-works/>（main `/docs`；HTTPS；实测 200、字体 loaded、图片/WebGL 正常；免备案）。
- **镜像**：阿里云 `101.37.64.151:8090` 继续保留；联系区新增「本站 = GitHub Pages」「镜像 = 阿里云」。
- **GitHub 主页**：Profile README（banner / 商业合作 / 作品图 / 10 项目 / 联系）+ 10 个仓库 description/homepage/topics；`zhichuan-works` 与 Profile 主页都指向 Pages；旧号 3 个公开仓库 fork 到止川；旧号 2 个 README 改为止川安装地址。头像建议稿 `zhichuan-profile/assets/avatar.png`；bio/blog/hireable 需 user scope，置顶只能网页操作。
- **域名结论**：`is-a.dev` 条款不允许接商单，已从推荐中剔除；0 元过渡用 GitHub Pages/Cloudflare Pages；学生 `.me`/`.studio` 首年免费；长期 `.com`（Spaceship ~$9.68 首年 / Cloudflare 成本价）；`.top/.xyz/.icu/.tech` 不适合长期；详见 `DOMAIN-NOTES.md`。


## v3.5 — 对外统一「止川」账号（2026-12-21）

- **账号决策**：用户确认以后对外统一用「止川」`@mjciywrgqdbqwdj4y718937`；`zhichuan-works` 留在止川名下；不再等 `@Andersen216` 转移。
- **旧号公开仓库转存**：`@Andersen216` 的 3 个公开仓库已 fork 到止川：`dsh-bili-whale`、`dsh-whale-girl-live2d`、`awesome-dsh-plugin`（旧号密码日志里没有；私有内容无法迁）。
- **联系区**：GitHub 行改为「止川」→ `github.com/mjciywrgqdbqwdj4y718937`；brief 区按钮改为「GitHub 止川」；仓库行指向 `zhichuan-works`；README / NEXT-STEPS / 仓库说明同步。
- **GitHub 主页**：账号名已是「止川」；bio/blog/hireable 需 `user` scope，当前 token 未授权，留给 VSC 用 `gh auth refresh -s user` 补。
- **原因记录**：用户打不开 GitHub 网页，定位为 Steam++ 加速器把 `github.com` 等指到 127.0.0.1 且证书不被信任；本次用本机代理 `127.0.0.1:18888` + 专用 Edge 配置完成设备登录；未改 hosts、未动 Steam 其他加速项。


## v3.4 — 接商单版（2026-12-21）

- **首屏商业 CTA**：新增「聊一个项目 ↗」+「2026 · 开放商业合作」，点入 CONTACT。
- **联系区商业文案**：lede 改为「开放商业合作：网页产品 / 品牌视觉 / 动态影像 / AI 3D」；新增 `contact-terms`：合作方式（固定项目价 / 阶段付款 / 平台担保）、交付（可上线网页 / 源码 / 源文件 / 成片 / 部署说明）、版权口径（课程/合作/概念仅作能力展示；客户项目按合同授权）。
- **Studio CTA** 改为 `OPEN FOR PROJECTS / 2026`。
- **README** 新增「商业合作 / 接单」章节：可接方向、交付、合作方式、发邮件模板、案例口径（课程 / 合作 / 概念 / 演示不冒充商业客户案例）。
- **GitHub**：仓库仍在 `@mjci.../zhichuan-works`；`@Andersen216` 转移请求已发但个人号尚未接受（`Andersen216/zhichuan-works` 404；再次转移报「Repository has already been taken」，疑似有待接受/占名）；需个人号接受或给 PAT。

## v3.3 — 多线交付（2026-12-21）

- **联系区**：微信 `18030472539` / 邮箱 `m18030472539@163.com` 上线；新增「仓库」「本站」行；brief 区加「发邮件」。
- **GitHub**：新仓库 <https://github.com/mjciywrgqdbqwdj4y718937/zhichuan-works>（portfolio、heartlink、baichuan、yilu、typography、atlas/wildfire README），103.5MB；已向 `@Andersen216` 发起转移请求。
- **阿里云**：止川 `:8090`（systemd `zhichuan-web`）、百川 `:8096`（systemd `baichuan-web`）；行迹 `:9000`、野火 `:8091`、鲸屿 `:80` 实测 200。
- **心链**：e2e 25/25 两轮复跑全绿。
- **祎路**：B → 可运行/可演示：70/70 测试；8788 聊天 + 8790 控制台；真实 DeepSeek 聊天 200。
- **百川**：单文件落地页 → Node 零依赖后端 + JSON API + data 持久化 + 实时模拟；79/79 冒烟；真实浏览器接入/暂停/接管/日报/下载/重置/重启通过。
- **字体**：3 个可安装展示 TTF（笑面 Regular / Color、可乐；101 码位/字体，OFL 1.1）；fontTools/GDI/GDI+/Edge 通过；仍是展示子集。
- **交互**：拖拽 0.0056 → 0.0030 rad/px（≈220px/卡）+ 释放惯性 + pointercancel 不误触；按钮加按压/抬升/箭头位移/聚焦反馈；联系链接 hover。
- **待 VSC 接手**：`NEXT-STEPS-VSC.md`（百川真实平台接入/鉴权、祎路品牌与 APK、字体扩字表、心链 integration、重资产拆仓、域名/HTTPS）。


## v3.2 — 主页可下滑 + 细节修复（2026-12-21）

- **修掉滚轮劫持**：ORBIT 不再 `preventDefault` 滚轮；滚轮 / 触控板 / 滚动条正常滚动页面。轨道旋转改由拖拽、`← →`、进度刻度、自动轮播负责；提示改为 `DRAG / ← → / ENTER / SCROLL ↓`。
- **主页下方新增 ARCHIVE 区**：当前筛选的 10 行项目索引 + `OPEN INDEX`；滚动 / `SCROLL TO ARCHIVE ↓` 都能到达；归档行直接开案例，关闭后保留原滚动位置。
- **移动端**：归档标题改为上下堆叠（不再被挤成竖排）；`touch-action: pan-y` 让手机在 3D 轨道上纵向滑动也能滚动页面，横向拖动仍可切项目。
- **验证**：`mouse wheel 400` → `y=400`；滚动 cue → ARCHIVE 顶部 64px；归档行 → 行迹案例（`#case/atlas`）；关闭 → `y=936` 回原位；移动端 `scroll down 500` → `y=500`；`npm run build` exit 0。

## v3.1 — 继续强化（2026-12-21）

- **案例画廊**：5 个项目有第二张 detail 图（ATLAS / WILDFIRE / 对望三章 / 祎路 / 字体）；`media.gallery`，案例正文下 `MORE FRAMES`。
- **三笔税视频内嵌**：案例里直接 `<video controls>` 播放（poster + 01:46 / 1080p60）。
- **案例键盘**：`←` / `→` 切换上一/下一案例；`ESC` 关闭；焦点在关闭按钮。
- **复制链接**：案例栏新增「复制链接」（`navigator.clipboard`，成功显示「已复制链接 ✓」）。
- **Orbit 悬停**：Raycaster 检测鼠标下的卡片；hover 放大 3.5% + 酸绿描边；当前项目仍蓝框。
- **WebGL fallback**：WebGL 不可用时显示静态封面 + `WEBGL OFF / STATIC ARCHIVE`；HUD 仍可用。
- **Studio BENCH / NEXT**：新增下一批清单——AI 办公室 · 七人、Spatial Lab、汉州面具公众号、别墅区 3D 重建。

### 实测
- `#case/kaizhi`：video=true；`ArrowRight` → 字体系统设计（gallery=1）；`#studio`：bench=4；Orbit 控制台 0 错误。
- `npm run build` 退出码 0（dist CSS 39.36KB / JS 817.19KB gzip 222.30KB）。

## v3.0 — 按反馈调整（2026-12-21）

- 去掉 StableGen × 苏晚、鲸鱼娘桌宠、Campus 校园 App。
- 加入心链 HeartLink、百川动态管理、鲸屿 JINGYU 3.0、祎路繁花、字体系统设计；共 10 个项目。
- 标题换得意黑 Smiley Sans；正文换 MiSans；标签 Cascadia Mono。
- 导航/筛选/主按钮/箭头/联系 chips/案例链接统一到 44px；说明字号整体上调。
- 保留浅色空间档案 + 3D 轨道 + 铬合金扭结的审美。

## v2.0 — 空间档案（2026-12-20）

- 全新目录 `zhichuan-studio`；React 19 + Vite 8 + Three.js 0.187。
- ORBIT / INDEX / STUDIO / CONTACT + 案例抽屉 + 命令面板 + 需求构建器；3D 轨道可拖拽/滚轮/键盘/卡片点击；10 项目（v3 起）。
- 前沿参考：Recent（原 Godly）、Awwwards Portfolio、Antigravity、2026 交互趋势。


