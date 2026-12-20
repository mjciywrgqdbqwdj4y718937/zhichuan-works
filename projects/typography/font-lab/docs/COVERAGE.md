# 字符覆盖清单 / Character Coverage

由 `build/coverage.py` 从最终 TTF 的 `cmap` 表自动生成，不是手工清单。


## Xiaomian Display Regular

- 文件：`fonts/XiaomianDisplay-Regular.ttf`
- **码位总数：101**（CJK 汉字 2；大写 26；小写 26；数字 10；标点/符号/空格 37）

| 类别 | 数量 | 字符 |
|---|---:|---|
| CJK 汉字 | 2 | `笑` (U+7B11) `面` (U+9762) |
| 大写拉丁 | 26 | `ABCDEFGHIJKLMNOPQRSTUVWXYZ` |
| 小写拉丁 | 26 | `abcdefghijklmnopqrstuvwxyz` |
| 数字 | 10 | `0123456789` |
| 标点/符号/空格 | 37 | `␠`(space) `!` `"` `#` `%` `'` `(` `)` `*` `+` `,` `-` `.` `/` `:` `;` `<` `=` `>` `?` `[` `\` `]` `^` `_` `|` `~` `¥` `·` `–` `—` `‘` `’` `“` `”` `•` `…` |

完整码位表（含 Unicode 名称与 advance）：`docs/coverage.json`。

**未包含**：`& @ $ € £ © ® ™`、除上表两个汉字之外的全部 CJK 字符、假名、谚文、阿拉伯文、emoji 等。


## Xiaomian Display Color

- 文件：`fonts/XiaomianDisplay-Color.ttf`
- **码位总数：101**（CJK 汉字 2；大写 26；小写 26；数字 10；标点/符号/空格 37）

| 类别 | 数量 | 字符 |
|---|---:|---|
| CJK 汉字 | 2 | `笑` (U+7B11) `面` (U+9762) |
| 大写拉丁 | 26 | `ABCDEFGHIJKLMNOPQRSTUVWXYZ` |
| 小写拉丁 | 26 | `abcdefghijklmnopqrstuvwxyz` |
| 数字 | 10 | `0123456789` |
| 标点/符号/空格 | 37 | `␠`(space) `!` `"` `#` `%` `'` `(` `)` `*` `+` `,` `-` `.` `/` `:` `;` `<` `=` `>` `?` `[` `\` `]` `^` `_` `|` `~` `¥` `·` `–` `—` `‘` `’` `“` `”` `•` `…` |

完整码位表（含 Unicode 名称与 advance）：`docs/coverage.json`。

**未包含**：`& @ $ € £ © ® ™`、除上表两个汉字之外的全部 CJK 字符、假名、谚文、阿拉伯文、emoji 等。


## Kele Display Regular

- 文件：`fonts/KeleDisplay-Regular.ttf`
- **码位总数：101**（CJK 汉字 2；大写 26；小写 26；数字 10；标点/符号/空格 37）

| 类别 | 数量 | 字符 |
|---|---:|---|
| CJK 汉字 | 2 | `乐` (U+4E50) `可` (U+53EF) |
| 大写拉丁 | 26 | `ABCDEFGHIJKLMNOPQRSTUVWXYZ` |
| 小写拉丁 | 26 | `abcdefghijklmnopqrstuvwxyz` |
| 数字 | 10 | `0123456789` |
| 标点/符号/空格 | 37 | `␠`(space) `!` `"` `#` `%` `'` `(` `)` `*` `+` `,` `-` `.` `/` `:` `;` `<` `=` `>` `?` `[` `\` `]` `^` `_` `|` `~` `¥` `·` `–` `—` `‘` `’` `“` `”` `•` `…` |

完整码位表（含 Unicode 名称与 advance）：`docs/coverage.json`。

**未包含**：`& @ $ € £ © ® ™`、除上表两个汉字之外的全部 CJK 字符、假名、谚文、阿拉伯文、emoji 等。

## 说明

- `Xiaomian Display Color` 的 `cmap` 与 Regular 完全一致（101 码位）；额外 4 个图层字形（`uni7B11.base/accent`、`uni9762.base/accent`）仅供 COLR v0 使用，不映射到码位。
- `Kele Display` 同样为 101 码位：`可` U+53EF、`乐` U+4E50 + 同一套自绘拉丁/数字/标点。
- 空格（U+0020）无轮廓，advance = 260；其余字符均有实际轮廓。
