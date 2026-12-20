# 来源、字形可用性与许可 / Sources, Glyph Provenance & Licenses

> 一句话结论：**本字库中的全部轮廓（笑、面、可、乐 + 99 个拉丁/数字/标点）都来自自绘几何笔画，不含任何第三方字体轮廓。** 原始项目里另有若干“看起来像自绘字”的资产，实际是宋体 / 黑体 / 华文行楷派生或开源字体栅格图，已逐一核对并排除。

## 1. 只读原则与快照

- 原始目录（**未做任何修改**）：
  - `C:\Users\MN\Documents\deepseek-harness\default-workspace\hw_font\`
  - `C:\Users\MN\Documents\deepseek-harness\default-workspace\coke_font\`
- 两本手册（**未做任何修改**）：
  - `hw_font\包装版式设计_字体系统设计_笑面.pdf`
  - `coke_font\可口可乐_字体系统设计.pdf`（及 `_v2.pdf` 等）
- 本实验室只写 `D:\DSH视频\font-lab\`。为可复现，把 5 个**真正自绘**的源 SVG 复制到 `src/` 作为只读快照；快照与原件 SHA-256 完全一致（16 位前缀对照）：

| 快照 | 字节 | SHA-256（前 16 位） | 原件哈希一致 |
|---|---:|---|---|
| `src/hw_font/geo_final.svg` | 1056 | `9DFBC46C1CC0B6A4` | ✓ |
| `src/hw_font/geo_a.svg` | 1153 | `D11797DB259ACF6F` | ✓ |
| `src/coke_font/gen_red.svg` | 1718 | `212C881526386FDB` | ✓ |
| `src/coke_font/gen_white.svg` | 1606 | `53C1EAEA64550C9C` | ✓ |
| `src/coke_font/gen_skeleton.svg` | 671 | `76299A925D25518E` | ✓ |

完整哈希：

```
212C881526386FDB68F7C3C3EA101FE8D9444F2EEA9040108C204F621310230B  src/coke_font/gen_red.svg
76299A925D25518E80B4F8449E6ED853F3BDB88DE534D37D2C9F2E1BB9F3B8CF  src/coke_font/gen_skeleton.svg
53C1EAEA64550C9C71BEECEAC22C20C3DD896FDC46DA1644653FA4A68ED0C5C8  src/coke_font/gen_white.svg
D11797DB259ACF6FC46F222CE0E5ACA2B1E5A1928A80A5B70253523777BFE729  src/hw_font/geo_a.svg
9DFBC46C1CC0B6A43FD3A44D1EBD682CE17EB8D6629E457072D272DB08DCED19  src/hw_font/geo_final.svg
```

## 2. hw_font（笑面）——哪些 SVG 能用？

| 资产 | 实际来源（证据） | 能否进字库 | 处置 |
|---|---|---|---|
| `glyph/geo_final.svg` | `glyph_geo_final.py` 中逐条手写 `M/L/Q` 线段与圆：笑 = 7 条线 + 朱红笑弧，面 = 4 条框线 + 2 圆 + 鼻梁 + 2 瞳孔 | ✅ 自绘，可用 | **已用于 `XiaomianDisplay` 的 笑 / 面**（解析 SVG path → shapely 描边成轮廓） |
| `glyph/geo_a.svg` | `glyph_geo.py` 手写线稿（早期版本） | ✅ 自绘，可用 | 未用（保留为过程稿） |
| `glyph/笑_fill.svg`、`glyph/面_fill.svg` | **Windows 宋体（SimSun）轮廓**：用 fontTools 把 `C:\Windows\Fonts\simsun.ttc` 的 `uni7B11` / `uni9762` 字形用 `SVGPathPen` 导出后，与两文件 `path d` **逐字符完全相等**（`UPM 256`、advance 256；bbox 分别为 13,-24,241,207 与 11,-24,245,207） | ❌ 专有字体（Microsoft/中易） | **未使用**；仅作为手册里的“原字/结构改造”参考 |
| `glyph/bold_pack.svg`、`dual_a/b/c.svg`、`final_pack.svg`、`line_orig/str.svg`、`t1_orig/t2_skeleton/t3_final/t4_compare.svg`、`v2_*.svg`、`wire*.svg`、`plan1.svg`、`xiao_grid.svg`、`xiao_mian.svg`、`grid.svg`、`rules3.svg` 等 | 对应脚本 `glyph_bold.py`、`glyph_dual.py`、`glyph_v2.py`、`glyph_wire*.py`、`grid_xiao.py`、`glyph_plan1.py` 均读取 `simsun.ttc`；`geo_a/geo_final` 是例外 | ❌ 宋体派生（`geo_*` 除外） | **未使用**；仅作设计过程参考 |
| `font_system.html` 里的正文/标题 | Noto Serif SC / Noto Sans SC / KaiTi / Microsoft YaHei 等系统或开源字体 | 非自绘 | 手册排版用；未嵌入本字库 |

**说明**：手册封面/章节里的大字「笑面」是 Noto Serif SC 排版（见 `font_system.html` 的 `font-family:"Noto Serif SC"`），不是自绘字；真正自绘的「笑面」是 `geo_final.svg` 的几何线稿（也是本字库字形来源）。`STXingkai`（华文行楷）只出现在 coke 项目的 `plan_a/b.svg` 与手写稿里，未用于本字库。

## 3. coke_font（可乐）——哪些能转轮廓？

| 资产 | 实际来源（证据） | 能否进字库 | 处置 |
|---|---|---|---|
| `glyph/gen_red.svg`、`gen_white.svg`、`gen_skeleton.svg` | `gen_glyph.py` 逐条手写：可 = 上拱横（`Q`）+ 圆角方框（`rect rx=26`）+ 竖钩（`L+Q`）；乐 = 撇（`Q`）+ 横（`Q`）+ 竖钩 + 两圆点 + 气泡；笔宽 34、圆头 | ✅ 自绘，可用 | **已用于 `KeleDisplay` 的 可 / 乐**（去掉共用飘带与红底，保留字内气泡） |
| `svg/gen_red.svg`、`svg/gen_white.svg` | `gen_glyph2.py` 读取 `C:\Windows\Fonts\simhei.ttf`：SVG 中两条字形 `path d` 与 SimHei 的 `可`/`乐` 字形路径**逐字符完全相等**（UPM 256），再叠加 `fill+stroke 24` 圆角描边 | ❌ 黑体（SimHei，专有）派生 | **未使用** |
| `shots/gen_red.png`（20777 B，1020×540） | 是 `svg/gen_red.svg`（1000×520 + 10 px 边距）的截图，即 **SimHei 加粗圆润版**，不是 `glyph/` 的自绘等线版 | ❌ 专有派生 | 仅作对照；**不要误当成自绘字形来源** |
| `svg/plan_a.svg`、`plan_b.svg` | `<text font-family="华文行楷">`（STXingkai，专有） | ❌ 文本转曲前不可分发 | 未使用 |
| `brush/*`（`art_outline.png`、`final2_red.png`、`final_red.png`、`hw2_*` 等） | PIL 渲染 `fonts/MaShanZheng.ttf` + 高斯模糊/噪声/飞白/飘带气泡 → 位图；`coke_v2.html` 第 5 页的“两版成品”即这些图 | ⚠️ 源字体是开源（见下），但成品是栅格 + 效果，不是自绘矢量 | **未使用**；若要沿此路线做字库，应直接对 MaShanZheng 做 OFL 合规子集并保留其版权声明，而不是声称“自绘” |
| `fonts/MaShanZheng.ttf`、`LongCang.ttf`、`LiuJianMaoCao.ttf`、`ZCOOLXiaoWei.ttf` | 四个 Google Fonts 中文 OFL 字体；name 表 ID 13 均为 “SIL Open Font License, Version 1.1” | ✅ 开源可用（需守 OFL） | 本字库**未使用**；仅记录许可事实（MaShanZheng: Copyright 2018 The MaShanZheng Project Authors, v2.003） |

**型号证据补充**：`shots/gen_red.png` 为 1020×540，`svg/gen_red.svg` viewBox 1000×520，`glyph/gen_red.svg` viewBox 1000×500；三者尺寸/形态对应关系与上表一致。若以 `shots/gen_red.png` 的粗圆「可乐」为目标造型，就必须用 SimHei 骨架——这正是它不能进入可分发字库的原因；`KeleDisplay` 采用可合法使用的**自绘等线版**，造型与最终手册的粗圆/毛笔成品不同（已在样张与 README 中明示）。

## 4. 本字库的许可

- 字体文件与自绘字形：**SIL Open Font License 1.1**（全文见 `LICENSE`）。
  - 保留字体名（Reserved Font Names）：`Xiaomian Display`、`Xiaomian Display Color`、`Kele Display`。修改版不得沿用这些名字，须改名。
  - 允许免费使用、嵌入、修改、再分发；不得单独出售字体本身；衍生字体须保持 OFL 1.1。
- 源码（`build/*.py`）与文档：为同一项目的构建脚本，可随字体一并按 OFL 1.1 分发（OFL 明确将 “Font Software” 涵盖源文件与构建脚本）。
- **不授予商标权**：OFL 不授予 “笑面”“汉州面具”“可口可乐”“可乐” 等名称/商标的任何权利。本字体是课程/设计研究性质的展示字库，**不用于商业发布**；「可口可乐 / 可乐」相关标识权利归 Coca-Cola 权利人所有。若需商业使用，请先做商标与品牌授权评估。
- 字体内 `OS/2.fsType = 0`（Installable Embedding），与 OFL 1.1 的嵌入/再分发许可一致。

## 5. 字体元数据里的来源/许可声明

- `name` ID 0（Copyright）写明 “Self-drawn glyphs from the Xiaomian / Han Zhou mask identity project. Licensed under SIL OFL 1.1.”
- `name` ID 13（License Description）写入 OFL 1.1 与 `https://openfontlicense.org`；ID 14 写入 FAQ 链接。
- 未使用任何第三方字形，因此没有额外的第三方版权行需要嵌入；如未来加入开源字形（例如 MaShanZheng 子集），必须在该文件与文档中补上对应版权与 OFL 声明，并注意 RFN。

## 6. 复核命令（可复现）

```powershell
$py = "C:\Users\MN\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
cd D:\DSH视频\font-lab\build
& $py provenance_check.py    # 一次跑完：笑_fill/面_fill vs SimSun、svg/gen_red.svg vs SimHei、
                             # glyph/gen_red.svg 非字体派生、5 个快照 SHA-256 对照
```

完整结果与回显见 `docs/VERIFICATION.md` §5 与 `docs/provenance_output.txt`。
