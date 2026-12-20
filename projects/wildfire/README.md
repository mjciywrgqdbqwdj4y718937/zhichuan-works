# 野火 WILDFIRE 3D

一个装在浏览器里的 3D 资产宇宙：两千多件模型实时渲染、随手转，一键导出 OBJ / GLB / STL / PLY。

- **线上**：<http://101.37.64.151:8091/>（阿里云 ECS，Node 服务常驻）
- **本地源码**：`D:\GitHub-AIFilm\wildfire-3d`（约 1.29GB，其中 `assets/` 约 1.12GB 模型库）
- **服务器源码**：`/opt/wildfire`（8091 端口）

## 为什么没有把完整源码塞进本仓库

`wildfire-3d` 的模型库 / 缩略图 / 数据约 1.1GB 以上；GitHub 不适合直接托这么大的静态资产。  
本目录保留作品说明与在线入口；完整源码与素材在服务器 `/opt/wildfire` 与本机 `D:\GitHub-AIFilm\wildfire-3d`。

## 事实

- 2,157 件开源模型；约 15.7GB 原始资产；GLB / glTF（Draco、Meshopt）
- 来源：Objaverse 584 · PolyHaven CC0 382 · glTF 官方示例 121 · 野火生成 1,070
- 3D 转台 hero；资产宇宙搜索 / 来源筛选 / 面数排序；WebGL 实时查看器
- 导出：OBJ / GLB / STL / PLY；零第三方依赖 Node
- 本地：`node server.mjs`；服务器：`http://101.37.64.151:8091/`
