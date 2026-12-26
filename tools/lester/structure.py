"""Structural comparison of the face (used by sheet.py, and runnable alone).

ssim(ref, ours): mean SSIM (Gaussian window sigma 1.5, the usual constants) over the face box, both grayscale, ours
  blurred first with a 0.8 px Gaussian, the softness of the H.264 reference (measured on the box outline).
edge_corr(ref, ours): correlation of Sobel gradient magnitudes over the face box, both smoothed with a 1 px
  Gaussian first so a crisp stroke and a soft stroke compare edge-for-edge (glasses rims, brows, nose, mouth).
cell_err(ref, ours, grid): per character cell, the RMS pixel error between the two blocks (ours blurred 0.8 px),
  averaged over the lit cells (either side brighter than the background).
FACE = (x0, y0, x1, y1) of the face + crossed bones at the reference's 640x576.
"""
import numpy as np
from scipy import ndimage

FACE = (48, 36, 552, 452)
SOFT = 0.8


def _crop(a):
    x0, y0, x1, y1 = FACE
    return a[y0:y1, x0:x1]


def ssim(ref, ours):
    a = _crop(ref.astype(float))
    b = _crop(ndimage.gaussian_filter(ours.astype(float), SOFT))
    C1, C2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    g = lambda x: ndimage.gaussian_filter(x, 1.5)
    ma, mb = g(a), g(b)
    va, vb, cab = g(a * a) - ma * ma, g(b * b) - mb * mb, g(a * b) - ma * mb
    s = ((2 * ma * mb + C1) * (2 * cab + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2))
    return float(s.mean())


def edges(a):
    a = ndimage.gaussian_filter(a.astype(float), 1.0)
    return np.hypot(ndimage.sobel(a, axis=0), ndimage.sobel(a, axis=1))


def edge_corr(ref, ours):
    a, b = _crop(edges(ref)), _crop(edges(ndimage.gaussian_filter(ours.astype(float), SOFT)))
    return float(np.corrcoef(a.ravel(), b.ravel())[0, 1])


def cell_err(ref, ours, grid):
    b = ndimage.gaussian_filter(ours.astype(float), SOFT)
    a = ref.astype(float)
    errs = []
    for r in range(grid["rows"]):
        ya, yb = int(round(grid["y0"] + r * grid["cellH"])), int(round(grid["y0"] + (r + 1) * grid["cellH"]))
        for c in range(grid["cols"]):
            xa, xb = int(round(grid["x0"] + c * grid["cellW"])), int(round(grid["x0"] + (c + 1) * grid["cellW"]))
            if ya < 0 or xa < 0 or yb > a.shape[0] or xb > a.shape[1]:
                continue
            A, Bb = a[ya:yb, xa:xb], b[ya:yb, xa:xb]
            if A.mean() > 12 or Bb.mean() > 12:
                errs.append(np.sqrt(((A - Bb) ** 2).mean()))
    return float(np.mean(errs))
