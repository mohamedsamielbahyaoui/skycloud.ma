"""
Compose les visuels de la page d'accueil à partir des photos du catalogue :
les produits sont détourés puis posés sur des socles, dans un décor de studio.
  python3 scripts/make-scenes.py            → écrit public/brand/scenes/{hero,nouveautes,contact}.webp
Pour une autre boutique : changer les produits et les couleurs dans SCENES.
"""
import json, math, random, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/brand/scenes"
SS = 2  # suréchantillonnage pour des bords lisses


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def cutout(slug):
    """Détoure une photo sur fond blanc (remplissage depuis les bords), rogne au produit."""
    im = Image.open(ROOT / f"public/catalog/{slug}/1.webp").convert("RGB")
    w, h = im.size
    marker = (255, 0, 255)
    work = im.copy()
    for xy in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2)]:
        if min(work.getpixel(xy)) > 235 and work.getpixel(xy) != marker:
            ImageDraw.floodfill(work, xy, marker, thresh=38)
    # zones blanches enfermées (intérieur d'un bracelet, d'un arceau) : même traitement
    px = im.load()
    for y in range(8, h - 8, 8):
        for x in range(8, w - 8, 8):
            if work.getpixel((x, y)) != marker and all(min(px[x + dx, y + dy]) >= 251 for dx in (-6, 0, 6) for dy in (-6, 0, 6)):
                ImageDraw.floodfill(work, (x, y), marker, thresh=30)
    r, g, b = work.split()
    bg = ImageChops.multiply(ImageChops.multiply(r.point(lambda v: 255 if v == 255 else 0), g.point(lambda v: 255 if v == 0 else 0)), b.point(lambda v: 255 if v == 255 else 0))
    alpha = ImageChops.invert(bg).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.2))
    out = im.convert("RGBA")
    out.putalpha(alpha)
    return out.crop(alpha.point(lambda v: 255 if v > 40 else 0).getbbox())


def backdrop(w, h, top, bottom, glow, glow_xy, horizon):
    """Mur en dégradé, halo de lumière, sol légèrement plus clair sous la ligne d'horizon."""
    img = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(img)
    hy = int(h * horizon)
    for y in range(h):
        if y < hy:
            c = mix(top, bottom, (y / hy) ** 1.3 * 0.75)
        else:
            c = mix(mix(bottom, glow, 0.22), bottom, ((y - hy) / (h - hy)) ** 0.7)
        d.line([(0, y), (w, y)], fill=c)
    halo = Image.new("L", (w, h), 0)
    gx, gy = int(w * glow_xy[0]), int(h * glow_xy[1])
    rx, ry = int(w * 0.34), int(h * 0.5)
    ImageDraw.Draw(halo).ellipse([gx - rx, gy - ry, gx + rx, gy + ry], fill=150)
    halo = halo.filter(ImageFilter.GaussianBlur(w * 0.11))
    img = Image.composite(Image.new("RGB", (w, h), glow), img, halo)
    # vignette
    vig = Image.new("L", (w, h), 0)
    ImageDraw.Draw(vig).ellipse([-w * 0.25, -h * 0.35, w * 1.25, h * 1.35], fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(w * 0.12))
    img = Image.composite(img, Image.new("RGB", (w, h), mix(bottom, (0, 0, 0), 0.55)), vig)
    return img.convert("RGBA")


def podium(scene, cx, top_y, rx, height, color):
    """Socle cylindrique vu légèrement de dessus, avec son ombre au sol."""
    w, h = scene.size
    ry = int(rx * 0.26)
    base_y = top_y + height
    sh = Image.new("L", (w, h), 0)
    ImageDraw.Draw(sh).ellipse([cx - rx * 1.25, base_y - ry * 0.7, cx + rx * 1.45, base_y + ry * 1.5], fill=150)
    scene.paste((0, 0, 0, 255), (0, 0), sh.filter(ImageFilter.GaussianBlur(rx * 0.16)))
    L = Image.new("RGBA", (w * SS, h * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    X, T, B, RX, RY = cx * SS, top_y * SS, base_y * SS, rx * SS, ry * SS
    for i in range(-RX, RX):  # corps : plus sombre sur les côtés, reflet à gauche
        t = i / RX
        shade = 0.5 - 0.3 * math.cos((t + 0.35) * math.pi * 0.9)
        c = mix(color, (0, 0, 0), max(0.08, min(0.62, shade)))
        dy = RY * math.sqrt(max(0, 1 - t * t))
        d.line([(X + i, T + dy), (X + i, B + dy)], fill=c + (255,))
    d.ellipse([X - RX, T - RY, X + RX, T + RY], fill=mix(color, (255, 255, 255), 0.2) + (255,))
    d.ellipse([X - RX + 5 * SS, T - RY + 3 * SS, X + RX - 5 * SS, T + RY - 2 * SS], fill=mix(color, (255, 255, 255), 0.07) + (255,))
    scene.alpha_composite(L.resize((w, h), Image.LANCZOS))


def place(scene, slug, cx, bottom_y, height, rotate=0, flip=False):
    """Pose un produit : ombre de contact + ombre portée, puis le produit."""
    p = cutout(slug)
    if flip:
        p = p.transpose(Image.FLIP_LEFT_RIGHT)
    if rotate:
        p = p.rotate(rotate, expand=True, resample=Image.BICUBIC)
        p = p.crop(p.getbbox())
    p = p.resize((round(p.width * height / p.height), height), Image.LANCZOS)
    w, h = scene.size
    x, y = cx - p.width // 2, bottom_y - p.height
    contact = Image.new("L", (w, h), 0)
    ImageDraw.Draw(contact).ellipse([cx - p.width * 0.42, bottom_y - height * 0.035, cx + p.width * 0.46, bottom_y + height * 0.05], fill=215)
    scene.paste((0, 0, 0, 255), (0, 0), contact.filter(ImageFilter.GaussianBlur(height * 0.035)))
    drop = Image.new("L", (w, h), 0)
    drop.paste(p.getchannel("A").point(lambda v: v * 0.42), (x + int(height * 0.05), y + int(height * 0.045)))
    scene.paste((0, 0, 0, 255), (0, 0), drop.filter(ImageFilter.GaussianBlur(height * 0.06)))
    scene.alpha_composite(p, (x, y))
    return {"slug": slug, "x": round(cx / w, 4), "y": round((y + p.height * 0.5) / h, 4)}


def bubble(scene, box, color, tail_left=True, dots=True):
    """Bulle de discussion stylisée (bloc Contact)."""
    w, h = scene.size
    L = Image.new("RGBA", (w * SS, h * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    x0, y0, x1, y1 = [v * SS for v in box]
    r = (y1 - y0) // 2
    d.rounded_rectangle([x0, y0, x1, y1], radius=r, fill=color)
    tx = x0 + r * 0.7 if tail_left else x1 - r * 0.7
    d.polygon([(tx - r * 0.45, y1 - r * 0.35), (tx + r * 0.45, y1 - r * 0.35), (tx - (r * 0.5 if tail_left else -r * 0.5), y1 + r * 0.55)], fill=color)
    if dots:
        cy, gap, rad = (y0 + y1) // 2, (x1 - x0) / 5, r * 0.2
        for i in (1.5, 2.5, 3.5):
            d.ellipse([x0 + gap * i - rad, cy - rad, x0 + gap * i + rad, cy + rad], fill=(255, 255, 255, 235))
    L = L.resize((w, h), Image.LANCZOS)
    sh = L.getchannel("A").point(lambda v: v * 0.35).filter(ImageFilter.GaussianBlur(14))
    scene.paste((0, 0, 0, 255), (8, 14), sh)
    scene.alpha_composite(L)


def finish(scene, name):
    img = scene.convert("RGB")
    random.seed(7)
    noise = Image.effect_noise(img.size, 9).convert("RGB")  # grain léger : évite les bandes dans les dégradés
    img = Image.blend(img, ImageChops.overlay(img, noise), 0.5)
    OUT.mkdir(parents=True, exist_ok=True)
    img.save(OUT / f"{name}.webp", quality=88, method=6)
    print("✓", name, img.size)


def hero():
    W, H = 1920, 1100
    wall = rgb("#1F5FD6")
    s = backdrop(W, H, mix(wall, (0, 0, 0), 0.18), rgb("#0B1F4D"), rgb("#5C93FF"), (0.7, 0.42), 0.66)
    pc = rgb("#3E7BEA")
    podium(s, 1010, 800, 170, 150, pc)
    podium(s, 1650, 760, 185, 190, pc)
    podium(s, 1330, 640, 235, 310, pc)
    spots = [
        place(s, "jbl-tune-520bt", 1330, 652, 440),
        place(s, "apple-watch-series-11-gps-46-mm-aluminium-noir-de-jais-bracelet-sport-noir-m-l", 1010, 810, 300, rotate=-6),
        place(s, "soundpeats-air5-pro", 1650, 772, 215),
        place(s, "anker-zolo-30-w", 1180, 1045, 165),
        place(s, "usams-chargeur-gan-65-w-eu-noir-3-ports", 1500, 1060, 200, rotate=4),
    ]
    # positions des produits : la bannière y pose un point cliquable vers chaque fiche
    (ROOT / "src/components/home/hero-spots.json").write_text(json.dumps({"width": W, "height": H, "spots": spots}, indent=2) + "\n")
    finish(s, "hero")


def nouveautes():
    W, H = 1000, 760
    s = backdrop(W, H, rgb("#6A57E3"), rgb("#231A66"), rgb("#B4A6FF"), (0.62, 0.36), 0.6)
    pc = rgb("#8472F0")
    podium(s, 380, 400, 135, 120, pc)
    podium(s, 715, 330, 170, 190, pc)
    place(s, "kieslect-pura-ele-rose", 715, 340, 300, rotate=8)
    place(s, "ugreen-lightbuds-magic", 380, 410, 235)
    finish(s, "nouveautes")


def contact():
    W, H = 1000, 760
    s = backdrop(W, H, rgb("#12766B"), rgb("#082E36"), rgb("#58D6B8"), (0.6, 0.36), 0.6)
    podium(s, 640, 370, 200, 150, rgb("#1FA08C"))
    place(s, "ugreen-studio-plus", 640, 382, 330)
    bubble(s, (130, 90, 370, 180), (255, 255, 255, 60), tail_left=True)
    bubble(s, (200, 215, 400, 290), rgb("#25D366") + (255,), tail_left=False)
    finish(s, "contact")


if __name__ == "__main__":
    for f in (hero, nouveautes, contact):
        if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]:
            f()
