# -*- coding: utf-8 -*-
"""Build KeleDisplay-Regular.ttf (bonus: 可乐 from the coke_font self-drawn logo).

Run from font-lab/build:
    python build_kele.py
"""
from __future__ import annotations

import json
import os

from font_kit import build_font
from glyph_names import latin_glyph_name
from latin_master import build_latin
from cjk_sources import kele_geometry, KELE_ADV

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.dirname(HERE)
FONTS = os.path.join(LAB, "fonts")

LATIN_W = 62.0  # heavier, to match the 68-unit strokes of 可 / 乐

COPYRIGHT = ("Copyright 2026 Font Lab (font-lab). Self-drawn glyphs from the Kele / "
             "Coca-Cola font-system study. Licensed under SIL OFL 1.1.")
LICENSE_DESC = ("This Font Software is licensed under the SIL Open Font License, Version 1.1. "
                "This license is available with a FAQ at https://openfontlicense.org")
LICENSE_URL = "https://openfontlicense.org"
DESCRIPTION = ("Kele Display is a display-only subset: self-drawn monoline glyphs for "
               "U+53EF (ke) and U+4E50 (le) from the project wordmark, plus an original "
               "monoline geometric Latin / digit / punctuation set. It is NOT a full CJK font.")


def main():
    os.makedirs(FONTS, exist_ok=True)
    latin = build_latin(LATIN_W)
    cjk = kele_geometry()

    glyphs, cmap, metrics = {}, {}, {}
    for ch, (adv, geom) in latin.items():
        name = latin_glyph_name(ch)
        glyphs[name] = geom
        metrics[name] = adv
        cmap[ord(ch)] = name

    glyphs["uni53EF"] = cjk["ke"]
    glyphs["uni4E50"] = cjk["le"]
    metrics["uni53EF"] = KELE_ADV["ke"]
    metrics["uni4E50"] = KELE_ADV["le"]
    cmap[0x53EF] = "uni53EF"
    cmap[0x4E50] = "uni4E50"

    p = os.path.join(FONTS, "KeleDisplay-Regular.ttf")
    info = build_font(
        p, family="Kele Display", style="Regular", ps_name="KeleDisplay-Regular",
        vendor_id="KELD", glyphs=glyphs, cmap=cmap, metrics=metrics,
        ascender=900, descender=-240, line_gap=60, cap_height=680, x_height=480,
        copyright=COPYRIGHT, license_desc=LICENSE_DESC, license_url=LICENSE_URL,
        description=DESCRIPTION,
    )
    with open(os.path.join(LAB, "docs", "build_kele.json"), "w", encoding="utf-8") as f:
        json.dump({"latin_weight": LATIN_W, "cmap_size": len(cmap), "result": info}, f,
                  ensure_ascii=False, indent=2)
    print("[regular] %s  glyphs=%d cmap=%d y=(%d..%d)" % (
        os.path.basename(info["path"]), info["n_glyphs"], info["n_cmap"], info["y_min"], info["y_max"]))


if __name__ == "__main__":
    main()
