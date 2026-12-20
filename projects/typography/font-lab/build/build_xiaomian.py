# -*- coding: utf-8 -*-
"""Build XiaomianDisplay-Regular.ttf (monochrome, installable) and
XiaomianDisplay-Color.ttf (COLR v0 cream/vermilion demo, browser friendly).

Run from font-lab/build:
    python build_xiaomian.py
"""
from __future__ import annotations

import json
import os
import sys

from font_kit import build_font
from glyph_names import latin_glyph_name
from latin_master import build_latin
from cjk_sources import xiaomian_geometry, XIAOMIAN_ADV

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.dirname(HERE)
FONTS = os.path.join(LAB, "fonts")

LATIN_W = 44.0

COPYRIGHT = ("Copyright 2026 Font Lab (font-lab). Self-drawn glyphs from the Xiaomian / "
             "Han Zhou mask identity project. Licensed under SIL OFL 1.1.")
LICENSE_DESC = ("This Font Software is licensed under the SIL Open Font License, Version 1.1. "
                "This license is available with a FAQ at https://openfontlicense.org")
LICENSE_URL = "https://openfontlicense.org"
DESCRIPTION = ("Xiaomian Display is a display-only subset: self-drawn geometric glyphs for "
               "U+7B11 (xiao) and U+9762 (mian) from the project logo, plus an original "
               "monoline geometric Latin / digit / punctuation set. It is NOT a full CJK font.")

CREAM = (0.9608, 0.9451, 0.9098, 1.0)   # #F5F1E8
RED = (0.8471, 0.1961, 0.1647, 1.0)     # #D8322A


def collect_glyphs(with_layers: bool):
    latin = build_latin(LATIN_W)
    cjk = xiaomian_geometry()

    glyphs = {}
    cmap = {}
    metrics = {}

    for ch, (adv, geom) in latin.items():
        name = latin_glyph_name(ch)
        glyphs[name] = geom
        metrics[name] = adv
        cmap[ord(ch)] = name

    glyphs["uni7B11"] = cjk["xiao"]
    glyphs["uni9762"] = cjk["mian"]
    metrics["uni7B11"] = XIAOMIAN_ADV["xiao"]
    metrics["uni9762"] = XIAOMIAN_ADV["mian"]
    cmap[0x7B11] = "uni7B11"
    cmap[0x9762] = "uni9762"

    color_layers = None
    palettes = None
    if with_layers:
        for layer in ("xiao.base", "xiao.accent", "mian.base", "mian.accent"):
            gname = "uni7B11." + layer.split(".")[1] if layer.startswith("xiao") else "uni9762." + layer.split(".")[1]
            glyphs[gname] = cjk[layer]
            metrics[gname] = XIAOMIAN_ADV[layer]
        color_layers = {
            "uni7B11": [("uni7B11.base", 0), ("uni7B11.accent", 1)],
            "uni9762": [("uni9762.base", 0), ("uni9762.accent", 1)],
        }
        palettes = [[CREAM, RED]]
    return glyphs, cmap, metrics, color_layers, palettes


def main():
    os.makedirs(FONTS, exist_ok=True)
    info = {}

    # ---- monochrome, installable
    glyphs, cmap, metrics, _, _ = collect_glyphs(False)
    p = os.path.join(FONTS, "XiaomianDisplay-Regular.ttf")
    info["regular"] = build_font(
        p, family="Xiaomian Display", style="Regular", ps_name="XiaomianDisplay-Regular",
        vendor_id="XMDM", glyphs=glyphs, cmap=cmap, metrics=metrics,
        ascender=900, descender=-240, line_gap=60, cap_height=680, x_height=480,
        copyright=COPYRIGHT, license_desc=LICENSE_DESC, license_url=LICENSE_URL,
        description=DESCRIPTION,
    )

    # ---- COLR v0 colour variant (cream + vermilion), demo / browser use
    glyphs, cmap, metrics, color_layers, palettes = collect_glyphs(True)
    p = os.path.join(FONTS, "XiaomianDisplay-Color.ttf")
    info["color"] = build_font(
        p, family="Xiaomian Display Color", style="Regular",
        ps_name="XiaomianDisplayColor-Regular", vendor_id="XMDM",
        glyphs=glyphs, cmap=cmap, metrics=metrics,
        ascender=900, descender=-240, line_gap=60, cap_height=680, x_height=480,
        copyright=COPYRIGHT, license_desc=LICENSE_DESC, license_url=LICENSE_URL,
        description=DESCRIPTION,
        color_layers=color_layers, palettes=palettes,
    )

    with open(os.path.join(LAB, "docs", "build_xiaomian.json"), "w", encoding="utf-8") as f:
        json.dump({"latin_weight": LATIN_W, "cmap_size": len(cmap), "results": info}, f,
                  ensure_ascii=False, indent=2)
    for key, r in info.items():
        print("[%s] %s  glyphs=%d cmap=%d y=(%d..%d)" % (
            key, os.path.basename(r["path"]), r["n_glyphs"], r["n_cmap"], r["y_min"], r["y_max"]))


if __name__ == "__main__":
    main()
