"""Trim the ragged glow halo off a generated image and save it as an artwork slot.

Usage: python3 scripts/clean-art.py SOURCE.png SLOT_NAME [MAX_SIZE] [INSET]   (e.g. crown, join, trophy)
INSET trims extra pixels off the edge when a glow is fused to the object;
pass "circle" for a round badge, which is cut as the largest clean circle.
The site adds its own glow, so only the solid object is kept.
"""
import sys
from pathlib import Path
from PIL import Image, ImageFilter

source, slot = sys.argv[1], sys.argv[2]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 520
circle = sys.argv[4:] == ['circle']
inset = int(sys.argv[4]) if len(sys.argv) > 4 and not circle else 0
image = Image.open(source).convert('RGBA')
solid = image.getchannel('A').point(lambda v: 255 if v >= 250 else 0)
# Step well inside the halo, round the outline off, then grow back to just
# inside the object's true edge so no ragged fringe survives.
core = solid.filter(ImageFilter.MinFilter(21 + 2 * inset))
smooth = core.filter(ImageFilter.GaussianBlur(9)).point(lambda v: 255 if v >= 128 else 0)
mask = smooth.filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(5)).point(lambda v: 255 if v >= 128 else 0)
if circle:
    import numpy as np
    from PIL import ImageDraw
    inside = np.array(solid) > 0
    ys, xs = np.nonzero(inside)
    cx, cy = xs.mean(), ys.mean()
    oy, ox = np.nonzero(~inside)
    radius = np.hypot(ox - cx, oy - cy).min() - 3
    mask = Image.new('L', image.size, 0)
    ImageDraw.Draw(mask).ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=255)
image.putalpha(mask.filter(ImageFilter.GaussianBlur(1.5)))
image = image.crop(image.getbbox())
image.thumbnail((size, size), Image.LANCZOS)
target = Path(__file__).parent.parent / 'src' / 'assets' / 'art' / f'{slot}.png'
image.save(target, optimize=True)
print(target, image.size)
