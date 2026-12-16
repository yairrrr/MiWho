"""Trim the ragged glow halo off a generated image and save it as an artwork slot.

Usage: python3 scripts/clean-art.py SOURCE.png SLOT_NAME [MAX_SIZE]   (e.g. crown, join, trophy)
The site adds its own glow, so only the solid object is kept.
"""
import sys
from pathlib import Path
from PIL import Image, ImageFilter

source, slot = sys.argv[1], sys.argv[2]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 520
image = Image.open(source).convert('RGBA')
solid = image.getchannel('A').point(lambda v: 255 if v >= 250 else 0)
mask = solid.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(7))
mask = mask.filter(ImageFilter.GaussianBlur(6)).point(lambda v: 0 if v < 118 else 255 if v > 138 else int((v - 118) * 12.75))
image.putalpha(mask.filter(ImageFilter.GaussianBlur(1)))
image = image.crop(image.getbbox())
image.thumbnail((size, size), Image.LANCZOS)
target = Path(__file__).parent.parent / 'src' / 'assets' / 'art' / f'{slot}.png'
image.save(target, optimize=True)
print(target, image.size)
