"""Test: Greystrom Pixel must match the logo letters bit for bit.

(a) glyphs.json G R E Y S T O M == FONT in tools/greystrom_logo_export.py (parsed with ast, never executed)
(b) the built TTF, rasterised from its glyf contours, == FONT
(c) every required character is in the cmap and every advance width is 768
Exit 1 with a clear message on any mismatch.
"""
import ast
import json
import os
import sys

from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
LOGO_SRC = os.path.join(ROOT, "tools", "greystrom_logo_export.py")
GLYPHS = os.path.join(HERE, "glyphs.json")
TTF = os.path.join(HERE, "GreystromPixel.ttf")
LETTERS = "GREYSTOM"  # unique letters of G R E Y S T O M
PIXEL, ASC, ADV = 128, 896, 768

errors = []


def fail(msg):
    errors.append(msg)


def logo_font():
    with open(LOGO_SRC, "r", encoding="utf-8") as f:
        tree = ast.parse(f.read())
    for node in tree.body:
        if isinstance(node, ast.Assign) and any(
            isinstance(t, ast.Name) and t.id == "FONT" for t in node.targets
        ):
            return ast.literal_eval(node.value)
    raise SystemExit("FAIL: FONT not found in " + LOGO_SRC)


def raster(font, glyph_name):
    glyf = font["glyf"]
    g = glyf[glyph_name]
    rects = []
    if g.numberOfContours > 0:
        coords, ends, _ = g.getCoordinates(glyf)
        start = 0
        for end in ends:
            pts = coords[start : end + 1]
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            rects.append((min(xs), min(ys), max(xs), max(ys)))
            start = end + 1
    rows = []
    for r in range(7):
        cy = ASC - PIXEL * r - PIXEL / 2
        row = ""
        for c in range(5):
            cx = PIXEL * c + PIXEL / 2
            lit = any(x0 < cx < x1 and y0 < cy < y1 for x0, y0, x1, y1 in rects)
            row += "1" if lit else "0"
        rows.append(row)
    return rows


def main():
    logo = logo_font()
    if not os.path.exists(GLYPHS):
        fail("glyphs.json missing: " + GLYPHS)
        data = None
    else:
        with open(GLYPHS, "r", encoding="utf-8") as f:
            data = json.load(f)

    # (a) glyphs.json vs logo FONT
    if data is not None:
        for ch, rows in logo.items():
            if data["glyphs"].get(ch) != rows:
                fail(f"glyphs.json '{ch}' differs from logo FONT: {data['glyphs'].get(ch)} != {rows}")

    # (b)(c) built font
    if not os.path.exists(TTF):
        fail("built font missing: " + TTF)
    else:
        font = TTFont(TTF)
        cmap = font.getBestCmap()
        hmtx = font["hmtx"]
        for ch, rows in logo.items():
            name = cmap.get(ord(ch))
            if name is None:
                fail(f"'{ch}' not in cmap")
                continue
            got = raster(font, name)
            if got != rows:
                fail(f"TTF glyph '{ch}' raster differs from logo FONT:\n  got  {got}\n  want {rows}")
        if data is not None:
            required = set()
            for ch in data["glyphs"]:
                if ch == ".notdef":
                    continue
                required.add(ch)
                required.add(ch.lower())
            required.update(data.get("aliases", {}).keys())
            missing = sorted(c for c in required if ord(c) not in cmap)
            if missing:
                fail("missing from cmap: " + " ".join("U+%04X" % ord(c) for c in missing))
            bad = [n for n in font.getGlyphOrder() if hmtx[n][0] != ADV]
            if bad:
                fail("advance != 768 for: " + ", ".join(bad))
            ncmap = len(required)

    if errors:
        print("LOGO MATCH FAIL")
        for e in errors:
            print(" - " + e)
        sys.exit(1)
    print(f"LOGO MATCH OK ({len(logo)}/{len(logo)}) + cmap OK ({ncmap} chars)")


if __name__ == "__main__":
    main()
