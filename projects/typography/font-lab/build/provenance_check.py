# -*- coding: utf-8 -*-
"""Provenance audit: which project assets are self-drawn and which are derived
from proprietary system fonts.  Read-only on the original projects.

Writes docs/provenance_report.json and prints a human-readable report.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import sys

from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.dirname(HERE)
DOCS = os.path.join(LAB, "docs")
ORIG_HW = r"C:\Users\MN\Documents\deepseek-harness\default-workspace\hw_font"
ORIG_COKE = r"C:\Users\MN\Documents\deepseek-harness\default-workspace\coke_font"


def sha256(path):
    return hashlib.sha256(open(path, "rb").read()).hexdigest()


def svg_paths(path):
    s = open(path, encoding="utf-8").read()
    return s, re.findall(r'<path\b[^>]*\bd="([^"]+)"', s, re.S)


def font_path_for(ttf_path, ch, font_number=None):
    kw = {"fontNumber": font_number} if font_number is not None else {}
    f = TTFont(ttf_path, **kw)
    gs = f.getGlyphSet()
    cmap = f.getBestCmap()
    p = SVGPathPen(gs)
    gs[cmap[ord(ch)]].draw(p)
    upm = f["head"].unitsPerEm
    adv = gs[cmap[ord(ch)]].width
    f.close()
    return p.getCommands().strip(), upm, adv


def main():
    report = {"sun": {}, "simhei": {}, "snapshots": {}, "scripts": {}}

    # ---- 1) hw_font/笑_fill.svg, 面_fill.svg vs SimSun (simsun.ttc)
    for ch, fn in (("笑", "笑_fill.svg"), ("面", "面_fill.svg")):
        p = os.path.join(ORIG_HW, "glyph", fn)
        svg, ds = svg_paths(p)
        raw, upm, adv = font_path_for(r"C:\Windows\Fonts\simsun.ttc", ch, font_number=0)
        exact = [i for i, d in enumerate(ds) if d.strip() == raw]
        report["sun"][fn] = {
            "path": p, "svg_paths": len(ds), "simsun_upm": upm, "simsun_advance": adv,
            "exact_match": bool(exact), "matched_path_index": exact,
            "svg_viewbox": (re.search(r'viewBox="([^"]+)"', svg) or [None, None])[1],
        }

    # ---- 2) coke_font/svg/gen_red.svg vs SimHei (simhei.ttf)
    p = os.path.join(ORIG_COKE, "svg", "gen_red.svg")
    svg, ds = svg_paths(p)
    for i, ch in enumerate("可乐"):
        raw, upm, adv = font_path_for(r"C:\Windows\Fonts\simhei.ttf", ch)
        exact = [j for j, d in enumerate(ds) if d.strip() == raw]
        report["simhei"][ch] = {
            "file": "svg/gen_red.svg", "svg_path_index": i, "simhei_upm": upm,
            "simhei_advance": adv, "exact_match": bool(exact), "matched_path_index": exact,
        }
    report["simhei"]["_viewBox"] = (re.search(r'viewBox="([^"]+)"', svg) or [None, None])[1]

    # ---- 3) glyph/gen_red.svg (self-drawn monoline) -- NOT font-derived
    p2 = os.path.join(ORIG_COKE, "glyph", "gen_red.svg")
    svg2, ds2 = svg_paths(p2)
    monoline_ok = True
    for ch in "可乐":
        raw, upm, adv = font_path_for(r"C:\Windows\Fonts\simhei.ttf", ch)
        if any(d.strip() == raw for d in ds2):
            monoline_ok = False
    report["coke_glyph_monoline"] = {
        "file": "glyph/gen_red.svg",
        "viewBox": (re.search(r'viewBox="([^"]+)"', svg2) or [None, None])[1],
        "paths": len(ds2),
        "contains_simhei_outline": not monoline_ok,
        "stroke_width": re.findall(r'stroke-width="(\d+)"', svg2)[:6],
        "note": "monoline 34-unit strokes + rounded rect + circles; self-drawn by gen_glyph.py",
    }

    # ---- 4) snapshots vs originals
    pairs = [
        ("src/hw_font/geo_final.svg", os.path.join(ORIG_HW, "glyph", "geo_final.svg")),
        ("src/hw_font/geo_a.svg", os.path.join(ORIG_HW, "glyph", "geo_a.svg")),
        ("src/coke_font/gen_red.svg", os.path.join(ORIG_COKE, "glyph", "gen_red.svg")),
        ("src/coke_font/gen_white.svg", os.path.join(ORIG_COKE, "glyph", "gen_white.svg")),
        ("src/coke_font/gen_skeleton.svg", os.path.join(ORIG_COKE, "glyph", "gen_skeleton.svg")),
    ]
    for rel, orig in pairs:
        snap = os.path.join(LAB, rel)
        h1, h2 = sha256(snap), sha256(orig)
        report["snapshots"][rel] = {"sha256": h1, "original": orig, "matches_original": h1 == h2}

    # ---- 5) which scripts read which fonts
    script_refs = {}
    for base, label in ((ORIG_HW, "hw_font"), (ORIG_COKE, "coke_font")):
        for fn in sorted(os.listdir(base)):
            if not fn.endswith(".py"):
                continue
            txt = open(os.path.join(base, fn), encoding="utf-8", errors="replace").read()
            hits = []
            for pat in ("simsun.ttc", "simhei.ttf", "STXINGKA.TTF", "MaShanZheng.ttf",
                        "simkai.ttf", "simfang.ttf", "msyh", "Noto", "STKAITI"):
                if pat in txt:
                    hits.append(pat)
            if hits:
                script_refs[label + "/" + fn] = hits
    report["scripts"] = script_refs

    with open(os.path.join(DOCS, "provenance_report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    print("=" * 76)
    print("PROVENANCE AUDIT (read-only on originals)")
    print("=" * 76)
    for fn, r in report["sun"].items():
        print("[SimSun] %-12s exact=%s  UPM=%d advance=%d  viewBox=%s" % (
            fn, r["exact_match"], r["simsun_upm"], r["simsun_advance"], r["svg_viewbox"]))
    for ch, r in report["simhei"].items():
        if ch == "_viewBox":
            continue
        print("[SimHei]  %s in svg/gen_red.svg exact=%s  UPM=%d advance=%d (path index %s)" % (
            ch, r["exact_match"], r["simhei_upm"], r["simhei_advance"], r["matched_path_index"]))
    print("[SimHei]  svg/gen_red.svg viewBox=%s" % report["simhei"]["_viewBox"])
    cg = report["coke_glyph_monoline"]
    print("[self-drawn] glyph/gen_red.svg viewBox=%s paths=%d contains_simhei_outline=%s stroke-widths=%s" % (
        cg["viewBox"], cg["paths"], cg["contains_simhei_outline"], cg["stroke_width"]))
    print("\nSnapshots:")
    for rel, r in report["snapshots"].items():
        print("  %-32s %s  matches_original=%s" % (rel, r["sha256"][:16], r["matches_original"]))
    print("\nScripts referencing fonts:")
    for k, v in report["scripts"].items():
        print("  %-26s %s" % (k, ", ".join(v)))
    ok = (all(v["exact_match"] for v in report["sun"].values())
          and all(v["exact_match"] for k, v in report["simhei"].items() if k != "_viewBox")
          and all(v["matches_original"] for v in report["snapshots"].values())
          and not cg["contains_simhei_outline"])
    print("\nRESULT:", "AUDIT CONSISTENT" if ok else "UNEXPECTED RESULT")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
