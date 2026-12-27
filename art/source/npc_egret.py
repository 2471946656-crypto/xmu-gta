"""Original pixel egret for Furong Lake (#38). Run with Pillow, no external art."""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / "public/npc/egret"
PREVIEW = ROOT / "docs/previews/npc-egret"
SIZE = (112, 96)
# Head centre, bill pitch in degrees, and the two bends of the neck.
POSES = {
    "watch": (62, 11, -9, (64, 37), (54, 24)),
    "stand": (65, 23, 5, (65, 44), (53, 33)),
    "blink": (65, 23, 5, (65, 44), (53, 33)),
    "lean":  (75, 36, 27, (65, 47), (62, 39)),
    "reach": (82, 51, 52, (66, 49), (73, 45)),
    "peck":  (83, 66, 72, (67, 51), (79, 55)),
}
# Milliseconds. The recovery is slower than the strike.
LOOP = [
    ("stand", 940), ("blink", 90), ("stand", 530), ("watch", 1120),
    ("stand", 620), ("lean", 270), ("reach", 90), ("peck", 210),
    ("reach", 170), ("lean", 320),
]
INK, SLATE, BLUE = "#23374e", "#486884", "#83a6bc"
SHADE, PALE, WHITE = "#b7d4e2", "#e2f3f7", "#fffef5"
OCHRE, GOLD, LEMON = "#bc6c26", "#f7b837", "#ffe67a"


# Shoulder stays registered while the primaries fan out through the beat.
# Each entry sets the tip of the leading feather and the spread of the fan.
WINGS = {"up": (28, 3, -19, 19), "lift": (10, 13, -5, 22),
         "level": (3, 34, 6, 21), "down": (12, 77, 24, 7)}
MOTION = {name: (74, 35, 2, (65, 45), (60, 38)) for name in WINGS}
MOTION.update(swim=(68, 28, 4, (65, 46), (55, 36)),
              paddle=(70, 31, 7, (65, 46), (57, 38)))


def wing(draw, name, scale, colors, far=False):
    """Lapped primaries on a bent leading edge; the far wing is foreshortened."""
    x, y, dx, dy = WINGS[name]
    if far:
        x, y, dx, dy = 52 + (44-x)*.72, 40+(y-45)*.84, -dx*.65, dy*.8
    shade, pale, white = colors

    def curve(a, b, c):
        for i in range(13):
            t = i/12
            yield tuple(round(scale*((1-t)**2*u + 2*t*(1-t)*v + t*t*w))
                        for u, v, w in zip(a, b, c))

    def feather(root, bend, tip, back, end, color):
        draw.polygon([*curve(root, bend, tip), *curve(tip, back, end)], color)

    root = (48, 43)
    high = -1 if name != "down" else 1
    joint = (51 if far else 33, 44 + high*max(10, abs(y-44)*.78))
    for i in range(6, -1, -1):
        t = i/6
        tip = (x + dx*t, y + dy*t)
        mid = (joint[0]+dx*t*.55, joint[1]+dy*t*.55)
        back = ((tip[0]+35)/2+dx*.12, (tip[1]+54)/2+dy*.15)
        feather(root, mid, tip, back, (36, 52), shade if i >= 4 else pale)
        edge = (tip[0]+dx*.09, tip[1]+dy*.09)
        feather(root, mid, tip, edge, (39, 47), pale if i >= 4 else white)
    for i in range(4, -1, -1):
        tip = (43+(x+dx*i/4-43)*.65, 46+(y+dy*i/4-46)*.66)
        feather((53, 46), joint, tip, (36, 48), (42, 53), white if i < 3 else pale)


def motion_layer(draw, name, scale, palette):
    ink, gold, shade, pale, white = palette
    if name not in WINGS:
        return
    wing(draw, name, scale, (ink, shade, pale), far=True)
    for i in (0, 4):
        draw.line([(scale*x, scale*y) for x, y in [(43, 55+i), (23, 60+i), (10, 62+i)]],
                  ink, 2*scale)
        draw.line([(10*scale, (62+i)*scale), (4*scale, (63+i)*scale)], gold, 2*scale)


def save_motion(pack, render):
    for name in MOTION:
        render(name).save(pack / f"{name}.webp", lossless=True, exact=True)


def frame(name):
    im = Image.new("RGBA", SIZE)
    d = ImageDraw.Draw(im)
    poly, line = d.polygon, d.line
    hx, hy, pitch, elbow, bend = (MOTION if name in MOTION else POSES)[name]

    motion_layer(d, name, 1, (INK, GOLD, BLUE, SHADE, PALE))
    # With the outline, both soles end at row 92. No pose translates the body.
    for x, knee, foot, color in [] if name in MOTION else [(38, 34, 37, OCHRE), (50, 48, 51, GOLD)]:
        line([(x, 58), (knee, 74), (foot, 89)], INK, 3)
        d.ellipse((knee-2, 72, knee+1, 75), INK)
        line([(x, 61), (knee, 73), (foot, 87)], SLATE)
        poly([(foot-5, 91), (foot, 88), (foot+9, 91)], color)
        line([(foot, 89), (foot+4, 89), (foot+7, 90)], LEMON)
        line([(foot, 89), (foot+3, 91)], color)

    # Trailing plumes, then the rounded breast.
    poly([(28, 44), (5, 54), (17, 53), (8, 58), (25, 55),
          (16, 60), (37, 56)], SHADE)
    poly([(21, 49), (31, 42), (43, 40), (58, 43), (64, 49),
          (62, 56), (54, 62), (40, 64), (30, 60), (18, 53)], SHADE)
    d.ellipse((29, 41, 63, 60), PALE)
    poly([(41, 45), (60, 43), (65, 55), (61, 53), (59, 60),
          (57, 57), (49, 61)], WHITE)

    # A tapered neck through four pixel-art control points.
    spine = [(53, 51, 8), (*elbow, 5), (*bend, 3), (hx-2, hy+1, 4)]
    samples = []
    for (x, y, r), (xx, yy, rr) in zip(spine, spine[1:]):
        n = max(abs(xx-x), abs(yy-y), 1)
        for i in range(n+1):
            samples.append(tuple(round(p + (q-p)*i/n) for p, q in zip((x,y,r), (xx,yy,rr))))
    # Paint each tonal band in one pass to avoid speckling at segment joins.
    for dx, dy, inset, color in [(0, 0, 0, SHADE), (1, -1, 1, WHITE)]:
        for a, b, w in samples:
            u, v, r = a+dx, b+dy, w-inset
            d.ellipse((u-r, v-r, u+r, v+r), color)

    # Layer the wing over the base of the neck.
    poly([(9, 52), (27, 42), (37, 39), (49, 41), (54, 46), (50, 53),
          (42, 57), (29, 58), (35, 54), (18, 56), (25, 52)], BLUE)
    poly([(10, 51), (28, 41), (37, 39), (49, 41), (53, 45), (49, 51),
          (38, 55), (42, 51), (26, 55), (33, 50), (18, 53), (24, 49)], PALE)
    poly([(14, 48), (29, 40), (39, 38), (49, 41), (51, 45), (45, 49),
          (46, 46), (36, 50), (39, 46), (27, 49), (33, 44)], WHITE)
    line([(27, 51), (34, 48)], SHADE)
    line([(36, 52), (42, 49)], SHADE)

    if name in WINGS:
        wing(d, name, 1, (BLUE, PALE, WHITE))

    # Rotate crest, bill and eye together about the skull, not about the feet.
    angle = math.radians(pitch)
    c, s = math.cos(angle), math.sin(angle)

    def pt(x, y):
        return hx + round(c*x - s*y), hy + round(s*x + c*y)

    poly([pt(-3,-5), pt(-12,-4), pt(-19,1), pt(-12,-1), pt(-4,-1)], PALE)
    line([pt(-5,-2), pt(-13,1), pt(-16,4)], WHITE)
    d.ellipse((hx-7, hy-6, hx+7, hy+6), PALE)
    d.ellipse((hx-6, hy-6, hx+6, hy+4), WHITE)
    poly([pt(4,-2), pt(11,-1), pt(26,1), pt(6,3)], INK)
    line([pt(7,-1), pt(18,0)], SLATE)
    poly([pt(3,0), pt(9,-1), pt(7,2), pt(3,2)], GOLD)
    ex, ey = pt(3,-1)
    if name == "blink":
        line([(ex-2,ey), (ex+2,ey)], INK)
    else:
        d.ellipse((ex-2, ey-2, ex+2, ey+2), GOLD)
        d.ellipse((ex-1, ey-1, ex+1, ey+1), INK)
        d.point((ex, ey-1), WHITE)

    # Single-pixel keyline keeps the pale feathers visible against bright skies.
    silhouette = im.getchannel("A").filter(ImageFilter.MaxFilter(3))
    outline = Image.new("RGBA", SIZE)
    outline.paste(INK, (0, 0, *SIZE), silhouette)
    outline.paste(im, mask=im)
    return outline


def main():
    PACK.mkdir(parents=True, exist_ok=True)
    PREVIEW.mkdir(parents=True, exist_ok=True)
    save_motion(PACK, frame)
    frames = {name: frame(name) for name in POSES}
    for name, im in frames.items():
        im.save(PACK / f"{name}.webp", lossless=True, exact=True)
    sheet = Image.new("RGBA", (SIZE[0]*3, SIZE[1]*2))
    for i, name in enumerate(POSES):
        sheet.paste(frames[name], (i%3*SIZE[0], i//3*SIZE[1]))
    sheet.resize((1008, 576), Image.Resampling.NEAREST).save(PREVIEW / "poses.png")
    loop = [frames[name].resize((448, 384), Image.Resampling.NEAREST) for name, _ in LOOP]
    loop[0].save(PREVIEW / "loop.webp", save_all=True, append_images=loop[1:],
                 duration=[ms for _, ms in LOOP], loop=0, lossless=True)


if __name__ == "__main__":
    main()
