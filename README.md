# 止川 ZHICHUAN · Works

> 止川的作品源码与可运行 Demo。  
> 作品集：<https://mjciywrgqdbqwdj4y718937.github.io/zhichuan-works/>（GitHub Pages · 免费 HTTPS · 免备案）`n> 阿里云镜像：<http://101.37.64.151:8090/>  
> 联系：微信 `18030472539` · 邮箱 `m18030472539@163.com` · GitHub [止川](https://github.com/mjciywrgqdbqwdj4y718937)
>
> 仓库当前在 [@mjciywrgqdbqwdj4y718937/zhichuan-works](https://github.com/mjciywrgqdbqwdj4y718937/zhichuan-works)；GitHub 主号就是「止川」`@mjciywrgqdbqwdj4y718937`；旧号 `@Andersen216` 的 3 个公开仓库已 fork 到止川（见下）。

这是把本机 DSH 里**已完成、可公开**的项目整合成的一个新仓库：作品集本身、心链、百川、祎路、字体，以及行迹 / 野火等已上线项目的入口与说明。  
不是把每个 1GB 的素材库硬塞进 GitHub；重型素材留在阿里云服务器上，源码与说明按能公开、能运行的方式收进来。

## 目录

| 目录 | 项目 | 形态 | 线上 |
|---|---|---|---|
| `portfolio/` | **止川 · 空间档案 2026** | React 19 + Vite + Three.js 作品集（10 个项目，ORBIT / INDEX / STUDIO / CONTACT / 案例 / 命令面板 / 30 秒 brief） | <http://101.37.64.151:8090/> |
| `projects/heartlink/` | **心链 HeartLink** | 纯前端 PWA：6 角色互动叙事 + 沉默地图 + 情绪工具；**e2e 25/25 全绿** | <https://huilang-tphqjwewxy2.qoder.website/> |
| `projects/baichuan/` | **百川动态管理** | 产品官网 + Node 零依赖后端 / 真实 API / 持久化 / 实时演示（演示种子 + 模拟事件） | <http://101.37.64.151:8096/> |
| `projects/yilu/` | **祎路繁花** | AI 陪伴控制台：Node 后端 + 控制台 + C# 桌面壳 + Android APK；**70/70 测试**；脱敏源码与交接文档 | 本地产品（8788 / 8790） |
| `projects/typography/` | **字体系统设计** | 两套手册 + **3 个可安装展示字体 TTF**（笑面 Regular / Color、可乐；101 码位/字体，OFL 1.1）+ 构建/验证记录 | 本地文件 |
| `projects/atlas/` | **行迹 ATLAS** | 153,986 条地理记录、250 国家/地区、4,994 州省、804 篇城市志、1,705 张本地图 | <http://101.37.64.151:9000/> |
| `projects/wildfire/` | **野火 WILDFIRE 3D** | 2,157 件开源模型 / 15.7GB、WebGL 转台、OBJ/GLB/STL/PLY 导出 | <http://101.37.64.151:8091/> |

> `atlas` / `wildfire` 的完整素材各约 1GB 以上（图片/字体/模型），不放进 Git；它们已经部署在阿里云上在线运行，源码位置见各自目录 README。  
> `wang`（妄）已在 GitHub：[mjciywrgqdbqwdj4y718937/wang](https://github.com/mjciywrgqdbqwdj4y718937/wang)；`jingyu-site` 等历史仓库也保留在原账号。

## 本轮完成 / 边界

- **心链 e2e**：25/25 全绿（两次复跑一致；`huilang-build/e2e.js`，8899 静态服务）。
- **百川**：从单文件落地页升级为 Node 零依赖后端 + JSON API + 持久化 + 实时模拟；看板不再写死。仍不连接真实社媒，账号与事件是「演示种子 + 模拟」。
- **祎路**：70/70 测试；8788 聊天 + 8790 控制台跑通；真实 DeepSeek 聊天 200。正式人设、公网 token、真实 WxPusher 推送仍待确认。
- **字体**：从“只有手册”推进到 3 个可安装展示字体（101 码位/字体：2 个自绘汉字 + 完整 ASCII），GDI / 浏览器实测通过。**不是完整中文字库**；原始手册里的粗圆/毛笔成品来自 SimHei/行楷派生或栅格，已排除，不冒充自绘。
- **阿里云**：行迹 `:9000`、野火 `:8091`、鲸屿官网 `:80`、止川 `:8090`、百川 `:8096` 公网 200；无域名的 HTTP 直连 IP。
- **GitHub**：对外统一用「止川」`@mjci...`；`zhichuan-works` 新仓库在止川名下；旧号 `@Andersen216` 的 3 个公开仓库已 fork 到止川：
  - <https://github.com/mjciywrgqdbqwdj4y718937/dsh-bili-whale>
  - <https://github.com/mjciywrgqdbqwdj4y718937/dsh-whale-girl-live2d>
  - <https://github.com/mjciywrgqdbqwdj4y718937/awesome-dsh-plugin>
  旧号密码日志里没有，私有内容无法迁；原仓库仍留在 @Andersen216，不影响止川使用。
- **交互**：拖拽从 0.0056 降到 0.0030 rad/px（约 220px 一张卡），加释放惯性 + 取消拖拽不误触；按钮加按压 / 抬升 / 箭头位移 / 聚焦反馈。

## 商业合作 / 接单

这个作品集是按**可交付的商业项目**准备的，不只是“课程作业合集”：

- **可接**：网页产品 / 官网 / 落地页、品牌视觉 / 包装 / 提案、动态影像 / 短视频、产品 UI / 桌面端、AI 3D / 互动体验。
- **合作方式**：固定项目价 / 阶段付款 / 平台担保；先范围与报价，再开工；范围、交付物、修改轮次文字确认。
- **联系**：微信 `18030472539` · 邮箱 `m18030472539@163.com` · GitHub [止川](https://github.com/mjciywrgqdbqwdj4y718937) · 作品集 <https://mjciywrgqdbqwdj4y718937.github.io/zhichuan-works/>
- **发邮件请带**：项目类型 + 期望时间 + 预算 + 参考；有参考图/竞品/上线时间更快。
- **案例口径**：`心链` 是 Qoder Hack4Good 参赛作品；`百川` / `祎路` 是自选概念/演示产品（百川为演示种子 + 模拟，不接真实社媒）；`对望三章` 是课程设计、与同学合作；`字体` 是课程/设计研究、展示子集不用于商业发布；客户项目会单独标注，不把课程/合作/概念/演示包装成商业客户案例。客户项目默认不对外展示，除非客户同意。
- **待补**：正式接单建议上域名 + HTTPS；当前公网是阿里云 IP + 端口（8090）。HTTPS/域名方案见 `NEXT-STEPS-VSC.md`。

## 快速开始

```bash
# 作品集
cd portfolio
npm install
npm run dev        # http://127.0.0.1:5173/
npm run build      # dist/（仓库里也带了一份构建产物，便于直接部署）

# 心链（纯静态 PWA）
cd projects/heartlink
python -m http.server 8899 --bind 127.0.0.1
# 打开 http://127.0.0.1:8899/index.html
```

其他子项目启动方式见各自 `README.md`。

## 安全 / 隐私边界

- 仓库内**不包含**任何 `.env`、API Key、SSH 私钥、keystore、真实聊天记录或个人陪伴数据。
- 百川 / 祎路只带演示种子与脱敏配置；真实凭据只在本机和阿里云运行环境里。
- 字体：自绘「笑」「面」与手册为原创；Smiley Sans 使用 OFL，MiSans 为本机字体；详见 `projects/typography/`。
- 心链 / 百川 / 祎路 / 行迹 / 野火为课程、自选或实验项目；案例数据以各自 README 的口径为准。

## 交接给 VSC 的细节

剩余的代码细节（百川真实平台/鉴权、祎路品牌与 APK、字体扩字表、心链 integration、重资产拆仓、域名/HTTPS）已写进 [`NEXT-STEPS-VSC.md`](NEXT-STEPS-VSC.md)。

## 联系

- 微信：`18030472539`
- 邮箱：`m18030472539@163.com`
- GitHub：[止川](https://github.com/mjciywrgqdbqwdj4y718937)
- 作品集：<https://mjciywrgqdbqwdj4y718937.github.io/zhichuan-works/>（GitHub Pages · 免费 HTTPS · 免备案）`n> 阿里云镜像：<http://101.37.64.151:8090/>

