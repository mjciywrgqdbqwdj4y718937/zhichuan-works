# 止川 ZHICHUAN · Works

> 止川的作品源码与可运行 Demo。  
> 作品集：<http://101.37.64.151:8090/>  
> 联系：微信 `18030472539` · 邮箱 `m18030472539@163.com` · GitHub [@Andersen216](https://github.com/Andersen216)

这是把本机 DSH 里**已完成、可公开**的项目整合成的一个新仓库：作品集本身、心链、百川、祎路、字体，以及行迹 / 野火等已上线项目的入口与说明。  
不是把每个 1GB 的素材库硬塞进 GitHub；重型素材留在阿里云服务器上，源码与说明按能公开、能运行的方式收进来。

## 目录

| 目录 | 项目 | 形态 | 线上 |
|---|---|---|---|
| `portfolio/` | **止川 · 空间档案 2026** | React 19 + Vite + Three.js 作品集（10 个项目，ORBIT / INDEX / STUDIO / CONTACT / 案例 / 命令面板 / 30 秒 brief） | <http://101.37.64.151:8090/> |
| `projects/heartlink/` | **心链 HeartLink** | 纯前端 PWA：6 角色互动叙事 + 沉默地图 + 情绪工具；e2e 25/25 | <https://huilang-tphqjwewxy2.qoder.website/> |
| `projects/baichuan/` | **百川动态管理** | 产品官网 + Node 零依赖后端 / 实时演示（详见子目录 README） | 本地 / 可部署 |
| `projects/yilu/` | **祎路繁花** | AI 陪伴控制台：Node 后端 + 控制台 + C# 桌面壳 + Android APK；脱敏源码与说明 | 本地产品 |
| `projects/typography/` | **字体系统设计** | 可口可乐 / 汉州面具「笑面」两套手册 + 字形资产 + 可安装展示字体子集 | 本地文件 |
| `projects/atlas/` | **行迹 ATLAS** | 153,986 条地理记录、250 国家/地区、4,994 州省、804 篇城市志、1,705 张本地图 | <http://101.37.64.151:9000/> |
| `projects/wildfire/` | **野火 WILDFIRE 3D** | 2,157 件开源模型 / 15.7GB、WebGL 转台、OBJ/GLB/STL/PLY 导出 | <http://101.37.64.151:8091/> |

> `atlas` / `wildfire` 的完整素材各约 1GB 以上（图片/字体/模型），不放进 Git；它们已经部署在阿里云上在线运行，源码位置见各自目录 README。  
> `wang`（妄）已在 GitHub：[mjciywrgqdbqwdj4y718937/wang](https://github.com/mjciywrgqdbqwdj4y718937/wang)；`jingyu-site` 等历史仓库也保留在原账号。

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

## 联系

- 微信：`18030472539`
- 邮箱：`m18030472539@163.com`
- GitHub：[Andersen216](https://github.com/Andersen216)
- 作品集：<http://101.37.64.151:8090/>
