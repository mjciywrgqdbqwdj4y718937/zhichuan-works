# 字体系统设计 · Type Systems

两套 A4 字体系统设计手册 + 一套**可安装的展示字体子集**（不是完整中文字库）。

## 内容

| 文件 | 说明 |
|---|---|
| `manuals/包装版式设计_字体系统设计_笑面.pdf` | 汉州面具「笑面」字体系统设计手册（7 页） |
| `manuals/可口可乐_字体系统设计.pdf` | 可口可乐字体系统设计手册（8 页） |
| `manuals/可口可乐_字体系统设计_商业版.pdf` | 商业版排版（4.55MB） |
| `font-lab/fonts/XiaomianDisplay-Regular.ttf` | 笑面 Display Regular：36,768 B |
| `font-lab/fonts/XiaomianDisplay-Color.ttf` | 笑面 Display Color：COLR v0 + CPAL，朱红笑弧与双瞳 |
| `font-lab/fonts/KeleDisplay-Regular.ttf` | 可乐 Display Regular：36,708 B |
| `font-lab/` | 构建脚本、字形源 SVG、覆盖清单、验证记录、样张 |

## 字符覆盖（真实 cmap）

每个字体 **101 个码位**：

- CJK 汉字 2：`笑` `面`（`KeleDisplay` 为 `可` `乐`）
- 大写拉丁 26 / 小写拉丁 26 / 数字 10
- 标点、符号、空格 37

**边界**：这是展示用子集，不是完整中文字库；除上述汉字外不含其他 CJK、假名、谚文、emoji 等。  
`KeleDisplay` 的「可 / 乐」采用自绘等线版；手册里的粗圆 / 毛笔成品是 SimHei / 行楷派生或栅格效果，不能作为可分发字库轮廓，已排除（见 `docs/SOURCES_AND_LICENSES.md`）。

## 验证

- 字体静态校验（fontTools）、Windows GDI `AddFontResourceExW`（进程私有）、GDI+ 族名、Edge `@font-face` 实际渲染均通过。
- 100/100 逐字符区别于后备字体；`Xiaomian Display Color` 的 COLR/CPAL 在 Edge 正确着色。
- 详细真实回显：`font-lab/docs/VERIFICATION.md`、`font-lab/docs/COVERAGE.md`、`font-lab/docs/SOURCES_AND_LICENSES.md`。
- 未写入系统字体目录/注册表；系统级安装：右键 `.ttf` →「为所有用户安装」。

## 许可

- 字体文件、自绘字形与构建脚本：**SIL Open Font License 1.1**（见 `font-lab/LICENSE`）。
- 保留字体名：`Xiaomian Display`、`Xiaomian Display Color`、`Kele Display`；修改版须改名。
- 不授予「笑面」「汉州面具」「可口可乐 / 可乐」等商标权；课程 / 设计研究展示用途，不用于商业发布。
