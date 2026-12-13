"""
Visuels du diaporama d'accueil Sky Cloud (thème « cloud » bleu) :
les produits du catalogue, détourés, posés sur des socles au-dessus d'une mer de nuages.
  python scripts/make-hero-slides.py   → public/brand/scenes/slide-{produits,catalogue,contact}.webp
                                          + src/components/home/hero-spots.json (points cliquables de la 1re diapo)
Réutilise le détourage et les socles de make-scenes.py.
"""
import importlib.util, json, math, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("scenes", ROOT / "scripts/make-scenes.py")
S = importlib.util.module_from_spec(spec)
spec.loader.exec_module(S)
rgb, mix, podium, place, finish = S.rgb, S.mix, S.podium, S.place, S.finish

W, H = 1920, 1100
NAVY, BLUE, SKY, ICE = rgb("#061A4D"), rgb("#1F5FD6"), rgb("#4C9BFF"), rgb("#CFE6FF")


def sky(seed):
    """Ciel bleu profond -> azur, halo lumineux à droite, réseau de circuits et petites étoiles."""
    random.seed(seed)
    img = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(img)
    for y in range(H):
        t = y / H
        c = mix(NAVY, BLUE, min(1, t * 1.25)) if t < 0.8 else mix(BLUE, mix(BLUE, NAVY, 0.35), (t - 0.8) / 0.2)
        d.line([(0, y), (W, y)], fill=c)
    halo = Image.new("L", (W, H), 0)
    ImageDraw.Draw(halo).ellipse([W * 0.42, H * 0.05, W * 1.05, H * 0.85], fill=170)
    img = Image.composite(Image.new("RGB", (W, H), SKY), img, halo.filter(ImageFilter.GaussianBlur(220)))
    img = img.convert("RGBA")

    # circuits (comme les traits du logo) : lignes à angle droit terminées par une pastille
    net = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    nd = ImageDraw.Draw(net)
    for _ in range(16):
        x, y = random.randint(int(W * 0.35), W), random.randint(20, int(H * 0.5))
        pts = [(x, y)]
        for _ in range(random.randint(2, 4)):
            if random.random() < 0.5:
                x += random.choice([-1, 1]) * random.randint(60, 220)
            else:
                y += random.choice([-1, 1]) * random.randint(40, 140)
            pts.append((x, y))
        nd.line(pts, fill=(170, 210, 255, 70), width=3, joint="curve")
        for px, py in (pts[0], pts[-1]):
            nd.ellipse([px - 7, py - 7, px + 7, py + 7], outline=(190, 225, 255, 120), width=3)
    img.alpha_composite(net.filter(ImageFilter.GaussianBlur(0.6)))

    # étoiles / particules
    dots = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dd = ImageDraw.Draw(dots)
    for _ in range(90):
        x, y, r = random.randint(0, W), random.randint(0, int(H * 0.62)), random.choice([1.5, 2, 2.5, 3.5])
        dd.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, random.randint(70, 200)))
    img.alpha_composite(dots.filter(ImageFilter.GaussianBlur(0.8)))
    return img


def cloud_shape(layer, cx, cy, w, color):
    """Nuage : une base arrondie et quelques bosses."""
    d = ImageDraw.Draw(layer)
    h = w * 0.32
    d.rounded_rectangle([cx - w / 2, cy - h * 0.2, cx + w / 2, cy + h * 0.8], radius=h * 0.5, fill=color)
    for fx, fy, fr in ((-0.28, -0.05, 0.2), (-0.05, -0.32, 0.27), (0.22, -0.18, 0.21), (0.38, 0.08, 0.13)):
        r = w * fr
        d.ellipse([cx + w * fx - r, cy + h * fy - r, cx + w * fx + r, cy + h * fy + r], fill=color)


def clouds(img, seed):
    """Nuages lointains très doux + grand pictogramme nuage en filigrane (rappel du logo)."""
    random.seed(seed)
    far = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for _ in range(7):
        cloud_shape(far, random.randint(0, W), random.randint(int(H * 0.08), int(H * 0.5)), random.randint(260, 520), (225, 240, 255, 38))
    img.alpha_composite(far.filter(ImageFilter.GaussianBlur(18)))
    big = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cloud_shape(big, int(W * 0.8), int(H * 0.2), 760, (255, 255, 255, 26))
    img.alpha_composite(big.filter(ImageFilter.GaussianBlur(6)))
    return img


def sea(img, y, seed, rmin, rmax, top, bottom, blur=5, glow=True):
    """Banc de nuages gonflés : une rangée de bulles de tailles variées, éclairées par le haut."""
    random.seed(seed)
    mask = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(mask)
    x = -rmax
    while x < W + rmax:
        r = random.randint(rmin, rmax)
        cy = y + random.randint(-int(r * 0.35), int(r * 0.2))
        d.ellipse([x - r, cy - r, x + r, cy + r], fill=255)
        x += int(r * random.uniform(0.75, 1.15))
    d.rectangle([0, y, W, H], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(blur))
    fill = Image.new("RGBA", (W, H))
    fd = ImageDraw.Draw(fill)
    for yy in range(H):
        t = max(0.0, min(1.0, (yy - (y - rmax)) / (H - (y - rmax))))
        fd.line([(0, yy), (W, yy)], fill=mix(top, bottom, t ** 0.8) + (255,))
    # ombre douce sous chaque bosse : relief des nuages
    inner = mask.filter(ImageFilter.GaussianBlur(rmin * 0.6)).point(lambda v: 255 - v)
    relief = Image.composite(Image.new("RGBA", (W, H), mix(bottom, (40, 90, 190), 0.35) + (255,)), fill, inner.point(lambda v: min(255, v * 0.9)))
    if glow:
        halo = mask.filter(ImageFilter.GaussianBlur(45)).point(lambda v: v * 0.45)
        img.paste((170, 215, 255, 255), (0, 0), halo)
    img.alpha_composite(Image.composite(relief, Image.new("RGBA", (W, H), (0, 0, 0, 0)), mask))


def sea_back(img, seed):
    sea(img, int(H * 0.78), seed, 70, 130, rgb("#B9D8FF"), rgb("#6FA6F2"), blur=4)


def sea_front(img, seed):
    sea(img, int(H * 0.92), seed + 1, 55, 105, rgb("#FFFFFF"), rgb("#BCD7FA"), blur=4, glow=False)


def glass_podium(img, cx, top_y, rx, height):
    podium(img, cx, top_y, rx, height, rgb("#3D86F5"))
    # liseré lumineux sur le dessus du socle
    ry = int(rx * 0.26)
    rim = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(rim).ellipse([cx - rx, top_y - ry, cx + rx, top_y + ry], outline=(200, 230, 255, 200), width=4)
    img.alpha_composite(rim.filter(ImageFilter.GaussianBlur(1.2)))


def produits():
    """1re diapositive : téléviseur, routeur, caméra, webcam, chargeur et casque gaming (points cliquables)."""
    img = clouds(sky(5), 21)
    sea_back(img, 60)
    glass_podium(img, 1330, 640, 300, 260)
    glass_podium(img, 900, 790, 150, 130)
    glass_podium(img, 1760, 770, 140, 150)
    sea_front(img, 70)
    spots = [
        place(img, "samsung-55-qled-q7f", 1330, 650, 420),
        place(img, "tp-link-archer-ax53", 900, 800, 200),
        place(img, "ezviz-h6c-pro-3k", 1760, 780, 230),
        place(img, "logitech-c270-webcam-hd", 1080, 1000, 170),
        place(img, "samsung-chargeur-50w-duo", 1430, 1030, 190),
        place(img, "redragon-luna-h540", 1745, 1065, 300),
    ]
    (ROOT / "src/components/home/hero-spots.json").write_text(json.dumps({"width": W, "height": H, "spots": spots}, indent=2) + "\n")
    finish(img, "slide-produits")


def catalogue():
    """2e diapositive (« Tout notre catalogue ») : caméra solaire, routeur, disque dur, TV Stick et SSD."""
    img = clouds(sky(3), 11)
    sea_back(img, 40)
    glass_podium(img, 1010, 770, 170, 150)
    glass_podium(img, 1650, 735, 185, 185)
    glass_podium(img, 1330, 610, 235, 300)
    sea_front(img, 50)
    place(img, "seagate-ironwolf-4to-occasion", 1330, 622, 380)
    place(img, "tapo-c645d-kit-solaire", 1010, 780, 300)
    place(img, "tp-link-tl-wr846n", 1650, 747, 230)
    place(img, "xiaomi-tv-stick-4k", 1180, 1010, 190)
    place(img, "patriot-p210-512go", 1500, 1030, 200, rotate=4)
    finish(img, "slide-catalogue")


def contact():
    img = clouds(sky(9), 31)
    sea_back(img, 80)
    glass_podium(img, 1380, 700, 230, 220)
    sea_front(img, 90)
    place(img, "redragon-scream-h231", 1380, 712, 420)
    S.bubble(img, (900, 220, 1180, 320), (255, 255, 255, 235), tail_left=True, dots=False)
    bd = ImageDraw.Draw(img)
    for i in (1.5, 2.5, 3.5):  # points bleus dans la bulle blanche
        cx = 900 + 280 / 5 * i
        bd.ellipse([cx - 10, 260, cx + 10, 280], fill=BLUE + (255,))
    S.bubble(img, (1560, 300, 1820, 395), rgb("#25D366") + (255,), tail_left=False)
    # pastille téléphone et repère de carte
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    d.ellipse([930, 560, 1090, 720], fill=(255, 255, 255, 240))
    d.rounded_rectangle([985, 590, 1035, 690], radius=12, fill=BLUE + (255,))
    d.rounded_rectangle([992, 602, 1028, 670], radius=4, fill=(255, 255, 255, 255))
    d.ellipse([1004, 674, 1016, 686], fill=(255, 255, 255, 255))
    d.ellipse([1690, 520, 1810, 640], fill=rgb("#FF5A5F") + (255,))
    d.polygon([(1700, 600), (1800, 600), (1750, 700)], fill=rgb("#FF5A5F") + (255,))
    d.ellipse([1728, 558, 1772, 602], fill=(255, 255, 255, 255))
    sh = L.getchannel("A").point(lambda v: v * 0.3).filter(ImageFilter.GaussianBlur(14))
    img.paste((0, 0, 0, 255), (8, 14), sh)
    img.alpha_composite(L)
    finish(img, "slide-contact")


if __name__ == "__main__":
    produits()
    catalogue()
    contact()
