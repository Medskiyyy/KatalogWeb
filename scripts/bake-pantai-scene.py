"""Bake the beach diorama: size each layer to its canvas box and render the poster
(storefront thumbnail) and the closing backdrop.

Run: python3 scripts/prep-pantai.py first, then python3 scripts/bake-pantai-scene.py
(prints the dioBox values used in NikahPantaiTemplate.tsx)
"""
from pathlib import Path

from PIL import Image, ImageOps

SRC = Path(__file__).resolve().parent.parent / "public/demo/pantai-cinematic"
OUT = SRC / "scene"
W, H = 1080, 1920

# name: (source, x, y, display width); height follows the source aspect
PLACE = {
    "tebing": ("tebing-kelapa", -170, 700, 640),
    "gazebo": ("gazebo", 220, 1000, 640),
    "kelapa": ("kelapa-depan", 540, -230, 760),
    "bunga": ("bunga-depan", -105, 1655, 1291),
}
MIRROR = {"kelapa"}
# opening between the gazebo's front posts, in gazebo source px (836 wide): x 290-550, y 330-657
OPENING = (290, 330, 550, 657)
ORDER = ["tebing", "gazebo", "bunga", "kelapa"]


def load(name):
    return Image.open(SRC / f"pnt-{name}.webp").convert("RGBA")


def save(im, name, quality=84):
    im.save(OUT / f"{name}.webp", "WEBP", quality=quality, method=6)


def main():
    OUT.mkdir(exist_ok=True)
    load("langit-laut").convert("RGB").save(OUT / "langit-laut.webp", "WEBP", quality=84, method=6)

    boxes = {}
    for name, (src, x, y, w) in PLACE.items():
        im = load(src)
        h = w * im.height / im.width
        im = im.resize((round(w), round(h)), Image.LANCZOS)
        if name in MIRROR:
            im = ImageOps.mirror(im)
        save(im, name)
        boxes[name] = (x, y, w, round(h, 1))

    gx, gy, gw, _ = boxes["gazebo"]
    k = gw / 836
    x0, y0, x1, y1 = OPENING
    boxes["panel"] = (round(gx + x0 * k), round(gy + y0 * k), round((x1 - x0) * k), round((y1 - y0) * k))

    camar = load("camar")
    save(camar.resize((640, round(640 * camar.height / camar.width)), Image.LANCZOS), "camar", quality=88)
    kain = load("kain-tipis")
    save(kain, "kain", quality=82)

    for name, b in boxes.items():
        print(f"{name}: dioBox{b}")

    poster(boxes)


def poster(boxes):
    canvas = Image.open(OUT / "langit-laut.webp").convert("RGBA")
    for name in ORDER:
        x, y, _, _ = boxes[name]
        layer = Image.new("RGBA", (W, H))
        layer.paste(Image.open(OUT / f"{name}.webp").convert("RGBA"), (round(x), round(y)))
        canvas.alpha_composite(layer)
    canvas.convert("RGB").resize((540, 960), Image.LANCZOS).save(OUT / "poster.webp", "WEBP", quality=82, method=6)
    canvas.convert("RGB").resize((540, 960), Image.LANCZOS).save(OUT / "penutup.webp", "WEBP", quality=82, method=6)


if __name__ == "__main__":
    main()
