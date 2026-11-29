"""Key the raw seri D images from Antigravity (_raw-d/) into mng-*.webp sources.

Run: python3 scripts/prep-minang.py
"""
import importlib.util
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "_raw-d"
DST = ROOT / "public/demo/minang-cinematic"

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("tio", ROOT / "scripts/prep-tionghoa-wedding.py")
tio = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tio)


def despill(im):
    """Pull leftover magenta out of soft edges and blade tips."""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            m = min(r, b) - g
            if a and m > 0:
                px[x, y] = (r - m, g, b - m, a if m < 40 or a == 255 else round(a * 0.5))
    return im


def green_tips(im):
    """Rice blade tips caught the magenta light; turn pink tips into pale straw green."""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and r > g and b > g * 0.85:
                px[x, y] = (round(g * 0.92), g, round(g * 0.62), a)
    return im


def save(im, name):
    im = despill(im)
    im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
    im.save(DST / f"{name}.webp", quality=90, method=6)
    print(name, im.size)


def drop_purple_ground(im, top):
    """Remove the magenta-tinted cast shadow under the stilts; the bake draws its own contact shadow."""
    px = im.load()
    for y in range(top, im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and b > g + 20 and (b > r + 10 or (r > g + 15 and b >= r - 20)):
                px[x, y] = (r, g, b, 0)
    return im


def main():
    DST.mkdir(parents=True, exist_ok=True)
    sky = Image.open(RAW / "d1-langit.png").convert("RGB").resize((1080, 1935), Image.LANCZOS)
    sky.crop((0, 0, 1080, 1920)).save(DST / "mng-langit.webp", quality=90, method=6)
    save(drop_purple_ground(tio.key(RAW / "d3-rumah-gadang.png", 120, 50), 640), "mng-rumah-gadang")
    save(tio.key(RAW / "d4-bingkai-jendela.png", 120, 50), "mng-bingkai-jendela")
    barns = tio.split(drop_purple_ground(tio.key(RAW / "d5-rangkiang.png", 120, 50), 640), 40)
    save(barns[0], "mng-rangkiang-tinggi")
    save(tio.key(RAW / "d5b-rangkiang.png", 120, 50), "mng-rangkiang-lebar")
    save(tio.key(RAW / "d6-halaman.png", 120, 50), "mng-halaman")
    tiers = tio.split_rows(tio.key_glow(RAW / "d7-sawah.png"), 20)
    for i, tier in enumerate(tiers):
        tier = tier.crop(tier.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
        cut = round(tier.width * 0.2)
        bottom = tier.height - (round(tier.height * 0.18) if i == len(tiers) - 1 else 0)
        save(green_tips(despill(tier.crop((cut, 0, tier.width - cut, bottom)))), f"mng-sawah-{i}")


def sheet(im, starts, width, top, bottom):
    """Cut equal cells that share one anchor so a steps() sprite does not jitter."""
    cells = [im.crop((x, top, x + width, bottom)) for x in starts]
    out = Image.new("RGBA", (width * len(cells), bottom - top))
    for i, cell in enumerate(cells):
        out.alpha_composite(cell, (i * width, 0))
    return despill(out)


def batch2():
    branches = tio.split(tio.key(RAW / "d8-tanjung.png", 120, 50), 40)
    save(branches[0], "mng-tanjung-kiri")
    save(branches[-1], "mng-tanjung-kanan")
    bird = tio.key(RAW / "d9-pipit.png", 120, 50)
    sheet(bird, [22, 358, 702, 1038], 340, 120, 600).save(DST / "mng-pipit-sheet.webp", quality=90, method=6)
    raw = Image.open(RAW / "d11-songket.png").convert("RGB")
    raw.crop((104, 96, 662, 1180)).resize((1080, 2097), Image.LANCZOS).crop((0, 0, 1080, 1920)).save(DST / "mng-songket.webp", quality=88, method=6)
    raw.crop((90, 1190, 680, 1240)).resize((1080, 92), Image.LANCZOS).save(DST / "mng-gulungan.webp", quality=88, method=6)
    save(tio.key(RAW / "d12-carano.png", 120, 50), "mng-carano")


def batch3():
    tower = tio.key(RAW / "d13-jam-gadang.png", 110, 45)
    box = tower.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    save(tower, "mng-jam-gadang")
    print("  dial centre in crop:", 385 - box[0], 830 - box[1])
    ducks = tio.key(RAW / "d14-itik.png", 120, 50)
    rows = tio.split_rows(ducks, 20)
    strip = rows[0].crop(rows[0].getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
    strip.crop((0, 0, 1260, strip.height)).save(DST / "mng-strip-itik.webp", quality=88, method=6)
    print("mng-strip-itik", (1260, strip.height))
    save(rows[1], "mng-itik")


def petals():
    """Four single tanjung flowers (d16) packed into a 4-cell sheet for the falling petals."""
    flowers = tio.split(tio.key(RAW / "d16-kelopak.png", 120, 50), 30)
    out = Image.new("RGBA", (256, 64))
    for i, flower in enumerate(flowers[:4]):
        flower = despill(flower.crop(flower.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()))
        flower.thumbnail((60, 60), Image.LANCZOS)
        out.alpha_composite(flower, (i * 64 + (64 - flower.width) // 2, (64 - flower.height) // 2))
    out.save(DST / "mng-kelopak-sheet.webp", quality=90, method=6)


def marawa_banner():
    """The still banner from frame 1 of the marawa sheet, without its pole, for the event flags."""
    raw = tio.key(RAW / "d10-marawa.png", 120, 50)
    banner = raw.crop((240, 98, 372, 700))
    save(despill(banner), "mng-marawa-kain")


def batch4():
    palms = tio.key(RAW / "d17-kelapa.png", 120, 50)
    palms = palms.crop((0, 0, palms.width, 640))
    px = palms.load()
    for y in range(palms.height):
        for x in range(palms.width):
            r, g, b, a = px[x, y]
            if 0 < a < 250 and r > g and b > g * 0.85:
                px[x, y] = (round(g * 0.9), g, round(g * 0.6), a)
    groups = tio.split(palms, 40)
    save(groups[0], "mng-kelapa-kiri")
    save(groups[-1], "mng-kelapa-kanan")
    bushes = tio.split(tio.key(RAW / "d18-semak.png", 120, 50), 10)
    save(bushes[0], "mng-semak-kembang-sepatu")
    save(bushes[1], "mng-semak-puring")

def gold_fringe(im):
    """Fringe and tassels caught the magenta; pull pinkish pixels back to gold."""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and r > g and b > g * 0.8:
                px[x, y] = (r, max(g, round(r * 0.78)), round(max(g, r * 0.78) * 0.4), a)
    return im


def drop_red(im, keep):
    """Erase the neighbouring swag's red velvet outside the kept column range; gold knots and tassels stay."""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and not keep(x) and r > g * 1.6 and r > b * 1.4:
                px[x, y] = (r, g, b, 0)
    return im


def batch5():
    umbrella = tio.key(RAW / "d20-payung.png", 120, 50)
    box = umbrella.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    umbrella = umbrella.crop(box)
    pole_x = (372 - box[0], 397 - box[0])
    canopy_bottom = 512 - box[1]
    save(gold_fringe(umbrella.crop((0, 0, umbrella.width, canopy_bottom))), "mng-payung-atas")
    save(umbrella.crop((pole_x[0] - 4, canopy_bottom - 120, pole_x[1] + 4, umbrella.height)), "mng-payung-tiang")
    print("  payung", umbrella.size, "canopy h", canopy_bottom, "pole x", pole_x)
    bunting = tio.key(RAW / "d21-tabia.png", 120, 50)
    save(drop_red(bunting.crop((40, 0, 600, bunting.height)), lambda x: x < 538), "mng-tabia-kiri")
    save(drop_red(bunting.crop((776, 0, 1336, bunting.height)), lambda x: x > 22), "mng-tabia-kanan")

if __name__ == "__main__":
    main()
    batch2()
    batch3()
    petals()
    marawa_banner()
    batch4()
    batch5()
