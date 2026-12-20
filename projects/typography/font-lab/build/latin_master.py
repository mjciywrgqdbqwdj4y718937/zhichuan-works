# -*- coding: utf-8 -*-
"""Original monoline geometric Latin / digits / punctuation master.

Every glyph is constructed from centre-line strokes, arcs and dots authored
here (no third-party font data).  The design language matches the two
self-drawn Chinese logos: monoline, geometric, flat terminals, rounded corners
(radius = half stroke), circular eyes / dots.

Metrics: UPM 1000, cap height 680, x-height 480, ascender 760, descender -200.
Stroke width is a parameter so the same master can serve the lighter 笑面
display (W=44) and the heavier 可乐 display (W=62).

`Design(W).glyphs` returns {char: (advance, shapely_geometry)}.
"""
from __future__ import annotations

import math
from typing import Dict, Tuple

from shapely.geometry import box

from stroke_engine import (arc_pts, bezier_pts, circle, ellipse_ring, ring, stroke,
                           union)

CAP = 680
XH = 480
ASC = 760
DESC = -200
SB = 40  # straight side bearing (outer edge)


class Design:
    def __init__(self, W: float = 44.0):
        self.W = float(W)
        self.h = self.W / 2.0
        self.glyphs: Dict[str, Tuple[int, object]] = {}
        self._build()

    # ------------------------------------------------------------------ helpers
    def st(self, pts, cap="flat", join="round", width=None):
        return stroke(pts, width or self.W, cap=cap, join=join, quad_segs=12)

    def clip(self, g, y0=0.0, y1=CAP, x0=None, x1=None):
        if x0 is None:
            x0 = -1e6
        if x1 is None:
            x1 = 1e6
        return g.intersection(box(x0, y0, x1, y1))

    def dot(self, cx, cy, r):
        return circle(cx, cy, r, quad_segs=20)

    def add(self, ch, adv, shapes):
        self.glyphs[ch] = (int(adv), union(shapes))

    @staticmethod
    def arc(cx, cy, rx, ry, a0, a1):
        return arc_pts(cx, cy, rx, ry, a0, a1)

    # ================================================================ build all
    def _build(self):
        W, h = self.W, self.h
        st, arc, dot, clip = self.st, self.arc, self.dot, self.clip
        top = CAP - h           # centre-line of a bar touching cap height
        bot = h                 # centre-line of a bar touching baseline
        xtop = XH - h           # centre-line of x-height top
        x1 = SB + h             # centre-line of a left stem
        xr = 680 - SB - h       # centre-line of a right stem (680-wide glyphs)
        dot_r = 0.80 * W

        # ------------------------------------------------------------ uppercase
        # A
        apex = (340, CAP - h)
        xl = 76 + (340 - 76) * (240 + 40) / (CAP - h + 40)
        xbar_r = 680 - xl
        self.add("A", 680, [
            clip(st([(76, -40), apex, (604, -40)])),
            st([(xl, 240), (xbar_r, 240)]),
        ])

        # B
        r1 = (top - 400) / 2.0
        c1 = (top + 400) / 2.0
        r2 = (400 - bot) / 2.0
        c2 = (400 + bot) / 2.0
        self.add("B", 610, [
            st([(x1, 0), (x1, CAP)]),
            st([(x1, top), (310, top)] + arc(310, c1, r1, r1, 90, -90)[1:]),
            st([(x1, 400), (350, 400)]),
            st([(350, 400)] + arc(350, c2, r2, r2, 90, -90)[1:] + [(x1, bot)]),
        ])

        # C
        rC = 348 - h
        self.add("C", 640, [st(arc(380, 340, rC, rC, 50, 310))])

        # D
        self.add("D", 680, [
            st([(x1, 0), (x1, CAP)]),
            st([(x1, top), (300, top)] + arc(300, 340, 316, 316, 90, -90)[1:] + [(x1, bot)]),
        ])

        # E
        self.add("E", 600, [
            st([(540, top), (x1, top), (x1, bot), (540, bot)]),
            st([(x1, 340), (490, 340)]),
        ])

        # F
        self.add("F", 580, [
            st([(520, top), (x1, top), (x1, 0)]),
            st([(x1, 350), (470, 350)]),
        ])

        # G
        rG = 348 - h
        self.add("G", 760, [st(arc(380, 340, rG, rG, 45, 360) + [(560, 340)])])

        # H
        self.add("H", 680, [
            st([(x1, 0), (x1, CAP)]),
            st([(xr, 0), (xr, CAP)]),
            st([(x1, 340), (xr, 340)]),
        ])

        # I
        self.add("I", 160, [st([(80, 0), (80, CAP)])])

        # J
        rJ = 120.0
        cyJ = rJ + h
        self.add("J", 460, [
            st([(360, CAP), (360, cyJ)] + arc(240, cyJ, rJ, rJ, 0, -180)[1:]),
        ])

        # K
        y_arm = 330
        arm = [(x1, y_arm), (570, CAP + 40)]
        t = (270 - x1) / (570 - x1)
        yj = y_arm + (CAP + 40 - y_arm) * t
        self.add("K", 660, [
            st([(x1, 0), (x1, CAP)]),
            clip(st(arm)),
            clip(st([(270, yj), (600, -40)])),
        ])

        # L
        self.add("L", 580, [st([(x1, CAP), (x1, bot), (530, bot)])])

        # M
        self.add("M", 880, [
            clip(st([(x1, 0), (x1, CAP), (440, 170), (880 - SB - h, CAP), (880 - SB - h, 0)]))
        ])

        # N
        self.add("N", 740, [
            clip(st([(x1, 0), (x1, CAP), (740 - SB - h, 0), (740 - SB - h, CAP)]))
        ])

        # O
        self.add("O", 760, [ellipse_ring(380, 340, 348, 348, W, quad_segs=24)])

        # P / R shared bowl
        rp = (top - 376) / 2.0
        cyp = (top + 376) / 2.0
        bowl_p = [(x1, top), (300, top)] + arc(300, cyp, rp, rp, 90, -90)[1:] + [(300, 376), (x1, 376)]
        self.add("P", 520, [
            st([(x1, 0), (x1, CAP)]),
            st(bowl_p),
        ])

        # Q
        self.add("Q", 760, [
            ellipse_ring(380, 340, 348, 348, W, quad_segs=24),
            st([(525, 140), (700, -45)], cap="round"),
        ])

        # R
        self.add("R", 640, [
            st([(x1, 0), (x1, CAP)]),
            st(bowl_p),
            clip(st([(330, 376), (590, -40)])),
        ])

        # S
        rx_s = 250 - h
        ry_s = (344 - h) / 2.0
        cy_s1 = 340 + ry_s
        cy_s2 = 340 - ry_s
        self.add("S", 620, [
            st(arc(330, cy_s1, rx_s, ry_s, 50, 270) + arc(330, cy_s2, rx_s, ry_s, 90, -160)[1:])
        ])

        # T
        self.add("T", 640, [
            st([(48, top), (592, top)]),
            st([(320, 0), (320, top)]),
        ])

        # U
        rU = 350 - SB - h
        self.add("U", 700, [
            st([(x1, CAP), (x1, 310)] + arc(350, 310, rU, rU, 180, 360)[1:] + [(700 - SB - h, CAP)])
        ])

        # V
        self.add("V", 680, [clip(st([(76, CAP + 40), (340, h), (604, CAP + 40)]))])

        # W
        self.add("W", 980, [
            clip(st([(76, CAP + 40), (270, h), (490, CAP - h), (710, h), (904, CAP + 40)]))
        ])

        # X
        self.add("X", 680, [
            clip(st([(76, CAP + 40), (604, -40)])),
            clip(st([(604, CAP + 40), (76, -40)])),
        ])

        # Y
        self.add("Y", 660, [
            clip(st([(70, CAP + 40), (330, 340), (590, CAP + 40)])),
            st([(330, 340), (330, 0)]),
        ])

        # Z  (round joins on two corners, flat terminals on the other two)
        self.add("Z", 640, [
            st([(40, top), (600 - h, top), (40 + h, bot), (600, bot)])
        ])

        # -------------------------------------------------------------- digits
        # 0
        self.add("0", 600, [ellipse_ring(300, 340, 276, 348, W, quad_segs=24)])
        # 1
        self.add("1", 600, [
            st([(355, 0), (355, CAP)]),
            st([(355, top), (240, 566)]),
        ])
        # 2
        self.add("2", 600, [
            st(arc(300, 506, 160, 160, 160, -25) + [(105, bot), (530, bot)])
        ])
        # 3
        self.add("3", 600, [
            st(arc(300, 512, 152, 152, 160, -80)),
            st(arc(300, 188, 166, 166, 80, -160)),
        ])
        # 4
        self.add("4", 600, [
            st([(430, 0), (430, CAP)]),
            st([(430, top), (120, 230), (550, 230)]),
        ])
        # 5
        self.add("5", 600, [
            st([(150, top), (500, top)]),
            st([(150, top), (150, 380), (300, 380)] + arc(300, 200, 180, 180, 90, -140)[1:]),
        ])
        # 6
        r6 = 204 - h
        self.add("6", 600, [
            st(arc(300, 484, r6, r6, 35, 180) + [(300 - r6, 196)]),
            ellipse_ring(300, 196, 204, 204, W, quad_segs=24),
        ])
        # 7
        self.add("7", 600, [
            clip(st([(100, top), (530 - h, top), (250, -30)]))
        ])
        # 8
        self.add("8", 600, [
            ellipse_ring(300, 504, 169, 184, W, quad_segs=24),
            ellipse_ring(300, 176, 184, 184, W, quad_segs=24),
        ])
        # 9
        r9 = 204 - h
        self.add("9", 600, [
            ellipse_ring(300, 484, 204, 204, W, quad_segs=24),
            st([(300 + r9, 484), (300 + r9, 196)] + arc(300, 196, r9, r9, 0, -145)[1:]),
        ])

        # ------------------------------------------------------------- lowercase
        # a
        self.add("a", 560, [
            ellipse_ring(280, 240, 240, 240, W, quad_segs=24),
            st([(480, 0), (480, XH)]),
        ])
        # b
        self.add("b", 580, [
            st([(x1, 0), (x1, ASC)]),
            ellipse_ring(300, 240, 240, 240, W, quad_segs=24),
        ])
        # c
        rc = 240 - h
        self.add("c", 500, [st(arc(290, 240, rc, rc, 50, 310))])
        # d
        self.add("d", 580, [
            st([(580 - SB - h, 0), (580 - SB - h, ASC)]),
            ellipse_ring(280, 240, 240, 240, W, quad_segs=24),
        ])
        # e
        re = 240 - h
        self.add("e", 560, [
            st(arc(290, 240, re, re, 40, 315)),
            st([(290 - re, 240), (290 + re, 240)]),
        ])
        # f
        self.add("f", 460, [
            st([(120, 0), (120, 600)] + arc(260, 600, 140, 140, 180, 0)[1:]),
            st([(64, xtop), (340, xtop)]),
        ])
        # g
        self.add("g", 560, [
            ellipse_ring(280, 240, 240, 240, W, quad_segs=24),
            st([(480, XH), (480, -36)] + arc(340, -36, 140, 140, 0, -180)[1:]),
        ])
        # h
        rh = (490 - x1) / 2.0
        cyn = xtop - rh
        self.add("h", 560, [
            st([(x1, 0), (x1, ASC)]),
            st([(490, 0), (490, cyn)] + arc((x1 + 490) / 2.0, cyn, rh, rh, 0, 180)[1:]),
        ])
        # i
        self.add("i", 160, [
            st([(80, 0), (80, XH)]),
            dot(80, 610, 30),
        ])
        # j
        self.add("j", 290, [
            st([(230, XH), (230, -80)] + arc(140, -80, 90, 90, 0, -180)[1:]),
            dot(230, 610, 30),
        ])
        # k
        arm = [(x1, 210), (480, XH + 40)]
        t = (200 - x1) / (480 - x1)
        yj = 210 + (XH + 40 - 210) * t
        self.add("k", 540, [
            st([(x1, 0), (x1, ASC)]),
            clip(st(arm), 0, XH),
            clip(st([(200, yj), (500, -40)]), 0, XH),
        ])
        # l
        self.add("l", 160, [st([(80, 0), (80, ASC)])])
        # m
        rm1 = (346 - x1) / 2.0
        rm2 = (628 - 346) / 2.0
        self.add("m", 700, [
            st([(x1, 0), (x1, xtop)]),
            st([(346, 0), (346, xtop - rm1)] + arc((x1 + 346) / 2.0, xtop - rm1, rm1, rm1, 0, 180)[1:]),
            st([(628, 0), (628, xtop - rm2)] + arc((346 + 628) / 2.0, xtop - rm2, rm2, rm2, 0, 180)[1:]),
        ])
        # n
        rn = (490 - x1) / 2.0
        cyn = xtop - rn
        self.add("n", 560, [
            st([(x1, 0), (x1, xtop)]),
            st([(490, 0), (490, cyn)] + arc((x1 + 490) / 2.0, cyn, rn, rn, 0, 180)[1:]),
        ])
        # o
        self.add("o", 580, [ellipse_ring(290, 240, 240, 240, W, quad_segs=24)])
        # p
        self.add("p", 580, [
            st([(x1, DESC), (x1, XH)]),
            ellipse_ring(300, 240, 240, 240, W, quad_segs=24),
        ])
        # q
        self.add("q", 580, [
            st([(580 - SB - h, DESC), (580 - SB - h, XH)]),
            ellipse_ring(280, 240, 240, 240, W, quad_segs=24),
        ])
        # r
        self.add("r", 360, [
            st([(x1, 0), (x1, xtop)]),
            st(arc(300, xtop - 226, 226, 226, 180, 90)),
        ])
        # s
        rsx = 150.0
        rsy = (240 - h) / 2.0
        self.add("s", 490, [
            st(arc(270, 240 + rsy, rsx, rsy, 50, 270) + arc(270, 240 - rsy, rsx, rsy, 90, -160)[1:])
        ])
        # t
        cy_t = h + 80.0
        self.add("t", 350, [
            st([(120, 620), (120, cy_t)] + arc(200, cy_t, 80, 80, 180, 360)[1:]),
            st([(48, xtop), (320, xtop)]),
        ])
        # u
        ru = (490 - x1) / 2.0
        cyu = h + ru
        self.add("u", 560, [
            st([(x1, XH), (x1, cyu)] + arc((x1 + 490) / 2.0, cyu, ru, ru, 180, 360)[1:] + [(490, XH)])
        ])
        # v
        self.add("v", 520, [clip(st([(70, XH + 40), (260, h), (450, XH + 40)]), 0, XH)])
        # w
        self.add("w", 820, [
            clip(st([(70, XH + 40), (200, h), (380, XH - h), (560, h), (750, XH + 40)]), 0, XH)
        ])
        # x
        self.add("x", 520, [
            clip(st([(70, XH + 40), (450, -40)]), 0, XH),
            clip(st([(450, XH + 40), (70, -40)]), 0, XH),
        ])
        # y
        self.add("y", 540, [
            clip(st([(70, XH + 40), (290, 40)]), 0, XH),
            clip(st([(470, XH + 40), (290, 40)]), 0, XH),
            st([(290, 40), (210, -180)], cap="round"),
        ])
        # z
        self.add("z", 520, [
            st([(40, xtop), (480 - h, xtop), (40 + h, bot), (480, bot)])
        ])

        # ------------------------------------------------------------ punctuation
        self.add(" ", 260, [])
        # period / comma / colon / semicolon
        self.add(".", 180, [dot(90, dot_r, dot_r)])
        self.add(",", 190, [
            dot(90, 68, dot_r),
            st([(92, 60), (64, -84)], cap="round", width=0.72 * W),
        ])
        self.add(":", 180, [dot(90, dot_r, dot_r), dot(90, 340, dot_r)])
        self.add(";", 190, [
            dot(90, 340, dot_r),
            dot(90, 68, dot_r),
            st([(92, 60), (64, -84)], cap="round", width=0.72 * W),
        ])
        self.add("!", 200, [
            st([(100, 225), (100, 664)], cap="round", width=0.92 * W),
            dot(100, dot_r, dot_r),
        ])
        self.add("?", 600, [
            st(arc(300, 520, 136, 136, 160, -10) +
               bezier_pts((433.9, 496.4), (433.9, 436), (390, 404), (300, 404), n=28)[1:] +
               [(300, 210)]),
            dot(300, dot_r, dot_r),
        ])
        # quotes
        qw = 0.92 * W
        self.add("'", 180, [st([(90, 660), (90, 584)], cap="round", width=qw)])
        self.add('"', 250, [
            st([(80, 660), (80, 584)], cap="round", width=qw),
            st([(170, 660), (170, 584)], cap="round", width=qw),
        ])
        self.add("\u2018", 180, [st([(100, 660), (100, 584)], cap="round", width=qw)])
        self.add("\u2019", 180, [st([(80, 660), (80, 584)], cap="round", width=qw)])
        self.add("\u201c", 250, [
            st([(90, 660), (90, 584)], cap="round", width=qw),
            st([(175, 660), (175, 584)], cap="round", width=qw),
        ])
        self.add("\u201d", 250, [
            st([(75, 660), (75, 584)], cap="round", width=qw),
            st([(160, 660), (160, 584)], cap="round", width=qw),
        ])
        # dashes & underscore
        self.add("-", 360, [st([(60, 330), (300, 330)])])
        self.add("\u2013", 500, [st([(50, 330), (450, 330)])])
        self.add("\u2014", 1000, [st([(40, 330), (960, 330)])])
        self.add("_", 560, [st([(40, -100), (520, -100)], width=0.86 * W)])
        # slashes
        self.add("/", 560, [st([(80, -50), (480, 730)])])
        self.add("\\", 560, [st([(80, 730), (480, -50)])])
        # parens
        self.add("(", 280, [st(arc(400, 340, 320, 320, 120, 240))])
        self.add(")", 280, [st(arc(-120, 340, 320, 320, 60, -60))])
        # brackets
        self.add("[", 220, [st([(160, top), (x1, top), (x1, bot), (160, bot)])])
        self.add("]", 220, [st([(60, top), (220 - SB - h, top), (220 - SB - h, bot), (60, bot)])])
        # math / punctuation
        self.add("<", 560, [st([(430, 560), (130, 320), (430, 80)])])
        self.add(">", 560, [st([(130, 560), (430, 320), (130, 80)])])
        self.add("+", 600, [
            st([(80, 300), (520, 300)]),
            st([(300, 60), (300, 540)]),
        ])
        self.add("=", 600, [
            st([(80, 240), (520, 240)]),
            st([(80, 400), (520, 400)]),
        ])
        self.add("*", 600, [
            st([(300 + 130 * math.cos(math.radians(a)), 540 + 130 * math.sin(math.radians(a))),
                (300, 540)], cap="round", width=0.72 * W)
            for a in (90, 30, 150, 270, 210, 330)
        ])
        self.add("#", 600, [
            st([(250, 60), (210, 600)], width=0.8 * W),
            st([(390, 60), (350, 600)], width=0.8 * W),
            st([(140, 230), (470, 230)], width=0.8 * W),
            st([(130, 450), (460, 450)], width=0.8 * W),
        ])
        self.add("%", 600, [
            ring(150, 560, 48, 0.62 * W, quad_segs=20),
            ring(450, 130, 48, 0.62 * W, quad_segs=20),
            st([(490, 660), (110, 20)], width=0.7 * W),
        ])
        self.add("\u00a5", 600, [
            clip(st([(100, CAP + 40), (300, 380)])),
            clip(st([(500, CAP + 40), (300, 380)])),
            st([(300, 380), (300, 0)]),
            st([(120, 300), (480, 300)]),
            st([(120, 180), (480, 180)]),
        ])
        self.add("~", 600, [
            st([(x, 330 + 58 * math.sin((x - 80) / 440.0 * 2 * math.pi)) for x in range(80, 521, 8)],
               cap="round", width=0.9 * W)
        ])
        self.add("^", 600, [st([(130, 500), (300, 640), (470, 500)])])
        self.add("|", 200, [st([(100, -40), (100, 720)], width=0.9 * W)])
        self.add("\u00b7", 220, [dot(110, 340, dot_r)])
        self.add("\u2022", 260, [dot(120, 340, 0.95 * W)])
        self.add("\u2026", 520, [dot(100, dot_r, dot_r), dot(260, dot_r, dot_r), dot(420, dot_r, dot_r)])


def build_latin(W: float = 44.0) -> Dict[str, Tuple[int, object]]:
    return Design(W).glyphs


if __name__ == "__main__":
    d = build_latin(44)
    for ch, (adv, g) in d.items():
        if g.is_empty:
            print("%-3r adv=%4d  (empty)" % (ch, adv))
            continue
        b = g.bounds
        print("%-3r adv=%4d  bounds=(%.0f, %.0f, %.0f, %.0f)" % (ch, adv, b[0], b[1], b[2], b[3]))
