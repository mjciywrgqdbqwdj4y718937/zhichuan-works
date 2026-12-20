# -*- coding: utf-8 -*-
"""Turn the self-drawn logos into font-space glyph geometry.

All coordinates are font units (UPM 1000, baseline y=0, y-up).
The source logos are y-down SVG canvases; each mapping is a similarity
(scale + flip + translate) so the original drawing is preserved exactly.
"""
from __future__ import annotations

import os
from typing import Dict, List

from shapely import affinity

from stroke_engine import union, to_contours
from svg_primitives import geo_final_shapes, gen_red_shapes

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.dirname(HERE)
SRC_HW = os.path.join(LAB, "src", "hw_font", "geo_final.svg")
SRC_COKE = os.path.join(LAB, "src", "coke_font", "gen_red.svg")

# ---------------------------------------------------------------------------
# 笑面 (hw_font) -- source canvas 920x540, stroke 18
#   scale 2.0  -> 笑 outer y 141..491 -> -64..636, 面 outer y 133..459 -> 0..652
#   baseline: 面 bottom = 0 (its flat bottom sits on the baseline), 笑's 撇
#   descends 64 units below the baseline exactly as in the logo.
#   x: 笑 ink 60..561 in advance 640; 面 ink 80..788 in advance 880.
#   (笑's ink includes the red smile's round cap, which reaches x=353 in the
#    source canvas; that is why the glyph is 501 units wide after scaling.)
# ---------------------------------------------------------------------------
XIAO_TF = (2.0, 0.0, 0.0, -2.0, -145.0, 918.0)   # x' = 2x - 145, y' = 918 - 2y
MIAN_TF = (2.0, 0.0, 0.0, -2.0, -862.0, 918.0)   # x' = 2x - 862, y' = 918 - 2y


def _tf(shapes: List, tf) -> List:
    return [affinity.affine_transform(g, list(tf)) for g in shapes]


def xiaomian_geometry() -> Dict[str, object]:
    raw = geo_final_shapes(SRC_HW)
    xb = _tf(raw["xiao_base"], XIAO_TF)
    xa = _tf(raw["xiao_accent"], XIAO_TF)
    mb = _tf(raw["mian_base"], MIAN_TF)
    ma = _tf(raw["mian_accent"], MIAN_TF)
    xb_u, xa_u = union(xb), union(xa)
    mb_u, ma_u = union(mb), union(ma)
    out = {
        "xiao": union([xb_u, xa_u]),
        "mian": union([mb_u, ma_u]),
        "xiao.base": xb_u,
        "xiao.accent": xa_u,
        "mian.base": mb_u,
        "mian.accent": ma_u,
    }
    return out


XIAOMIAN_ADV = {"xiao": 640, "mian": 880, "xiao.base": 640, "xiao.accent": 640,
                "mian.base": 880, "mian.accent": 880}

# ---------------------------------------------------------------------------
# 可乐 (coke_font) -- source canvas 1000x500, stroke 34, round caps
#   scale 2.0; baseline at y=453 (bottom of 可口/竖钩 & 乐竖钩 round caps).
#   可 ink x 79..453 -> 80..828 in advance 900.
#   乐 ink x 593..841 -> 140..636 in advance 780.
#   Bubbles float above the letters (可 top bubble y=68-... -> ~770).
# ---------------------------------------------------------------------------
KE_TF = (2.0, 0.0, 0.0, -2.0, -78.0, 906.0)     # x' = 2x - 78,  y' = 906 - 2y
LE_TF = (2.0, 0.0, 0.0, -2.0, -1046.0, 906.0)   # x' = 2x - 1046, y' = 906 - 2y


def kele_geometry() -> Dict[str, object]:
    raw = gen_red_shapes(SRC_COKE)
    ke = union(_tf(raw["ke"], KE_TF))
    le = union(_tf(raw["le"], LE_TF))
    return {"ke": ke, "le": le}


KELE_ADV = {"ke": 900, "le": 780}


if __name__ == "__main__":
    # quick self-check: bounds & contour counts
    for label, tf, raw, key in [
        ("笑", XIAO_TF, geo_final_shapes(SRC_HW), None),
        ("面", MIAN_TF, geo_final_shapes(SRC_HW), None),
    ]:
        pass
    g = xiaomian_geometry()
    for k in ("xiao", "mian"):
        c = to_contours(g[k])
        xs = [p[0] for cc in c for p in cc]
        ys = [p[1] for cc in c for p in cc]
        print(k, "contours", len(c), "bbox", (min(xs), min(ys), max(xs), max(ys)))
    k = kele_geometry()
    for name in ("ke", "le"):
        c = to_contours(k[name])
        xs = [p[0] for cc in c for p in cc]
        ys = [p[1] for cc in c for p in cc]
        print(name, "contours", len(c), "bbox", (min(xs), min(ys), max(xs), max(ys)))
