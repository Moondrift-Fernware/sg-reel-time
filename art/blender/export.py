"""Shrinks the renders to WebP and puts them where the app serves them from."""
import glob
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = os.path.join(HERE, "..", "work", "renders"), os.path.join(HERE, "..", "..", "app", "public", "art")
os.makedirs(OUT, exist_ok=True)
for name in ("phone", "wide"):
    Image.open(os.path.join(SRC, name + ".png")).convert("RGB").save(os.path.join(OUT, f"jetty-{name}.webp"), quality=84, method=6)
floaty = Image.open(os.path.join(SRC, "float.png"))
floaty.crop(floaty.getbbox()).resize((96, round(96 * (lambda b: (b[3] - b[1]) / (b[2] - b[0]))(floaty.getbbox())))).save(os.path.join(OUT, "float.webp"), quality=88)
for path in glob.glob(os.path.join(SRC, "fish-*.png")):
    im = Image.open(path)
    im = im.crop(im.getbbox())
    im.thumbnail((480, 384), Image.LANCZOS)
    im.save(os.path.join(OUT, os.path.basename(path).replace(".png", ".webp")), quality=86, method=6)
