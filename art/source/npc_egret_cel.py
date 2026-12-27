"""Original cel-style little egret. Cubic ink paths in the pixel bird's coordinate system."""
import math

from PIL import Image, ImageDraw, ImageFilter

if __package__:
    from .npc_egret import LOOP, MOTION, POSES, PREVIEW, ROOT, WINGS, motion_layer, save_motion, wing
else:
    from npc_egret import LOOP, MOTION, POSES, PREVIEW, ROOT, WINGS, motion_layer, save_motion, wing

PACK = ROOT / "public/npc/egret-cel"
SIZE = (448, 384)
S = 12
INK, SLATE, BLUE = "#324455", "#607787", "#9bb9cc"
MIST, LIGHT, SUN = "#d5e6e8", "#fffdf1", "#ffedc2"


def frame(name):
    im = Image.new("RGBA", (112*S, 96*S))
    d = ImageDraw.Draw(im)

    # Each segment is either an endpoint or two handles followed by an endpoint.
    def shape(color, start, *segments, width=0):
        points = [start]
        for seg in segments:
            if len(seg) == 2:
                points.append(seg)
                continue
            a, b = points[-1]
            c, e, f, g, h, j = seg
            for i in range(1, 25):
                t = i / 24
                u = 1 - t
                points.append((a*u**3 + 3*c*u*u*t + 3*f*u*t*t + h*t**3,
                               b*u**3 + 3*e*u*u*t + 3*g*u*t*t + j*t**3))
        xy = [(round(x*S), round(y*S)) for x, y in points]
        if width:
            d.line(xy, color, round(width*S), joint="curve")
        else:
            d.polygon(xy, color)

    def dot(x, y, r, color):
        d.ellipse(((x-r)*S, (y-r)*S, (x+r)*S, (y+r)*S), color)

    motion_layer(d, name, S, (INK, "#f3af46", BLUE, MIST, LIGHT))
    # Dark reed-like legs and ochre toes. The keyline ends at y=93.
    for x, k, foot, gold in [] if name in MOTION else [(39, 34, 37, "#c78140"), (51, 48, 51, "#f3af46")]:
        shape(INK, (x, 55), (k, 73), (foot, 90), width=1.45)
        dot(k, 73, 1.1, INK)
        shape(SLATE, (x+.4, 57), (k+.4, 73), (foot+.3, 89), width=.55)
        shape(gold, (foot-5, 92.3), (foot, 89), (foot+6, 90), (foot+9, 92.3),
              (foot+5, 91.3), (foot, 91.1))
        shape(SUN, (foot, 89.6), (foot+5, 90.4), width=.42)

    shape(BLUE, (7, 56), (27, 47), (46, 56), (39, 66), (35, 63),
          (20, 57), (12, 58), (16, 55))
    shape(MIST, (18, 50), (28, 40, 41, 37, 57, 42), (73, 50, 60, 65, 45, 63),
          (34, 62, 27, 55, 18, 50))
    shape(LIGHT, (43, 42), (54, 34, 69, 46, 61, 56), (62, 53), (56, 60),
          (57, 56), (52, 60), (54, 54))

    hx, hy, pitch, elbow, bend = (MOTION if name in MOTION else POSES)[name]
    # Outline the S-shaped neck with a tapered brush, then light the upper rim.
    for color, dx, dy, inset in [(MIST, 0, 0, 0), (LIGHT, .7, -.7, .94)]:
        for i in range(161):
            t = i / 160
            u = 1-t
            x, y = [a*u**3 + 3*b*u*u*t + 3*c*u*t*t + e*t**3
                    for a, b, c, e in zip((55, 49), elbow, bend, (hx-2, hy+1))]
            dot(x+dx, y+dy, 3.1 + 5*u**5 + 1.3*t**7 - inset, color)

    # Flight feathers, folded coverts and loose, wind-swept breeding plumes.
    shape(BLUE, (7, 53), (19, 50, 36, 32, 51, 43), (57, 50, 42, 59, 23, 59),
          (29, 56), (14, 57), (20, 54))
    shape(MIST, (5, 52), (18, 51, 31, 34, 48, 40), (58, 44, 51, 53, 38, 56),
          (43, 52), (34, 56, 29, 56, 23, 56), (31, 52), (22, 55, 13, 55, 5, 52))
    shape(LIGHT, (8, 50), (22, 49, 31, 33, 49, 40), (56, 43, 50, 49, 45, 50),
          (47, 46), (37, 52), (40, 48), (29, 52), (33, 48), (22, 51, 15, 52, 8, 50))
    for i in range(3):
        shape(LIGHT, (45-i*3, 40+i), (26, 34+i*3, 21, 50+i, 4+i*3, 46+i*3), width=.45)
        shape(BLUE, (23+i*6, 53+i), (29+i*6, 51+i), width=.35)
    shape(SUN, (21, 46), (31, 40, 38, 36, 48, 40), (31, 42))

    if name in WINGS:
        wing(d, name, S, (BLUE, MIST, LIGHT))

    angle = math.radians(pitch)
    c, s = math.cos(angle), math.sin(angle)

    def pt(x, y):
        return hx + c*x - s*y, hy + s*x + c*y

    for i in (0, 1):
        shape(LIGHT, pt(-2, -4+i), (*pt(-11, -6+i), *pt(-14, 4+i), *pt(-24+i*4, 1+i*4)),
              (*pt(-14, 6+i*3), *pt(-10, -2+i), *pt(-3, -1+i)))
    dot(hx, hy, 5.9, MIST)
    dot(hx, hy-.8, 5.35, LIGHT)
    shape(LIGHT, pt(-5, -2), (*pt(0, -10), *pt(7, -4), *pt(8, 0)), pt(3, 3), pt(-5, 1))
    shape(INK, pt(4, -1.7), pt(11, -1.3), pt(27, .5), pt(7, 2.2), pt(3, .9))
    shape(SLATE, pt(7, -1.4), pt(23, .2), pt(9, -.4))
    shape("#f4b247", pt(1, -1.8), pt(9, -.8), pt(6, .1), pt(7, 1), pt(2, .9))
    if name == "blink":
        shape(INK, pt(.3, -1), (*pt(1, .3), *pt(3, .4), *pt(4.2, -.8)), width=.6)
    else:
        for x, y, r, color in [(2.3, -.9, 2, INK), (2.3, -.8, 1.6, "#ffcd58"),
                               (2.6, -1, 1.23, "#202e3e"), (3, -1.6, .52, "white")]:
            dot(*pt(x, y), r, color)
    outline = Image.new("RGBA", im.size)
    outline.paste(INK, (0, 0, *im.size), im.getchannel("A").filter(ImageFilter.MaxFilter(15)))
    outline.alpha_composite(im)
    return outline.resize(SIZE, Image.Resampling.BOX)


def main():
    PACK.mkdir(parents=True, exist_ok=True)
    PREVIEW.mkdir(parents=True, exist_ok=True)
    sheet = Image.new("RGBA", (SIZE[0]*3, SIZE[1]*2))
    save_motion(PACK, frame)
    poses = {name: frame(name) for name in POSES}
    for i, (name, im) in enumerate(poses.items()):
        im.save(PACK / f"{name}.webp", lossless=True, exact=True)
        sheet.paste(im, (i%3*SIZE[0], i//3*SIZE[1]))
    sheet.save(PREVIEW / "cel-poses.png")
    loop = [poses[name] for name, _ in LOOP]
    loop[0].save(PREVIEW / "cel-loop.webp", save_all=True, append_images=loop[1:],
                 duration=[ms for _, ms in LOOP], loop=0, lossless=True, exact=True)


if __name__ == "__main__":
    main()
