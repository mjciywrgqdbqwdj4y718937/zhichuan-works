# -*- coding: utf-8 -*-
"""Shared TrueType (glyf) font assembly helpers built on fontTools 4.68."""
from __future__ import annotations

from typing import Dict, List, Optional, Sequence, Tuple

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.misc.timeTools import timestampNow
from fontTools.ttLib.tables.O_S_2f_2 import Panose

from stroke_engine import to_contours, contours_bbox, draw_contours

Contours = List[List[Tuple[int, int]]]


def _to_contours(g) -> Contours:
    if g is None:
        return []
    if isinstance(g, list):
        return g
    return to_contours(g)


def _bbox(contours: Contours):
    return contours_bbox(contours)


def _notdef_contours() -> Contours:
    """Standard hollow .notdef box (outer clockwise + inner hole)."""
    x0, y0, x1, y1 = 70, 0, 450, 680
    t = 44
    outer = [(x0, y0), (x0, y1), (x1, y1), (x1, y0)]          # CW in y-up
    inner = [(x0 + t, y0 + t), (x1 - t, y0 + t), (x1 - t, y1 - t), (x0 + t, y1 - t)]  # CCW
    return [outer, inner]


def build_font(
    out_path: str,
    *,
    family: str,
    style: str,
    ps_name: str,
    vendor_id: str,
    glyphs: Dict[str, object],
    cmap: Dict[int, str],
    metrics: Dict[str, int],
    ascender: int,
    descender: int,
    line_gap: int,
    cap_height: int,
    x_height: int,
    copyright: str,
    license_desc: str,
    license_url: str,
    description: str,
    version: str = "1.000",
    color_layers: Optional[Dict[str, List[Tuple[str, int]]]] = None,
    palettes: Optional[Sequence[Sequence[Tuple[float, float, float, float]]]] = None,
    revision: float = 1.0,
) -> dict:
    """Assemble and save a TrueType font.

    glyphs   : glyphName -> shapely geometry OR list of integer contours.
               Layer glyphs (used by COLR) must be included here too.
    cmap     : codepoint -> glyphName (base glyphs only)
    metrics  : glyphName -> advance width (every glyph incl. .notdef / layers)
    color_layers : base glyphName -> [(layerGlyphName, paletteIndex), ...]
    """
    # normalise glyphs -> contours
    norm: Dict[str, Contours] = {}
    for name, g in glyphs.items():
        norm[name] = _to_contours(g)

    glyph_order = [".notdef"] + [n for n in norm if n != ".notdef"]
    # layer glyphs must exist
    if color_layers:
        for base, layers in color_layers.items():
            if base not in norm:
                raise KeyError("COLR base glyph missing: %s" % base)
            for lname, _ in layers:
                if lname not in norm:
                    raise KeyError("COLR layer glyph missing: %s" % lname)
                if lname not in glyph_order:
                    glyph_order.append(lname)
    for n in norm:
        if n not in glyph_order:
            glyph_order.append(n)

    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(glyph_order)

    # glyf
    glyf = {}
    for name in glyph_order:
        contours = norm.get(name, [])
        pen = TTGlyphPen(None)
        draw_contours(pen, contours)
        glyf[name] = pen.glyph()
    fb.setupGlyf(glyf, calcGlyphBounds=True)

    # hmtx (advance, lsb)
    hmtx = {}
    for name in glyph_order:
        adv = int(round(metrics.get(name, metrics.get(".notdef", 500))))
        bb = _bbox(norm.get(name, []))
        lsb = bb[0] if bb else 0
        hmtx[name] = (adv, lsb)
    fb.setupHorizontalMetrics(hmtx)

    fb.setupHorizontalHeader(
        ascent=ascender, descent=-abs(descender), lineGap=line_gap,
        caretSlopeRise=1, caretSlopeRun=0, caretOffset=0,
    )

    cmap = {int(k): v for k, v in cmap.items()}
    fb.setupCharacterMap(cmap)

    all_bb = [_bbox(c) for c in norm.values() if c]
    y_min = min(b[1] for b in all_bb) if all_bb else 0
    y_max = max(b[3] for b in all_bb) if all_bb else 0
    win_ascent = max(y_max, ascender)
    win_descent = max(abs(y_min), abs(descender))

    fb.setupOS2(
        version=4,
        usWeightClass=400,
        usWidthClass=5,
        fsType=0,  # installable embedding; SIL OFL 1.1
        fsSelection=0x00C0,  # REGULAR | USE_TYPO_METRICS
        achVendID=vendor_id,
        panose=Panose(bFamilyType=2, bSerifStyle=11, bWeight=5, bProportion=4),
        sTypoAscender=ascender,
        sTypoDescender=-abs(descender),
        sTypoLineGap=line_gap,
        usWinAscent=win_ascent,
        usWinDescent=win_descent,
        sxHeight=x_height,
        sCapHeight=cap_height,
        usDefaultChar=0,
        usBreakChar=32,
        usMaxContext=0,
        ulCodePageRange1=0x00040001,  # Latin 1 + Simplified Chinese
        ulCodePageRange2=0,
        usFirstCharIndex=min(cmap.keys()),
        usLastCharIndex=max(cmap.keys()),
        usLowerOpticalPointSize=0,
        usUpperOpticalPointSize=0,
    )

    now = timestampNow()
    fb.setupHead(
        unitsPerEm=1000,
        fontRevision=revision,
        created=now,
        modified=now,
        flags=3,
        macStyle=0,
        lowestRecPPEM=8,
        fontDirectionHint=2,
    )

    full_name = "%s %s" % (family, style)
    unique = "%s;%s;%s" % (ps_name, "2026", version)
    name_strings = {
        "copyright": copyright,
        "familyName": family,
        "styleName": style,
        "uniqueFontIdentifier": unique,
        "fullName": full_name,
        "version": "Version %s" % version,
        "psName": ps_name,
        "trademark": family + " is a project typeface; the name is not a registered trademark.",
        "manufacturer": "Font Lab (D:\\DSH视频\\font-lab)",
        "designer": "Font Lab / 笑面 & 可乐 font-system project",
        "description": description,
        "vendorURL": "https://openfontlicense.org",
        "designerURL": "https://openfontlicense.org",
        "licenseDescription": license_desc,
        "licenseInfoURL": license_url,
        "typographicFamily": family,
        "typographicSubfamily": style,
        "compatibleFullName": full_name,
        "sampleText": "Xiaomian Display 笑面 0123456789" if "Xiaomian" in family else "Kele Display 可乐 0123456789",
        "wwsFamilyName": family,
        "wwsSubfamilyName": style,
    }
    fb.setupNameTable(name_strings)

    fb.setupPost(
        keepGlyphNames=True,
        italicAngle=0,
        underlinePosition=-120,
        underlineThickness=50,
        isFixedPitch=0,
    )

    if color_layers:
        fb.setupCOLR(color_layers, version=0)
        if palettes:
            fb.setupCPAL(palettes)

    fb.setupMaxp()
    fb.font.save(out_path, reorderTables=True)

    # report
    return {
        "path": out_path,
        "glyph_order": glyph_order,
        "n_glyphs": len(glyph_order),
        "n_cmap": len(cmap),
        "y_min": y_min,
        "y_max": y_max,
        "x_min": min(b[0] for b in all_bb) if all_bb else 0,
        "x_max": max(b[2] for b in all_bb) if all_bb else 0,
    }
