"""Side-by-side contact sheets (reference | ours) + per-frame metrics for the 404 Lester screen.

usage: python tools/lester/sheet.py <frames_mp4 dir> <ours dir (k00.png..k48.png)> <out dir>
(Pillow + numpy: run the user-site Python WITHOUT -I)

Writes <out>/sheet-1.png (k 0-16), sheet-2.png (k 17-32), sheet-3.png (k 33-48), sheet-all.png and
metrics.json: per frame the distance between the mean colours (RGB euclidean) and the correlation of the
two images' luminance after downscaling to 40x36 (structure: face, box, bands), plus FULL-RESOLUTION
(640x576) measures:
  faceCellCorr / faceCellMAE: per character cell of the reference grid (lester.json), the cell's glyph brightness
    (85th-percentile luminance) in ours vs the reference: correlation and mean abs error in 0-255 levels;
  boxEdgeErr: the box outline's left/right/top/bottom edges located in both frames, worst offset in px;
  barEdgeErr: the bar fill's right edge, offset in px;
  STRUCTURE (frames 0, 6, 13, 20, 26; tools/lester/structure.py): over the face box [48,36,552,452]:
    ssim (ours blurred 0.8 px like the H.264 reference), edgeCorr (Sobel magnitude correlation, both smoothed 1 px),
    cellRMS (per-cell RMS pixel error over lit cells). If .audit/lester/ours-0f9c793 exists, the same is computed
    for it as an ungated baseline (the build before template matching).
  boxPixMAE: mean abs RGB error over the box rect [140,468,450,550] without the label band (rows 479-500: the
    text differs by design, SEARCHING vs INITIALIZING); labelBandMAE reports that band on its own. Ours is blurred
    with a 0.8 px Gaussian first: the reference is an H.264 frame whose 2 px lines are soft (65/99/50 across the box's
    top line), and 0.8 px is the radius that minimises the error (0.5: 10.5, 0.8: ~9.2, 1.1: 9.7 at k=11).
    boxPixMAERaw is the same without the blur.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

REF, OURS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
N = 49
LIMITS = {"meanDist": 12.0, "lumCorr": 0.80, "faceCellCorr": 0.80, "faceCellMAE": 12.0, "boxEdgeErr": 2.0, "barEdgeErr": 3.0, "boxPixMAE": 12.0,
          "ssim": 0.88, "edgeCorr": 0.90, "cellRMS": 14.0}
STRUCT_FRAMES = [0, 6, 13, 20, 26]
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import structure as ST  # noqa: E402
GRID = json.load(open(os.path.join(HERE, "..", "..", "src", "data", "lester.json"), encoding="utf-8"))["grid"]


def cell_p85(L):
    out = np.zeros((GRID["rows"], GRID["cols"]))
    for r in range(GRID["rows"]):
        ya = int(round(GRID["y0"] + r * GRID["cellH"])); yb = int(round(GRID["y0"] + (r + 1) * GRID["cellH"]))
        for c in range(GRID["cols"]):
            xa = int(round(GRID["x0"] + c * GRID["cellW"])); xb = int(round(GRID["x0"] + (c + 1) * GRID["cellW"]))
            if ya < 0 or xa < 0 or yb > L.shape[0] or xb > L.shape[1]:
                continue
            out[r, c] = np.percentile(L[ya:yb, xa:xb], 85)
    return out


def box_edges(L):
    cols = L[485:535, :].mean(axis=0)
    rows = L[:, 431:438].mean(axis=1)  # between the track (ends x 428) and the box edge (x 440)
    return [int(np.argmax(cols[120:200]) + 120), int(np.argmax(cols[400:480]) + 400), int(np.argmax(rows[462:492]) + 462), int(np.argmax(rows[530:562]) + 530)]


def bar_edge(L):
    xs = np.where(L[519:524, 160:432].mean(axis=0) > 110)[0]  # stop before the box's right outline (x 439-441)
    return int(xs.max() + 160) if len(xs) else None


def load(p):
    return Image.open(p).convert("RGB")


frames = []
pairs = []
for k in range(N):
    r = load(os.path.join(REF, "m%03d.png" % (k + 1)))
    o = load(os.path.join(OURS, "k%02d.png" % k))
    if o.size != r.size:
        o = o.resize(r.size)
    ra, oa = np.asarray(r).astype(float), np.asarray(o).astype(float)
    md = float(np.linalg.norm(ra.reshape(-1, 3).mean(0) - oa.reshape(-1, 3).mean(0)))
    rs = np.asarray(r.resize((40, 36), Image.BOX)).astype(float).mean(2).ravel()
    os_ = np.asarray(o.resize((40, 36), Image.BOX)).astype(float).mean(2).ravel()
    corr = float(np.corrcoef(rs, os_)[0, 1]) if rs.std() > 0.5 and os_.std() > 0.5 else 1.0
    rec = {"k": k, "refMean": "#%02x%02x%02x" % tuple(int(v) for v in ra.reshape(-1, 3).mean(0)), "oursMean": "#%02x%02x%02x" % tuple(int(v) for v in oa.reshape(-1, 3).mean(0)), "meanDist": round(md, 2), "lumCorr": round(corr, 3)}
    if k < 27:
        rl, ol = ra.mean(2), oa.mean(2)
        rc, oc = cell_p85(rl), cell_p85(ol)
        art = (rc > 12) | (oc > 12)
        rec["faceCellCorr"] = round(float(np.corrcoef(rc[art], oc[art])[0, 1]), 3)
        rec["faceCellMAE"] = round(float(np.abs(rc[art] - oc[art]).mean()), 2)
        rb, ob = box_edges(rl), box_edges(ol)
        rec["refBox"], rec["oursBox"] = rb, ob
        rec["boxEdgeErr"] = max(abs(a - b) for a, b in zip(rb, ob))
        re_, oe = bar_edge(rl), bar_edge(ol)
        rec["barEdgeErr"] = 0 if re_ is None and oe is None else (999 if (re_ is None) != (oe is None) else abs(re_ - oe))
        ob_ = np.asarray(o.filter(ImageFilter.GaussianBlur(0.8))).astype(float)
        keep = np.ones(550 - 468, bool); keep[479 - 468:501 - 468] = False
        diff = np.abs(ra[468:550, 140:450] - ob_[468:550, 140:450])
        raw = np.abs(ra[468:550, 140:450] - oa[468:550, 140:450])
        rec["boxPixMAE"] = round(float(diff[keep].mean()), 2)
        rec["boxPixMAERaw"] = round(float(raw[keep].mean()), 2)
        rec["labelBandMAE"] = round(float(diff[~keep].mean()), 2)
    frames.append(rec)
    pairs.append((k, r, o))


def sheet(ks, path, scale=0.5, per_row=2):
    w, h = int(640 * scale), int(576 * scale)
    pw = w * 2 + 6
    rows = (len(ks) + per_row - 1) // per_row
    im = Image.new("RGB", (per_row * (pw + 10), rows * (h + 18)), (48, 48, 48))
    d = ImageDraw.Draw(im)
    for i, k in enumerate(ks):
        _, r, o = pairs[k]
        x, y = (i % per_row) * (pw + 10), (i // per_row) * (h + 18)
        im.paste(r.resize((w, h), Image.LANCZOS), (x, y + 16))
        im.paste(o.resize((w, h), Image.LANCZOS), (x + w + 6, y + 16))
        f = frames[k]
        d.text((x + 2, y + 2), "k=%d  t=%.3fs   ref | ours   dMean %.1f  corr %.2f" % (k, k / 22, f["meanDist"], f["lumCorr"]), fill=(255, 230, 0))
    im.save(path)


sheet(list(range(0, 17)), os.path.join(OUT, "sheet-1.png"))
sheet(list(range(17, 33)), os.path.join(OUT, "sheet-2.png"))
sheet(list(range(33, 49)), os.path.join(OUT, "sheet-3.png"))
sheet(list(range(0, 49)), os.path.join(OUT, "sheet-all.png"), scale=0.25, per_row=5)

worst = max(frames, key=lambda f: f["meanDist"])
GRIDJ = json.load(open(os.path.join(HERE, "..", "..", "src", "data", "lester.json"), encoding="utf-8"))["grid"]


def structure_of(odir):
    out = []
    for k in STRUCT_FRAMES:
        r = np.asarray(load(os.path.join(REF, "m%03d.png" % (k + 1)))).astype(float).mean(2)
        o = np.asarray(load(os.path.join(odir, "k%02d.png" % k))).astype(float).mean(2)
        out.append({"k": k, "ssim": round(ST.ssim(r, o), 3), "edgeCorr": round(ST.edge_corr(r, o), 3), "cellRMS": round(ST.cell_err(r, o, GRIDJ), 2)})
    return out


structure = structure_of(OURS)
base_dir = os.path.join(os.path.dirname(OURS.rstrip("/\\")), "ours-0f9c793")
baseline = structure_of(base_dir) if os.path.isdir(base_dir) else None
run = [f for f in frames if f["k"] < 27]
summary = {"faceCellCorrMin": min(f["faceCellCorr"] for f in run), "faceCellCorrMean": round(sum(f["faceCellCorr"] for f in run) / len(run), 3),
           "faceCellMAEMax": max(f["faceCellMAE"] for f in run), "faceCellMAEMean": round(sum(f["faceCellMAE"] for f in run) / len(run), 2),
           "boxEdgeErrMax": max(f["boxEdgeErr"] for f in run), "barEdgeErrMax": max(f["barEdgeErr"] for f in run),
           "boxPixMAEMax": max(f["boxPixMAE"] for f in run), "labelBandMAEMax": max(f["labelBandMAE"] for f in run), "boxPixMAERawMax": max(f["boxPixMAERaw"] for f in run), "refBox": run[11]["refBox"], "oursBox": run[11]["oursBox"]}
summary["structure"] = {"ssimMin": min(x["ssim"] for x in structure), "edgeCorrMin": min(x["edgeCorr"] for x in structure), "cellRMSMax": max(x["cellRMS"] for x in structure)}
if baseline:
    summary["baseline0f9c793"] = {"ssimMin": min(x["ssim"] for x in baseline), "edgeCorrMin": min(x["edgeCorr"] for x in baseline), "cellRMSMax": max(x["cellRMS"] for x in baseline)}
m = {"limits": LIMITS, "frames": frames, "worst": worst, "minCorr": min(f["lumCorr"] for f in run), "summary": summary, "structure": structure, "baseline": baseline}
with open(os.path.join(OUT, "metrics.json"), "w", encoding="utf-8") as fh:
    json.dump(m, fh, indent=1)
print("sheets:", ", ".join(os.path.join(OUT, n) for n in ("sheet-1.png", "sheet-2.png", "sheet-3.png", "sheet-all.png")))
for f in frames:
    extra = "  faceCell r %.3f mae %5.2f  box %s/%s err %d  bar err %s  boxMAE %.1f" % (f["faceCellCorr"], f["faceCellMAE"], f["refBox"], f["oursBox"], f["boxEdgeErr"], f["barEdgeErr"], f["boxPixMAE"]) if "faceCellCorr" in f else ""
    print("  k=%2d dMean %5.1f corr %.3f%s" % (f["k"], f["meanDist"], f["lumCorr"], extra))
print("full-res summary:", json.dumps(summary))
for x in structure:
    b = next((y for y in (baseline or []) if y["k"] == x["k"]), None)
    print("  structure k=%2d  ours: ssim %.3f edge %.3f cellRMS %5.2f" % (x["k"], x["ssim"], x["edgeCorr"], x["cellRMS"]) + ("   | 0f9c793: ssim %.3f edge %.3f cellRMS %5.2f" % (b["ssim"], b["edgeCorr"], b["cellRMS"]) if b else ""))
