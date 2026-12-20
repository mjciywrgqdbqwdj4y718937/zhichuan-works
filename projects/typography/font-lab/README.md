# Font Lab · 从两本字体手册到 3 个可加载的字体文件

> **结论（先看这里）**
> 1. 两套原项目里**真正可安全转轮廓的自绘字形只有 4 个汉字**：`hw_font` 的「笑」「面」（`glyph/geo_final.svg`）与 `coke_font` 的「可」「乐」（`glyph/gen_red.svg` 等线版）。其余看着像成品字的资产，经逐字符比对确认来自 **SimSun（宋体）** 与 **SimHei（黑体）**——专有字体，不能放进可分发字库；coke 手册最终毛笔成品来自 OFL 的 **MaShanZheng** + 栅格墨迹，也不是自绘矢量。证据见 [docs/SOURCES_AND_LICENSES.md](docs/SOURCES_AND_LICENSES.md) 与 [docs/VERIFICATION.md](docs/VERIFICATION.md)。
> 2. 已做出 **3 个真正合法、可加载的 TrueType 字体**，全部轮廓自绘、无第三方字形：
>    - **`XiaomianDisplay-Regular.ttf`**（笑面展示体，单色，可安装）——2 汉字 + 98 个拉丁/数字/标点字形 + 1 个空格 = **101 码位**；
>    - **`XiaomianDisplay-Color.ttf`**（COLR v0 彩色版：米白基底 + 朱红笑弧/双瞳）——浏览器演示用；
>    - **`KeleDisplay-Regular.ttf`**（可乐展示体，加映）——`可` `乐` + 同一套自绘拉丁 = 101 码位。
> 3. **这是“展示用子集 / Display subset”，不是完整中文字库。** 汉字按标志比例 640/880 排布、只有两个字、不能排中文正文；见下文「现实边界」。
> 4. 已用 **fontTools 4.68 静态校验 + Windows GDI/GDI+ 私有加载 + Edge 159 真实浏览器** 验证：校验和、绕向、round-trip、族名、逐字符覆盖 100/100、缺字回退 6/6 全通过；**未**写入系统字体目录或注册表（遵守“只写新目录”）。

## 1. 目录速查

```
D:\DSH视频\font-lab\
├─ README.md                       ← 本文件（结论、用法、边界）
├─ LICENSE                         ← SIL OFL 1.1（保留字体名 Xiaomian Display / Kele Display）
├─ fonts\
│   ├─ XiaomianDisplay-Regular.ttf   36,768 B · 102 glyphs · 101 cmap · 可安装
│   ├─ XiaomianDisplay-Color.ttf     38,708 B · 106 glyphs · COLR v0 + CPAL · 浏览器演示
│   └─ KeleDisplay-Regular.ttf       36,708 B · 102 glyphs · 101 cmap · 加映
├─ specimen\
│   ├─ standalone.html             单文件样张（字体 base64 内嵌，双击即开，已实测）
│   ├─ index.html                  样张（@font-face 引 ../fonts/*.ttf，需本地 HTTP）
│   ├─ xiaomian-specimen.png       1440×6401 完整样张截图（Edge headless）
│   ├─ xiaomian-hero.png           1440×840 首屏（单色/彩色「笑面」+ SMILE FACE）
│   └─ kele-block.png              1440×533 可乐红色区块（源 SVG ↔ 字库输出）
├─ build\                          可复现构建/校验脚本（见 §5）
├─ src\                            5 个自绘源 SVG 只读快照（与原件 SHA-256 一致）
└─ docs\
    ├─ VERIFICATION.md             全部真实验证回显 + 未验证项
    ├─ SOURCES_AND_LICENSES.md     逐资产来源审计 + 许可
    ├─ COVERAGE.md / coverage.json 从成品 cmap 自动生成的码位清单
    ├─ verify_report.json / verify_output.txt
    ├─ provenance_report.json / provenance_output.txt
    └─ browser_verify_*.json       浏览器实时测试结果
```

原始项目 **未改动**：`C:\Users\MN\Documents\deepseek-harness\default-workspace\hw_font\`、`...\coke_font\` 及两本 PDF 只读；本实验室内容全部写在 `D:\DSH视频\font-lab\`。未 push、未部署、未安装到系统。

## 2. 怎么打开 / 怎么安装

**看样张（推荐）**
- 直接双击 `specimen\standalone.html`（字体已内嵌，离线可用；Edge 159 实测通过）。
- 或用本地 HTTP 打开 `specimen\index.html`（更接近真实 `@font-face` 引文件）：
  ```powershell
  $py = "C:\Users\MN\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
  cd D:\DSH视频\font-lab
  & $py -m http.server 8781 --bind 127.0.0.1
  # 浏览器打开 http://127.0.0.1:8781/specimen/index.html
  ```
- 也可直接看截图 `specimen\xiaomian-specimen.png`。

**安装到系统（尚未执行，仅给出步骤）**
- Windows：双击 `fonts\XiaomianDisplay-Regular.ttf` → “安装”；或复制到 `%LOCALAPPDATA%\Microsoft\Windows\Fonts` 并按需注册。彩色版家族名为 `Xiaomian Display Color`，可与单色版并存；`Kele Display` 同理。
- macOS：字体册打开 TTF → 安装。
- Linux：复制到 `~/.local/share/fonts/` → `fc-cache -f` → `fc-list | grep -i xiaomian`。
- 网页：`@font-face { font-family:"Xiaomian Display"; src:url("XiaomianDisplay-Regular.ttf") format("truetype"); }`；正文回退 `"Noto Sans SC","Noto Serif SC",sans-serif`。
- 注意：彩色版只保证浏览器/COLR v0 环境；正式排版请用 `XiaomianDisplay-Regular.ttf`。

**为什么不是“已安装”**：任务要求“只写新目录、不动原项目”，所以小鲸娘没有写系统字体目录/注册表；只用进程私有的 GDI `AddFontResourceExW`、GDI+ `PrivateFontCollection`（读到正确族名）与浏览器加载来证明文件可被 Windows 字体栈接受。详见 [docs/VERIFICATION.md](docs/VERIFICATION.md) §3。

## 3. 实际包含哪些字符（101 码位，从成品 TTF 的 cmap 读出）

完整表见 [docs/COVERAGE.md](docs/COVERAGE.md) / [docs/coverage.json](docs/coverage.json)；自动生成，不是手工清单。

| 类别 | 数量 | 内容 |
|---|---:|---|
| CJK 汉字 | 2 | `笑` U+7B11、`面` U+9762（Kele 版为 `可` U+53EF、`乐` U+4E50） |
| 大写拉丁 | 26 | `A–Z` |
| 小写拉丁 | 26 | `a–z` |
| 数字 | 10 | `0–9` |
| 标点/符号/空格 | 37 | 空格 U+0020 + 36 个标点/符号：`! " # % ' ( ) * + , - . / : ; < = > ? [ \ ] ^ _ | ~ ¥ · – — ‘ ’ “ ” • …` |

- 三款字体均 101 码位；Color 版 cmap 与 Regular 相同，另有 4 个仅供 COLR 的图层字形。
- **不含**：`& @ $ € £ © ® ™`、其他汉字、假名、谚文、emoji。
- 缺字会按 `font-family` 回退到后备字体（已在浏览器用 `永 & @ 汉 州 €` 做反向验证：6/6 正确回退）。

## 4. 设计与技术做法（可复核）

- **汉字**：直接解析自绘 SVG（`geo_final.svg` / `gen_red.svg`）的 `path`（`M/L/Q`）、`circle`、`rect` → shapely `buffer` 把笔画扩成轮廓（方形/圆头笔端、斜接/圆角连接）→ 布尔合并 → 外轮廓顺时针、洞逆时针 → TrueType `glyf`。缩放/翻转/平移是相似变换，原稿比例不变：
  - 笑：`x' = 2x − 145, y' = 918 − 2y`（advance 640；y −64…641，撇画下探 64 单位）；面：`x' = 2x − 862, y' = 918 − 2y`（advance 880；y 0…652）。
  - 可：`x' = 2x − 78, y' = 906 − 2y`（advance 900）；乐：`x' = 2x − 1046, y' = 906 − 2y`（advance 780）；去掉共用飘带与底色，保留字内气泡。
- **拉丁/数字/标点**：`build/latin_master.py` 手写 98 个字形（+ 空格）的中心线笔画/圆弧/点，一套参数化单线几何体（UPM 1000，cap 680，x-height 480，笔端平切、连接圆角半径 = 半笔宽）：Xiaomian 用 44 单位笔宽，Kele 用 62 单位笔宽。
- **彩色版**：`笑` 拆为 base（白线）+ accent（朱红笑弧），`面` 拆为 base（方框 + 眼环 + 鼻梁）+ accent（双瞳）；`COLR v0` 映射 palette 0/1 = `#F5F1E8` / `#D8322A`；单色字形仍保留完整轮廓作回退。
- **元数据**：name 表写清版权、来源、OFL；`OS/2.fsType=0`（Installable Embedding）、`fsSelection=0xC0`、`sTypoAscender=900`、`sTypoDescender=−240`、`lineGap=60`；`hhea` 同值。
- 工具链：Python 3.12.14 + fontTools 4.68.0 + shapely 2.2.0；**没有使用 cairosvg/pathops/fontforge**；仅用 Edge headless 截图/取 DOM。

## 5. 复现（从零到验证）

```powershell
$py = "C:\Users\MN\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
cd D:\DSH视频\font-lab\build
& $py build_xiaomian.py       # 2 个 Xiaomian TTF
& $py build_kele.py           # 1 个 Kele TTF
& $py verify.py               # 静态 + GDI/GDI+ → docs/verify_report.json
& $py gdi_enum.py             # GDI 族名枚举：验证正常族名 + @竖排别名
& $py provenance_check.py     # 来源审计 → docs/provenance_report.json
& $py coverage.py             # 字符清单 → docs/COVERAGE.md + coverage.json
& $py make_specimen.py        # specimen/index.html + standalone.html
& $py browser_check.py        # file:// standalone，Edge headless 实时校验
# 另开终端在 font-lab 下起 http.server 8781 后：
& $py browser_check.py --http # http://127.0.0.1:8781/specimen/index.html
& $py shoot.py                # 截图 + 裁边 + 首屏/可乐区块
```

**当前真实结果**：`verify.py` → `RESULT: ALL OK`；`provenance_check.py` → `RESULT: AUDIT CONSISTENT`；`browser_check.py`（file + http）→ `RESULT: ALL OK`（三个字体 `check=true`、逐字符 100/100、缺字 6/6 回退）。回显见 [docs/VERIFICATION.md](docs/VERIFICATION.md)。

## 6. 现实边界：为什么不做“完整中文字库”

1. **字数是数量级问题，不是把 2 个变多几个就行**：GB2312 有 6,763 个汉字，常用字表约 3,500 字。本字体只有 2 个汉字 + 98 个拉丁/数字/标点字形 + 空格——这是把已有自绘稿接入完整字库管线的“收口”；每增加一个自绘汉字都意味着新的骨架设计、笔画拆分、轮廓校对与字面/重心检查。要在合理时间内凑出“完整中文小字库”只能靠：
   - 直接取 **SimSun / SimHei** 等系统字体轮廓 → **许可不允许**（本次已实测 `笑_fill/面_fill` 与 `svg/gen_red.svg` 逐字符等于宋体/黑体字形）；
   - 取 **Noto Sans SC / MaShanZheng** 等 OFL 字体 → 它们本身就是完整字库，重命名子集不能算“自绘字库”，且需完整履行 OFL（保留版权、RFN 改名等）；
   - 用 AI 图像/栅格描摹生成汉字 → 得到的是位图或不可控轮廓，离可排版字体还差字形清理、统一度量、绕向、测试；质量与许可都有风险。
2. **“能用”与“好看”不是一回事**：本项目交付的字形是**品牌标志/展示字**：汉字只有 2 个、比例特殊（笑 640 / 面 880，不是 1000 全宽）、只有 Regular 一个字重。它们适合主标题、标识、包装主展示面；不适合正文。
3. **因此本交付的定位**：**Display subset（展示用子集）**——把“手册 + 2 个自绘字”推进到“3 个可安装/可演示的 TTF + 可复现构建 + 真实校验”，而不是假装有了完整字库。

**可行替代 / 下一步（按性价比排序）**
- **A（已交付）**：标题/标识用 `Xiaomian Display`，正文继续用 Noto Sans SC / Noto Serif SC（OFL），两套并行；在设计稿里按“Display + 正文回退”写 `font-family` 栈。
- **B（小步扩展）**：若品牌需要「汉州面具」「笑面文创」「包装 20–60 字」这种**品牌小字表**，沿用 `build/latin_master.py` + `cjk_sources.py` 的管线逐字加笔画（建议先补 `汉/州/具/文/创` 等 8–12 个高频字），并请设计者校字形；工作量按“每字设计 + 轮廓 + 测试”递增，1 天 3–5 个可校字的节奏是现实的。
- **C（要“完整字库”外观）**：用 OFL 的 MaShanZheng（毛笔）或 Noto Sans SC 做正文/通用字库，本 Display 字做标题层；不要改名为“自绘完整字库”。若要分发 OFL 子集，保留原版权与 OFL 全文。
- **D（若坚持全自绘完整字库）**：需要独立字体项目（字表、骨架规范、字重体系、hinting、测试），不是本任务合理时间内的产出。

## 7. 加映：Kele Display 的来源边界

`KeleDisplay-Regular.ttf` 使用 `coke_font/glyph/gen_red.svg` 的**自绘等线版**（34 单位圆头笔画）→ 可、乐 + 同一套自绘拉丁（笔宽 62）。注意：

- `coke_font/shots/gen_red.png`（手册里那张粗圆「可乐」）是 `svg/gen_red.svg` 的截图，而后者两条字形 path 与 **SimHei** 逐字符相等（`gen_glyph2.py`），**不能**进可分发字库；本字库没有使用它。
- 手册最终“两版成品”（`brush/art_outline.png`、`brush/final2_red.png`）来自 **MaShanZheng**（SIL OFL 1.1）+ PIL 栅格墨迹/飞白/飘带；是位图，不是自绘矢量，本字库也没有使用。
- 所以 Kele 版的造型与手册最终成品不同（等线 vs 毛笔/黑体加粗）——这是**有意的合规取舍**，不是遗漏；详见 [docs/SOURCES_AND_LICENSES.md](docs/SOURCES_AND_LICENSES.md) §3。

## 8. 未验证 / 剩余缺口

- 未真实安装进系统字体目录、未写注册表；未在 Word / WPS / Office / Adobe / 印刷 RIP 上实测；未测 macOS / Linux 与其他浏览器。
- 未做 kerning/GPOS、hinting、bold/italic/可变轴、竖排/连字；拉丁只有一套 Regular。
- 小字号（<24 px）仅适合短标签；未做可读性测试。
- 彩色版只有 2 个汉字有 COLR 图层，且仅保证支持 COLR v0 的环境（本次 Edge 实测）；Office/WPS 的彩色字支持不保证。
- 页面在 900 px 以下有响应式规则但未截图验证；样张以 1440 px 视口截图。
- 拉丁/汉字混排的字偶距仅靠 sidebearing（例：`A/J`、`T/Y` 可能偏松），正式排版前建议人工抽查。

完整逐项见 [docs/VERIFICATION.md](docs/VERIFICATION.md) §6；许可见 [LICENSE](LICENSE) 与 [docs/SOURCES_AND_LICENSES.md](docs/SOURCES_AND_LICENSES.md) §4。

---

*Font Lab · 2026 · 原始手册：`hw_font\包装版式设计_字体系统设计_笑面.pdf`、`coke_font\可口可乐_字体系统设计.pdf`（均未改动）*
