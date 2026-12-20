#!/usr/bin/env python3
"""Generate Yjun Play PWA icons (svg, 192, 512, maskable, apple-touch) and og-image.png."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)
PUB = ROOT / "public"

F_BOLD = "/workspace/.fonts/NanumSquareRoundB.ttf"
F_REG = "/workspace/.fonts/NanumSquareRoundR.ttf"

BG = (11, 16, 32, 255)
CYAN = (56, 225, 255)
VIOLET = (157, 123, 255)
PINK = (255, 92, 200)
AMBER = (255, 201, 77)
LIME = (182, 243, 92)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def make_icon(size, maskable=False):
    S = 2
    big = size * S
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    if maskable:
        d.rectangle([0, 0, big, big], fill=BG)
        scale = 0.70
    else:
        radius = int(big * 0.22)
        d.rounded_rectangle([0, 0, big - 1, big - 1], radius=radius, fill=BG)
        scale = 1.0

    # subtle corner glow
    glow = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([big * 0.05, -big * 0.15, big * 0.75, big * 0.55], fill=(56, 225, 255, 70))
    gd.ellipse([big * 0.4, big * 0.55, big * 1.05, big * 1.15], fill=(255, 92, 200, 60))
    glow = glow.filter(ImageFilter.GaussianBlur(big * 0.09))
    img = Image.alpha_composite(img, glow)
    d = ImageDraw.Draw(img)

    # center "button" circle with radial gradient cyan -> violet
    c = big / 2
    R = big * 0.30 * scale
    steps = 60
    for i in range(steps, 0, -1):
        t = i / steps
        col = lerp(VIOLET, CYAN, 1 - t)
        rr = R * t
        d.ellipse([c - rr, c - rr, c + rr, c + rr], fill=col + (255,))

    # outer ring glow
    ring = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring)
    rr = R * 1.18
    rd.ellipse([c - rr, c - rr, c + rr, c + rr], outline=(56, 225, 255, 180), width=max(2, int(big * 0.018)))
    ring = ring.filter(ImageFilter.GaussianBlur(big * 0.012))
    img = Image.alpha_composite(img, ring)
    d = ImageDraw.Draw(img)

    # lightning bolt inside the button
    pts = [
        (c + R * 0.12, c - R * 0.62),
        (c - R * 0.42, c + R * 0.08),
        (c - R * 0.05, c + R * 0.08),
        (c - R * 0.16, c + R * 0.62),
        (c + R * 0.42, c - R * 0.10),
        (c + R * 0.05, c - R * 0.10),
    ]
    d.polygon(pts, fill=(7, 10, 18, 255))

    # small orbiting pink dot
    pr = big * 0.055 * scale
    px, py = c + R * 1.28, c - R * 1.18
    d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=PINK + (255,))

    return img.resize((size, size), Image.LANCZOS)


def make_og():
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), (7, 10, 18))
    d = ImageDraw.Draw(img)

    # glow blobs
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([-160, -220, 560, 360], fill=(56, 225, 255, 95))
    gd.ellipse([760, -160, 1400, 320], fill=(255, 92, 200, 85))
    gd.ellipse([350, 420, 950, 900], fill=(157, 123, 255, 75))
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    img = Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")
    d = ImageDraw.Draw(img)

    # grid lines
    for x in range(0, W, 64):
        d.line([(x, 0), (x, H)], fill=(20, 28, 50), width=1)
    for y in range(0, H, 64):
        d.line([(0, y), (W, y)], fill=(20, 28, 50), width=1)
    # re-blend grid softly by overlaying base translucent
    over = Image.new("RGBA", (W, H), (7, 10, 18, 200))
    img = Image.alpha_composite(img.convert("RGBA"), over).convert("RGB")
    d = ImageDraw.Draw(img)

    f_brand = ImageFont.truetype(F_BOLD, 128)
    f_sub = ImageFont.truetype(F_BOLD, 40)
    f_pill = ImageFont.truetype(F_BOLD, 30)
    f_url = ImageFont.truetype(F_REG, 28)

    # brand: Yjun (white) + Play (pink)
    x, y = 84, 62
    d.text((x, y), "Yjun", font=f_brand, fill=(240, 246, 255))
    w1 = d.textlength("Yjun", font=f_brand)
    d.text((x + w1 + 28, y), "Play", font=f_brand, fill=PINK)

    # lightning badge
    bx, by, br = 1080, 128, 66
    for i in range(30, 0, -1):
        t = i / 30
        col = lerp(VIOLET, CYAN, 1 - t)
        rr = br * t
        d.ellipse([bx - rr, by - rr, bx + rr, by + rr], fill=col)
    pts = [
        (bx + br * 0.12, by - br * 0.62), (bx - br * 0.42, by + br * 0.10),
        (bx - br * 0.04, by + br * 0.10), (bx - br * 0.16, by + br * 0.62),
        (bx + br * 0.42, by - br * 0.12), (bx + br * 0.05, by - br * 0.12),
    ]
    d.polygon(pts, fill=(7, 10, 18))

    d.text((88, 232), "친구한테 링크 보내고, 바로 대결하자", font=f_sub, fill=(232, 237, 247))

    pills = [
        ("1. 절대 못 누르는 버튼", CYAN),
        ("2. 반응속도 & 5.00초 멈추기", AMBER),
        ("3. 순간 기억 그리드", LIME),
    ]
    py = 320
    for label, color in pills:
        tw = d.textlength(label, font=f_pill)
        pw = int(tw + 76)
        d.rounded_rectangle([88, py, 88 + pw, py + 66], radius=33, fill=(17, 24, 41), outline=color, width=2)
        d.ellipse([112, py + 24, 130, py + 42], fill=color)
        d.text((146, py + 12), label, font=f_pill, fill=(232, 237, 247))
        py += 84

    d.text((88, 566), "yjun-play.pages.dev  ·  Yjun Lab Shorts", font=f_url, fill=(147, 160, 189))

    img.save(PUB / "og-image.png", optimize=True)


def main():
    make_icon(192).save(OUT / "icon-192.png", optimize=True)
    make_icon(512).save(OUT / "icon-512.png", optimize=True)
    make_icon(512, maskable=True).save(OUT / "icon-maskable-512.png", optimize=True)
    make_icon(180).save(OUT / "apple-touch-icon.png", optimize=True)
    (OUT / "icon.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<defs><radialGradient id="g" cx="35%" cy="30%" r="80%">'
        '<stop offset="0" stop-color="#38e1ff"/><stop offset="1" stop-color="#9d7bff"/></radialGradient></defs>'
        '<rect width="64" height="64" rx="14" fill="#0b1020"/>'
        '<circle cx="32" cy="32" r="19" fill="url(#g)"/>'
        '<path d="M35 20 L24 34 h7 l-2 11 L42 30 h-7 z" fill="#070a12"/>'
        '<circle cx="54" cy="12" r="4" fill="#ff5cc8"/></svg>\n',
        encoding="utf-8",
    )
    make_og()
    print("icons:", sorted(p.name for p in OUT.glob("*")))
    print("og:", (PUB / "og-image.png").stat().st_size, "bytes")


if __name__ == "__main__":
    main()
