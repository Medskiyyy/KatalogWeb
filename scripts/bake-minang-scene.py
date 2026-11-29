"""Bake the Minang diorama: grade every layer once, merge the static sky, crop the moving layers to canvas boxes.

Run: python3 scripts/prep-minang.py  then  python3 scripts/bake-minang-scene.py
(prints the dioBox values used in NikahMinangGadangTemplate.tsx)
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

SRC = Path(__file__).resolve().parent.parent / "public/demo/minang-cinematic"
OUT = SRC / "scene"
W, H = 1080, 1920
SKY_SHIFT = 430

PLACE = {
    "kelapa-kiri": (150, 1230, 560),
    "kelapa-kanan": (930, 1230, 480),
    "halaman": (540, 1925, 1200),
    "rumah": (540, 1330, 1000),
    "rangkiang-kiri": (128, 1420, 140),
    "rangkiang-kanan": (952, 1428, 190),
    "tabia-kiri": (285, 1290, 330),
    "tabia-kanan": (795, 1290, 330),
    "payung-kiri": (262, 1390, 236),
    "payung-tiang-kiri": (256, 1700, 11.2),
    "payung-kanan": (818, 1390, 236),
    "payung-tiang-kanan": (824, 1700, 11.2),
    "semak-kiri": (70, 1592, 230),
    "semak-tengah-kiri": (300, 1602, 170),
    "semak-kanan": (1010, 1592, 230),
    "semak-tengah-kanan": (790, 1602, 170),
    "bingkai": (540, 1610, 330),
    "sawah": (540, 1960, 1080),
    "bedeng-kiri": (190, 1975, 520),
    "bedeng-kanan": (900, 1975, 540),
    "tanjung-kiri": (110, 430, 470),
    "tanjung-kanan": (975, 410, 450),
}

SOURCE = {
    "kelapa-kiri": "kelapa-kiri",
    "kelapa-kanan": "kelapa-kanan",
    "tabia-kiri": "tabia-kiri",
    "tabia-kanan": "tabia-kanan",
    "payung-kiri": "payung-atas",
    "payung-tiang-kiri": "payung-tiang",
    "payung-kanan": "payung-atas",
    "payung-tiang-kanan": "payung-tiang",
    "semak-kiri": "semak-kembang-sepatu",
    "semak-tengah-kiri": "semak-puring",
    "semak-kanan": "semak-kembang-sepatu",
    "semak-tengah-kanan": "semak-puring",
    "halaman": "halaman",
    "rumah": "rumah-gadang",
    "rangkiang-kiri": "rangkiang-tinggi",
    "rangkiang-kanan": "rangkiang-lebar",
    "bingkai": "bingkai-jendela",
    "sawah": "sawah-bajanjang",
    "bedeng-kiri": "bedeng-kiri",
    "bedeng-kanan": "bedeng-kanan",
    "tanjung-kiri": "tanjung-kiri",
    "tanjung-kanan": "tanjung-kanan",
}

FRAME_OPENING = (176, 177, 436, 748)
FLIP = {"semak-kanan", "semak-tengah-kanan", "payung-kanan", "payung-tiang-kanan"}


def grade(im):
    """One shared morning grade: a touch warmer, a touch more contrast, reds calmed."""
    rgb, a = im.convert("RGB"), im.getchannel("A")
    rgb = ImageEnhance.Contrast(rgb).enhance(1.05)
    rgb = ImageEnhance.Color(rgb).enhance(0.92)
    r, g, b = rgb.split()
    r = r.point(lambda v: min(255, round(v * 1.02)))
    b = b.point(lambda v: round(v * 0.96))
    out = Image.merge("RGB", (r, g, b)).convert("RGBA")
    out.putalpha(a)
    return out


def load(name):
    return Image.open(SRC / f"mng-{name}.webp").convert("RGBA")


def save(im, name, quality=84):
    im.save(OUT / f"{name}.webp", "WEBP", quality=quality, method=6)


def sky():
    raw = load("langit")
    out = Image.new("RGBA", (W, H))
    out.alpha_composite(raw.crop((0, SKY_SHIFT, W, H)), (0, 0))
    out.alpha_composite(raw.crop((0, H - 1, W, H)).resize((W, SKY_SHIFT)), (0, H - SKY_SHIFT))
    return grade(out).convert("RGB")


def main():
    OUT.mkdir(exist_ok=True)
    sky().save(OUT / "langit.webp", "WEBP", quality=84, method=6)
    Image.open(SRC / "mng-gulungan.webp").rotate(90, expand=True).save(OUT / "gulungan-v.webp", "WEBP", quality=84, method=6)
    boxes = {}
    for name, (cx, base, width) in PLACE.items():
        im = grade(load(SOURCE[name]))
        if name in FLIP:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        s = width / im.width
        im = im.resize((round(width), round(im.height * s)), Image.LANCZOS)
        x, y = round(cx - im.width / 2), round(base - im.height)
        x0, y0 = max(0, -x), max(0, -y)
        x1, y1 = min(im.width, W - x), min(im.height, H - y)
        im = im.crop((x0, y0, x1, y1))
        save(im, name)
        boxes[name] = (x + x0, y + y0, im.width, im.height)
        if name == "bingkai":
            ox0, oy0, ox1, oy1 = (round(v * s) for v in FRAME_OPENING)
            boxes["foto"] = (x + ox0, y + oy0, ox1 - ox0, oy1 - oy0)

    for name, b in boxes.items():
        print(f"{name}: dioBox{b}")
    poster(boxes)


ORDER = ["kelapa-kiri", "kelapa-kanan", "halaman", "rumah", "tabia-kiri", "tabia-kanan", "rangkiang-kiri", "rangkiang-kanan", "payung-tiang-kiri", "payung-kiri", "payung-tiang-kanan", "payung-kanan", "semak-kiri", "semak-tengah-kiri", "semak-kanan", "semak-tengah-kanan", "bingkai", "bedeng-kiri", "bedeng-kanan", "tanjung-kiri", "tanjung-kanan"]


def compose(boxes, photo=None):
    canvas = Image.open(OUT / "langit.webp").convert("RGBA")
    for name in ORDER:
        x, y, w, h = boxes[name]
        layer = Image.new("RGBA", (W, H))
        if name == "bingkai" and photo is not None:
            fx, fy, fw, fh = boxes["foto"]
            pic = photo.resize((fw, fh), Image.LANCZOS).convert("RGBA")
            mask = Image.new("L", (fw, fh))
            d = ImageDraw.Draw(mask)
            d.rectangle((0, fw // 2, fw, fh), fill=255)
            d.ellipse((0, 0, fw, fw), fill=255)
            pic.putalpha(mask)
            layer.paste(pic, (fx, fy))
            canvas.alpha_composite(layer)
            layer = Image.new("RGBA", (W, H))
        im = Image.open(OUT / f"{name}.webp").convert("RGBA")
        layer.paste(im, (x, y))
        canvas.alpha_composite(layer)
    return canvas


def poster(boxes):
    photo = Image.open(SRC.parent / "nikah-minang-couple.webp")
    canvas = compose(boxes, photo)
    canvas.convert("RGB").resize((540, 960), Image.LANCZOS).save(OUT / "poster.webp", "WEBP", quality=82, method=6)
    late = ImageEnhance.Brightness(canvas.convert("RGB")).enhance(1.06)
    glow = Image.new("RGB", (W, H), (255, 236, 196))
    mask = Image.new("L", (W, H))
    ImageDraw.Draw(mask).ellipse((-700, -500, 900, 1100), fill=90)
    late.paste(glow, (0, 0), mask.filter(ImageFilter.GaussianBlur(160)))
    late.resize((540, 960), Image.LANCZOS).save(OUT / "penutup.webp", "WEBP", quality=82, method=6)


if __name__ == "__main__":
    main()
