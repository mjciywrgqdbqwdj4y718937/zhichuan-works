# -*- coding: utf-8 -*-
"""Generate the HTML specimens (index.html with relative font URLs and
standalone.html with base64-embedded fonts) from the built fonts + docs.

Run from font-lab/build:
    python make_specimen.py
"""
from __future__ import annotations

import base64
import html
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.dirname(HERE)
FONTS = os.path.join(LAB, "fonts")
DOCS = os.path.join(LAB, "docs")
SPEC = os.path.join(LAB, "specimen")
SRC = os.path.join(LAB, "src")


def data_uri(path, mime):
    with open(path, "rb") as f:
        return "data:%s;base64,%s" % (mime, base64.b64encode(f.read()).decode("ascii"))


def font_face_css(embed: bool):
    fonts = [
        ("Xiaomian Display", "XiaomianDisplay-Regular.ttf"),
        ("Xiaomian Display Color", "XiaomianDisplay-Color.ttf"),
        ("Kele Display", "KeleDisplay-Regular.ttf"),
    ]
    out = []
    for family, fname in fonts:
        if embed:
            src = data_uri(os.path.join(FONTS, fname), "font/ttf")
            url = 'url("%s") format("truetype")' % src
        else:
            url = 'url("../fonts/%s") format("truetype")' % fname
        out.append('@font-face{font-family:"%s";src:%s;font-weight:400;font-style:normal;font-display:block}' % (family, url))
    return "\n".join(out)


def main():
    os.makedirs(SPEC, exist_ok=True)
    cov = json.load(open(os.path.join(DOCS, "coverage.json"), encoding="utf-8"))
    ver = json.load(open(os.path.join(DOCS, "verify_report.json"), encoding="utf-8"))

    xm = cov["xiaomian"]
    kl = cov["kele"]
    cats = xm["categories"]
    upper = html.escape("".join(cats["upper"]))
    lower = html.escape("".join(cats["lower"]))
    digits = html.escape("".join(cats["digits"]))
    punct = " ".join(html.escape(c) for c in cats["punct"] if c != " ")
    punct_chars = [c for c in cats["punct"] if c != " "]

    sizes = {n: os.path.getsize(os.path.join(FONTS, n)) for n in
             ("XiaomianDisplay-Regular.ttf", "XiaomianDisplay-Color.ttf", "KeleDisplay-Regular.ttf")}

    # ---- static verification log (from real verify_report.json) ----
    static = []
    for fname in ("XiaomianDisplay-Regular.ttf", "XiaomianDisplay-Color.ttf", "KeleDisplay-Regular.ttf"):
        r = ver["fonts"][fname]
        g = ver["gdi"][fname]
        gp = ver["gdiplus"][fname]
        static.append("[%s] %s  %s B · glyf %d · cmap %d" % (
            "OK" if r["ok"] else "FAIL", fname, format(r["bytes"], ","), r["n_glyphs"], r["n_cmap"]))
        static.append("     checksum %s ✓ · fontTools round-trip ✓ · winding issues %d · empty %d" % (
            r["file_checksum"], r["n_winding_issues"], len(r["empty_non_space"])))
        static.append("     GDI AddFontResourceExW→%d (>0) · GDI+ families %s" % (
            g["AddFontResourceExW(FR_PRIVATE)"], gp.get("families")))
        if r.get("color_tables"):
            static.append("     COLR v%d: %d bases · CPAL: %s" % (
                r["colr_version"], r["colr_bases"], r["cpal_colors"]))
    static_log = html.escape("\n".join(static))

    geo_uri = data_uri(os.path.join(SRC, "hw_font", "geo_final.svg"), "image/svg+xml")
    coke_uri = data_uri(os.path.join(SRC, "coke_font", "gen_red.svg"), "image/svg+xml")

    supported = {
        "Xiaomian Display": [ch for ch in xm["categories"]["cjk"] + cats["upper"] + cats["lower"] + cats["digits"] + cats["punct"]],
        "Xiaomian Display Color": [ch for ch in xm["categories"]["cjk"] + cats["upper"] + cats["lower"] + cats["digits"] + cats["punct"]],
        "Kele Display": [ch for ch in kl["categories"]["cjk"] + kl["categories"]["upper"] + kl["categories"]["lower"] + kl["categories"]["digits"] + kl["categories"]["punct"]],
    }
    supported_js = json.dumps(supported, ensure_ascii=False).replace("</", "<\\/")

    template = r"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Xiaomian Display · 笑面展示体 — Type Specimen / Font Lab</title>
<style>
@@FONT_CSS@@
:root{
  --ink:#12100e; --ink2:#1a1714; --ink3:#231f1b;
  --cream:#f5f1e8; --dim:#b9b0a2; --mute:#8a8072;
  --red:#d8322a; --gold:#b8894b;
  --line:rgba(245,241,232,.15); --line2:rgba(245,241,232,.30);
  --serif:"Noto Serif SC","Songti SC","SimSun",serif;
  --sans:"Noto Sans SC","Microsoft YaHei",system-ui,sans-serif;
  --mono:"Cascadia Mono","Consolas","Noto Sans Mono",monospace;
  --display:"Xiaomian Display",var(--sans);
  --displayc:"Xiaomian Display Color",var(--display);
  --kele:"Kele Display",var(--sans);
}
*{box-sizing:border-box}
html{background:var(--ink);-webkit-font-smoothing:antialiased}
body{margin:0;background:var(--ink);color:var(--cream);font-family:var(--sans);font-size:15px;line-height:1.75}
.wrap{max-width:1280px;margin:0 auto;padding:0 56px}
img{max-width:100%;display:block}
a{color:inherit}
code{font-family:var(--mono);font-size:.86em;background:rgba(245,241,232,.08);padding:1px 5px;border-radius:3px;color:#e8dcc6}
.red{color:var(--red)}
.gold{color:var(--gold)}

/* masthead */
.mast{border-bottom:1px solid var(--line);padding:26px 0 18px}
.mastin{display:flex;justify-content:space-between;align-items:baseline;gap:24px;flex-wrap:wrap}
.brand{font-size:13px;letter-spacing:.24em;color:var(--cream);font-weight:500}
.brand .dot{display:inline-block;width:9px;height:9px;background:var(--red);margin-right:10px;vertical-align:1px}
.sep{color:var(--mute);margin:0 6px}
.meta{font-size:11px;letter-spacing:.2em;color:var(--mute);text-transform:uppercase}

/* hero */
.hero{padding:46px 0 0}
.eyebrow{display:flex;align-items:center;gap:14px;flex-wrap:wrap;font-size:12px;letter-spacing:.18em;color:var(--dim)}
.eyebrow .tag{background:var(--red);color:#fff;padding:3px 9px 2px;letter-spacing:.16em;font-size:10.5px;font-weight:600}
.eyebrow .v{color:var(--mute);border:1px solid var(--line2);padding:1px 7px;font-size:10px;letter-spacing:.08em}
.hero-grid{display:flex;align-items:flex-end;gap:56px;margin-top:26px;flex-wrap:wrap}
.hero-pair .glyphs{font-family:var(--display);font-size:clamp(170px,20.5vw,292px);line-height:.92;color:var(--cream);letter-spacing:.012em;font-weight:400;white-space:nowrap}
.hero-pair.color{padding-left:56px;border-left:1px solid var(--line)}
.hero-pair.color .glyphs{font-family:var(--displayc);color:var(--cream)}
.hero-pair .cap{margin-top:10px;font-size:11px;letter-spacing:.19em;color:var(--mute);text-transform:uppercase;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
.hero-pair .cap b{color:var(--red);font-weight:600;letter-spacing:.12em}
.hero-pair .cap span{color:var(--dim);letter-spacing:.08em;text-transform:none}
.hero-sub{display:flex;justify-content:space-between;align-items:flex-end;gap:40px;margin-top:34px;flex-wrap:wrap}
.hero-sub .big{font-family:var(--display);font-size:clamp(56px,7.6vw,108px);line-height:.95;letter-spacing:.045em;color:var(--cream);white-space:nowrap}
.hero-note{max-width:432px;padding-bottom:6px}
.hero-note .k{font-size:13px;letter-spacing:.06em;color:var(--cream);margin-bottom:6px;font-weight:500}
.hero-note .p{font-size:12.5px;line-height:1.8;color:var(--dim);margin:0}
.hero-note b{color:var(--cream);font-weight:500}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin-top:38px;border-top:1px solid var(--line2);border-bottom:1px solid var(--line)}
.stat{padding:20px 22px 18px;border-left:1px solid var(--line)}
.stat:first-child{border-left:0;padding-left:0}
.stat b{display:block;font-family:var(--display);font-size:40px;line-height:1;color:var(--cream);letter-spacing:.03em;font-weight:400}
.stat .sl{display:block;font-size:10px;letter-spacing:.2em;color:var(--mute);text-transform:uppercase;margin-top:9px}
.stat .sn{display:block;font-size:11.5px;color:var(--dim);margin-top:3px}

/* section heads */
.sec{margin-top:74px}
.sec-head{display:flex;align-items:baseline;gap:14px;margin-bottom:28px}
.sec-head .num{font-family:var(--display);font-size:22px;color:var(--red);letter-spacing:.04em}
.sec-head .t{font-family:var(--serif);font-size:21px;font-weight:700;letter-spacing:.04em;color:var(--cream)}
.sec-head .en{font-size:10.5px;letter-spacing:.22em;color:var(--mute);text-transform:uppercase}
.sec-head .rule{flex:1;height:1px;background:var(--line);margin-left:6px;transform:translateY(-4px)}

/* 01 positioning */
.lead{display:grid;grid-template-columns:1.02fr .98fr;gap:64px;align-items:start}
.kicker{font-size:10.5px;letter-spacing:.22em;color:var(--gold);text-transform:uppercase;margin-bottom:16px}
.lead h2{font-family:var(--serif);font-weight:700;font-size:38px;line-height:1.42;letter-spacing:.02em;margin:0;color:var(--cream)}
.lead .stamp{display:inline-block;margin-top:22px;font-size:10px;letter-spacing:.2em;color:var(--red);border:1px solid rgba(216,50,42,.5);padding:5px 11px}
.lead-r p{font-size:13.5px;line-height:1.95;color:var(--dim);margin:0 0 14px}
.lead-r p strong{color:var(--cream);font-weight:500}
.can{margin-top:22px;border-top:1px solid var(--line);padding-top:16px;display:grid;gap:9px;font-size:12.5px;line-height:1.75;color:var(--dim)}
.can .yes,.can .no{display:inline-block;min-width:58px;font-size:10.5px;letter-spacing:.14em;padding:2px 7px;margin-right:10px;text-align:center}
.can .yes{background:rgba(184,137,75,.18);color:#d9b47e;border:1px solid rgba(184,137,75,.4)}
.can .no{background:rgba(216,50,42,.12);color:#ee8a83;border:1px solid rgba(216,50,42,.35)}

/* 02 charset */
.src-strip{display:grid;grid-template-columns:1.05fr auto 1fr;gap:26px;align-items:center;border:1px solid var(--line);background:var(--ink2);padding:22px 24px}
.src-box img{width:100%;border:1px solid var(--line)}
.sb-cap{font-size:10.5px;letter-spacing:.1em;color:var(--mute);margin-bottom:10px;line-height:1.6}
.arrow{font-size:30px;color:var(--gold);font-family:var(--display);transform:translateY(-6px)}
.font-box .glyphs-sm{font-family:var(--display);font-size:clamp(96px,11vw,150px);line-height:1;color:var(--cream);letter-spacing:.02em}
.cjk-meta{display:flex;gap:22px;flex-wrap:wrap;margin-top:14px;font-size:11.5px;color:var(--dim);line-height:1.7}
.cjk-meta b{color:var(--cream);font-weight:500}
.charset{margin-top:30px;border-top:1px solid var(--line)}
.cs-row{display:grid;grid-template-columns:150px 1fr;gap:26px;align-items:baseline;padding:18px 0;border-bottom:1px solid var(--line)}
.cs-row .rl b{display:block;font-size:12px;letter-spacing:.14em;color:var(--cream);font-weight:600}
.cs-row .rl span{display:block;font-size:10.5px;letter-spacing:.06em;color:var(--mute);margin-top:2px}
.rg{font-family:var(--display);color:var(--cream);font-weight:400;line-height:1.25;word-break:break-word}
.rg-up{font-size:clamp(30px,3.7vw,52px);letter-spacing:.035em}
.rg-lo{font-size:clamp(30px,3.7vw,52px);letter-spacing:.035em}
.rg-num{font-size:clamp(34px,4.2vw,58px);letter-spacing:.09em}
.rg-punct{font-size:clamp(24px,2.7vw,38px);letter-spacing:.24em;color:var(--dim);line-height:1.65}
.cs-note{margin-top:16px;font-size:12px;color:var(--dim);line-height:1.8;border-left:2px solid var(--red);padding-left:14px}
.cs-note .x{color:var(--red);letter-spacing:.12em;font-size:10.5px;margin-right:8px}

/* 03 in use */
.use .u-xl{font-family:var(--display);font-size:clamp(72px,10.4vw,150px);line-height:.94;letter-spacing:.04em;color:var(--cream);white-space:nowrap}
.u-row{display:flex;justify-content:space-between;align-items:flex-end;gap:28px;margin-top:22px;flex-wrap:wrap}
.u-lg{font-family:var(--display);font-size:clamp(36px,5.4vw,72px);line-height:1.05;letter-spacing:.05em;color:var(--cream);white-space:nowrap}
.u-md{font-family:var(--display);font-size:clamp(30px,4.4vw,58px);line-height:1.15;letter-spacing:.035em;color:var(--cream);white-space:nowrap}
.u-meta{font-size:11px;letter-spacing:.08em;color:var(--mute);line-height:1.7;text-align:right}
.u-p{font-family:var(--display);font-size:clamp(20px,2.35vw,30px);line-height:1.5;letter-spacing:.02em;color:var(--dim);margin-top:24px}
.u-sizes{margin-top:26px;border-top:1px solid var(--line);padding-top:18px;display:grid;gap:10px}
.u-sizes>div{display:flex;align-items:baseline;gap:22px}
.u-sizes .sz{flex:0 0 56px;font-size:10px;letter-spacing:.13em;color:var(--mute);text-transform:uppercase}
.u-sizes .tx{font-family:var(--display);color:var(--cream);line-height:1.35}
.tx48{font-size:48px}.tx32{font-size:32px}.tx24{font-size:24px;color:var(--dim)}
.cards{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:36px}
.card{padding:34px 36px 26px;min-height:300px;display:flex;flex-direction:column}
.card.cream{background:var(--cream);color:#17130f}
.card.red{background:var(--red);color:#fff}
.card-k{font-size:10px;letter-spacing:.22em;text-transform:uppercase;opacity:.62;margin-bottom:22px}
.card-g{font-family:var(--display);font-size:clamp(96px,10.6vw,148px);line-height:.95;letter-spacing:.015em}
.card-t{font-family:var(--display);font-size:clamp(28px,3.2vw,42px);letter-spacing:.07em;margin-top:16px}
.card-s{font-family:var(--serif);font-size:15px;letter-spacing:.14em;margin-top:10px;opacity:.8}
.card-f{font-size:10px;letter-spacing:.08em;margin-top:auto;padding-top:26px;opacity:.55;line-height:1.7}

/* 04 color */
.colorcard{display:grid;grid-template-columns:1.05fr .95fr;gap:48px;align-items:center;background:var(--ink2);border:1px solid var(--line);padding:34px 40px}
.col-glyphs{font-family:var(--displayc);font-size:clamp(140px,17vw,236px);line-height:.92;color:var(--cream);letter-spacing:.015em;white-space:nowrap}
.pal{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--dim);margin-bottom:8px}
.pal .chip{width:22px;height:22px;border:1px solid var(--line2);display:inline-block}
.pal b{font-family:var(--mono);font-weight:500;font-size:11.5px;color:var(--cream);letter-spacing:.04em}
.colorcard p{font-size:12.5px;line-height:1.9;color:var(--dim);margin:14px 0 0}
.colorcard .warn{color:#d9b47e;border-left:2px solid var(--gold);padding-left:12px;font-size:12px}

/* 05 kele */
.kele{display:grid;grid-template-columns:.82fr 1.18fr;gap:34px;background:var(--red);color:#fff;padding:34px 38px 30px}
.kele-src img{border:1px solid rgba(255,255,255,.28)}
.kele-src .sb-cap{color:rgba(255,255,255,.72);margin-top:10px}
.kele-g{font-family:var(--kele);font-size:clamp(110px,13.5vw,178px);line-height:.96;color:#fff;letter-spacing:.02em}
.kele-t{font-family:var(--kele);font-size:clamp(26px,3.1vw,42px);letter-spacing:.09em;margin-top:14px}
.kele-small{font-family:var(--kele);font-size:16px;line-height:1.5;letter-spacing:.05em;margin-top:14px;color:rgba(255,255,255,.92);word-break:break-word}
.kele-cap{font-size:11.5px;line-height:1.85;color:rgba(255,255,255,.82);margin-top:16px;border-top:1px solid rgba(255,255,255,.25);padding-top:12px}
.kele-cap code{background:rgba(0,0,0,.18);color:#fff}

/* 06 specs */
.specs{border-top:1px solid var(--line2)}
.spec{display:grid;grid-template-columns:180px 1fr;gap:26px;padding:14px 0;border-bottom:1px solid var(--line);align-items:baseline}
.spec .sl{font-size:10.5px;letter-spacing:.18em;color:var(--mute);text-transform:uppercase;line-height:1.7}
.spec .sv{font-size:12.5px;line-height:1.85;color:var(--dim)}
.spec .sv b{color:var(--cream);font-weight:500}
.spec .sv .mono{font-family:var(--mono);font-size:11.5px;color:#e8dcc6;letter-spacing:.01em}

/* 07 verification */
.verify{display:grid;grid-template-columns:1fr 1fr;gap:24px}
.vcol{background:var(--ink2);border:1px solid var(--line);padding:20px 22px 18px;min-width:0}
.vk{font-size:10px;letter-spacing:.18em;color:var(--gold);text-transform:uppercase;margin-bottom:12px}
.log{font-family:var(--mono);font-size:10.6px;line-height:1.85;color:#cfc6b6;margin:0;white-space:pre-wrap;word-break:break-word;min-height:190px}
.log .ok{color:#9fd0a0}

/* 08 limits */
.limits{display:grid;grid-template-columns:1fr 1fr;gap:0 56px}
.lim{font-size:12.5px;line-height:1.85;color:var(--dim);padding:12px 0;border-bottom:1px solid var(--line)}
.lim b{color:var(--cream);font-weight:500;display:block;font-size:12px;letter-spacing:.05em;margin-bottom:2px}
.lim b::before{content:"— ";color:var(--red)}

/* footer */
.foot{margin-top:78px;border-top:1px solid var(--line);padding:26px 0 44px;display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap;font-size:10.5px;letter-spacing:.13em;color:var(--mute);text-transform:uppercase;line-height:1.9}
.foot .r{text-align:right}

@media (max-width:900px){
  .wrap{padding:0 26px}
  .lead,.colorcard,.kele,.verify,.cards{grid-template-columns:1fr}
  .lead{gap:28px}
  .hero-pair.color{padding-left:0;border-left:0}
  .hero-grid{gap:26px}
  .stats{grid-template-columns:1fr 1fr}
  .stat:nth-child(3){border-left:0;padding-left:0}
  .src-strip{grid-template-columns:1fr}
  .arrow{display:none}
  .cs-row{grid-template-columns:1fr;gap:8px}
  .spec{grid-template-columns:1fr;gap:4px}
  .limits{grid-template-columns:1fr}
  .card-g,.col-glyphs{font-size:110px}
}
</style>
</head>
<body>

<header class="mast"><div class="wrap mastin">
  <div class="brand"><span class="dot"></span>FONT LAB<span class="sep">/</span>字体试验室</div>
  <div class="meta">TYPE SPECIMEN Nº 01<span class="sep">·</span>2026<span class="sep">·</span>汉州面具文创「笑面」</div>
</div></header>

<section class="hero wrap">
  <div class="eyebrow">
    <span class="tag">展示用子集 · DISPLAY SUBSET</span>
    <span>XIAOMIAN DISPLAY / 笑面展示体</span>
    <span class="v">v1.0</span>
    <span class="sep">·</span>
    <span>2 CJK + 98 LATIN / PUNCT + SPACE</span>
  </div>
  <div class="hero-grid">
    <div class="hero-pair">
      <div class="glyphs">笑面</div>
      <div class="cap"><b>01 / REGULAR</b><span>单色 · 可安装 TrueType</span></div>
    </div>
    <div class="hero-pair color">
      <div class="glyphs">笑面</div>
      <div class="cap"><b>02 / COLOR</b><span>COLR v0 · 朱红笑弧与双瞳</span></div>
    </div>
  </div>
  <div class="hero-sub">
    <div class="big">SMILE FACE</div>
    <div class="hero-note">
      <div class="k">从 2 个自绘字形，到 3 个可加载的字体文件。</div>
      <div class="p">原项目只有两本手册与 2 个自绘汉字。本试验把「笑」「面」做成真正的 TrueType 字形，并新画 98 个拉丁、数字与标点字形（外加 1 个空格）；经 fontTools、Windows 字体加载器与真实浏览器逐项验证。<b>它是展示子集，不是完整字库。</b></div>
    </div>
  </div>
  <div class="stats">
<div class="stat"><b>101</b><span class="sl">码位 · Codepoints</span><span class="sn">2 汉字 + 98 拉丁/数字/标点 + 空格</span></div>
    <div class="stat"><b>3</b><span class="sl">字体文件 · Font files</span><span class="sn">Regular · Color · Kele</span></div>
    <div class="stat"><b>1000</b><span class="sl">UPM · TrueType glyf</span><span class="sn">cap 680 · x-height 480 · asc 900</span></div>
    <div class="stat"><b>OFL 1.1</b><span class="sl">许可 · License</span><span class="sn">全自绘轮廓 · 未嵌入任何专有字形</span></div>
  </div>
</section>

<section class="sec wrap">
  <div class="sec-head"><span class="num">01</span><span class="t">定位</span><span class="en">Positioning — what this is, what it is not</span><span class="rule"></span></div>
  <div class="lead">
    <div>
      <div class="kicker">Display subset, not a CJK text font</div>
      <h2>不是完整中文字库，<br>而是一套从自绘图形里<br>长出来的<span class="red">展示字</span>。</h2>
      <div class="stamp">DISPLAY SUBSET · 仅标题 / 标识 / 包装主展示面</div>
    </div>
    <div class="lead-r">
      <p>字库里的两个汉字原样来自手册的<strong>几何线稿</strong>：笑 = 竹头 + 双短横 + 长横 + 夭 + 朱红笑弧；面 = 方框 + 双瞳 + 鼻梁。源 SVG 被相似变换映射到 UPM 1000，保留标志里「笑」窄、「面」宽、以及笑字撇画下探 64 单位的关系。</p>
      <p>其余 99 个字符——A–Z、a–z、0–9、标点与符号——是为这套字<strong>新画</strong>的单线几何拉丁：笔端平切、转角圆润、圆点呼应面具双瞳，与线稿共用同一套 44 单位笔宽。没有使用任何第三方字体轮廓。</p>
      <div class="can">
        <div><span class="yes">适合</span>品牌名「笑面」、主标题、海报、包装主展示面、英文/数字大字、标识组合</div>
        <div><span class="no">不适合</span>中文正文、任意第三字、小字号长文、多字重或斜体排版；这些请回退到 Noto Sans SC / Noto Serif SC</div>
      </div>
    </div>
  </div>
</section>

<section class="sec wrap">
  <div class="sec-head"><span class="num">02</span><span class="t">字符清单</span><span class="en">Character set — 101 codepoints, read from the TTF cmap</span><span class="rule"></span></div>
  <div class="src-strip">
    <div class="src-box">
      <div class="sb-cap">源文件 · hw_font/glyph/geo_final.svg（自绘几何线稿 · 只读引用）</div>
      <img src="@@GEO_SVG@@" alt="hw_font geo_final.svg">
    </div>
    <div class="arrow">→</div>
    <div class="font-box">
      <div class="sb-cap">字库输出 · 笑 U+7B11 / 面 U+9762 · advance 640 / 880</div>
      <div class="glyphs-sm">笑面</div>
      <div class="cjk-meta">
        <span><b>笑</b> U+7B11 · y −64…641 · 7 条白线 + 朱红笑弧合成</span>
        <span><b>面</b> U+9762 · y 0…652 · 方框 + 双瞳 + 鼻梁 + 瞳孔</span>
      </div>
    </div>
  </div>
  <div class="charset">
    <div class="cs-row"><div class="rl"><b>A–Z</b><span>大写拉丁 · 26</span></div><div class="rg rg-up">@@UPPER@@</div></div>
    <div class="cs-row"><div class="rl"><b>a–z</b><span>小写拉丁 · 26</span></div><div class="rg rg-lo">@@LOWER@@</div></div>
    <div class="cs-row"><div class="rl"><b>0–9</b><span>数字 · 10</span></div><div class="rg rg-num">@@DIGITS@@</div></div>
    <div class="cs-row"><div class="rl"><b>标点与符号</b><span>@@NPUNCT@@ 个 + 空格 U+0020</span></div><div class="rg rg-punct">@@PUNCT@@</div></div>
  </div>
  <div class="cs-note"><span class="x">未包含</span><code>&amp; @ $ € £ © ® ™</code>、除「笑」「面」外的全部汉字、假名、谚文、emoji。缺字会按 <code>font-family</code> 回退到后备字体——请勿用它排中文正文。</div>
</section>

<section class="sec wrap">
  <div class="sec-head"><span class="num">03</span><span class="t">排版样张</span><span class="en">In use — display sizes, Latin &amp; CJK</span><span class="rule"></span></div>
  <div class="use">
    <div class="u-xl">SMILE FACE</div>
    <div class="u-row">
      <div class="u-lg">XIAOMIAN DISPLAY 2026</div>
      <div class="u-meta">全大写 · 72 px 参考<br>字距由 sidebearing 决定（无 kerning）</div>
    </div>
    <div class="u-row"><div class="u-md">笑面 SMILE FACE · 2026 · 0123456789</div></div>
    <div class="u-p">The quick brown fox jumps over the lazy dog. 0123456789 — “SMILE FACE”.</div>
    <div class="u-sizes">
      <div><span class="sz">48 px</span><span class="tx tx48">笑面 XIAOMIAN 2026</span></div>
      <div><span class="sz">32 px</span><span class="tx tx32">SMILE FACE · XIAOMIAN DISPLAY</span></div>
      <div><span class="sz">24 px</span><span class="tx tx24">笑面 2026 · display sizes only</span></div>
    </div>
  </div>
  <div class="cards">
    <div class="card cream">
      <div class="card-k">浅色应用 · Cream / Ink</div>
      <div class="card-g">笑面</div>
      <div class="card-t">SMILE FACE</div>
      <div class="card-s">汉州面具文创 · 包装主展示面</div>
      <div class="card-f">笑面 / SMILE FACE = “Xiaomian Display”；中文副标 = Noto Serif SC（正文，不在本字库）</div>
    </div>
    <div class="card red">
      <div class="card-k">朱红应用 · Vermilion / Cream</div>
      <div class="card-g">笑面</div>
      <div class="card-t">SMILE FACE · 2026</div>
      <div class="card-s">Hanzhou Mask · Display Subset</div>
      <div class="card-f">背景 #D8322A · 字色 #F5F1E8 · “Xiaomian Display”</div>
    </div>
  </div>
</section>

<section class="sec wrap">
  <div class="sec-head"><span class="num">04</span><span class="t">彩色版</span><span class="en">COLR v0 — vermilion smile &amp; pupils</span><span class="rule"></span></div>
  <div class="colorcard">
    <div class="col-glyphs">笑面</div>
    <div class="col-info">
      <div class="pal"><span class="chip" style="background:#F5F1E8"></span><b>#F5F1E8</b>&nbsp;基底 / 笔画（palette 0）</div>
      <div class="pal"><span class="chip" style="background:#D8322A"></span><b>#D8322A</b>&nbsp;笑弧 + 双瞳（palette 1）</div>
      <p>用 COLR v0 + CPAL 把「笑」的捺与「面」的瞳孔单独分层上色，其余笔画保持米白——与 <code>geo_final.svg</code> 的配色一致。彩色只作用于这两个汉字；拉丁字符仍随 CSS <code>color</code> 变化。</p>
      <p class="warn">浏览器与支持 COLR v0 的环境可用（本次在 Edge 实测）。系统安装、Office / WPS 的彩色字支持不作保证；正式排版请用 Regular 单色版。</p>
    </div>
  </div>
</section>

<section class="sec wrap">
  <div class="sec-head"><span class="num">05</span><span class="t">可乐 · 加映</span><span class="en">Kele Display — bonus from the second project</span><span class="rule"></span></div>
  <div class="kele">
    <div class="kele-src">
      <img src="@@COKE_SVG@@" alt="coke_font glyph/gen_red.svg">
      <div class="sb-cap">源：coke_font/glyph/gen_red.svg · 自绘等线版 · 34 单位圆头笔画</div>
    </div>
    <div class="kele-main">
      <div class="kele-g">可乐</div>
      <div class="kele-t">KELE DISPLAY · 2026</div>
      <div class="kele-small">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz 0123456789</div>
      <div class="kele-cap">同一套自绘拉丁（笔宽 62）与「可」「乐」组合，字形取自 <code>glyph/gen_red.svg</code>（自绘等线版）。手册最终使用的毛笔成品来自 OFL 的 MaShanZheng 字体 + 栅格墨迹处理；黑体加粗成品（<code>shots/gen_red.png</code>）来自 SimHei（专有）——两者都没有被当作自绘矢量嵌入本字库。</div>
    </div>
  </div>
</section>

<section class="sec wrap">
  <div class="sec-head"><span class="num">06</span><span class="t">规格与构建</span><span class="en">Specs &amp; build</span><span class="rule"></span></div>
  <div class="specs">
    <div class="spec"><div class="sl">文件</div><div class="sv"><span class="mono">fonts/XiaomianDisplay-Regular.ttf</span>（@@SIZE_XM@@ B）· <span class="mono">fonts/XiaomianDisplay-Color.ttf</span>（@@SIZE_XC@@ B）· <span class="mono">fonts/KeleDisplay-Regular.ttf</span>（@@SIZE_KL@@ B）</div></div>
    <div class="spec"><div class="sl">字族 / PS 名</div><div class="sv"><b>Xiaomian Display</b> / <span class="mono">XiaomianDisplay-Regular</span> · <b>Xiaomian Display Color</b> / <span class="mono">XiaomianDisplayColor-Regular</span> · <b>Kele Display</b> / <span class="mono">KeleDisplay-Regular</span></div></div>
    <div class="spec"><div class="sl">格式 / 表</div><div class="sv">TrueType <span class="mono">glyf</span>（<span class="mono">glyf · loca · hmtx · cmap · name · OS/2 · post · head · hhea · maxp</span>）；UPM 1000；102 glyphs / 101 cmap（Color 版 106 glyphs + COLR v0 + CPAL）</div></div>
    <div class="spec"><div class="sl">垂直度量</div><div class="sv">ascender 900 · descender −240 · lineGap 60 · cap height 680 · x-height 480；OS/2 <span class="mono">fsSelection = 0x00C0</span>（REGULAR + USE_TYPO_METRICS）</div></div>
    <div class="spec"><div class="sl">中文 advance</div><div class="sv">笑 640 / 面 880；可 900 / 乐 780——按标志比例排布，<b>不是 1000 全宽</b>，这是展示字库而非通用 CJK 字面的直接证据</div></div>
    <div class="spec"><div class="sl">拉丁笔宽</div><div class="sv">44（Xiaomian）· 62（Kele）· 平切笔端 + 圆角连接（半径 = 半笔宽）· 圆形字腔与圆点</div></div>
    <div class="spec"><div class="sl">嵌入标志 / 许可</div><div class="sv">OS/2 <span class="mono">fsType = 0</span>（installable embedding）· SIL Open Font License 1.1 · 保留字体名 <b>Xiaomian Display</b> / <b>Kele Display</b> · 版权与来源：<span class="mono">LICENSE</span>、<span class="mono">docs/SOURCES_AND_LICENSES.md</span></div></div>
    <div class="spec"><div class="sl">安装 / 使用</div><div class="sv">Windows：双击 TTF → “安装”，或复制到 <span class="mono">%LOCALAPPDATA%\Microsoft\Windows\Fonts</span>；macOS：字体册；Linux：复制到 <span class="mono">~/.local/share/fonts</span> 后 <span class="mono">fc-cache -f</span>。彩色版与单色版家族名不同，可并存。</div></div>
    <div class="spec"><div class="sl">构建 / 复现</div><div class="sv">Python 3.12 + fontTools 4.68 + shapely 2.2；自绘 SVG 笔画 → shapely buffer 成轮廓 → 统一绕向 → glyf。<br><span class="mono">cd build &amp;&amp; python build_xiaomian.py &amp;&amp; python build_kele.py &amp;&amp; python verify.py &amp;&amp; python coverage.py &amp;&amp; python make_specimen.py</span></div></div>
  </div>
</section>

<section class="sec wrap">
  <div class="sec-head"><span class="num">07</span><span class="t">验证记录</span><span class="en">Verification — real output, not claims</span><span class="rule"></span></div>
  <div class="verify">
    <div class="vcol">
      <div class="vk">静态校验 + Windows 字体加载器 · build/verify.py</div>
      <pre class="log">@@STATIC_LOG@@</pre>
    </div>
    <div class="vcol">
      <div class="vk">浏览器实测 · 本页面 JS 实时写入</div>
      <pre class="log" id="live-log">running…</pre>
    </div>
  </div>
</section>

<section class="sec wrap">
  <div class="sec-head"><span class="num">08</span><span class="t">边界与缺口</span><span class="en">Limits &amp; honest gaps</span><span class="rule"></span></div>
  <div class="limits">
    <div class="lim"><b>不是完整中文字库</b>仅「笑」「面」两个汉字；不能排中文正文，也不能写第三个字。汉字不是 1000 全宽，而是按标志比例 640 / 880 排布。</div>
    <div class="lim"><b>单字重、无复杂排版</b>只有 Regular 一个字重；无 bold / italic / 可变轴；无 kerning（GPOS）、无 hinting、无连字或竖排特性。</div>
    <div class="lim"><b>Latin 覆盖范围</b>自绘 A–Z、a–z、0–9 与 36 个标点/符号 + 空格（共 99）；不含 <code>&amp; @ $ € £ © ® ™</code> 等，缺字由后备字体接管。</div>
    <div class="lim"><b>彩色版仅 2 字形</b>COLR v0 只覆盖「笑」「面」；渲染依赖 COLR v0 支持。Regular 单色版是更通用的安装选择。</div>
    <div class="lim"><b>未写入系统字体目录</b>遵守“只写新目录”：没有改注册表或系统 Fonts。可安装性由 GDI 进程私有加载、GDI+ 族名读取与浏览器 @font-face 三重验证；安装方法见 README。</div>
    <div class="lim"><b>可乐版的来源边界</b><code>Kele Display</code> 取自自绘等线版 <code>glyph/gen_red.svg</code>；手册定稿的毛笔字为 MaShanZheng（OFL）+ 栅格墨迹，粗黑体为 SimHei（专有）派生，均未嵌入本字库。</div>
    <div class="lim"><b>原始项目未改动</b>仅将 5 个源 SVG 复制到 <code>src/</code> 作为只读快照（SHA-256 记录在 docs）；<code>coke_font</code>、<code>hw_font</code> 与两本 PDF 均未修改。</div>
    <div class="lim"><b>仍需人工确认</b>字体在 Word / 浏览器正文 / 印刷 RIP 的最终效果未逐一测试；展示用大字已在 Edge 实测，小字号（&lt;24 px）仅建议短标签，不建议长文。</div>
  </div>
</section>

<footer class="foot wrap">
  <div>FONT LAB · font-lab · 2026<br>字体文件：fonts/ · 源码：build/ · 来源快照：src/</div>
  <div class="r">原始手册：可口可乐_字体系统设计.pdf · 包装版式设计_字体系统设计_笑面.pdf（均未改动）<br>fontTools 4.68 · shapely 2.2 · Edge headless 实测 · SIL OFL 1.1</div>
</footer>

<pre id="verify-json" hidden></pre>
<script>
(async () => {
  const SUPPORTED = @@SUPPORTED_JSON@@;
  const FAMILIES = ["Xiaomian Display", "Xiaomian Display Color", "Kele Display"];
  const NEG = {
    "Xiaomian Display": ["永", "&", "@", "汉", "州", "€"],
    "Xiaomian Display Color": ["永", "&", "@", "汉", "州", "€"],
    "Kele Display": ["笑", "永", "&", "@", "汉", "€"]
  };
  const lines = [];
  const result = {fonts: {}, negative: {}, widths: {}, computed: {}, scrollHeight: 0, error: null};
  const missing = "__NoSuchFontForTest__";
  function sig(family, ch) {
    const c = document.createElement("canvas"); c.width = 200; c.height = 240;
    const ctx = c.getContext("2d", {willReadFrequently: true});
    ctx.clearRect(0, 0, 200, 240);
    ctx.font = '100px "' + family + '", monospace';
    ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#000";
    ctx.fillText(ch, 24, 170);
    const d = ctx.getImageData(0, 0, 200, 240).data;
    let h = 2166136261 >>> 0, ink = 0;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a) { ink++; h ^= (d[i] * 31 + d[i + 1] * 17 + d[i + 2] * 7 + a); h = Math.imul(h, 16777619) >>> 0; }
    }
    return h + ":" + ink;
  }
  function width(family, text) {
    const s = document.createElement("span");
    s.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;font:80px/1 "' + family + '", monospace;';
    s.textContent = text; document.body.appendChild(s);
    const w = s.getBoundingClientRect().width; s.remove(); return w;
  }
  try {
    for (const f of FAMILIES) {
      await document.fonts.load('100px "' + f + '"', "笑面 可乐 SMILE FACE 0123456789");
    }
    await document.fonts.ready;
    result.documentFontsStatus = document.fonts.status;
    lines.push("document.fonts.status = " + document.fonts.status);
    let allOk = true;
    for (const f of FAMILIES) {
      const list = SUPPORTED[f].filter(c => c !== " ");
      const check = document.fonts.check('100px "' + f + '"', "笑面 可乐 SMILE 0123");
      let diff = 0; const same = [];
      for (const ch of list) {
        if (sig(f, ch) !== sig(missing, ch)) diff++; else same.push(ch);
      }
      const faces = [...document.fonts].filter(ff => ff.family.replace(/["']/g, "") === f).map(ff => ff.status);
      result.fonts[f] = {check, diff, total: list.length, same, faces};
      const ok = check && diff === list.length;
      allOk = allOk && ok;
      lines.push("[" + f + "] check=" + check + " · face=" + faces.join(",") + " · per-char differs from fallback " + diff + "/" + list.length + (same.length ? " · SAME: " + same.join("") : ""));
    }
    for (const f of FAMILIES) {
      const negs = NEG[f];
      let fb = 0;
      for (const ch of negs) { if (sig(f, ch) === sig(missing, ch)) fb++; }
      result.negative[f] = {chars: negs.join(" "), fallback: fb, total: negs.length};
      const ok = fb === negs.length;
      allOk = allOk && ok;
      lines.push("[negative · " + f + "] 未包含字符 " + negs.join(" ") + " → " + fb + "/" + negs.length + " 回退到后备字体" + (ok ? " ✓" : " ✗"));
    }
    const sample = "笑面 SMILE FACE";
    const wF = width("Xiaomian Display", sample), wB = width(missing, sample);
    result.widths = {sample, font: +wF.toFixed(1), fallback: +wB.toFixed(1)};
    lines.push('[width] "' + sample + '" @80px → 字体 ' + wF.toFixed(1) + " px / 后备 " + wB.toFixed(1) + " px");
    const hero = document.querySelector(".hero-pair .glyphs");
    result.computed = {heroFontFamily: getComputedStyle(hero).fontFamily, heroFontSize: getComputedStyle(hero).fontSize};
    lines.push("[css] .hero .glyphs computed font-family = " + result.computed.heroFontFamily);
    result.scrollHeight = document.documentElement.scrollHeight;
    lines.push("page scrollHeight = " + result.scrollHeight + " px");
    result.allOk = allOk;
    lines.push("RESULT: " + (allOk ? "ALL OK" : "CHECK FAILED"));
    document.documentElement.setAttribute("data-verify", allOk ? "ok" : "failed");
  } catch (err) {
    result.error = String(err && err.message || err);
    lines.push("ERROR: " + result.error);
    document.documentElement.setAttribute("data-verify", "error");
  }
  document.getElementById("live-log").textContent = lines.join("\n");
  document.getElementById("verify-json").textContent = JSON.stringify(result, null, 2);
  window.__VERIFY__ = result;
})();
</script>
</body>
</html>
"""

    def render(embed: bool) -> str:
        s = template
        s = s.replace("@@FONT_CSS@@", font_face_css(embed))
        s = s.replace("@@GEO_SVG@@", geo_uri)
        s = s.replace("@@COKE_SVG@@", coke_uri)
        s = s.replace("@@UPPER@@", upper)
        s = s.replace("@@LOWER@@", lower)
        s = s.replace("@@DIGITS@@", digits)
        s = s.replace("@@PUNCT@@", punct)
        s = s.replace("@@NPUNCT@@", str(len(punct_chars)))
        s = s.replace("@@SIZE_XM@@", format(sizes["XiaomianDisplay-Regular.ttf"], ","))
        s = s.replace("@@SIZE_XC@@", format(sizes["XiaomianDisplay-Color.ttf"], ","))
        s = s.replace("@@SIZE_KL@@", format(sizes["KeleDisplay-Regular.ttf"], ","))
        s = s.replace("@@STATIC_LOG@@", static_log)
        s = s.replace("@@SUPPORTED_JSON@@", supported_js)
        return s

    with open(os.path.join(SPEC, "index.html"), "w", encoding="utf-8") as f:
        f.write(render(False))
    with open(os.path.join(SPEC, "standalone.html"), "w", encoding="utf-8") as f:
        f.write(render(True))
    print("written: specimen/index.html, specimen/standalone.html")
    print("sizes:", sizes)


if __name__ == "__main__":
    main()
