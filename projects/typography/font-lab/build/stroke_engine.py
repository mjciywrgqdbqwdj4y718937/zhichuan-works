# -*- coding: utf-8 -*-
"""Stroke-to-outline engine for the Font Lab display fonts.

Uses shapely (already installed in the DSH runtime) to buffer polylines into
clean filled outlines, unions them, and converts the result into TrueType
contours (outer = clockwise, holes = counter-clockwise, font units y-up).

No third-party glyph outlines are involved here: every shape comes from
centre-line strokes / primitives authored in this repository or parsed from
the project's own self-drawn SVG logos.
"""
from __future__ import annotations

import math
from typing import Iterable, List, Sequence, Tuple

from shapely.geometry import LineString, Point, Polygon, MultiPolygon, GeometryCollection, box
from shapely.ops import unary_union
from shapely import affinity

Pt = Tuple[float, float]


# --------------------------------------------------------------------------
# primitives
# --------------------------------------------------------------------------
def stroke(points: Sequence[Pt], width: float, cap: str = "flat", join: str = "round",
           quad_segs: int = 12, mitre_limit: float = 2.5):
    """Buffer a polyline into a filled stroke shape.

    cap:  'flat' (butt) | 'round' | 'square'
    join: 'round' | 'mitre' | 'bevel'
    """
    pts = [(float(x), float(y)) for x, y in points]
    if len(pts) == 1:
        return Point(pts[0]).buffer(width / 2.0, quad_segs=quad_segs * 2)
    return LineString(pts).buffer(
        width / 2.0, cap_style=cap, join_style=join,
        quad_segs=quad_segs, mitre_limit=mitre_limit,
    )


def circle(cx: float, cy: float, r: float, quad_segs: int = 20):
    return Point(cx, cy).buffer(r, quad_segs=quad_segs)


def ring(cx: float, cy: float, r_centre: float, width: float, quad_segs: int = 20):
    """Ring whose centre-line radius is r_centre; falls back to a disc if the
    ring would collapse (r_centre <= width/2)."""
    outer = Point(cx, cy).buffer(r_centre + width / 2.0, quad_segs=quad_segs)
    if r_centre <= width / 2.0:
        return outer
    inner = Point(cx, cy).buffer(r_centre - width / 2.0, quad_segs=quad_segs)
    return outer.difference(inner)


def rounded_rect_ring(x0: float, y0: float, x1: float, y1: float, radius: float,
                      width: float, quad_segs: int = 12):
    """Stroke the outline of a rounded rectangle (bounds x0..x1, y0..y1)."""
    r = max(0.0, min(radius, (x1 - x0) / 2.0, (y1 - y0) / 2.0))
    inner_box = box(x0 + r, y0 + r, x1 - r, y1 - r)
    centre_shape = inner_box.buffer(r, join_style="round", quad_segs=quad_segs) if r > 0 else inner_box
    outer = centre_shape.buffer(width / 2.0, join_style="round", quad_segs=quad_segs)
    if width / 2.0 >= min(x1 - x0, y1 - y0) / 2.0:
        return outer
    inner = centre_shape.buffer(-width / 2.0, join_style="round", quad_segs=quad_segs)
    return outer.difference(inner)


def ellipse_ring(cx: float, cy: float, rx_out: float, ry_out: float, width: float,
                 quad_segs: int = 20):
    """Elliptical ring with given OUTER semi-axes and stroke width."""
    rx = rx_out - width / 2.0
    ry = ry_out - width / 2.0
    if rx <= 0 or ry <= 0:
        return Point(cx, cy).buffer(1.0)
    outer = affinity.scale(Point(0, 0).buffer(1.0, quad_segs=quad_segs * 2),
                           rx_out, ry_out, origin=(0, 0))
    inner = affinity.scale(Point(0, 0).buffer(1.0, quad_segs=quad_segs * 2),
                           rx, ry, origin=(0, 0))
    return affinity.translate(outer.difference(inner), cx, cy)


def arc_pts(cx: float, cy: float, rx: float, ry: float, a0: float, a1: float,
            n: int = 0) -> List[Pt]:
    """Points along an elliptical arc from angle a0 to a1 (degrees, y-up).
    a1 > a0 goes counter-clockwise; a1 < a0 goes clockwise."""
    if n <= 0:
        span = abs(a1 - a0)
        n = max(6, int(math.ceil(span / 4.0)))
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n)))
            for i in range(n + 1)]


def ellipse_pts(cx: float, cy: float, rx: float, ry: float, n: int = 72) -> List[Pt]:
    return [(cx + rx * math.cos(2 * math.pi * i / n),
             cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]


def bezier_pts(p0: Pt, p1: Pt, p2: Pt, p3: Pt, n: int = 32) -> List[Pt]:
    out = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        out.append((u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                    u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1]))
    return out


def quad_pts(p0: Pt, p1: Pt, p2: Pt, n: int = 24) -> List[Pt]:
    out = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        out.append((u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
                    u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]))
    return out


# --------------------------------------------------------------------------
# union / clipping / contour extraction
# --------------------------------------------------------------------------
def union(shapes: Iterable, clip: Tuple[float, float, float, float] | None = None):
    shapes = [s for s in shapes if s is not None and not s.is_empty]
    if not shapes:
        return GeometryCollection()
    geom = unary_union(shapes)
    if not geom.is_valid:
        geom = geom.buffer(0)
    if clip is not None:
        geom = geom.intersection(box(*clip))
    return geom


def _signed_area(pts: Sequence[Pt]) -> float:
    a = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % n]
        a += x1 * y2 - x2 * y1
    return a / 2.0


def to_contours(geom, min_area: float = 0.5) -> List[List[Tuple[int, int]]]:
    """Convert a shapely polygon/multipolygon into TrueType contours.

    Outer rings are clockwise (negative area in y-up), holes counter-clockwise,
    as required by the TrueType glyf table and nonzero winding rasterisers.
    """
    contours: List[List[Tuple[int, int]]] = []
    if geom is None or geom.is_empty:
        return contours
    polys: List[Polygon] = []
    if isinstance(geom, Polygon):
        polys.append(geom)
    elif isinstance(geom, MultiPolygon):
        polys.extend(geom.geoms)
    elif isinstance(geom, GeometryCollection):
        for g in geom.geoms:
            polys.extend([g] if isinstance(g, Polygon) else list(getattr(g, "geoms", [])))
    for poly in polys:
        if poly.area < min_area:
            continue
        ext = list(poly.exterior.coords)[:-1]
        if abs(_signed_area(ext)) < min_area:
            continue
        if _signed_area(ext) > 0:  # shapely exterior is CCW -> TTF outer must be CW
            ext = ext[::-1]
        contours.append([(int(round(x)), int(round(y))) for x, y in ext])
        for ring_ in poly.interiors:
            r = list(ring_.coords)[:-1]
            if _signed_area(r) < 0:  # shapely hole is CW -> TTF hole must be CCW
                r = r[::-1]
            if abs(_signed_area(r)) >= min_area:
                contours.append([(int(round(x)), int(round(y))) for x, y in r])
    return contours


def contours_bbox(contours: Sequence[Sequence[Tuple[int, int]]]):
    xs = [p[0] for c in contours for p in c]
    ys = [p[1] for c in contours for p in c]
    if not xs:
        return None
    return (min(xs), min(ys), max(xs), max(ys))


def draw_contours(pen, contours):
    for contour in contours:
        if not contour:
            continue
        pen.moveTo(contour[0])
        for p in contour[1:]:
            pen.lineTo(p)
        pen.closePath()
