"""Build src/data/lester.json for the 404 "Lester screen" from the reference MP4 frames.

Full pipeline (run in this order):
  python tools/lester/build_lester.py      # grid, colours, timeline, layouts (+ a first face match, see below)
  node tools/lester/glyph_atlas.mjs        # only when the font/grid/ink change: atlas for the origin search
  node tools/lester/match_faces.mjs        # the faces: per-cell template matching IN CHROME (final)
(Pillow + numpy + scipy: run the user-site Python WITHOUT -I)

Everything the page draws is measured here from the 49 frames of tenor_lester-hack.mp4
(640x576, 22 fps), extracted as frames_mp4/m001.png .. m049.png (frame k = m{k+1}):

* the ASCII face grid: the character pitch (3.65 x 6.26 px) is measured from the frames; the grid origin is refined
  by template-matching error (match_glyphs.py, against atlas.json). The faces written here come from the same
  numpy matcher and are then REPLACED by match_faces.mjs, which renders the candidate glyphs in Chrome exactly
  as the page draws them (live text: one character string + one alpha-digit string per keyframe);
* the red glow cells (glasses / guns) as runs over the flat cell index;
* every colour (median of the named region in the named frame, see "samples");
* the frame table (label dots, bar fill, screen brightness, face keyframe/alpha per frame);
* the flash (k=27) and green-noise (k=28) block layouts, and the two outline rectangles.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser(r"~\Desktop\GREYSTROM_BRAND\website_refs\404_lester\frames_mp4")
OUT = os.path.join(ROOT, "src", "data", "lester.json")

W, H, FPS, N = 640, 576, 22, 49


def frame(k):
    """Frame k (0-based) as float RGB."""
    return np.asarray(Image.open(os.path.join(SRC, "m%03d.png" % (k + 1))).convert("RGB")).astype(float)


def hexc(c):
    return "#%02x%02x%02x" % tuple(int(round(max(0, min(255, v)))) for v in c)


SAMPLES = []


def sample(name, k, x0, y0, x1, y1, how="median", note=""):
    """Median (or brightest-quantile) colour of a region of frame k; recorded for the report."""
    a = frame(k)[y0:y1, x0:x1].reshape(-1, 3)
    if how == "median":
        c = np.median(a, axis=0)
    else:  # "peak": median of the brightest 10% (anti-aliased 1-2 px lines); "core": brightest 3% (glyph cores)
        lum = a.mean(axis=1)
        c = np.median(a[lum >= np.percentile(lum, 90 if how == "peak" else 97)], axis=0)
    h = hexc(c)
    SAMPLES.append({"name": name, "frame": k, "file": "m%03d.png" % (k + 1), "region": [x0, y0, x1, y1], "how": how, "hex": h, "note": note})
    return h


# ---------------------------------------------------------------- colours (all sampled)
C = {}
C["bg"] = sample("bg", 0, 0, 0, 640, 40, note="phase-1 background above the art")
C["bgDim"] = sample("bgDim", 35, 0, 0, 640, 576, note="dimmed background after the flash")
C["boxLine"] = sample("boxLine", 11, 147, 470, 152, 548, "peak", "box outline, left edge")
C["trackLine"] = sample("trackLine", 11, 380, 534, 420, 538, "peak", "progress track outline, bottom edge")
C["fill"] = sample("fill", 11, 170, 513, 350, 530, note="progress bar fill")
C["label"] = sample("label", 11, 200, 482, 390, 498, "core", "INITIALIZING label glyph cores")
C["boxBg"] = sample("boxBg", 11, 170, 500, 420, 505, note="inside the box")
C["violet"] = sample("violet", 27, 0, 176, 160, 304, note="flash: main violet block")
C["lavender"] = sample("lavender", 27, 0, 316, 320, 352, note="flash: lavender block (also right of the top band)")
C["navy"] = sample("navy", 27, 0, 360, 640, 380, note="flash: deep navy block")
C["violetGhost"] = sample("violetGhost", 27, 160, 178, 320, 196, "peak", "flash: face ghost inside the violet block")
C["flashLow"] = sample("flashLow", 27, 0, 512, 640, 576, note="flash: flat band where the box was")
C["green"] = sample("green", 28, 0, 0, 640, 270, note="green noise: upper block")
C["greenHi"] = sample("greenHi", 28, 0, 292, 640, 446, note="green noise: lower bright block")
C["greenLow"] = sample("greenLow", 28, 0, 460, 640, 576, note="green noise: bottom block")
C["greenGhost"] = sample("greenGhost", 28, 160, 80, 240, 96, "peak", "green noise: ASCII residue")
C["rect1"] = sample("rect1", 41, 300, 184, 600, 188, "peak", "first outline rectangle (top edge)")
C["rect2"] = sample("rect2", 46, 20, 100, 380, 104, "peak", "second outline rectangle (top edge)")

# face ink: the brightest glyph pixels of the first keyframe; red glow ink: brightest red-tinted pixels
f0 = frame(0)
art = f0[40:450, 48:548].reshape(-1, 3)
lum = art.mean(axis=1)
# The brightest glyph core of each of the 7 face keyframes (k 0,3,7,12,15,20,24), median over the keyframes. The
# video blurs 1 px strokes, so only the single brightest pixels show the true (crisp) ink.
_cores = []
for _k in (0, 3, 7, 12, 15, 20, 24):
    _a = frame(_k)[40:450, 48:548].reshape(-1, 3)
    _cores.append(_a[np.argmax(_a.mean(axis=1))].tolist())
_top = np.array(_cores)
C["ink"] = hexc(np.median(_top, axis=0))
SAMPLES.append({"name": "ink", "frame": "0,3,7,12,15,20,24", "file": "m001,m004,m008,m013,m016,m021,m025", "region": [48, 40, 548, 450], "how": "median over the face keyframes of each keyframe's brightest art pixel (the crisp glyph core)", "hex": C["ink"], "note": "ASCII face glyph ink at full alpha"})
red = art[:, 0] - (art[:, 1] + art[:, 2]) / 2
rp = np.median(art[red > 8], axis=0)
C["redGlow"] = hexc(rp)
C["redInk"] = hexc(rp * (np.max(np.median(_top, axis=0)) / rp.max()))
SAMPLES.append({"name": "redGlow", "frame": 0, "file": "m001.png", "region": [48, 40, 548, 450], "how": "median of red-tinted pixels (R-(G+B)/2>8)", "hex": C["redGlow"], "note": "glasses / gun glow as it appears"})
SAMPLES.append({"name": "redInk", "frame": 0, "file": "m001.png", "region": [48, 40, 548, 450], "how": "redGlow hue scaled to the ink's peak channel", "hex": C["redInk"], "note": "glyph ink for red-glow cells"})

# rain: faint vertical lines; colour = mean excess of the brightest columns in an art-free band
rain_cols = []
for k in list(range(0, 27)) + list(range(30, 49)):
    a = frame(k)
    band = np.concatenate([a[0:40], a[548:576]], axis=0) if k < 27 else a
    prof = np.median(band, axis=0)  # per column (640, 3)
    base = np.median(prof, axis=0)
    ex = prof - base
    l = ex.mean(axis=1)
    rain_cols.append((k, l, ex, base))
allex = np.concatenate([r[2][r[1] > 2.5] for r in rain_cols])
rainHue = allex.mean(axis=0)
C["rain"] = hexc(np.median(np.array([r[3] for r in rain_cols]), axis=0) + rainHue * 3)
SAMPLES.append({"name": "rain", "frame": "0-26,30-48", "file": "m001-m027, m031-m049", "region": "art-free rows", "how": "background + 3x mean excess of columns > 2.5 levels over the row median", "hex": C["rain"], "note": "rain line colour at full strength"})
rain_stats = {
    "linesPerFrame": round(float(np.mean([(r[1] > 2.5).sum() for r in rain_cols])), 1),
    "excessP50": round(float(np.percentile(np.concatenate([r[1][r[1] > 2.5] for r in rain_cols]), 50)), 2),
    "excessP90": round(float(np.percentile(np.concatenate([r[1][r[1] > 2.5] for r in rain_cols]), 90)), 2),
}

# ---------------------------------------------------------------- face grid
# Character pitch measured from the frames (row profile / column comb over the face).
g = f0[70:330, 200:400].mean(axis=2)


def period(p, lo, hi):
    p = p - p.mean()
    best = None
    for T in np.arange(lo, hi, 0.005):
        ph = np.exp(-2j * np.pi * np.arange(len(p)) / T)
        e = abs((p * ph).sum())
        if best is None or e > best[0]:
            best = (e, T, np.angle((p * ph).sum()))
    return best


_, row_T, row_ph = period(g.mean(axis=1), 5.6, 6.8)
_, col_T, _ = period(g.mean(axis=0), 3.3, 4.0)
# phase: rows of glyphs are the bright half of each period; cell top = bright centre - T/2
row_centre0 = 70 + (-row_ph / (2 * np.pi)) * row_T
row_y0 = (row_centre0 - row_T / 2) % row_T
CELL_W, CELL_H = float(col_T), float(row_T)

ART = (48, 36, 552, 452)  # x0, y0, x1, y1 search window (box starts at y 470)
c0 = int(np.floor(ART[0] / CELL_W))
c1 = int(np.ceil(ART[2] / CELL_W))
r0 = int(np.floor((ART[1] - row_y0) / CELL_H))
r1 = int(np.ceil((ART[3] - row_y0) / CELL_H))
COLS, ROWS = c1 - c0, r1 - r0

# Glyphs by TEMPLATE MATCHING (tools/lester/match_glyphs.py): the reference is itself ASCII art on this grid, so each
# cell's pixel block is matched against every printable ASCII glyph of JetBrains Mono 500 as Chrome draws it
# (atlas.json, from glyph_atlas.mjs). Per cell: the glyph whose shape best explains the block (energy-preserving
# brightness fit, capped at the ink) and its alpha, quantised to ALPHA_LEVELS steps. The face is still live text:
# one string of characters + one string of alpha digits per keyframe.
sys.path.insert(0, HERE)
import match_glyphs as MG  # noqa: E402

KEYS = [0, 3, 7, 12, 15, 20, 24]  # first frame of each face keyframe (measured: big diff at these k)
HOLDS = [list(range(k, (KEYS + [27])[i + 1])) for i, k in enumerate(KEYS)]  # frames that show the same face
bg_l = float(np.median(frame(0)[0:40].mean(axis=2)))
ink_l = float(np.mean(_top.mean(axis=0)))
GRID0 = {"cellW": CELL_W, "cellH": CELL_H, "x0": c0 * CELL_W, "y0": row_y0 + r0 * CELL_H, "cols": COLS, "rows": ROWS}
matcher = MG.Matcher(GRID0, bg_l, ink_l)
# grid origin: the full search (dx +-1.75, dy +-3 in 0.25 px steps, rows 10-49 of the k=12 face) found (+1.25, +0.75);
# re-checked here in a +-0.5 px window so a change in the inputs cannot silently misalign the grid
matcher.grid["x0"] += 1.25
matcher.grid["y0"] += 0.75
_up = matcher.upsample(MG.gray_frames(HOLDS[3]))
_, _dx, _dy = matcher.search_origin(_up, range(10, 50), 0.5, 0.5, 0.25)
matcher.grid["x0"] += _dx
matcher.grid["y0"] += _dy
GX0, GY0 = matcher.grid["x0"], matcher.grid["y0"]
print("grid origin", round(GX0, 3), round(GY0, 3), "(search offset", _dx, _dy, ")")

faces = []
match_err = []
for k, hold in zip(KEYS, HOLDS):
    fr = MG.gray_frames(hold)
    text_rows, lv_rows, err = matcher.face(fr, ink_l)
    match_err.append(err)
    rgb = np.mean([frame(h) for h in hold], axis=0)
    R = rgb[:, :, 0] - (rgb[:, :, 1] + rgb[:, :, 2]) / 2
    flat = np.zeros(ROWS * COLS, bool)
    for r in range(ROWS):
        ya, yb = int(round(GY0 + r * CELL_H)), int(round(GY0 + (r + 1) * CELL_H))
        for c in range(COLS):
            xa, xb = int(round(GX0 + c * CELL_W)), int(round(GX0 + (c + 1) * CELL_W))
            if 0 <= ya and yb <= H and 0 <= xa and xb <= W and c < len(text_rows[r]) and text_rows[r][c] != " ":
                flat[r * COLS + c] = R[ya:yb, xa:xb].mean() > 7.0
    runs, i = [], 0
    while i < flat.size:
        if flat[i]:
            j = i
            while j < flat.size and flat[j]:
                j += 1
            runs.append([i, j - i])
            i = j
        else:
            i += 1
    faces.append({"from": k, "text": "\n".join(text_rows), "lv": "\n".join(lv_rows), "red": runs})

# ---------------------------------------------------------------- frame table (measured, see report)
# dots: 0 at k0-1, 1 at k2-4, 2 at k5-6, 3 at k7-16, 0 at k17-20, 1 at k21-23, 2 at k24-26
dots = [0, 0, 1, 1, 1, 2, 2] + [3] * 10 + [0] * 4 + [1] * 3 + [2] * 3
# bar fill right edge (px): empty k0-3, 186 k4-7, 229 k8-9, 361 k10-16, 423.5 k17-26; fill starts 165.5
FILL_L, FILL_R = 165.5, 423.5
edge = [None] * 4 + [186] * 4 + [229] * 2 + [361] * 7 + [423.5] * 10
fill = [0 if e is None else round((e - FILL_L) / (FILL_R - FILL_L), 4) for e in edge]
# screen brightness (box/label/fill), relative to k8-12: fill #c7c6c9 -> #a4a3a6 at k13-25, #b6b4b8 at k26
bright = [1.0] * 13 + [0.84] * 13 + [0.92]
assert len(dots) == len(fill) == len(bright) == 27

timeline = {
    "fps": FPS,
    "frames": N,
    "flash": 27,
    "green": 28,
    "after": 29,  # face at faceAfter alpha, no box in the reference (ours: box shows the 404 label)
    "dim": 30,  # from here on the scene is dimmed
    "rect1": 41,
    "rect2": 46,
    "dots": dots,
    "fill": fill,
    "bright": bright,
    "faceAfter": 0.55,  # k=29: face p99 68 vs 116 in phase 1
    "faceDim": 0.09,  # k>=30: the reference face is ~invisible (p99 9); kept faintly visible for the flicker
    "faceFlash": 0.55,  # k=27: the dim face above the blocks
    "faceFlashDx": -30,  # k=27: the whole scene is displaced left (head centre x ~265 vs ~295)
    "ghostFlash": 0.9,  # k=27: face ghost inside the violet block (sliced: dx -30 above y 245, +90 below)
    "ghostGreen": 0.22,  # k=28: faint ASCII residue in the green noise
    "rainLines": rain_stats["linesPerFrame"],
    "rainDim": 0.8,
}

# ---------------------------------------------------------------- flash / green-noise layouts (ref px)
# x0 / x1 of -1 / 641 mean "to the viewport edge".
flash = [
    {"r": [-1, 136, 410, 164], "c": "navy"},
    {"r": [410, 136, 641, 164], "c": "lavender"},
    {"r": [-1, 164, 641, 245], "c": "violet", "ghost": "violetGhost", "dx": -30},
    {"r": [-1, 245, 641, 310], "c": "violet", "ghost": "violetGhost", "dx": 90},
    {"r": [-1, 310, 402, 356], "c": "lavender"},
    {"r": [402, 310, 641, 356], "c": "navy"},
    {"r": [-1, 356, 641, 384], "c": "navy"},
    {"r": [-1, 508, 641, 577], "c": "flashLow"},
]
greenNoise = [
    {"r": [-1, -1, 641, 274], "c": "green", "ghost": "greenGhost"},
    {"r": [-1, 274, 641, 290], "c": "green", "c2": "greenHi"},
    {"r": [-1, 290, 641, 448], "c": "greenHi"},
    {"r": [-1, 448, 641, 456], "c": "greenHi", "c2": "greenLow"},
    {"r": [-1, 456, 641, 577], "c": "greenLow"},
]

data = {
    "source": "tenor_lester-hack.mp4 (640x576, 22 fps, 49 frames) via frames_mp4/m001-m049.png; built by tools/lester/build_lester.py",
    "stage": [W, H],
    "grid": {"cellW": round(CELL_W, 4), "cellH": round(CELL_H, 4), "x0": round(float(GX0), 3), "y0": round(float(GY0), 3), "cols": COLS, "rows": ROWS},
    "glyphs": {"method": "per-cell template matching, tools/lester/match_glyphs.py", "font": "JetBrains Mono 500", "alphaLevels": MG.ALPHA_LEVELS, "digits": MG.LEVEL_DIGITS, "blur4x": MG.BLUR_4X,
               # mean coverage of each glyph's cell in the atlas (what the matcher's alpha assumes); the page
               # rescales alpha by this / the coverage it measures at the size it draws (small sizes render bolder)
               "cov": {ch: round(float(matcher._crisp[i].mean()), 4) for i, ch in enumerate(matcher.chars)}},
    "faces": faces,
    "colors": C,
    "rain": rain_stats,
    "timeline": timeline,
    "box": {"outer": [148, 475, 441, 543], "line": 2, "track": [161.5, 506.5, 428, 536.5], "trackLine": 1.5, "fill": [165.5, 510.5, 423.5, 532], "labelX": 205, "labelTop": 483},
    "rects": [{"r": [222, 185, 641, 551.5], "c": "rect1", "line": 2}, {"r": [-1, 101.5, 398, 577], "c": "rect2", "line": 2.5, "fill": True}],
    "flash": flash,
    "greenNoise": greenNoise,
    "samples": SAMPLES,
}

with open(OUT, "w", encoding="utf-8", newline="\n") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print("wrote", OUT, os.path.getsize(OUT), "bytes")
print("grid", data["grid"], "match error per keyframe", [round(e / 1e6, 2) for e in match_err])
print("colors", json.dumps(C))
print("rain", rain_stats)
