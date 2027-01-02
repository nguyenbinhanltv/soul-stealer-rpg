"""Cuts the same part out of the eight moments of several sheets and lays them under each other, to look closely:
  python scripts/verify/vfx/cat.py OUT.jpg x0,y0,x1,y1 SHEET.jpg [SHEET.jpg ...]
The four numbers are shares of a frame. Two rows of four moments for each sheet, in the order they are given."""
import sys
from PIL import Image

out, box, *sheets = sys.argv[1:]
box = [float(v) for v in box.split(',')]
rows = []
for sheet in sheets:
    im = Image.open(sheet)
    w, h = im.width // 2, im.height // 4
    cut = [im.crop((int(i % 2 * w + w * box[0]), int(i // 2 * h + h * box[1]), int(i % 2 * w + w * box[2]), int(i // 2 * h + h * box[3]))) for i in range(8)]
    tw, th = cut[0].size
    row = Image.new('RGB', (tw * 4, th * 2))
    for i, tile in enumerate(cut):
        row.paste(tile, (i % 4 * tw, i // 4 * th))
    rows.append(row)
whole = Image.new('RGB', (rows[0].width, sum(r.height + 8 for r in rows)))
y = 0
for row in rows:
    whole.paste(row, (0, y))
    y += row.height + 8
whole.save(out, quality=92)
print(out, whole.size)
