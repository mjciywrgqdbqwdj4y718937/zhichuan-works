# -*- coding: utf-8 -*-
"""Headless-Edge screenshot + trim for the specimen, plus hero/Kele crops."""
from __future__ import annotations

import os
import subprocess

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.dirname(HERE)
SPEC = os.path.join(LAB, "specimen")
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
FILE_URL = "file:///D:/DSH%E8%A7%86%E9%A2%91/font-lab/specimen/standalone.html"


def main():
    raw = os.path.join(SPEC, "_full.png")
    args = [EDGE, "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--force-device-scale-factor=1", "--window-size=1440,6700",
            "--virtual-time-budget=9000", "--screenshot=" + raw, FILE_URL]
    p = subprocess.run(args, capture_output=True, timeout=120)
    print("edge exit", p.returncode)
    im = Image.open(raw).convert("RGB")
    a = np.array(im)
    bg = np.array([0x12, 0x10, 0x0E])
    mask = np.any(np.abs(a.astype(int) - bg) > 6, axis=2)
    rows = np.where(mask.any(axis=1))[0]
    last = int(rows.max()) + 1 if len(rows) else im.height
    full = im.crop((0, 0, im.width, min(im.height, last + 1)))
    full.save(os.path.join(SPEC, "xiaomian-specimen.png"))
    print("full trimmed:", full.size)

    # hero crop (masthead + hero + stats + the start of section 01)
    hero = full.crop((0, 0, full.width, min(full.height, 840)))
    hero.save(os.path.join(SPEC, "xiaomian-hero.png"))
    # Kele red block: locate the red rows by scanning for the vermilion background
    red = np.array([0xD8, 0x32, 0x2A])
    rmask = np.all(np.abs(a.astype(int) - red) < 10, axis=2)
    rrows = np.where(rmask.sum(axis=1) > full.width * 0.6)[0]
    rrows = rrows[rrows < full.height]
    if len(rrows):
        y0, y1 = int(rrows.min()), int(rrows.max()) + 1
        pad = 28
        y0, y1 = max(0, y0 - pad), min(full.height, y1 + pad)
        kele = full.crop((0, y0, full.width, y1))
        kele.save(os.path.join(SPEC, "kele-block.png"))
        print("kele block rows:", y0, y1, "->", kele.size)
    print("written: xiaomian-specimen.png, xiaomian-hero.png, kele-block.png")


if __name__ == "__main__":
    main()
