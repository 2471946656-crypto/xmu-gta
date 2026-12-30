"""Furong Lake, Sepang. X north, Y west, Z up. Dimensions in metres.

The shell is a fan of arches with a separate membrane and steelwork.
Keep the existing stone audience platform and seat fan in AcademicSports.
"""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from sepang import (f, Batch, Vector, sin, cos, pi, json, put, finish, blocks,
                    CUT, STONE, PLASTER, LIGHT, METAL, MASON)

RED, LACQUER, SILK = 'FurongSteel', 'FurongRail', 'FurongLining'
WOOD, GLAZE, TRIM = 'FurongBoards', 'FurongGlass', 'FurongTrim'
STEP = 'FurongSteps'
f.register({
    STEP: ('c6b7a3', .8), RED: ('b52537', .39, .24), LACQUER: ('ac2e29', .48, .19),
    SILK: ('f5ead9', .72), WOOD: ('784638', .67),
    GLAZE: ('314752', .18, .43), TRIM: ('e2e1de', .47, .14),
})
north, east = 417, -81
top = 1.51
guards = []


def sweep(m, mat, path, radius, sides=6, up=(0, 1, 0)):
    """Connected rings. Avoid a pair of caps at every change of slope."""
    path = [Vector(p) for p in path]
    points, faces = [], []
    for i, p in enumerate(path):
        tangent = (path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)]).normalized()
        across = tangent.cross(Vector(up)).normalized()
        vertical = tangent.cross(across)
        assert across.length > .99
        for k in range(sides):
            a = 2 * pi * k / sides
            points.append(p + radius * (cos(a) * across + sin(a) * vertical))
        if i:
            faces.extend(tuple((i - 1) * sides + j for j in face) for face in f.shell(sides))
    m.add(mat, points, faces, smooth=True)
    m.add(mat, points[:sides], [tuple(reversed(range(sides)))])
    m.add(mat, points[-sides:], [tuple(range(sides))])


def shell_point(a, v, offset=0):
    # The red bows fan out at the crown and meet at two concrete shoes.
    return (16.2 * sin(a), 1.62 - 1.18*v + (4.3 - 12.6*v)*cos(a),
            1.16 + (9.43 + 3.37*sin(pi*v)**.82 - .61*v)*cos(a) + offset)


def canopy():
    m = Batch()
    angles = [(i / 40 - .5) * pi for i in range(41)]
    for j in range(27):
        outer = j in (0, 26)
        sweep(m, RED, [shell_point(a, j/26) for a in angles],
              .215 if outer else .063, 12 if outer else 5)
    for j in range(1, 20):
        a = angles[2*j]
        sweep(m, RED, [shell_point(a, k/12, -.095) for k in range(13)], .047,
              up=(1, 0, 0))
    return m


def membrane():
    m = Batch()
    # Form a closed double skin, including the fascia at all four edges.
    rows, cols = 40, 12
    pts, faces = [], []
    for h in (-.245, -.327):
        for j in range(cols + 1):
            for i in range(rows + 1):
                pts.append(shell_point((i/rows - .5)*pi, j/cols, h))
    step = rows + 1
    n = step * (cols + 1)
    for j in range(cols):
        for i in range(rows):
            a = j*step + i
            q = (a, a + step, a + step + 1, a + 1)
            faces.extend((q, tuple(n + k for k in reversed(q))))
    edge = [j*step for j in range(cols)] + [cols*step+i for i in range(rows)]
    edge += [j*step+rows for j in range(cols, 0, -1)] + list(range(rows, 0, -1))
    for a, b in zip(edge, edge[1:] + edge[:1]):
        faces.append((a, a+n, b+n, b))
    m.add(SILK, pts, faces, smooth=True)
    for j in range(5):
        sweep(m, TRIM, [shell_point((i/40 - .5)*pi, j/4, -.382) for i in range(41)], .103, 8)
    for i in range(2, 40, 3):
        a = (i/40 - .5)*pi
        sweep(m, TRIM, [shell_point(a, j/12, -.358) for j in range(13)], .055, up=(1, 0, 0))
    # Two lighting bars follow the first and third arches.
    for k in (1, 3):
        sweep(m, METAL, [shell_point((i/40 - .5)*pi, k/4, -.56) for i in range(10, 31)], .06)
        for i in range(12, 29, 4):
            x, y, h = shell_point((i/40 - .5)*pi, k/4, -.56)
            m.lathe(METAL, x, y, [(h-.36, .175), (h-.09, .132), (h, .09)], 10)
            m.lathe(LIGHT, x, y, [(h-.386, .142), (h-.355, .15)], 10)
    return m


def shoe():
    m = Batch()
    m.box(MASON, 0, 0, -.75, 1.36, 2.45, 3.36)
    m.box(TRIM, 0, 0, .98, 1.46, 2.56, .21)
    m.box(RED, 0, 0, 1.154, .84, 1.92, .16)
    for s in (-1, 1):
        for y in (-.8, 0, .8):
            m.lathe(METAL, s*.34, y, [(1.23, .045), (1.3, .045)], 6)
    return m


# The first and last 18 bays form the curved lip. Leave a level 4.40 m
# chord in the middle so the ramp shares a straight joint with the stage.
mouth = 2.2
fore = 7.65
rim = [(14.02*cos(i*pi/40), 1.12 + 6.53*sin(i*pi/40))
       for i in range(41) if i < 18 or i > 22]
rim[18:18] = [(mouth, fore), (-mouth, fore)]
outline = rim + [(-14.02, -7.54), (14.02, -7.54)]
ramp = [(8.83, 1.287), (fore, top)]


def slab(m, poly, mat, low, high):
    n = len(poly)
    vs = [(x, y, h) for h in (low, high) for x, y in poly]
    m.add(mat, vs, f.shell(n) + [tuple(reversed(range(n))), tuple(range(n, 2*n))])


def platform():
    m = Batch()
    slab(m, outline, PLASTER, .81, top-.106)
    slab(m, outline, WOOD, top-.106, top)
    for x in (-10, -5, 0, 5, 10):
        for y in (-5, 1):
            m.lathe(MASON, x, y, [(-2.45, .34), (.85, .34)], 10)
    for a, b in zip(rim, rim[1:]):
        if a[1] == b[1]:
            continue
        m.bar(TRIM, (*a, top-.045), (*b, top-.045), .131, .13)
        x, y = a
        m.tube(TRIM, (x, y, .8), (x, y, top-.035), .055, n=7)
    for x in (-8, -4, 4, 8):
        m.box(METAL, x, -3.99, top+.012, .42, .18, .035)
        m.box(LIGHT, x, -3.99, top+.032, .36, .123, .018)
    # Sloping entry from the existing level and heel of the stone bevel.
    pts = [(x, y, h-d) for d in (.235, 0) for x, (y, h) in
           [(-mouth, ramp[1]), (mouth, ramp[1]), (mouth, ramp[0]), (-mouth, ramp[0])]]
    m.add(WOOD, pts, f.face6)
    for s in (-1, 1):
        m.bar(TRIM, (s*mouth, fore, top-.035), (s*mouth, ramp[0][0], ramp[0][1]-.035), .09, .09)
    return m

# A central flight spans the middle three seats of each row. Two
# 12 cm risers clear each 24 cm tier in my_academic_sports.py. The
# rear flight drops back to the level grass behind the fan.
aisle_half = 1.82
aisle_rail = 1.69
treads = []
for i in range(10):
    a = 8.86 + .365*i
    b = 8.86 + .365*(i+1) if i < 9 else 14.2
    treads.append((a, b, 1.405+.12*i))
for i in range(10):
    treads.append((14.2+.37*i, 14.2+.37*(i+1), 2.485-.124*(i+1)))


def aisle():
    m = Batch()
    for i, (a, b, h) in enumerate(treads):
        m.box(STEP, 0, (a+b)/2, (h+.96)/2, 2*aisle_half, b-a, h-.96)
        face = a if i < 10 else b
        direction = 1 if i < 10 else -1
        m.box(TRIM, 0, face+.036*direction, h-.02, 2*aisle_half+.014, .079, .047)
        if i % 3 == 0:
            for s in (-1, 1):
                m.box(LIGHT, s*1.47, face-.005*direction, h-.08, .35, .018, .034)
    # The crest is level. Rail supports sit on the treads, never on a seam.
    for s in (-1, 1):
        x = s*aisle_rail
        corners = [(8.96, 2.255), (12.245, 3.335), (13.93, 3.335), (17.63, 2.095)]
        sweep(m, METAL, [(x, d, h) for d, h in corners], .045, 8, up=(1, 0, 0))
        for i in (0, 3, 6, 9, 10, 13, 16, 19):
            a, b, h = treads[i]
            d = a+.10
            m.tube(METAL, (x, d, h-.02), (x, d, h+.85), .034, n=6)
        m.tube(METAL, (x, 13.93, 2.475), (x, 13.93, 3.335), .034, n=6)
    return m


put('Aisle', aisle, 'Amphitheatre', north, -99, 0, 0)


def backdrop():
    m = Batch()
    # Clear upper opening to the lake, flanked by the two access rooms.
    back = -4.48
    m.box(PLASTER, 0, back, top+2.18, 19.6, .32, 4.36)
    m.box(TRIM, 0, back, top+4.376, 19.64, .43, .087)
    m.box(CUT, 0, back, top+.126, 19.59, .38, .25)
    blocks.append([north, east-back, 19.6, .43])
    def lintel(x):
        # Intersect the glazing cap with the underside at the same Y.
        from math import asin
        a = asin(x/16.2)
        v = (1.62 + 4.3*cos(a) - back)/(1.18 + 12.6*cos(a))
        return shell_point(a, v, -.374)[2]

    for s in (-1, 1):
        x = s*11.055
        m.box(PLASTER, x, -3.16, top+2.18, 2.79, 3.02, 4.36)
        m.box(TRIM, x, -3.16, top+4.375, 2.86, 3.12, .09)
        blocks.append([north+x, east+3.16, 2.86, 3.12])
        # The outward face carries louvres. The dressing room doors face
        # the stage and the service walk behind the acoustic wall.
        for y in (-1.62, -4.70):
            m.box(METAL, x, y, top+1.065, 1.17, .099, 2.13)
            m.box(STONE, x, y, top+1.025, 1.02, .108, 2.05)
            m.box(METAL, x+.386, y, top+1.013, .14, .177, .039)
            m.box(METAL, x, y, top+2.46, .55, .194, .17)
            m.box(LIGHT, x, y, top+2.418, .48, .203, .061)
        m.box(METAL, s*12.465, -3.16, top+2.9, .052, 1.98, .74)
        for j in range(6):
            m.box(TRIM, s*12.497, -3.16, top+2.64+j*.112, .119, 1.85, .039, (0, s*.29, 0))
        # Glazed gable and dark transoms. Follow the falling roof line.
        for j in range(4):
            a, b = 7.68+1.15*j, 8.83+1.15*j
            za, zb = lintel(a), lintel(b)
            m.prism(GLAZE, [(s*a, 5.91), (s*b, 5.91), (s*b, zb), (s*a, za)], back, .094)
            m.bar(METAL, (s*a, back, 5.85), (s*a, back, za), .101, .146)
            m.bar(METAL, (s*a, back, za), (s*b, back, zb), .14, .18)
        m.bar(METAL, (s*b, back, 5.85), (s*b, back, zb), .101, .146)
        for h in (6.27, 6.78):
            m.tube(TRIM, (0, back, h), (s*7.69, back, h), .042, n=6)
    for i in range(-4, 5):
        m.box(TRIM, i*1.68, back, 6.32, .05, .05, .96)
    return m


def rail(m, a, b, n):
    # Keep the rear walk open. Stop short of the performance apron.
    guards.append([north+a[0], east-a[1], north+b[0], east-b[1]])
    for i in range(n+1):
        u = i/n
        x, y = (1-u)*a[0]+u*b[0], (1-u)*a[1]+u*b[1]
        m.lathe(TRIM, x, y, [(top, .074), (top+.12, .074), (top+.13, .04), (top+1.02, .04)], 7)
    for h in (.12, .55, 1.02):
        m.tube(TRIM, (*a, top+h), (*b, top+h), .047 if h > 1 else .028, n=7)


def gallery():
    m = Batch()
    rail(m, (-13.87, -7.4), (13.87, -7.4), 18)
    for s in (-1, 1):
        rail(m, (s*13.87, -7.4), (s*13.87, 1.12), 6)
    for i in range(-4, 5):
        x = i*2.9
        m.box(METAL, x, -7.41, 1.24, 1.56, .324, .14)
        m.box(LIGHT, x, -7.58, 1.24, 1.5, .048, .087)
    return m


for key, fn in [('Bows', canopy), ('Lining', membrane), ('Stage', platform),
                ('Backstage', backdrop), ('Walk', gallery)]:
    put(key, fn, 'Amphitheatre', north, east, 0, 0)
for sign in (-1, 1):
    put('Abutment', shoe, 'Amphitheatre', north + sign*16.2, east-1.03, 0, 0)

# A red footbridge crosses the neck of the lake. Both abutments extend
# past the two-metre terrain cells intersecting the edge of the water.
mid, bank, half, rail_y = 423, 28, 2.27, 2.12
sections = []
for i in range(31):
    t = 2*i/30 - 1
    sections.append((31*t, 1.01 + .033*t + 2.59*(1-t*t)))


def bridge():
    m = Batch()
    for (x0, h0), (x1, h1) in zip(sections, sections[1:]):
        m.add(WOOD, [(x, y, h-offset) for offset in (.215, 0)
                     for x, y, h in [(x0, -half, h0), (x1, -half, h1),
                                     (x1, half, h1), (x0, half, h0)]], f.face6)
        for side in (-1, 1):
            m.bar(METAL, (x0, side*1.59, h0-.414), (x1, side*1.59, h1-.414), .35, .438)
            for z in (-.436, -.285, -.13):
                m.bar(LACQUER, (x0, side*half, h0+z), (x1, side*half, h1+z), .138, .136)
    for s in (-1, 1):
        for j in range(7):
            sweep(m, LACQUER, [(x, s*rail_y, h+.165+.157*j) for x, h in sections],
                  .059 if j == 6 else .026)
        for i, (x, h) in enumerate(sections):
            m.box(LACQUER, x, s*rail_y, h+.524, .097, .117, 1.11)
            m.box(METAL, x, s*rail_y, h+.055, .184, .227, .13)
            if i % 3 == 0:
                m.box(METAL, x, s*rail_y, h+1.151, .223, .224, .184)
                m.box(LIGHT, x, s*rail_y, h+1.151, .23, .23, .081)
                m.box(LACQUER, x, s*rail_y, h+1.272, .268, .268, .066)
        m.box(MASON, s*30.38, 0, -.044, 1.14, 4.63, 1.69)
    return m


def pier():
    m = Batch()
    m.box(MASON, 0, 0, -3.51, 1.25, 3.36, 5.28)
    m.box(CUT, 0, 0, -.84, 1.59, 4.23, .423)
    for s in (-1, 1):
        m.box(METAL, 0, s*1.55, -.636, 1.32, .7, .139)
    return m


put('FurongBridge', bridge, 'Crossing', mid, bank, 0, 0)
for idx in (10, 20):
    x, h = sections[idx]
    put('Pier', pier, 'Crossing', mid+x, bank, h, 0)

finish('MY_Furong')
# Preserve the precise footprint and the piecewise linear deck profile.
# The player, follow camera and accessible entrances use this same mesh.
plan = {
    'walls': blocks, 'rails': guards,
    'aisle': {'x': north, 'z': -99, 'half': aisle_half, 'rail': aisle_rail,
              'steps': [[round(v, 4) for v in step] for step in treads]},
    'stage': {'height': top, 'outline': [[north+x, east-y] for x, y in outline]},
    'ramp': {'x': north, 'half': mouth, 'ends': [[east-y, h] for y, h in ramp]},
    'bridge': {'z': bank, 'half': half, 'rail': rail_y,
               'sections': [[mid+x, h] for x, h in sections]},
}
path = f.ROOT/'src/scene/MY_Furong.json'
path.write_text(json.dumps(plan, separators=(',', ':')).replace('],[', '],\n[')+'\n')
