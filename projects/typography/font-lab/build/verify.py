# -*- coding: utf-8 -*-
"""Static + Windows-loader verification for the Font Lab fonts.

Checks per font:
  * required sfnt tables present, UPM, glyph/cmap counts, name table
  * OS/2 / hhea / head metrics consistency
  * every cmap target exists, has advance > 0, and (except space) outlines
  * contour winding: outer CW (negative area), holes CCW (positive area)
  * whole-file checksum == 0xB1B0AFBA
  * save -> reload round trip via fontTools
  * Windows GDI AddFontResourceExW (process-private, no registry writes)
  * optional: GDI+ PrivateFontCollection family list (via Windows PowerShell)
Writes docs/verify_report.json and prints a human-readable report.
"""
from __future__ import annotations

import ctypes
import io
import json
import os
import struct
import subprocess
import sys

from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.dirname(HERE)
FONTS = os.path.join(LAB, "fonts")
DOCS = os.path.join(LAB, "docs")

REQUIRED_TABLES = ["cmap", "glyf", "head", "hhea", "hmtx", "loca", "maxp", "name", "OS/2", "post"]
EXPECTED = {
    "XiaomianDisplay-Regular.ttf": "Xiaomian Display",
    "XiaomianDisplay-Color.ttf": "Xiaomian Display Color",
    "KeleDisplay-Regular.ttf": "Kele Display",
}


def signed_area(pts):
    a = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % n]
        a += x1 * y2 - x2 * y1
    return a / 2.0


def point_in_poly(x, y, poly):
    """Ray casting; returns True if (x, y) is strictly inside poly."""
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi) + xi):
            inside = not inside
        j = i
    return inside


def file_checksum(path):
    data = open(path, "rb").read()
    if len(data) % 4:
        data += b"\0" * (4 - len(data) % 4)
    total = 0
    for (v,) in struct.iter_unpack(">I", data):
        total = (total + v) & 0xFFFFFFFF
    return total


def check_font(path):
    name = os.path.basename(path)
    size = os.path.getsize(path)
    r = {"file": name, "bytes": size}
    font = TTFont(path)
    tables = sorted(font.keys())
    r["tables"] = tables
    r["missing_tables"] = [t for t in REQUIRED_TABLES if t not in tables]
    r["upm"] = font["head"].unitsPerEm
    r["head_bbox"] = [font["head"].xMin, font["head"].yMin, font["head"].xMax, font["head"].yMax]
    r["hhea_ascent"] = font["hhea"].ascent
    r["hhea_descent"] = font["hhea"].descent
    r["hhea_lineGap"] = font["hhea"].lineGap
    os2 = font["OS/2"]
    r["os2"] = {
        "version": os2.version, "usWeightClass": os2.usWeightClass, "usWidthClass": os2.usWidthClass,
        "fsType": os2.fsType, "fsSelection": hex(os2.fsSelection),
        "sTypoAscender": os2.sTypoAscender, "sTypoDescender": os2.sTypoDescender,
        "sTypoLineGap": os2.sTypoLineGap, "usWinAscent": os2.usWinAscent,
        "usWinDescent": os2.usWinDescent, "sxHeight": os2.sxHeight, "sCapHeight": os2.sCapHeight,
        "achVendID": os2.achVendID,
        "ulUnicodeRange1": hex(os2.ulUnicodeRange1), "ulUnicodeRange2": hex(os2.ulUnicodeRange2),
        "ulCodePageRange1": hex(os2.ulCodePageRange1),
        "usFirstCharIndex": os2.usFirstCharIndex, "usLastCharIndex": os2.usLastCharIndex,
    }
    nt = font["name"]
    r["names"] = {str(nid): nt.getDebugName(nid) for nid in
                  (0, 1, 2, 3, 4, 5, 6, 8, 9, 13, 14, 16, 17, 19)}
    r["post_format"] = font["post"].formatType
    r["n_glyphs"] = font["maxp"].numGlyphs
    cmap = font.getBestCmap()
    r["n_cmap"] = len(cmap)
    r["cmap_min"] = min(cmap.keys()) if cmap else None
    r["cmap_max"] = max(cmap.keys()) if cmap else None
    r["codepoints"] = sorted(cmap.keys())

    glyf = font["glyf"]
    hmtx = font["hmtx"]
    problems = []
    empty = []
    winding_issues = []
    for cp in sorted(cmap):
        gname = cmap[cp]
        adv, lsb = hmtx[gname]
        if adv <= 0:
            problems.append("zero advance U+%04X %s" % (cp, gname))
        if gname not in glyf:
            problems.append("missing glyph U+%04X %s" % (cp, gname))
            continue
        g = glyf[gname]
        if g.numberOfContours == 0:
            empty.append("U+%04X %s" % (cp, gname))
            continue
        coords = list(g.coordinates)
        # glyph coordinates are already assembled for simple glyphs; composite not used here
        if g.isComposite():
            problems.append("unexpected composite glyph U+%04X %s" % (cp, gname))
            continue
        ends = list(g.endPtsOfContours)
        start = 0
        # classify contours: a contour is a hole if it is contained in another contour.
        polys = []
        for end in ends:
            pts = coords[start:end + 1]
            polys.append(pts)
            start = end + 1
        areas = [signed_area(p) for p in polys]
        for i, pts in enumerate(polys):
            area = areas[i]
            if abs(area) < 1:
                winding_issues.append("U+%04X %s tiny contour area=%d" % (cp, gname, area))
        if areas:
            outer_idx = max(range(len(areas)), key=lambda i: abs(areas[i]))
            # TTF: the largest contour is an outer contour -> clockwise (negative area)
            if areas[outer_idx] >= 0:
                winding_issues.append("U+%04X %s outermost contour not clockwise" % (cp, gname))
            # positive-area contours must be holes inside a negative-area (outer) contour;
            # negative-area contours must not sit inside another outer contour.
            for i, a in enumerate(areas):
                px, py = polys[i][0]
                inside_outer = any(j != i and areas[j] < 0 and point_in_poly(px, py, polys[j])
                                   for j in range(len(polys)))
                if a > 0 and not inside_outer:
                    winding_issues.append("U+%04X %s positive (hole) contour not inside an outer" % (cp, gname))
                if a < 0 and inside_outer:
                    # An outer contour inside another outer is valid only as an island
                    # sitting inside one of that outer's holes (e.g. the pupils inside
                    # the eye rings of 面). Otherwise the outers overlap.
                    in_hole = False
                    for j in range(len(polys)):
                        if j == i or areas[j] >= 0 or not point_in_poly(px, py, polys[j]):
                            continue
                        for h in range(len(polys)):
                            if h == i or h == j or areas[h] <= 0:
                                continue
                            if (point_in_poly(polys[h][0][0], polys[h][0][1], polys[j])
                                    and point_in_poly(px, py, polys[h])):
                                in_hole = True
                    if not in_hole:
                        winding_issues.append("U+%04X %s outer contour inside another outer (overlap)" % (cp, gname))
    r["problems"] = problems
    r["empty_glyphs"] = empty
    r["empty_non_space"] = [e for e in empty if "U+0020" not in e]
    r["winding_issues"] = winding_issues[:10]
    r["n_winding_issues"] = len(winding_issues)

    # whole-file checksum
    csum = file_checksum(path)
    r["file_checksum"] = "0x%08X" % csum
    r["checksum_ok"] = (csum == 0xB1B0AFBA)

    # round trip
    buf = io.BytesIO()
    font.save(buf)
    buf.seek(0)
    f2 = TTFont(buf)
    r["roundtrip_ok"] = (f2["maxp"].numGlyphs == r["n_glyphs"] and len(f2.getBestCmap()) == r["n_cmap"])
    r["color_tables"] = ("COLR" in tables and "CPAL" in tables)
    if r["color_tables"]:
        colr = font["COLR"]
        cpal = font["CPAL"]
        r["colr_version"] = colr.version
        r["colr_bases"] = len(colr.ColorLayers)
        r["cpal_palettes"] = len(cpal.palettes)
        r["cpal_colors"] = [
            ["#%02X%02X%02X" % (c.red, c.green, c.blue) for c in pal]
            for pal in cpal.palettes
        ]
    font.close()
    return r


def gdi_load_test(path):
    """Process-private GDI load: no registry / system font changes."""
    gdi32 = ctypes.WinDLL("gdi32", use_last_error=True)
    FR_PRIVATE = 0x10
    gdi32.AddFontResourceExW.argtypes = [ctypes.c_wchar_p, ctypes.c_uint, ctypes.c_void_p]
    gdi32.AddFontResourceExW.restype = ctypes.c_int
    gdi32.RemoveFontResourceExW.argtypes = [ctypes.c_wchar_p, ctypes.c_uint, ctypes.c_void_p]
    gdi32.RemoveFontResourceExW.restype = ctypes.c_int
    added = gdi32.AddFontResourceExW(path, FR_PRIVATE, None)
    removed = gdi32.RemoveFontResourceExW(path, FR_PRIVATE, None) if added else 0
    return {"AddFontResourceExW(FR_PRIVATE)": added, "RemoveFontResourceExW": removed}


def gdiplus_family_test(path):
    """Use Windows PowerShell + GDI+ PrivateFontCollection to read the family
    name the Windows font stack sees (private to that process)."""
    ps = ("Add-Type -AssemblyName System.Drawing; "
          "$pfc = New-Object System.Drawing.Text.PrivateFontCollection; "
          "$pfc.AddFontFile($env:FONT_TEST_PATH); "
          "$pfc.Families | ForEach-Object { $_.Name }")
    env = dict(os.environ)
    env["FONT_TEST_PATH"] = path
    try:
        out = subprocess.run(
            ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", ps],
            capture_output=True, text=True, timeout=40, encoding="utf-8", errors="replace", env=env)
        fams = [l.strip() for l in out.stdout.splitlines() if l.strip()]
        return {"returncode": out.returncode, "families": fams, "stderr": out.stderr.strip()[:300]}
    except Exception as e:  # pragma: no cover
        return {"error": str(e)}


def main():
    os.makedirs(DOCS, exist_ok=True)
    report = {"fonts": {}, "gdi": {}, "gdiplus": {}}
    ok_all = True
    for fname, expected_family in EXPECTED.items():
        path = os.path.join(FONTS, fname)
        if not os.path.exists(path):
            print("MISSING", path)
            ok_all = False
            continue
        r = check_font(path)
        report["fonts"][fname] = r
        good = (not r["missing_tables"] and not r["problems"] and r["checksum_ok"]
                and r["roundtrip_ok"] and not r["empty_non_space"] and r["n_winding_issues"] == 0
                and expected_family in (r["names"].get("1") or ""))
        r["ok"] = good
        ok_all = ok_all and good
        report["gdi"][fname] = gdi_load_test(path)
        report["gdiplus"][fname] = gdiplus_family_test(path)

    with open(os.path.join(DOCS, "verify_report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    print("=" * 78)
    print("FONT LAB VERIFICATION REPORT")
    print("=" * 78)
    for fname, r in report["fonts"].items():
        print("\n[%s] %s  (%d bytes)" % ("OK" if r["ok"] else "FAIL", fname, r["bytes"]))
        print("  tables: %s" % ", ".join(r["tables"]))
        print("  upm=%d  glyphs=%d  cmap=%d  bbox=%s" % (r["upm"], r["n_glyphs"], r["n_cmap"], r["head_bbox"]))
        print("  family=%r  style=%r  ps=%r  version=%r" % (
            r["names"].get("1"), r["names"].get("2"), r["names"].get("6"), r["names"].get("5")))
        print("  OS/2: weight=%d fsType=0x%X fsSelection=%s typo=(%d,%d,%d) win=(%d,%d) xH=%d capH=%d" % (
            r["os2"]["usWeightClass"], r["os2"]["fsType"], r["os2"]["fsSelection"],
            r["os2"]["sTypoAscender"], r["os2"]["sTypoDescender"], r["os2"]["sTypoLineGap"],
            r["os2"]["usWinAscent"], r["os2"]["usWinDescent"], r["os2"]["sxHeight"], r["os2"]["sCapHeight"]))
        print("  checksum=%s ok=%s  roundtrip=%s  empty_non_space=%d  winding_issues=%d  problems=%d" % (
            r["file_checksum"], r["checksum_ok"], r["roundtrip_ok"], len(r["empty_non_space"]),
            r["n_winding_issues"], len(r["problems"])))
        if r.get("color_tables"):
            print("  COLR v%d bases=%d  CPAL palettes=%d colors=%s" % (
                r["colr_version"], r["colr_bases"], r["cpal_palettes"], r["cpal_colors"]))
        print("  GDI AddFontResourceExW: %s" % report["gdi"][fname])
        print("  GDI+ PrivateFontCollection families: %s" % report["gdiplus"][fname].get("families"))
    print("\nRESULT:", "ALL OK" if ok_all else "FAILURES PRESENT")
    return 0 if ok_all else 1


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
