# -*- coding: utf-8 -*-
"""Run the specimen in headless Edge, capture the live JS verification.

Usage:
    python browser_check.py            # standalone.html (file://, fonts embedded)
    python browser_check.py --http     # index.html via local http.server (port 8781)

The specimen page writes window.__VERIFY__ = {...} and fills #verify-json +
#live-log.  We dump the DOM, parse it, and store docs/browser_verify_*.json.
"""
from __future__ import annotations

import html
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.dirname(HERE)
DOCS = os.path.join(LAB, "docs")
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
FILE_URL = "file:///D:/DSH%E8%A7%86%E9%A2%91/font-lab/specimen/standalone.html"
HTTP_URL = "http://127.0.0.1:8781/specimen/index.html"


def dump_dom(url, window="1440,6600", budget=9000):
    args = [EDGE, "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--force-device-scale-factor=1", "--window-size=" + window,
            "--virtual-time-budget=%d" % budget, "--dump-dom", url]
    p = subprocess.run(args, capture_output=True, timeout=120)
    dom = p.stdout.decode("utf-8", errors="replace")
    return p.returncode, dom, p.stderr.decode("utf-8", errors="replace")


def extract(dom):
    out = {}
    m = re.search(r'<html[^>]*data-verify="([^"]+)"', dom)
    out["data_verify_attr"] = m.group(1) if m else None
    m = re.search(r'<pre id="verify-json"[^>]*>(.*?)</pre>', dom, re.S)
    if m:
        txt = html.unescape(m.group(1)).strip()
        try:
            out["verify"] = json.loads(txt)
        except Exception as e:
            out["verify_parse_error"] = str(e)
            out["verify_raw"] = txt[:2000]
    m = re.search(r'<pre class="log" id="live-log">(.*?)</pre>', dom, re.S)
    out["live_log"] = html.unescape(m.group(1)).strip() if m else None
    return out


def main():
    use_http = "--http" in sys.argv
    url = HTTP_URL if use_http else FILE_URL
    name = "browser_verify_http.json" if use_http else "browser_verify_standalone.json"
    rc, dom, err = dump_dom(url)
    res = extract(dom)
    res["url"] = url
    res["edge_returncode"] = rc
    os.makedirs(DOCS, exist_ok=True)
    with open(os.path.join(DOCS, name), "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=2)
    print("URL:", url)
    print("data-verify:", res.get("data_verify_attr"))
    print("live log:")
    print(res.get("live_log") or "(missing)")
    v = res.get("verify") or {}
    ok = (res.get("data_verify_attr") == "ok" and v.get("allOk") is True and v.get("error") is None)
    print("RESULT:", "ALL OK" if ok else "CHECK FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
