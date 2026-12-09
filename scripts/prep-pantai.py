"""Key the raw Antigravity beach images into clean RGBA layers.

Reads _raw-pantai/*.png (git-excluded) and writes public/demo/pantai-cinematic/pnt-*.webp.
Run: python3 scripts/prep-pantai.py, then python3 scripts/bake-pantai-scene.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "_raw-pantai"
OUT = ROOT / "public/demo/pantai-cinematic"
W, H = 1080, 1920


def save(im, name, quality=86):
    im.save(OUT / f"pnt-{name}.webp", "WEBP", quality=quality, method=6)


def key_blue(name, solid=40, clear=110):
    """Blue-screen key: a pixel is background by how far its blue beats both red and green.
    Nothing in these subjects (white cloth, sand, palms, pink bougainvillea) is blue, so the
    spill is pulled down to the brighter of red and green."""
    im = Image.open(RAW / f"{name}.png").convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, _ = px[x, y]
            m = b - max(r, g)
            a = max(0, min(255, int((clear - m) * 255 / (clear - solid))))
            if m > 0:
                b = max(r, g)
            px[x, y] = (r, g, b, a)
    alpha = im.getchannel("A").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    im.putalpha(alpha)
    return im.crop(alpha.point(lambda a: 255 if a > 10 else 0).getbbox())


def gazebo():
    """Drop the pale sand patch the gazebo was generated on (it reads as a pasted disc on the
    beach) and put a soft contact shadow under the deck instead, so the deck sits on the sand."""
    im = key_blue("gazebo")
    px = im.load()
    # source px: deck boards end at y 795; below that keep only the corner legs and the steps
    keep = [(44, 88, 814), (752, 797, 814), (255, 588, 840)]
    for y in range(795, im.height):
        for x in range(im.width):
            if not any(x0 <= x <= x1 and y <= y1 for x0, x1, y1 in keep):
                r, g, b, _ = px[x, y]
                px[x, y] = (r, g, b, 0)
    for y in range(775, 795):
        for x in list(range(0, 44)) + list(range(798, im.width)):
            r, g, b, _ = px[x, y]
            px[x, y] = (r, g, b, 0)
    shadow = Image.new("RGBA", im.size)
    ImageDraw.Draw(shadow).ellipse((24, 792, im.width - 24, 838), fill=(78, 58, 34, 190))
    shadow = shadow.filter(ImageFilter.GaussianBlur(9))
    shadow.alpha_composite(im)
    return shadow


def botol():
    """Message bottle shot on magenta: key by how far red and blue both beat green (the clear
    glass keeps only its highlights), then lift the cork out into its own layer so it can pop."""
    im = Image.open(RAW / "botol.png").convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, _ = px[x, y]
            m = min(r, b) - g - 0.5 * abs(r - b)
            a = max(0, min(255, int((70 - m) * 255 / 48)))
            spill = min(r, b) - g
            if spill > 0:
                r -= spill
                b -= spill
            px[x, y] = (r, g, b, a)
    im.putalpha(im.getchannel("A").filter(ImageFilter.GaussianBlur(0.6)))
    bbox = im.getchannel("A").point(lambda a: 255 if a > 10 else 0).getbbox()
    box = (436, 78, 588, 236)
    mask = Image.new("L", im.size)
    mp = mask.load()
    for y in range(box[1], box[3]):
        for x in range(box[0], box[2]):
            r, g, b, a = px[x, y]
            if a > 40 and r > g + 12 and g > b + 8:
                mp[x, y] = 255
    # grow the cork mask over its light rim so no cut-out halo is left in the neck
    mask = mask.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1))
    cork = im.copy()
    cork.putalpha(Image.composite(im.getchannel("A"), Image.new("L", im.size), mask))
    body_alpha = im.getchannel("A").point(lambda a: a)
    bp, mk = body_alpha.load(), mask.load()
    for y in range(box[1] - 6, box[3] + 6):
        for x in range(box[0] - 6, box[2] + 6):
            bp[x, y] = bp[x, y] * (255 - mk[x, y]) // 255
    for y in range(box[1] - 6, 153):  # above the glass rim everything is cork
        for x in range(box[0] - 6, box[2] + 6):
            bp[x, y] = 0
    im.putalpha(body_alpha)
    body = im.crop(bbox)
    cork = cork.crop(bbox)
    scale = 360 / body.width
    size = (360, round(body.height * scale))
    return body.resize(size, Image.LANCZOS), cork.resize(size, Image.LANCZOS)


def kain():
    """Sheer white cloth shot on black: its brightness is its opacity; the colour is
    un-premultiplied so the folds stay white instead of turning grey."""
    im = Image.open(RAW / "kain-tipis.png").convert("RGB")
    px = im.load()
    out = Image.new("RGBA", im.size)
    po = out.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b = px[x, y]
            a = max(r, g, b)
            if a < 14:
                po[x, y] = (0, 0, 0, 0)
                continue
            k = 255 / a
            po[x, y] = (min(255, round(r * k)), min(255, round(g * k)), min(255, round(b * k)), min(255, round(a * 1.08)))
    return out


def langit():
    im = Image.open(RAW / "langit-laut.png").convert("RGB")
    big = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
    save(big.crop((0, 0, W, H)).convert("RGB"), "langit-laut", quality=84)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    langit()
    save(gazebo(), "gazebo")
    for name in ("tebing-kelapa", "kelapa-depan", "bunga-depan", "camar"):
        save(key_blue(name), name)
    save(kain(), "kain-tipis")
    body, cork = botol()
    save(body, "botol")
    save(cork, "botol-gabus")
