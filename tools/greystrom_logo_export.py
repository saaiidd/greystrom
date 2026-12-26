"""Export the Greystrom pixel logos as vector SVG (+ PNG previews).

Icon  = concept E, all-silver (the cyan accent pixels become bright silver).
Wordmark = concept C, dithered steel (the website logo).
Every pixel is one unit square; each colour is ONE <path> of merged rows,
so the files scale to any size with no gaps.
"""
import os, sys
from PIL import Image, ImageColor

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

BG = "#0d1014"
STEEL = "#c3ccd6"
SILVER_HI = "#eef2f7"      # bright silver: replaces the cyan accent details
DITHER_LIGHT, DITHER_MID, DITHER_DARK = "#e3e8ee", "#8b97a6", "#5b6573"

FONT = {
    "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
}


def icon_grid():
    n = 13
    g = {}
    for i in range(n):
        for x, y in ((i, 0), (i, n - 1), (0, i), (n - 1, i)):
            g[(x, y)] = STEEL
    for ry, row in enumerate(FONT["G"]):
        for rx, v in enumerate(row):
            if v == "1":
                g[(4 + rx, 3 + ry)] = STEEL
    for p in ((12, 12), (11, 12), (12, 11), (7, 6), (8, 6)):
        g[p] = SILVER_HI
    return g, n, n


def wordmark_grid():
    word = "GREYSTROM"
    g = {}
    for i, ch in enumerate(word):
        for ry, row in enumerate(FONT[ch]):
            for rx, v in enumerate(row):
                if v != "1":
                    continue
                # same parity as the preview (preview had +2,+2 padding: even, so parity is unchanged)
                gx, gy = i * 6 + rx, ry
                if ry < 2:
                    c = DITHER_LIGHT
                elif ry < 4:
                    c = DITHER_LIGHT if (gx + gy + 4) % 2 else DITHER_MID
                else:
                    c = DITHER_MID if (gx + gy + 4) % 2 else DITHER_DARK
                g[(gx, gy)] = c
    return g, len(word) * 6 - 1, 7


def svg(grid, w, h, pad, background, title):
    by_colour = {}
    for (x, y), c in grid.items():
        by_colour.setdefault(c, set()).add((x, y))
    W, H = w + 2 * pad, h + 2 * pad
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" '
        f'width="{W * 16}" height="{H * 16}" shape-rendering="crispEdges">',
        f"<title>{title}</title>",
    ]
    if background:
        parts.append(f'<rect width="{W}" height="{H}" fill="{background}"/>')
    for c, cells in sorted(by_colour.items()):
        d = []
        for y in range(h):
            x = 0
            while x < w:
                if (x, y) in cells:
                    x0 = x
                    while (x, y) in cells:
                        x += 1
                    d.append(f"M{x0 + pad} {y + pad}h{x - x0}v1h-{x - x0}z")
                else:
                    x += 1
        parts.append(f'<path fill="{c}" d="{"".join(d)}"/>')
    parts.append("</svg>")
    return "\n".join(parts) + "\n"


def png(grid, w, h, pad, background, scale, path):
    W, H = w + 2 * pad, h + 2 * pad
    img = Image.new("RGBA", (W, H), background or (0, 0, 0, 0))
    for (x, y), c in grid.items():
        img.putpixel((x + pad, y + pad), ImageColor.getrgb(c) + (255,))
    img.resize((W * scale, H * scale), Image.NEAREST).save(path)


icon, iw, ih = icon_grid()
word, ww, wh = wordmark_grid()

files = {
    "greystrom-icon.svg": svg(icon, iw, ih, 0, None, "Greystrom icon"),
    "greystrom-icon-on-dark.svg": svg(icon, iw, ih, 2, BG, "Greystrom icon"),
    "greystrom-wordmark.svg": svg(word, ww, wh, 0, None, "Greystrom"),
    "greystrom-wordmark-on-dark.svg": svg(word, ww, wh, 2, BG, "Greystrom"),
}
for name, text in files.items():
    with open(os.path.join(OUT, name), "w", encoding="utf-8", newline="\n") as f:
        f.write(text)

png_dir = os.path.join(OUT, "png")
os.makedirs(png_dir, exist_ok=True)
for s in (16, 32, 48, 180, 512):
    # 13 px icon on a 16-grid with 1-2 px padding; upscale by integer then fit
    scale = max(1, s // 16)
    tmp = os.path.join(png_dir, f"_tmp.png")
    png(icon, iw, ih, 2 if s >= 32 else 1, BG, scale, tmp)
    Image.open(tmp).resize((s, s), Image.NEAREST).save(os.path.join(png_dir, f"greystrom-icon-{s}.png"))
os.remove(os.path.join(png_dir, "_tmp.png"))
png(word, ww, wh, 2, BG, 16, os.path.join(png_dir, "greystrom-wordmark-on-dark.png"))
png(word, ww, wh, 0, None, 16, os.path.join(png_dir, "greystrom-wordmark-transparent.png"))

for root, _, names in os.walk(OUT):
    for n in sorted(names):
        p = os.path.join(root, n)
        print(os.path.relpath(p, OUT), os.path.getsize(p))
