# -*- coding: utf-8 -*-
"""Supplementary Windows GDI check: enumerate the font families GDI sees
after a process-private AddFontResourceExW(FR_PRIVATE) load.

Windows registers a CJK-capable family twice: "Family" and "@Family" (the
latter is the vertical-writing alias).  This explains why AddFontResourceExW
returns 2 for each of our fonts.  No registry / system changes are made.
"""
from __future__ import annotations

import ctypes
import os
import sys
from ctypes import wintypes

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.dirname(HERE)
FONTS = os.path.join(LAB, "fonts")


class LOGFONTW(ctypes.Structure):
    _fields_ = [("lfHeight", wintypes.LONG), ("lfWidth", wintypes.LONG),
                ("lfEscapement", wintypes.LONG), ("lfOrientation", wintypes.LONG),
                ("lfWeight", wintypes.LONG), ("lfItalic", wintypes.BYTE),
                ("lfUnderline", wintypes.BYTE), ("lfStrikeOut", wintypes.BYTE),
                ("lfCharSet", wintypes.BYTE), ("lfOutPrecision", wintypes.BYTE),
                ("lfClipPrecision", wintypes.BYTE), ("lfQuality", wintypes.BYTE),
                ("lfPitchAndFamily", wintypes.BYTE),
                ("lfFaceName", wintypes.WCHAR * 32)]


gdi32 = ctypes.WinDLL("gdi32", use_last_error=True)
gdi32.AddFontResourceExW.argtypes = [ctypes.c_wchar_p, ctypes.c_uint, ctypes.c_void_p]
gdi32.AddFontResourceExW.restype = ctypes.c_int
gdi32.RemoveFontResourceExW.argtypes = [ctypes.c_wchar_p, ctypes.c_uint, ctypes.c_void_p]
gdi32.RemoveFontResourceExW.restype = ctypes.c_int
gdi32.CreateCompatibleDC.argtypes = [wintypes.HDC]
gdi32.CreateCompatibleDC.restype = wintypes.HDC
gdi32.DeleteDC.argtypes = [wintypes.HDC]
PROC = ctypes.WINFUNCTYPE(ctypes.c_int, ctypes.POINTER(LOGFONTW), ctypes.c_void_p,
                          wintypes.DWORD, wintypes.LPARAM)
gdi32.EnumFontFamiliesExW.argtypes = [wintypes.HDC, ctypes.POINTER(LOGFONTW), PROC,
                                      wintypes.LPARAM, wintypes.DWORD]
gdi32.EnumFontFamiliesExW.restype = ctypes.c_int


def families():
    hdc = gdi32.CreateCompatibleDC(None)
    lf = LOGFONTW()
    lf.lfCharSet = 1  # DEFAULT_CHARSET
    names = []

    def cb(plf, ptm, ftype, lp):
        names.append(plf.contents.lfFaceName)
        return 1

    gdi32.EnumFontFamiliesExW(hdc, ctypes.byref(lf), PROC(cb), 0, 0)
    gdi32.DeleteDC(hdc)
    return names


def main():
    print("=" * 76)
    print("GDI FAMILY ENUMERATION (FR_PRIVATE, process-local)")
    print("=" * 76)
    for fname in ("XiaomianDisplay-Regular.ttf", "XiaomianDisplay-Color.ttf",
                  "KeleDisplay-Regular.ttf"):
        path = os.path.join(FONTS, fname)
        before = set(families())
        n = gdi32.AddFontResourceExW(path, 0x10, None)
        new = sorted(set(families()) - before)
        gdi32.RemoveFontResourceExW(path, 0x10, None)
        still = sorted(set(families()) & set(new))
        print("%-32s AddFontResourceExW→%d | new GDI families: %s" % (fname, n, new))
        print("%-32s after RemoveFontResourceExW still visible: %s" % ("", still))
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
