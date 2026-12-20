# -*- coding: utf-8 -*-
"""Unicode codepoint -> PostScript glyph name mapping for the display fonts."""

LATIN_NAMES = {
    " ": "space", ".": "period", ",": "comma", ":": "colon", ";": "semicolon",
    "!": "exclam", "?": "question", "'": "quotesingle", '"': "quotedbl",
    "\u2018": "quoteleft", "\u2019": "quoteright",
    "\u201c": "quotedblleft", "\u201d": "quotedblright",
    "-": "hyphen", "\u2013": "endash", "\u2014": "emdash", "_": "underscore",
    "/": "slash", "\\": "backslash", "(": "parenleft", ")": "parenright",
    "[": "bracketleft", "]": "bracketright", "<": "less", ">": "greater",
    "+": "plus", "=": "equal", "*": "asterisk", "#": "numbersign",
    "%": "percent", "\u00a5": "yen", "~": "asciitilde", "^": "asciicircum",
    "|": "bar", "\u00b7": "periodcentered", "\u2022": "bullet",
    "\u2026": "ellipsis",
}
_DIGITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]


def latin_glyph_name(ch: str) -> str:
    if "0" <= ch <= "9":
        return _DIGITS[int(ch)]
    if ch in LATIN_NAMES:
        return LATIN_NAMES[ch]
    if ("A" <= ch <= "Z") or ("a" <= ch <= "z"):
        return ch
    raise KeyError("no glyph name for %r" % ch)


CJK_NAMES = {
    "\u7b11": "uni7B11",  # 笑
    "\u9762": "uni9762",  # 面
    "\u53ef": "uni53EF",  # 可
    "\u4e50": "uni4E50",  # 乐
}
