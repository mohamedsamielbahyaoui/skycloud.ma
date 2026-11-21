"""Uniformise les photos du catalogue : fond blanc, cadrage carré, marge identique.
Usage : python3 scripts/normalize-images.py   (relançable sans risque)
Les photos d'ambiance (bords non blancs) sont laissées telles quelles."""
import glob, sys
from PIL import Image, ImageChops, ImageFilter

SIZE, MARGIN, WHITE = 1000, 0.09, 244
done = skipped = 0
for f in sorted(glob.glob("public/catalog/**/*.webp", recursive=True)):
    im = Image.open(f)
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGBA", im.size, "white")
        im = Image.alpha_composite(bg, im)
    im = im.convert("RGB")
    w, h = im.size
    # Bords blancs ? (échantillon du contour)
    edge = [im.getpixel((x, y)) for x in range(0, w, max(1, w // 40)) for y in (0, h - 1)] + [im.getpixel((x, y)) for y in range(0, h, max(1, h // 40)) for x in (0, w - 1)]
    # Fond clair uniforme (blanc ou gris très clair) : on le ramène à du blanc pur
    bg = tuple(sorted(c[i] for c in edge)[len(edge) // 2] for i in range(3))
    white = sum(1 for c in edge if max(abs(c[i] - bg[i]) for i in range(3)) <= 9) / len(edge) if min(bg) >= 212 else 0
    if white >= 0.9 and min(bg) < 254:
        im = Image.merge("RGB", [ch.point(lambda v, m=bg[i]: min(255, round(v * 255 / (m - 3)))) for i, ch in enumerate(im.split())])
    if white < 0.9:
        # Photo d'ambiance : simple recadrage carré centré
        if w != h:
            s = min(w, h)
            im.crop(((w - s) // 2, (h - s) // 2, (w + s) // 2, (h + s) // 2)).save(f, "WEBP", quality=88, method=6)
        skipped += 1
        continue
    diff = ImageChops.difference(im, Image.new("RGB", im.size, "white")).convert("L").point(lambda v: 255 if v > 28 else 0)
    # On ignore les petits éléments isolés (logo en coin, poussières) pour cadrer sur le produit
    small = diff.resize((120, 120), Image.BOX).point(lambda v: 255 if v > 60 else 0).filter(ImageFilter.MinFilter(3))
    sb = small.getbbox()
    box = diff.getbbox()
    if sb and (sb[2] - sb[0]) * (sb[3] - sb[1]) > 120 * 120 * 0.02:
        k = (w / 120, h / 120)
        box = (max(0, int((sb[0] - 2) * k[0])), max(0, int((sb[1] - 2) * k[1])), min(w, int((sb[2] + 2) * k[0])), min(h, int((sb[3] + 2) * k[1])))
    if not box:
        continue
    crop = im.crop(box)
    inner = int(SIZE * (1 - 2 * MARGIN))
    k = inner / max(crop.size)
    crop = crop.resize((max(1, round(crop.width * k)), max(1, round(crop.height * k))), Image.LANCZOS)
    out = Image.new("RGB", (SIZE, SIZE), "white")
    out.paste(crop, ((SIZE - crop.width) // 2, (SIZE - crop.height) // 2))
    out.save(f, "WEBP", quality=88, method=6)
    done += 1
print(f"{done} photos recadrées, {skipped} photos d'ambiance conservées")
