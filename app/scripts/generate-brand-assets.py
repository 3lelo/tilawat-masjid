"""
Generates the app icon set from the brand mark (mihrab arch + sound wave).

    python scripts/generate-brand-assets.py

Writes into ./assets. Drawn at 4x and downsampled for clean anti-aliasing.
Geometry matches the SVG mark used in the design system (180x180 box).
"""
from PIL import Image, ImageDraw
import os

ASSETS = os.path.join(os.path.dirname(__file__), '..', 'assets')
SS = 4  # supersampling

FOREST_TOP = (85, 124, 103)
FOREST_BOTTOM = (62, 97, 80)
PALE = (231, 240, 233)
MIST = (169, 193, 216)
SPLASH_BG = (241, 245, 242)


def bezier(p0, p1, p2, p3, n=48):
    pts = []
    for i in range(n + 1):
        t = i / n
        mt = 1 - t
        x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


def arch_points():
    # M52 140 V84 C52 60 68 44 90 34 C112 44 128 60 128 84 V140
    pts = [(52, 140), (52, 84)]
    pts += bezier((52, 84), (52, 60), (68, 44), (90, 34))[1:]
    pts += bezier((90, 34), (112, 44), (128, 60), (128, 84))[1:]
    pts += [(128, 140)]
    # legs stop at the base line's centre
    return pts


WAVES = [((72, 104), (72, 120)), ((84, 88), (84, 128)), ((96, 96), (96, 124)), ((108, 106), (108, 118))]
BASE = ((40, 140), (140, 140))


def stroke(draw, pts, width, color, caps=True):
    draw.line(pts, fill=color, width=int(width), joint='curve')
    r = width / 2
    # Round every vertex: hides hairline notches where segments meet.
    for x, y in pts[1:-1]:
        draw.ellipse((x - r, y - r, x + r, y + r), fill=color)
    if caps:
        for x, y in (pts[0], pts[-1]):
            draw.ellipse((x - r, y - r, x + r, y + r), fill=color)


def draw_mark(img, box_px, offset, stroke_w=7.0, arch_color=PALE, base_color=MIST, base=True):
    """Draw the 180-unit mark scaled into box_px at offset (both in output px)."""
    draw = ImageDraw.Draw(img)
    s = box_px / 180.0
    ox, oy = offset
    tf = lambda p: (ox + p[0] * s, oy + p[1] * s)
    w = stroke_w * s
    # Arch legs end flush on the base line (no round caps poking below it).
    stroke(draw, [tf(p) for p in arch_points()], w, arch_color, caps=not base)
    for a, b in WAVES:
        stroke(draw, [tf(a), tf(b)], w, arch_color)
    if base:
        stroke(draw, [tf(BASE[0]), tf(BASE[1])], w * 0.72, base_color)


def gradient(size, top, bottom):
    img = Image.new('RGBA', (size, size))
    d = ImageDraw.Draw(img)
    for y in range(size):
        t = y / (size - 1)
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)) + (255,)
        d.line([(0, y), (size, y)], fill=c)
    return img


def rounded_mask(size, radius):
    m = Image.new('L', (size, size), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return m


def save(img, name, size):
    img.resize((size, size), Image.LANCZOS).save(os.path.join(ASSETS, name))
    print('wrote', name, size)


def main():
    # iOS / store icon: full-bleed square (the OS applies its own mask).
    n = 1024 * SS
    icon = gradient(n, FOREST_TOP, FOREST_BOTTOM)
    draw_mark(icon, n, (0, 0))
    save(icon, 'icon.png', 1024)

    # Android adaptive: background layer.
    n = 512 * SS
    save(gradient(n, FOREST_TOP, FOREST_BOTTOM), 'android-icon-background.png', 512)

    # Android adaptive: foreground — mark inside the 66% safe zone.
    fg = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    box = n * 0.62
    draw_mark(fg, box, ((n - box) / 2, (n - box) / 2 + n * 0.01))
    save(fg, 'android-icon-foreground.png', 512)

    # Android 13 themed (monochrome) icon.
    n = 432 * SS
    mono = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    box = n * 0.62
    draw_mark(mono, box, ((n - box) / 2, (n - box) / 2), arch_color=(255, 255, 255), base_color=(255, 255, 255))
    save(mono, 'android-icon-monochrome.png', 432)

    # Splash mark: rounded tile on transparent (splash background is set in app.json).
    n = 1024 * SS
    tile = gradient(n, FOREST_TOP, FOREST_BOTTOM)
    tile.putalpha(rounded_mask(n, int(n * 0.222)))
    draw_mark(tile, n, (0, 0))
    save(tile, 'splash-icon.png', 1024)

    # Web favicon.
    n = 196 * SS
    fav = gradient(n, FOREST_TOP, FOREST_BOTTOM)
    fav.putalpha(rounded_mask(n, int(n * 0.222)))
    draw_mark(fav, n, (0, 0), stroke_w=10, base=False)
    save(fav, 'favicon.png', 48)


if __name__ == '__main__':
    main()
