"""Build Greystrom Pixel (TTF + WOFF2) from glyphs.json.

1 pixel = 128 units, unitsPerEm 1024, cap height 7 px = 896, advance 6 px = 768.
One rectangle contour per horizontal run of lit pixels, clockwise (TrueType outer).
"""
import json
import os

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
TTF = os.path.join(HERE, "GreystromPixel.ttf")
WOFF2 = os.path.join(ROOT, "public", "fonts", "GreystromPixel.woff2")

with open(os.path.join(HERE, "glyphs.json"), "r", encoding="utf-8") as f:
    DATA = json.load(f)

M = DATA["meta"]
UPM, PX, ADV, H = M["unitsPerEm"], M["pixel"], M["advance"] * M["pixel"], M["height"]
ASC = H * PX  # 896


def gname(ch):
    return "notdef" if ch == ".notdef" else "uni%04X" % ord(ch)


def draw(rows):
    pen = TTGlyphPen(None)
    for r, row in enumerate(rows):
        top = ASC - PX * r
        bot = top - PX
        x = 0
        while x < len(row):
            if row[x] == "1":
                x0 = x
                while x < len(row) and row[x] == "1":
                    x += 1
                l, rr = x0 * PX, x * PX
                # clockwise in y-up space
                pen.moveTo((l, bot))
                pen.lineTo((l, top))
                pen.lineTo((rr, top))
                pen.lineTo((rr, bot))
                pen.closePath()
            else:
                x += 1
    return pen.glyph()


order = [".notdef"] + [c for c in DATA["glyphs"] if c != ".notdef"]
names = {c: (".notdef" if c == ".notdef" else gname(c)) for c in order}
glyph_order = [names[c] for c in order]

glyphs, metrics = {}, {}
for c in order:
    g = draw(DATA["glyphs"][c])
    glyphs[names[c]] = g
    lit = [i for row in DATA["glyphs"][c] for i, v in enumerate(row) if v == "1"]
    metrics[names[c]] = (ADV, min(lit) * PX if lit else 0)

cmap = {}
for c in order:
    if c == ".notdef":
        continue
    cmap[ord(c)] = names[c]
    if c.isalpha() and c.upper() == c and c.lower() != c:
        cmap[ord(c.lower())] = names[c]
for alias, target in DATA["aliases"].items():
    cmap[ord(alias)] = names[target]

fb = FontBuilder(UPM, isTTF=True)
fb.setupGlyphOrder(glyph_order)
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=ASC, descent=-PX)
fb.setupNameTable({
    "familyName": "Greystrom Pixel",
    "styleName": "Regular",
    "uniqueFontIdentifier": "Greystrom Pixel Regular 1.0",
    "fullName": "Greystrom Pixel",
    "psName": "GreystromPixel-Regular",
    "version": "Version 1.000",
})
fb.setupOS2(
    version=4,
    usWeightClass=400,
    sTypoAscender=ASC,
    sTypoDescender=-PX,
    sTypoLineGap=0,
    usWinAscent=1024,
    usWinDescent=PX,
    sxHeight=ASC,
    sCapHeight=ASC,
    fsType=0,
    fsSelection=0x40 | 0x80,  # REGULAR + USE_TYPO_METRICS
)
fb.setupPost(isFixedPitch=1, underlinePosition=-PX, underlineThickness=PX // 2)
fb.save(TTF)

os.makedirs(os.path.dirname(WOFF2), exist_ok=True)
t = TTFont(TTF)
t.flavor = "woff2"
t.save(WOFF2)
print("glyphs:", len(glyph_order), "cmap entries:", len(cmap))
print("TTF  ", TTF, os.path.getsize(TTF))
print("WOFF2", WOFF2, os.path.getsize(WOFF2))
