"""Per-cell template matching of the reference ASCII face against the font the page draws with.

Imported by build_lester.py (match_face); can also run alone to tune / preview:
  python tools/lester/match_glyphs.py            -> prints the grid-alignment search and writes
                                                    .audit/lester/match-preview.png (reference | predicted render)
(Pillow + numpy + scipy: run the user-site Python WITHOUT -I)

Method
* The reference is itself ASCII art on a 3.65 x 6.26 px grid. Each cell's pixel block is cut from the reference
  frame (grayscale, upsampled 4x with a cubic spline so it lines up with the atlas).
* atlas.json holds every printable ASCII glyph (33-126) rendered by Chrome with the page's own canvas call at 4x the
  cell size (tools/lester/glyph_atlas.mjs). The glyphs are blurred like the video (Gaussian, sigma BLUR_4X at 4x)
  only for the comparison; the page draws them crisp.
* For each cell and glyph g: fit the brightness k >= 0 that best explains the block above the background
  (B - bg ~= k * G_g, least squares), error = ||B - bg - k G_g||^2; the empty cell has error ||B - bg||^2.
  The cell gets the glyph with the smallest error and its k, quantised to ALPHA_LEVELS alpha steps of the ink.
* The grid origin (x0, y0) is refined by the same error (sub-pixel search) before matching.
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
SRC = os.path.expanduser(r"~\Desktop\GREYSTROM_BRAND\website_refs\404_lester\frames_mp4")
ALPHA_LEVELS = 8
LEVEL_DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz"  # one character per cell: alpha = digit / ALPHA_LEVELS
BLUR_4X = 2.8  # sigma in 4x pixels (0.7 px at the reference's own resolution), tuned by the search below


def load_atlas():
    a = json.load(open(os.path.join(HERE, "atlas.json"), encoding="utf-8"))
    raw = np.frombuffer(__import__("base64").b64decode(a["data"]), dtype=np.uint8).astype(float) / 255.0
    g = raw.reshape(len(a["chars"]), a["h"], a["w"])
    return a, g


def gray_frames(ks):
    """Mean of the given reference frames (a held face is repeated over several frames), grayscale float."""
    acc = None
    for k in ks:
        f = np.asarray(Image.open(os.path.join(SRC, "m%03d.png" % (k + 1))).convert("RGB")).astype(float).mean(axis=2)
        acc = f if acc is None else acc + f
    return acc / len(ks)


class Matcher:
    def __init__(self, grid, bg, ink_l=255.0):
        self.kmax = ink_l - bg
        self.atlas, glyphs = load_atlas()
        self.S, self.w, self.h = self.atlas["scale"], self.atlas["w"], self.atlas["h"]
        self.chars = self.atlas["chars"]
        self.grid = dict(grid)
        self.bg = bg
        self.set_blur(BLUR_4X, glyphs)

    def set_blur(self, sigma, glyphs=None):
        if glyphs is None:
            glyphs = self._crisp
        self._crisp = glyphs
        G = np.stack([ndimage.gaussian_filter(g, sigma, mode="constant") if sigma > 0 else g for g in glyphs])
        self.G = G.reshape(len(G), -1)  # (n_glyphs, h*w)
        self.gg = (self.G ** 2).sum(axis=1)
        self.gs = self.G.sum(axis=1)

    def blocks(self, up, x0, y0, rows=None):
        S, w, h, cw, ch = self.S, self.w, self.h, self.grid["cellW"], self.grid["cellH"]
        R = range(self.grid["rows"]) if rows is None else rows
        Y = np.array([int(round(S * (y0 + r * ch))) for r in R])
        X = np.array([int(round(S * (x0 + c * cw))) for c in range(self.grid["cols"])])
        Hh, Ww = up.shape
        pad = np.pad(up, ((h, h), (w, w)), constant_values=self.bg)
        yy = (Y[:, None, None, None] + h + np.arange(h)[None, None, :, None])
        xx = (X[None, :, None, None] + w + np.arange(w)[None, None, None, :])
        B = pad[yy, xx]  # (rows, cols, h, w)
        return B.reshape(len(Y) * len(X), h * w) - self.bg

    def match(self, B):
        # Energy-preserving fit: k makes the glyph's light equal the block's (k = sum B / sum G), so a cell keeps the
        # reference's brightness whatever glyph wins; the glyph is then chosen by shape, i.e. the residual
        # ||B - k G||^2 = ||B||^2 - 2k<B,G> + k^2||G||^2. (A plain least-squares k shrinks the brightness whenever the
        # reference's glyph is only partly like the font's, which dimmed the matched face.)
        dots = B @ self.G.T  # (cells, glyphs)
        sb = np.clip(B.sum(axis=1), 0, None)
        # capped at the ink: the page cannot draw a glyph brighter than alpha 1, so a sparse glyph that would need
        # more light loses to a denser one
        k = np.minimum(sb[:, None] / self.gs[None, :], self.kmax)
        bb = (B ** 2).sum(axis=1)
        err = bb[:, None] - 2 * k * dots + k ** 2 * self.gg[None, :]
        best = err.argmin(axis=1)
        best_err = err[np.arange(len(B)), best]
        kk = k[np.arange(len(B)), best]
        empty = bb <= best_err + 1e-9
        return best, kk, np.where(empty, bb, best_err), empty

    def upsample(self, frame):
        return ndimage.zoom(frame, self.S, order=3)

    def search_origin(self, up, rows, span_x=1.75, span_y=3.0, step=0.25):
        g = self.grid
        best = None
        for dy in np.arange(-span_y, span_y + 0.01, step):
            for dx in np.arange(-span_x, span_x + 0.01, step):
                B = self.blocks(up, g["x0"] + dx, g["y0"] + dy, rows)
                _, _, e, _ = self.match(B)
                tot = e.sum()
                if best is None or tot < best[0]:
                    best = (tot, dx, dy)
        return best

    def face(self, frame, ink_l, red=None):
        """Return (text rows, alpha-level rows, error) for one reference face frame."""
        up = self.upsample(frame)
        B = self.blocks(up, self.grid["x0"], self.grid["y0"])
        best, k, err, empty = self.match(B)
        a = np.clip(k / max(1e-6, ink_l - self.bg), 0, 1)
        lv = np.clip(np.round(a * ALPHA_LEVELS), 0, ALPHA_LEVELS).astype(int)
        # a glyph whose fitted alpha rounds to 0 is not drawn
        empty = empty | (lv == 0)
        R, Cc = self.grid["rows"], self.grid["cols"]
        chars = np.array(list(self.chars))[best]
        text, lvs = [], []
        for r in range(R):
            row = "".join(" " if empty[r * Cc + c] else chars[r * Cc + c] for c in range(Cc)).rstrip()
            lrow = "".join(" " if empty[r * Cc + c] else LEVEL_DIGITS[lv[r * Cc + c]] for c in range(Cc))[: len(row)]
            text.append(row)
            lvs.append(lrow)
        return text, lvs, float(err.sum())

    def predict(self, text, lvs, ink_l, shape=(576, 640)):
        """Rasterise what the page will draw (crisp glyphs at 4x, box-downsampled to 1x), luminance only."""
        S, w, h = self.S, self.w, self.h
        out = np.full((shape[0] * S + 2 * h, shape[1] * S + 2 * w), self.bg, float)
        crisp = self._crisp
        idx = {c: i for i, c in enumerate(self.chars)}
        for r, (row, lrow) in enumerate(zip(text, lvs)):
            Y = int(round(S * (self.grid["y0"] + r * self.grid["cellH"]))) + h
            for c, ch in enumerate(row):
                if ch == " ":
                    continue
                X = int(round(S * (self.grid["x0"] + c * self.grid["cellW"]))) + w
                a = LEVEL_DIGITS.index(lrow[c]) / ALPHA_LEVELS
                out[Y:Y + h, X:X + w] += a * (ink_l - self.bg) * crisp[idx[ch]]
        out = out[h:h + shape[0] * S, w:w + shape[1] * S]
        return out.reshape(shape[0], S, shape[1], S).mean(axis=(1, 3))


if __name__ == "__main__":
    L = json.load(open(os.path.join(ROOT, "src", "data", "lester.json"), encoding="utf-8"))
    grid = L["grid"]
    bg = 4.3
    ink_l = float(np.mean([int(L["colors"]["ink"][i:i + 2], 16) for i in (1, 3, 5)]))
    m = Matcher(grid, bg, ink_l)
    fr = gray_frames([12, 13, 14])
    up = m.upsample(fr)
    rows = range(10, 50)
    blur = float(sys.argv[1]) if len(sys.argv) > 1 else BLUR_4X
    m.set_blur(blur)
    m.grid["x0"] += 1.25; m.grid["y0"] += 0.75  # coarse optimum of the full search (+-1.75 x, +-3 y)
    tot, dx, dy = m.search_origin(up, rows, 0.5, 0.5, 0.25)
    print("blur %.1f: best origin offset dx %.2f dy %.2f  err %.4g" % (blur, dx, dy, tot))
    m.grid["x0"] += dx
    m.grid["y0"] += dy
    text, lvs, e = m.face(fr, ink_l)
    pred = m.predict(text, lvs, ink_l)
    img = np.concatenate([fr, np.full((576, 8), 40.0), pred], axis=1)
    os.makedirs(os.path.join(ROOT, ".audit", "lester"), exist_ok=True)
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(ROOT, ".audit", "lester", "match-preview.png"))
    crop = np.concatenate([fr[60:330, 180:420], np.full((270, 6), 40.0), pred[60:330, 180:420]], axis=1)
    Image.fromarray(np.clip(crop, 0, 255).astype(np.uint8)).resize((486 * 2, 540), Image.NEAREST).save(os.path.join(ROOT, ".audit", "lester", "match-preview-face.png"))
    print("origin", m.grid["x0"], m.grid["y0"], "rows sample:")
    print("\n".join(text[20:32]))
