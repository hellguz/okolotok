"""Small copies of the pictures of the places for the cards of the front page; run after a picture has changed: python publish/make-cards.py"""
from pathlib import Path

from PIL import Image

here = Path(__file__).parent
widths = (400, 800)


def make_cards():
    (here / "cards").mkdir(exist_ok=True)
    for source in sorted(here.glob("*.jpg")):
        picture = Image.open(source).convert("RGB")
        for width in widths:
            size = (width, round(width * picture.height / picture.width))
            picture.resize(size, Image.LANCZOS).save(here / "cards" / f"{source.stem}-{width}.webp", quality=80, method=6)


make_cards()
