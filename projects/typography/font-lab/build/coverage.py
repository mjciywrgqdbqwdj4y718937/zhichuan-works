# -*- coding: utf-8 -*-
"""Extract the exact character coverage of the built fonts and write docs."""
from __future__ import annotations

import json
import os
import unicodedata

from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.dirname(HERE)
FONTS = os.path.join(LAB, "fonts")
DOCS = os.path.join(LAB, "docs")


def read_cmap(path):
    f = TTFont(path)
    cmap = f.getBestCmap()
    hmtx = f["hmtx"]
    out = []
    for cp in sorted(cmap):
        ch = chr(cp)
        adv = hmtx[cmap[cp]][0]
        try:
            uname = unicodedata.name(ch)
        except ValueError:
            uname = "?"
        out.append({"cp": cp, "hex": "U+%04X" % cp, "char": ch, "name": uname,
                    "glyph": cmap[cp], "advance": adv})
    f.close()
    return out


def classify(items):
    cjk = [i for i in items if 0x4E00 <= i["cp"] <= 0x9FFF]
    upper = [i for i in items if 0x41 <= i["cp"] <= 0x5A]
    lower = [i for i in items if 0x61 <= i["cp"] <= 0x7A]
    digits = [i for i in items if 0x30 <= i["cp"] <= 0x39]
    rest = [i for i in items if i not in cjk + upper + lower + digits]
    return {"cjk": cjk, "upper": upper, "lower": lower, "digits": digits, "punct": rest}


def wcag(items):
    if len(items) <= 1:
        return items[0]["char"] if items else ""
    return items[0]["char"] + "–" + items[-1]["char"]


def main():
    os.makedirs(DOCS, exist_ok=True)
    fonts = {
        "xiaomian": "XiaomianDisplay-Regular.ttf",
        "xiaomian_color": "XiaomianDisplay-Color.ttf",
        "kele": "KeleDisplay-Regular.ttf",
    }
    data = {}
    for key, fname in fonts.items():
        items = read_cmap(os.path.join(FONTS, fname))
        cats = classify(items)
        data[key] = {
            "file": fname,
            "total": len(items),
            "counts": {k: len(v) for k, v in cats.items()},
            "items": items,
            "categories": {k: [i["char"] for i in v] for k, v in cats.items()},
        }

    with open(os.path.join(DOCS, "coverage.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    lines = []
    lines.append("# 字符覆盖清单 / Character Coverage\n")
    lines.append("由 `build/coverage.py` 从最终 TTF 的 `cmap` 表自动生成，不是手工清单。\n")
    for key, title in (("xiaomian", "Xiaomian Display Regular"),
                       ("xiaomian_color", "Xiaomian Display Color"),
                       ("kele", "Kele Display Regular")):
        d = data[key]
        c = d["counts"]
        lines.append("\n## %s\n" % title)
        lines.append("- 文件：`fonts/%s`" % d["file"])
        lines.append("- **码位总数：%d**（CJK 汉字 %d；大写 %d；小写 %d；数字 %d；标点/符号/空格 %d）" % (
            d["total"], c["cjk"], c["upper"], c["lower"], c["digits"], c["punct"]))
        lines.append("")
        lines.append("| 类别 | 数量 | 字符 |")
        lines.append("|---|---:|---|")
        cats = d["categories"]
        lines.append("| CJK 汉字 | %d | %s |" % (c["cjk"], " ".join("`%s` (U+%04X)" % (ch, ord(ch)) for ch in cats["cjk"])))
        lines.append("| 大写拉丁 | %d | `%s` |" % (c["upper"], "".join(cats["upper"])))
        lines.append("| 小写拉丁 | %d | `%s` |" % (c["lower"], "".join(cats["lower"])))
        lines.append("| 数字 | %d | `%s` |" % (c["digits"], "".join(cats["digits"])))
        punct = " ".join("`%s`" % ch if ch.strip() else "`␠`(space)" for ch in cats["punct"])
        lines.append("| 标点/符号/空格 | %d | %s |" % (c["punct"], punct))
        lines.append("")
        lines.append("完整码位表（含 Unicode 名称与 advance）：`docs/coverage.json`。")
        lines.append("")
        lines.append("**未包含**：`& @ $ € £ © ® ™`、除上表两个汉字之外的全部 CJK 字符、假名、谚文、阿拉伯文、emoji 等。")
        lines.append("")
    # xiaomian vs color diff
    lines.append("## 说明\n")
    lines.append("- `Xiaomian Display Color` 的 `cmap` 与 Regular 完全一致（101 码位）；额外 4 个图层字形"
                 "（`uni7B11.base/accent`、`uni9762.base/accent`）仅供 COLR v0 使用，不映射到码位。")
    lines.append("- `Kele Display` 同样为 101 码位：`可` U+53EF、`乐` U+4E50 + 同一套自绘拉丁/数字/标点。")
    lines.append("- 空格（U+0020）无轮廓，advance = 260；其余字符均有实际轮廓。")
    with open(os.path.join(DOCS, "COVERAGE.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")

    for key, d in data.items():
        print("%-15s total=%d counts=%s" % (key, d["total"], d["counts"]))


if __name__ == "__main__":
    main()
