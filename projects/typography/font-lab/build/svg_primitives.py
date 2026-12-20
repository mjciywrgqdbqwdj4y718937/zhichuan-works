# -*- coding: utf-8 -*-
"""Minimal SVG reader for the two self-drawn source logos.

Reads the *copied* source SVGs in font-lab/src (originals are never modified)
and turns their strokes / circles / rounded rectangles into shapely shapes in
source-canvas coordinates (y-down).  Only the primitives actually used by the
two logos are supported: path M/L/Q/Z, circle, rect(rx,ry), and the
stroke/fill attributes on <g> or on the element itself.

Provenance of the sources
-------------------------
* hw_font/glyph/geo_final.svg   -- hand-authored geometric line-art logo
                                   ("笑" + "面" mask), script glyph_geo_final.py.
* coke_font/glyph/gen_red.svg   -- hand-authored monoline wordmark ("可乐"),
                                   script gen_glyph.py / gen_red.svg.

NOT used here: hw_font/glyph/笑_fill.svg and 面_fill.svg, which were verified
to be byte-identical to SimSun (simsun.ttc) glyph outlines -- proprietary.
"""
from __future__ import annotations

import math
import re
from typing import Dict, List, Tuple

from shapely.geometry import Point

from stroke_engine import circle, quad_pts, ring, rounded_rect_ring, stroke, union

ATTR_RE = re.compile(r'([\w:-]+)\s*=\s*"([^"]*)"')
ELEM_RE = re.compile(r'<(path|circle|rect|g)\b([^>]*?)(/?)>')
NUM_RE = re.compile(r'-?\d+(?:\.\d+)?')


def _attrs(s: str) -> Dict[str, str]:
    return {k: v for k, v in ATTR_RE.findall(s)}


def _subpaths(d: str) -> List[List[Tuple[str, List[Tuple[float, float]]]]]:
    """Parse M/L/Q/Z (absolute only) into subpaths of ('M'|'L'|'Q', pts)."""
    tokens = re.findall(r'[MLQZmlqz]|-?\d+(?:\.\d+)?', d)
    subs: List[List[Tuple[str, List[Tuple[float, float]]]]] = []
    cur: List[Tuple[str, List[Tuple[float, float]]]] = []
    i = 0
    cmd = None
    x = y = 0.0
    while i < len(tokens):
        t = tokens[i]
        if t in 'MLQZmlqz':
            cmd = t
            i += 1
            if cmd in 'Zz':
                continue
            continue
        if cmd is None:
            raise ValueError('path data without command: %r' % d)
        if cmd in 'Mm':
            nx, ny = float(tokens[i]), float(tokens[i + 1]); i += 2
            if cur:
                subs.append(cur)
            cur = [('M', [(nx, ny)])]
            x, y = nx, ny
            cmd = 'L'  # subsequent pairs are implicit lineto
        elif cmd in 'Ll':
            nx, ny = float(tokens[i]), float(tokens[i + 1]); i += 2
            cur.append(('L', [(nx, ny)]))
            x, y = nx, ny
        elif cmd in 'Qq':
            cx, cy, nx, ny = (float(tokens[i]), float(tokens[i + 1]),
                              float(tokens[i + 2]), float(tokens[i + 3]))
            i += 4
            cur.append(('Q', [(cx, cy), (nx, ny)]))
            x, y = nx, ny
        else:
            raise ValueError('unsupported path command %r' % cmd)
    if cur:
        subs.append(cur)
    return subs


def _flatten_subpath(sub) -> List[Tuple[float, float]]:
    pts: List[Tuple[float, float]] = []
    last = None
    for cmd, p in sub:
        if cmd == 'M':
            pts.append(p[0]); last = p[0]
        elif cmd == 'L':
            pts.append(p[0]); last = p[0]
        elif cmd == 'Q':
            c, end = p
            q = quad_pts(last, c, end, n=28)
            pts.extend(q[1:])
            last = end
    return pts


def _parse_elements(svg: str):
    """Yield (tag, attrs, group_attrs) with non-nested <g> support.

    The two logos use non-nested groups only; top-level elements outside any
    group get group_attrs = {}.
    """
    pos = 0
    out = []
    # walk with a simple scanner that understands <g ...> ... </g>
    i = 0
    n = len(svg)
    stack = []
    while i < n:
        if svg.startswith('<!--', i):
            j = svg.find('-->', i)
            i = j + 3 if j != -1 else n
            continue
        j = svg.find('<', i)
        if j == -1:
            break
        k = svg.find('>', j)
        if k == -1:
            break
        raw = svg[j + 1:k]
        i = k + 1
        if raw.startswith('!--'):
            j2 = svg.find('-->', j)
            i = j2 + 3 if j2 != -1 else n
            continue
        if raw.startswith('/'):
            if raw.strip() == '/g' and stack:
                stack.pop()
            continue
        m = re.match(r'([\w:]+)(.*)$', raw.strip(), re.S)
        if not m:
            continue
        tag, rest = m.group(1), m.group(2)
        selfclose = rest.rstrip().endswith('/')
        attrs = _attrs(rest)
        if tag == 'g':
            if not selfclose:
                stack.append(attrs)
            continue
        if tag in ('path', 'circle', 'rect'):
            out.append((tag, attrs, dict(stack[-1]) if stack else {}))
    return out


def _style(attrs: Dict[str, str], group: Dict[str, str], key: str):
    return attrs.get(key, group.get(key))


def parse_logo(svg_path: str) -> List[dict]:
    """Return a list of {'tag','attrs','group'} for drawing elements."""
    svg = open(svg_path, encoding='utf-8').read()
    return _parse_elements(svg)


def _stroke_style(attrs, group):
    width = float(_style(attrs, group, 'stroke-width') or 0)
    cap = _style(attrs, group, 'stroke-linecap') or 'butt'
    join = _style(attrs, group, 'stroke-linejoin') or 'miter'
    cap = {'butt': 'flat', 'square': 'square', 'round': 'round'}.get(cap, 'flat')
    join = {'miter': 'mitre', 'round': 'round', 'bevel': 'bevel'}.get(join, 'mitre')
    return width, cap, join


def path_shapes(d: str, width: float, cap: str, join: str):
    shapes = []
    for sub in _subpaths(d):
        pts = _flatten_subpath(sub)
        if len(pts) < 2:
            continue
        shapes.append(stroke(pts, width, cap=cap, join=join, quad_segs=12))
    return shapes


def geo_final_shapes(svg_path: str):
    """Parse hw_font geo_final.svg into base/accent layer shapes per glyph.

    Returns dict:
      xiao_base, xiao_accent, mian_base, mian_accent : list[shapely geometry]
    in the SVG canvas coordinate system (920x540, y-down).
    """
    res = {'xiao_base': [], 'xiao_accent': [], 'mian_base': [], 'mian_accent': []}
    for tag, attrs, group in parse_logo(svg_path):
        stroke_attr = _style(attrs, group, 'stroke')
        fill_attr = _style(attrs, group, 'fill')
        is_stroke = stroke_attr not in (None, 'none')
        is_fill = fill_attr not in (None, 'none')
        width, cap, join = _stroke_style(attrs, group)
        if tag == 'path':
            d = attrs['d']
            # region: 笑 is left half (x < 400), 面 is right half
            xs = [float(v) for v in NUM_RE.findall(d)[0::2]]
            is_xiao = max(xs) < 450
            shapes = path_shapes(d, width, cap, join) if is_stroke else []
            accent = (stroke_attr or '').upper() == '#D8322A'
            if is_xiao:
                res['xiao_accent' if accent else 'xiao_base'] += shapes
            else:
                res['mian_accent' if accent else 'mian_base'] += shapes
        elif tag == 'circle':
            cx, cy, r = (float(attrs['cx']), float(attrs['cy']), float(attrs['r']))
            is_xiao = cx < 400
            if is_stroke:
                shp = ring(cx, cy, r, width, quad_segs=20)
                (res['xiao_base'] if is_xiao else res['mian_base']).append(shp)
            if is_fill:
                shp = circle(cx, cy, r, quad_segs=20)
                accent = (fill_attr or '').upper() == '#D8322A'
                key = ('xiao_accent' if accent else 'xiao_base') if is_xiao else \
                      ('mian_accent' if accent else 'mian_base')
                res[key].append(shp)
        elif tag == 'rect':
            # background rect -> ignore
            if float(attrs.get('width', 0)) >= 900 and float(attrs.get('height', 0)) >= 500:
                continue
    return res


def gen_red_shapes(svg_path: str):
    """Parse coke_font gen_red.svg into base layer shapes per glyph.

    Returns dict: ke (list), le (list) in SVG canvas coords (1000x500, y-down).
    Decorative ribbon (shared underline) and background are skipped; the
    small bubbles belong to 可 / 乐 respectively.
    """
    res = {'ke': [], 'le': []}
    for tag, attrs, group in parse_logo(svg_path):
        stroke_attr = _style(attrs, group, 'stroke')
        fill_attr = _style(attrs, group, 'fill')
        is_stroke = stroke_attr not in (None, 'none')
        is_fill = fill_attr not in (None, 'none')
        width, cap, join = _stroke_style(attrs, group)
        if tag == 'path':
            d = attrs['d']
            # ribbon path spans both halves (starts x=90, ends x=910) -> skip
            if d.strip().startswith('M90 462'):
                continue
            xs = [float(v) for v in NUM_RE.findall(d)[0::2]]
            key = 'ke' if max(xs) <= 500 else 'le'
            if is_stroke:
                # group stroke-width may be absent on the path: gen_red paths
                # carry stroke-width="34" directly; ribbon uses 16.
                res[key] += path_shapes(d, width, cap, join)
        elif tag == 'rect':
            if float(attrs.get('width', 0)) >= 900 and float(attrs.get('height', 0)) >= 400:
                continue  # background
            if is_stroke:
                x, y = float(attrs['x']), float(attrs['y'])
                w, h = float(attrs['width']), float(attrs['height'])
                rx = float(attrs.get('rx', attrs.get('ry', 0)))
                res['ke'].append(rounded_rect_ring(x, y, x + w, y + h, rx, width, quad_segs=16))
        elif tag == 'circle':
            if not is_fill:
                continue
            cx, cy, r = (float(attrs['cx']), float(attrs['cy']), float(attrs['r']))
            # ribbon bubbles are the three small circles near the top; all are
            # part of the letterforms' decorative bubbles.
            key = 'ke' if cx < 500 else 'le'
            res[key].append(circle(cx, cy, r, quad_segs=16))
    return res
