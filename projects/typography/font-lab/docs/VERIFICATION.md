# 验证记录 / Verification Log（真实回显）

> 所有数字与回显均来自本次实际运行，不是“应该可以”。原始日志：`docs/verify_output.txt`、`docs/provenance_output.txt`、`docs/browser_output.txt`、`docs/browser_verify_*.json`、`docs/verify_report.json`、`docs/provenance_report.json`。

## 0. 环境

| 项 | 值 |
|---|---|
| OS | Windows（本机） |
| Python | 3.12.14（`C:\Users\MN\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe`） |
| fontTools | 4.68.0 |
| shapely | 2.2.0（描边 → 轮廓 → 布尔合并） |
| Pillow | 12.3.0（截图裁边/对比图） |
| 浏览器 | Microsoft Edge 159.0.4402.72（headless=new，`--dump-dom` / `--screenshot`） |
| 未使用 | cairosvg、pathops、fontforge、node 字体工具（本机均不需要） |

## 1. 结论速览

| 字体文件 | 大小 | 字形 / 码位 | 静态校验 | Windows 加载器 | 浏览器 |
|---|---:|---|---|---|---|
| `fonts/XiaomianDisplay-Regular.ttf` | 36,768 B | 102 glyphs / 101 cmap | ✅ 全通过 | ✅ GDI 加载 + GDI+ 族名 `Xiaomian Display` | ✅ 100/100 逐字符区别于后备字体 |
| `fonts/XiaomianDisplay-Color.ttf` | 38,708 B | 106 glyphs / 101 cmap + COLR v0/CPAL | ✅ 全通过 | ✅ GDI 加载 + GDI+ 族名 `Xiaomian Display Color` | ✅ 100/100；Edge 正确渲染朱红笑弧与双瞳 |
| `fonts/KeleDisplay-Regular.ttf` | 36,708 B | 102 glyphs / 101 cmap | ✅ 全通过 | ✅ GDI 加载 + GDI+ 族名 `Kele Display` | ✅ 100/100 |

**“可安装”的证据边界**：未写入系统字体目录/注册表（遵守只写新目录）。已用 **GDI `AddFontResourceExW`（进程私有）+ GDI 族名枚举 + GDI+ `PrivateFontCollection` 读取族名 + 浏览器 `@font-face` 实际渲染** 验证字体文件可被 Windows 字体栈与浏览器正确解析和加载；系统级安装步骤见 README，未执行。

## 2. 静态校验（fontTools）

命令：`cd D:\DSH视频\font-lab\build && python verify.py`（完整回显见 `docs/verify_output.txt`）：

```
[OK] XiaomianDisplay-Regular.ttf  (36768 bytes)
  tables: GlyphOrder, OS/2, cmap, glyf, head, hhea, hmtx, loca, ltag, maxp, name, post
  upm=1000  glyphs=102  cmap=101  bbox=[24, -202, 960, 762]
  family='Xiaomian Display'  style='Regular'  ps='XiaomianDisplay-Regular'  version='Version 1.000'
  OS/2: weight=400 fsType=0x0 fsSelection=0xc0 typo=(900,-240,60) win=(900,240) xH=480 capH=680
  checksum=0xB1B0AFBA ok=True  roundtrip=True  empty_non_space=0  winding_issues=0  problems=0
  GDI AddFontResourceExW: {'AddFontResourceExW(FR_PRIVATE)': 2, 'RemoveFontResourceExW': 1}
  GDI+ PrivateFontCollection families: ['Xiaomian Display']

[OK] XiaomianDisplay-Color.ttf  (38708 bytes)
  ...
  COLR v0 bases=2  CPAL palettes=1 colors=[['#F5F1E8', '#D8322A']]
  GDI+ PrivateFontCollection families: ['Xiaomian Display Color']

[OK] KeleDisplay-Regular.ttf  (36708 bytes)
  ...
  GDI+ PrivateFontCollection families: ['Kele Display']

RESULT: ALL OK
```

逐项检查内容（`build/verify.py`）：

- 必需表齐全：`cmap, glyf, head, hhea, hmtx, loca, maxp, name, OS/2, post`（Color 版另含 `COLR, CPAL`）。
- 每个 cmap 目标存在、advance > 0、轮廓非空（空格 U+0020 例外，advance 260）；无复合字形。
- 绕向：【TTF 规范：外轮廓顺时针、洞逆时针；`面` 的瞳孔作为“洞内的岛”单独验证】`winding_issues=0`。
- 整文件 checksum 求和 = `0xB1B0AFBA`（`checksum_ok=True`）。
- fontTools 重新 `save()` → 重新加载，glyph 数与 cmap 数一致（round-trip ✓）。
- OS/2 关键字段：`usWeightClass=400`、`fsType=0x0`（Installable Embedding）、`fsSelection=0xc0`（REGULAR + USE_TYPO_METRICS）、`sTypoAscender=900`、`sTypoDescender=-240`、`sTypoLineGap=60`、`usWinAscent=900`、`usWinDescent=240`、`sxHeight=480`、`sCapHeight=680`。
- name 表：ID 1/2/4/6/16/17 为 `Xiaomian Display` / `Regular` / `XiaomianDisplay-Regular` 等；ID 0/13/14 写入自绘版权与 OFL 1.1。
- 字体哈希（SHA-256）：

```
52805075351EA1F1BBF11A180E3B264327D0AF80509DA13EA6436D496126A318  KeleDisplay-Regular.ttf
92E32D82093585BD2C8EFE19F9D6CA18C32DC048919FEC989CE464F6416C4B40  XiaomianDisplay-Color.ttf
FA437D0D97B0FFA4BE84EC6AC86C99C7C95D723DF4DACE544F41E2DEBB04F84E  XiaomianDisplay-Regular.ttf
```

> `AddFontResourceExW` 对三个 TTF 均返回 2、`RemoveFontResourceExW` 返回 1。**返回 2 不是异常**：`build/gdi_enum.py` 用 `EnumFontFamiliesExW` 枚举证实，Windows 把每个字体注册为两个族名——正常族名 + `@` 开头的竖排别名（CJK 字体的标准行为）：
>
> ```
> XiaomianDisplay-Regular.ttf      AddFontResourceExW→2 | new GDI families: ['@Xiaomian Display', 'Xiaomian Display']
> XiaomianDisplay-Color.ttf        AddFontResourceExW→2 | new GDI families: ['@Xiaomian Display Color', 'Xiaomian Display Color']
> KeleDisplay-Regular.ttf          AddFontResourceExW→2 | new GDI families: ['@Kele Display', 'Kele Display']
> ```
>
> `RemoveFontResourceExW` 之后三个族名均从 GDI 消失（`still visible: []`），没有持久化。GDI+ 在独立 `powershell.exe` 进程中用 `PrivateFontCollection.AddFontFile` 读取，返回的族名与 name 表一致。

## 3. 浏览器实测（Edge headless）

两种加载路径都测了：

| 页面 | 加载方式 | 结果 |
|---|---|---|
| `specimen/standalone.html` | `file:///D:/DSH视频/font-lab/specimen/standalone.html`，**字体以 base64 内嵌**，双击即可离线打开 | ✅ `data-verify="ok"`，`allOk=true` |
| `specimen/index.html` | `http://127.0.0.1:8781/specimen/index.html`，**`@font-face` 指向 `../fonts/*.ttf`**（`python -m http.server 8781`） | ✅ `data-verify="ok"`，`allOk=true` |

`specimen/standalone.html` 的实时 JS 日志（由 `build/browser_check.py` 从 dump-dom 提取，原样）：

```
document.fonts.status = loaded
[Xiaomian Display] check=true · face=loaded · per-char differs from fallback 100/100
[Xiaomian Display Color] check=true · face=loaded · per-char differs from fallback 100/100
[Kele Display] check=true · face=loaded · per-char differs from fallback 100/100
[negative · Xiaomian Display] 未包含字符 永 & @ 汉 州 € → 6/6 回退到后备字体 ✓
[negative · Xiaomian Display Color] 未包含字符 永 & @ 汉 州 € → 6/6 回退到后备字体 ✓
[negative · Kele Display] 未包含字符 笑 永 & @ 汉 € → 6/6 回退到后备字体 ✓
[width] "笑面 SMILE FACE" @80px → 字体 590.4 px / 后备 600.0 px
[css] .hero .glyphs computed font-family = "Xiaomian Display", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif
page scrollHeight = 6505 px
RESULT: ALL OK
```

测试方法（页面内 `#live-log` 与 `window.__VERIFY__`）：

- `document.fonts.load('100px "<fam>"', "笑面 可乐 SMILE FACE 0123456789")` 后 `document.fonts.ready`；再 `document.fonts.check(...)`，并读取 `FontFace.status`（三个均为 `loaded`）。
- **逐字符画布签名**：对每个字体实际支持的 100 个非空格字符（101 码位 − 空格），分别用 `100px "<fam>", monospace` 与一个必然不存在的字体名 `"__NoSuchFontForTest__", monospace` 画到 canvas，对非透明像素求 FNV 哈希 + 墨迹像素数；**100/100 均不同**，证明每个码位都真正由本字体渲染，而不是回退。
- **反向对照**：`永 & @ 汉 州 €`（Xiaomian 缺字）与 `笑 永 & @ 汉 €`（Kele 缺字）与后备字体渲染签名完全相同 → 6/6 回退，证明覆盖清单没有虚报。
- 宽度对照：`笑面 SMILE FACE` @80px → 字体 590.4 px，后备 600.0 px；`getComputedStyle(.hero .glyphs).fontFamily` 含 `"Xiaomian Display"`。
- 彩色版：截图 `specimen/xiaomian-hero.png` 与 `specimen/xiaomian-specimen.png` 中，右侧「笑面」在 Edge 里正确显示米白笔画 + 朱红笑弧 + 朱红双瞳（COLR v0 + CPAL）。

截图证据：

| 文件 | 尺寸 | 说明 |
|---|---|---|
| `specimen/xiaomian-specimen.png` | 1440×6401 | 完整样张（自动裁掉底部空白；来自 `standalone.html`，Edge headless 1440×6700 视口） |
| `specimen/xiaomian-hero.png` | 1440×840 | 首屏裁切：单色 + 彩色「笑面」、SMILE FACE、统计条 |
| `specimen/kele-block.png` | 1440×533 | 可乐红色区块：源 SVG 与字库输出并排 |

> 说明：`index.html` 通过 `file://` 直接打开时，Chromium 可能因跨文件 `@font-face` 的同源策略拒绝加载相对路径字体；所以交付了内嵌字体的 `standalone.html` 供双击，`index.html` 用本地 HTTP 打开（已验证）。

## 4. 覆盖清单（从成品 TTF 的 cmap 读出）

`python build/coverage.py` → `docs/COVERAGE.md` / `docs/coverage.json`：

```
xiaomian        total=101 counts={'cjk': 2, 'upper': 26, 'lower': 26, 'digits': 10, 'punct': 37}
xiaomian_color  total=101 counts={'cjk': 2, 'upper': 26, 'lower': 26, 'digits': 10, 'punct': 37}
kele            total=101 counts={'cjk': 2, 'upper': 26, 'lower': 26, 'digits': 10, 'punct': 37}
```

- Xiaomian：`笑` U+7B11、`面` U+9762；A–Z；a–z；0–9；36 个标点/符号 + 空格 **U+0020**（`! " # % ' ( ) * + , - . / : ; < = > ? [ \ ] ^ _ | ~ ¥ · – — ‘ ’ “ ” • …`）。
- Kele：`可` U+53EF、`乐` U+4E50 + 同一套拉丁/数字/标点。
- Color 版 cmap 与 Regular 完全一致；额外 4 个图层字形（`uni7B11.base/accent`、`uni9762.base/accent`）不映射码位。
- **未包含**：`& @ $ € £ © ® ™`、其他汉字、假名、谚文、emoji。

## 5. 来源审计（只读原项目）

命令：`python build/provenance_check.py`（完整回显见 `docs/provenance_output.txt`）：

```
[SimSun] 笑_fill.svg   exact=True  UPM=256 advance=256  viewBox=0 0 1000 1000
[SimSun] 面_fill.svg   exact=True  UPM=256 advance=256  viewBox=0 0 1000 1000
[SimHei]  可 in svg/gen_red.svg exact=True  UPM=256 advance=256 (path index [0])
[SimHei]  乐 in svg/gen_red.svg exact=True  UPM=256 advance=256 (path index [1])
[SimHei]  svg/gen_red.svg viewBox=0 0 1000 520
[self-drawn] glyph/gen_red.svg viewBox=0 0 1000 500 paths=6 contains_simhei_outline=False stroke-widths=['34', '34', '34', '34', '34', '34']
...
RESULT: AUDIT CONSISTENT
```

- `hw_font/glyph/笑_fill.svg`、`面_fill.svg` = SimSun `uni7B11` / `uni9762` 的 `SVGPathPen` 输出，逐字符相等 → **专有，未使用**。
- `coke_font/svg/gen_red.svg` 中两条字形 path = SimHei `可` / `乐` 的 `SVGPathPen` 输出，逐字符相等 → **专有，未使用**；`shots/gen_red.png` 是它的截图（1000×520 + 10px 边距 = 1020×540）。
- `coke_font/glyph/gen_red.svg`（1000×500，34 单位圆头等线，6 条 path = 5 条字形笔画 + 飘带）不含 SimHei 轮廓 → 自绘，**用于 `KeleDisplay`**。
- 5 个 `src/` 快照与原件 SHA-256 完全一致；原始目录/PDF 未写入（只读访问）。
- `MaShanZheng.ttf` 的 name ID 13 = “SIL Open Font License, Version 1.1”（版权：The MaShanZheng Project Authors）→ 手册毛笔成品是它的栅格化 + 效果；未进本字库。

## 6. 未验证 / 缺口（如实列出）

- **未执行**真实系统级安装（未写 `%LOCALAPPDATA%\Microsoft\Windows\Fonts`、未写注册表、未 `fc-cache`）；“可安装”结论基于格式合法性 + GDI 私加载 + GDI+ 族名 + 浏览器加载，不等于“已在 Word/InDesign 实测”。
- **未测试** Microsoft Word / WPS / Office、Adobe 系、DirectWrite 彩色字、印刷 RIP、macOS / Linux 上的实际渲染。
- **未测试**其他浏览器（Chrome/Firefox/Safari），仅 Edge 159 headless 实测。
- 拉丁与汉字的**混排 kerning / 字偶距**未做；依赖 sidebearing，个别组合（如 A/J、T/Y）在正文大小下可能偏松。
- 无 hinting；24 px 以下的小字号仅适合短标签，未做可读性测试。
- Kele 版的造型来自自绘等线稿，与手册最终的毛笔/黑体加粗成品不一致（来源边界见 `SOURCES_AND_LICENSES.md`）。
- 彩色版仅 2 个汉字有 COLR 图层；拉丁随 CSS 颜色。
- 页面样张在 1440px 视口下截图；900px 以下有响应式规则但未截图验证。

## 7. 复现命令

```powershell
$py = "C:\Users\MN\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
cd D:\DSH视频\font-lab\build

& $py build_xiaomian.py      # -> fonts/XiaomianDisplay-Regular.ttf, XiaomianDisplay-Color.ttf
& $py build_kele.py          # -> fonts/KeleDisplay-Regular.ttf
& $py verify.py              # 静态校验 + GDI/GDI+；写 docs/verify_report.json
& $py gdi_enum.py            # GDI 族名枚举（解释 AddFontResourceExW 返回 2）
& $py provenance_check.py    # 来源审计；写 docs/provenance_report.json
& $py coverage.py            # 字符清单；写 docs/COVERAGE.md / coverage.json
& $py make_specimen.py       # 写 specimen/index.html + standalone.html
& $py browser_check.py       # file:// standalone（Edge headless dump-dom）
# 先在 font-lab 下启动：& $py -m http.server 8781 --bind 127.0.0.1
& $py browser_check.py --http   # http://127.0.0.1:8781/specimen/index.html
& $py shoot.py               # 截图 + 裁边 + 首屏/可乐区块裁切
```
