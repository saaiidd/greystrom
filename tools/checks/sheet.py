"""Side-by-side sheets from shots.mjs output: <name>-<w>-ours.png | <name>-<w>-ref.png -> <name>-<w>-sheet.jpg.
usage: python tools/checks/sheet.py .audit/shots [maxHeight]
Pages without a reference get a single-column sheet. Each column is scaled to the same width."""
import os, sys
from PIL import Image, ImageDraw

src = sys.argv[1]
max_h = int(sys.argv[2]) if len(sys.argv) > 2 else 6000
col_w = 560
names = sorted({f.rsplit("-", 1)[0] for f in os.listdir(src) if f.endswith("-ours.png")})
for stem in names:
    cols = [(label, os.path.join(src, f"{stem}-{label}.png")) for label in ("ours", "ref")]
    cols = [(l, p) for l, p in cols if os.path.exists(p)]
    ims = []
    for label, p in cols:
        im = Image.open(p).convert("RGB")
        k = col_w / im.width
        im = im.resize((col_w, max(1, int(im.height * k))), Image.LANCZOS)
        if im.height > max_h:
            im = im.crop((0, 0, col_w, max_h))
        ims.append((label, im))
    h = max(i.height for _, i in ims) + 28
    sheet = Image.new("RGB", (len(ims) * (col_w + 12) + 12, h + 12), (40, 44, 50))
    d = ImageDraw.Draw(sheet)
    for i, (label, im) in enumerate(ims):
        x = 12 + i * (col_w + 12)
        d.text((x, 8), f"{stem}  {label}", fill=(230, 232, 238))
        sheet.paste(im, (x, 28))
    sheet.save(os.path.join(src, f"{stem}-sheet.jpg"), quality=80)
    print(stem)
