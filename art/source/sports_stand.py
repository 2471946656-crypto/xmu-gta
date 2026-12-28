"""Phase I stadium, flush field with raised grandstands, north portal & OSM P1-P4 ramps.

Coordinates: X north, Y west, Z=0 flush with the track/field datum (glTF z = -Y).
- Field & track sit flush at Z = 0.0 (no sunken 3 m pit).
- All seating banks, concourse apron, press pavilion, canopy, and curved terraces
  rise above field level from Z = 0.0 up to Z = +3.0 m (canopy crowns ~+9.7 m).
- Closed exterior concrete/brick podium wall (sunk to Z = -0.8 m to meet sloped edges).
- Wide 11.2 m open North Entrance Portal at X ~ 240, Y = 112 (flush Z = 0.0 entry).
- Two exterior east access stairs (X = 113.7, 162.3; Y = 34..42) climbing Z = 0 -> +3.0 m.
- Four underground garage ramps P1-P4 placed at the real OpenStreetMap corners
  (ODbL 1.0, projected from East Gate origin 24.610552, 118.315054; P4 shifted west
   from Y=20.85 to Y=29.0 to stay clear of the Jingxian Road sidewalk & avenue trees):
    P1 (SW): mouth (20.0, 166.9) descending +X to 35.0
    P2 (NW): mouth (257.5, 167.0) descending -X to 242.5
    P3 (SE): mouth (18.2, 66.3) descending +X to 33.2
    P4 (NE): mouth (257.0, 29.0) descending -X to 242.0
"""
from math import asin, atan, cos, sin, pi, hypot
import fabricate as f

LIFT = 3.0
NORTH_GATE_HALF = 5.6
AISLES = [round(92.1 + i * 5.4, 2) for i in range(18)]
EAST_STAIRS = [113.7, 162.3]
# Each tuple: (id, mouth_x, y, dir_x, mouth_z) where dir_x = +1 descends north, -1 descends south,
# and mouth_z is relative to stadium datum (-0.688) so every portal sits cleanly on terrainFloor.
GARAGE_PORTALS = [
    ('P1', 20.0, 166.9, 1, 0.0),
    ('P2', 257.5, 167.0, -1, 1.42),
    ('P3', 18.2, 66.3, 1, 0.24),
    ('P4', 257.0, 29.0, -1, 1.88),
]
RAMP_LEN = 15.0
RAMP_DROP = 2.25
RAMP_HALF_W = 1.85
RAMPS = [x for _, x, _, _, _ in GARAGE_PORTALS]

STAND = 'Tribune | concrete and gates'
ROOF = 'Tribune | canopy'
SEATS = 'Tribune | chairs'
PARK = 'Tribune | parking'
PEARL, BRICK, CUT = 'CampusPearl', 'CampusRed', 'CampusCut'
LAMP, VENT, GLASS = 'CampusLamp', 'CampusVent', 'CampusGlass'
WHITE, STEEL, RAIL = 'GrandIvory', 'GrandSteel', 'GrandRail'
BLUE, SKY, AQUA = 'SeatBlue', 'SeatAzure', 'TierAqua'
NAVY, YELLOW = 'GrandNavy', 'GrandYellow'


def walls():
    """glTF collision bounds ([minX, maxX, minZ, maxZ, height]); z_gl = -y_bl."""
    data = []
    # Top concourse front wall & press pavilion blocks (between clear 1.8 m aisles).
    for i in range(19):
        left = AISLES[i - 1] + .9 if i else 89.4
        right = AISLES[i] - .9 if i < 18 else 186.6
        data.append([left, right, -60.05, -52, LIFT + 3.9])
        if 6 <= i <= 12:
            data.append([max(121.8, left), min(154.2, right), -52, -41.9, LIFT + 6.8])
    # Exterior east podium wall (Y = 42), leaving clear 5.4 m openings at EAST_STAIRS.
    east_spans = [
        (89.4, EAST_STAIRS[0] - 2.7),
        (EAST_STAIRS[0] + 2.7, EAST_STAIRS[1] - 2.7),
        (EAST_STAIRS[1] + 2.7, 186.6),
    ]
    for a, b in east_spans:
        data.append([a, b, -42.3, -41.7, LIFT + 0.35])
    # East exterior stair side balustrades.
    for cx in EAST_STAIRS:
        for s in (-1, 1):
            data.append([cx + s * 2.8 - .12, cx + s * 2.8 + .12, -42.0, -34.0, LIFT + 0.9])
    # South / West / North outer stadium rim solid walls (keep North Gate |Y-112|<5.6 fully clear).
    g0, g1 = 112.0 - NORTH_GATE_HALF, 112.0 + NORTH_GATE_HALF
    for side_x, s in ((95.805, -1), (180.195, 1)):
        for k in range(36):
            t0, t1 = k / 36, (k + 1) / 36
            alpha = asin(6.405 / 60.0)
            ang0 = alpha + t0 * (pi - alpha)
            ang1 = alpha + t1 * (pi - alpha)
            x0, y0 = side_x + s * 60.0 * sin(ang0), 112.0 - 60.0 * cos(ang0)
            x1, y1 = side_x + s * 60.0 * sin(ang1), 112.0 - 60.0 * cos(ang1)
            lo_y, hi_y = min(y0, y1), max(y0, y1)
            pad_lo, pad_hi = 0.12, 0.12
            if s > 0:
                if lo_y >= g0 and hi_y <= g1:
                    continue
                if lo_y < g0 < hi_y:
                    hi_y, pad_hi = g0, 0.0
                elif lo_y < g1 < hi_y:
                    lo_y, pad_lo = g1, 0.0
            data.append([
                min(x0, x1) - 0.12, max(x0, x1) + 0.12,
                -(hi_y + pad_hi), -(lo_y - pad_lo),
                LIFT + 0.35,
            ])
    # West straight rim backing wall (X in [95.805, 180.195], Y = 172).
    data.append([95.5, 180.5, -172.4, -171.6, LIFT + 0.35])
    # North Entrance Portal twin piers (keep 11.2 m middle clear!).
    for s in (-1, 1):
        py = 112.0 + s * (NORTH_GATE_HALF + 0.95)
        data.append([238.6, 241.8, -(py + 0.95), -(py - 0.95), 5.8])
    # Four underground garage ramp side walls and closed shutter ends.
    for _, mx, my, dx, mz in GARAGE_PORTALS:
        x_end = mx + dx * RAMP_LEN
        lo_x, hi_x = min(mx, x_end), max(mx, x_end)
        for s in (-1, 1):
            wy = my + s * (RAMP_HALF_W + 0.12)
            data.append([lo_x, hi_x, -(wy + 0.12), -(wy - 0.12), mz + 1.1])
        sx0 = x_end - 0.2 if dx > 0 else x_end
        sx1 = x_end if dx > 0 else x_end + 0.2
        data.append([sx0, sx1, -(my + RAMP_HALF_W), -(my - RAMP_HALF_W), mz + 2.85])
    return [[round(v, 3) for v in row] for row in data]


def place(batch, name, collection, points):
    """Link in Blender, preserving shared mesh IDs for runtime batching."""
    first = batch.finish('STAND_' + name, collection)
    for i, p in enumerate(points):
        if i == 0:
            obj = first
        else:
            obj = first.copy()
            f.coll(collection).objects.link(obj)
        obj.location = p


def numbers(b, value, x, y, z, side, size=.31, axis='y'):
    """Draw digits facing along ±Y (default) or ±X (axis='x')."""
    s = str(value)
    bars = ((0, .44, .42, .085), (.22, .22, .085, .4), (.22, -.22, .085, .4),
            (0, -.44, .42, .085), (-.22, -.22, .085, .4), (-.22, .22, .085, .4), (0, 0, .42, .085))
    for n, digit in enumerate(s):
        for i in ('012345', '12', '01643', '01623', '5612', '05623', '056432', '012', '0123456', '012356')[int(digit)]:
            u, v, w, h = bars[int(i)]
            off = -side * (u + .74 * (n - (len(s) - 1) / 2)) * size
            if axis == 'y':
                b.box(WHITE, x + off, y, z + v * size, w * size, .012, h * size)
            else:
                b.box(WHITE, x, y + off, z + v * size, .012, w * size, h * size)


def steps():
    b = f.Batch()
    for i in range(20):
        y = 52 + .4 * i
        top = LIFT - .15 * (i + 1)
        b.box(PEARL, 0, y + .2, top - .28, 1.8, .4, .56)
        b.box(YELLOW, 0, y + .362, top + .002, 1.79, .044, .004)
    for x in (-.93, .93):
        for i in range(7):
            y = 52.08 + 1.29 * i
            z = LIFT - .375 * (y - 52)
            b.box(STEEL, x, y, z + .34, .046, .052, 1.13)
        b.tube(RAIL, (x, 52, LIFT + .41), (x, 60, LIFT - 2.59), .023, n=6)
        b.sweep(RAIL, [(x, 52, LIFT + .41), (x, 51.94, LIFT + .61), (x, 51.96, LIFT + .80),
                       (x, 52, LIFT + .91), (x, 60, LIFT - 2.09), (x, 60.04, LIFT - 2.19),
                       (x, 60.04, LIFT - 2.41), (x, 60, LIFT - 2.59)], .034, n=7)
    place(b, 'Stair20', STAND, [(x, 0, 0) for x in AISLES])

    b = f.Batch()
    # Elevated concourse deck at Z = +3.0 m with solid podium underneath (to Z = -0.8 m).
    b.box(CUT, 138, 47, LIFT - .21, 97.2, 10, .42)
    b.box(CUT, 138, 47, (LIFT - 0.8 - 0.42) * 0.5, 97.2, 10, LIFT - 0.42 + 0.8)
    # Terracotta accent trim & pearl coping along the exterior east podium face,
    # interrupted at both exterior access stairs so the top tread meets the deck cleanly.
    trim_spans = [
        (89.4, EAST_STAIRS[0] - 2.7),
        (EAST_STAIRS[0] + 2.7, EAST_STAIRS[1] - 2.7),
        (EAST_STAIRS[1] + 2.7, 186.6),
    ]
    for a, c in trim_spans:
        b.box(BRICK, (a + c) * .5, 41.95, 2.30, c - a, .12, .52)
        b.box(PEARL, (a + c) * .5, 41.92, LIFT + .12, c - a, .28, .24)
    # Protective railing along east edge except at the two exterior access stairs.
    rail_spans = [
        (89.6, EAST_STAIRS[0] - 2.7),
        (EAST_STAIRS[0] + 2.7, EAST_STAIRS[1] - 2.7),
        (EAST_STAIRS[1] + 2.7, 186.4),
    ]
    for a, c in rail_spans:
        b.box(RAIL, (a + c) * .5, 42.10, LIFT + .92, c - a, .06, .06)
        b.box(RAIL, (a + c) * .5, 42.10, LIFT + .52, c - a, .05, .05)
        n_posts = max(2, int((c - a) / 2.2))
        for k in range(n_posts + 1):
            px = a + (c - a) * k / n_posts
            b.box(STEEL, px, 42.10, LIFT + .48, .06, .06, .96)
    # Two wide exterior East access stairs climbing Z = 0 -> +3.0 m (Y = 34 -> 42),
    # with sloped cheek walls + pearl coping matching the stair pitch.
    for cx in EAST_STAIRS:
        for i in range(20):
            sy = 34.0 + i * 0.4
            top = 0.15 * (i + 1)
            b.box(PEARL, cx, sy + 0.2, (top - 0.4) * 0.5, 5.4, 0.4, top + 0.4)
            b.box(YELLOW, cx, sy + 0.04, top + 0.002, 5.36, 0.044, 0.004)
        for s in (-1, 1):
            sx = cx + s * 2.8
            for i in range(10):
                sy = 34.0 + i * 0.8
                h = 0.30 * (i + 1) + 0.28
                b.box(CUT, sx, sy + 0.4, (h - 0.4) * 0.5, 0.24, 0.82, h + 0.4)
                b.box(PEARL, sx, sy + 0.4, h + 0.04, 0.30, 0.84, 0.08)
            b.tube(RAIL, (sx, 34.0, 0.96), (sx, 42.0, LIFT + 0.96), 0.032, n=7)
            for k in range(5):
                py = 34.2 + k * 1.9
                pz = (py - 34.0) * 0.375
                b.box(STEEL, sx, py, pz + 0.52, 0.055, 0.055, 0.88)
    # Track-level drainage apron ring (Z = 0.0).
    b.box(CUT, 138, 60.5, -0.20, 97.2, 1, .40)
    for i, x in enumerate(AISLES):
        b.box(NAVY, x, 51.52, LIFT + .003, 1.17, .70, .006)
        for r in range(3):
            b.box(YELLOW, x, 51.32 + .14 * r, LIFT + .007, .96, .038, .004)
        b.box(VENT, x, 60.70, .002, 1.12, .23, .006)
        if i not in range(6, 12):
            pole = x + 1.314
            b.box(RAIL, pole, 52.06, LIFT + .47, .067, .067, 1.24)
            b.box(NAVY, pole, 52.06, LIFT + 1.12, .709, .102, .514)
            for side in (-1, 1):
                numbers(b, i + 1, pole, 52.123 if side > 0 else 51.997, LIFT + 1.12, side, .336)
    # Short drainage aprons close the crescent where the bowl meets a straight.
    for center, side in ((95.805, -1), (180.195, 1)):
        def seam(t):
            angle = asin(6.405 / 51) * t
            return center + side * 51 * sin(angle), 112 - 51 * cos(angle)
        for j in range(6):
            u, v = seam(j / 6), seam((j + 1) / 6)
            poly = [(*u, 0.0), (*v, 0.0), (v[0], 61, 0.0)]
            if j:
                poly.append((u[0], 61, 0.0))
            b.panel(CUT, poly if side < 0 else poly[::-1])
    for x in [89.434, 186.566]:
        for y in (52.12, 53.53, 54.93, 56.35, 57.77, 59.24):
            b.box(RAIL, x, y, LIFT + .385 - .375 * (y - 52), .052, .069, 1.1)
        for h in [.37, .65, .93]:
            b.tube(RAIL, (x, 52, LIFT + h), (x, 59.80, LIFT + h - 2.925), .032, n=7)
    b.finish('STAND_Apron', STAND)


def chair(b, x, shade):
    path = [(.243, .369, .202), (.215, .421, .221), (-.078, .385, .22),
            (-.153, .410, .214), (-.19, .513, .208), (-.218, .716, .217),
            (-.24, .782, .193)]
    ring = []
    for i, (y, z, w) in enumerate(path):
        for s in (-1, -.53, .53, 1):
            a = .038 * s * s
            ring.append((x + s * w, y + (a if i > 3 else 0), z + (a if i < 5 else -.44 * a)))
    top = [(j, j + 4, j + 5, j + 1) for i in range(len(path) - 1) for j in range(i * 4, i * 4 + 3)]
    count = len(ring)
    rim = [0, 1, 2, 3] + list(range(7, count, 4)) + [count - 2, count - 3] + list(range(count - 4, 0, -4))
    bottom = [(xx, yy - (.022 if i >= 12 else 0), zz - (.025 if i < 16 else 0))
              for i, (xx, yy, zz) in enumerate(ring)]
    walls_f = [(i, j, j + count, i + count) for i, j in zip(rim, rim[1:] + rim[:1])]
    b.add(shade, ring + bottom, top + [tuple(j + count for j in q[::-1]) for q in top] + walls_f, smooth=True)


def seats():
    for count, centers in [(7, [94.8 + 5.4 * i for i in range(17)]), (3, [90.3, 185.7])]:
        w = 3.6 if count == 7 else 1.8
        b = f.Batch()
        for i in range(10):
            y, top = 52.4 + i * .8, LIFT - .15 - .3 * i
            b.box(CUT, 0, y, top - .36, w, .8, .72)
            b.box(PEARL, 0, y + .392, top - .032, w, .041, .048)
            b.box(STEEL, 0, y, top + .323, w - .29, .131, .086)
            for side in [-1, 1]:
                x = side * (w * .5 - .41)
                b.box(STEEL, x, y, top + .15, .061, .132, .30)
                b.box(STEEL, x, y, top + .014, .114, .221, .028)
        for i in range(3):
            b.box(VENT, 0, 60.013, .026 + i * .038, w * .42, .026, .024)
        place(b, 'RakedBank' + str(count), STAND, [(x, 0, 0) for x in centers])
        for shade in (BLUE, SKY, AQUA):
            spots = []
            for x in centers:
                series = (BLUE, SKY) if abs(x - 138) < 16 else (AQUA, SKY)
                for i in range(10):
                    if shade == series[i in (2, 3, 7)]:
                        spots.append((x, 52.4 + i * .8, LIFT - .15 - .3 * i))
            if not spots:
                continue
            b = f.Batch()
            for j in range(count):
                chair(b, (j - (count - 1) * .5) * .472, shade)
            place(b, 'Row' + str(count) + shade, SEATS, spots)


def pavilion():
    b = f.Batch()
    b.box(PEARL, 138, 46.5, LIFT + 3.47, 32.62, 9.30, .24)
    for x in AISLES[6:12]:
        for y in [43.8, 46.5, 49.2]:
            b.box(LAMP, x, y, LIFT + 3.325, .92, .13, .05)
        for side in [-1, 1]:
            b.box(PEARL, x + side * .991, 46.5, LIFT + 1.68, .182, 9.04, 3.36)
            b.box(VENT, x + side * .993, 46.5, LIFT + 1.32, .197, 1.36, 2.64)
        for s in (-1, 1):
            y = 46.5 + s * 4.5
            b.box(CUT, x, y, LIFT + 3.03, 1.8, .19, .64)
            b.box(NAVY, x, y + s * .108, LIFT + 3.035, 1.74, .052, .54)
            numbers(b, AISLES.index(x) + 1, x, y + s * .143, LIFT + 3.035, s, .385)
            for side in (-1, 1):
                b.box(STEEL, x + side * 1.025, y + s * .169, LIFT + 2.03, .176, .139, .45)
                b.box(LAMP, x + side * 1.025, y + s * .247, LIFT + 2.03, .132, .035, .38)
    for i in range(7):
        x = 121.8 + 5.4 * i
        a, bx = max(x - 1.77, 121.8), min(x + 1.77, 154.2)
        c = (a + bx) * .5
        w = bx - a
        b.box(BRICK, c, 46.5, LIFT + 1.675, w, 9, 3.35)
        for s in (-1, 1):
            fy = 46.5 + s * 4.5
            b.box(CUT, c, fy, LIFT + .173, w, .24, .346)
            b.box(PEARL, x if 0 < i < 6 else x + (.165 if not i else -.165), fy, LIFT + 1.68, .33, .38, 3.36)
            for z in (.79, 2.56):
                b.box(PEARL, c, fy + s * .083, LIFT + z, w, .16, .10)
            for dx in (-1, 1):
                if (not i and dx < 0) or (i == 6 and dx > 0):
                    continue
                mid = x + dx * .923
                for off in [-.351, .351]:
                    x0, x1 = mid + off - .35, mid + off + .35
                    p = [(x0, fy + s * .05, LIFT + .84), (x1, fy + s * .05, LIFT + .84),
                         (x1, fy + s * .05, LIFT + 2.51), (x0, fy + s * .05, LIFT + 2.51)]
                    b.panel(GLASS, p if s < 0 else (p[1], p[0], p[3], p[2]), uv=[(0, 0), (1, 0), (1, 1), (0, 1)], color=.58 + .28 * off)
                for off in [-.703, 0, .703]:
                    b.box(STEEL, mid + off, fy + s * .085, LIFT + 1.68, .04, .067, 1.72)
                b.box(STEEL, mid, fy + s * .085, LIFT + 2.175, 1.45, .067, .044)
    for x, s in ((121.8, -1), (154.2, 1)):
        for y in (44.5, 48.5):
            b.box(VENT, x + s * .03, y, LIFT + 1.71, .08, 3, 1.63)
            for j in range(9):
                b.box(STEEL, x + s * .089, y, LIFT + 1.05 + j * .166, .071, 2.95, .054)
    b.finish('STAND_Club', STAND)


def nameplate(b, x, y, z, side, axis='y'):
    """Custom strokes for 一期运动场."""
    glyphs = [
        ['05 95'],
        ['10 17', '40 47', '01 51', '13 43', '15 45', '07 57', '18 09', '38 49',
         '59 64 60 90 99 89', '63 93', '66 96'],
        ['00 11', '03 13 17 08', '17 39 99', '40 80', '24 94', '54 37 87 76'],
        ['10 40', '02 42', '22 06 46 35', '70 58 49', '53 93 88 78'],
        ['03 33', '10 18', '09 37', '40 90 44 94 89 79', '64 47 36', '84 68 59'],
    ]
    if axis == 'y':
        b.box(STEEL, x, y, z, 4.63, .12, .953)
        b.box(NAVY, x, y + .076 * side, z, 4.54, .056, .86)
        for i, glyph in enumerate(glyphs):
            for stroke in glyph:
                pts = [(x - side * ((i - 2) * .80 + .069 * (int(u) - 4.5)), y + .124 * side, z - .069 * (int(v) - 4.5))
                       for u, v in stroke.split()]
                for a, c in zip(pts, pts[1:]):
                    b.bar(WHITE, a, c, .039, .039)
    else:
        b.box(STEEL, x, y, z, .16, 6.2, 1.22)
        b.box(NAVY, x + .09 * side, y, z, .06, 6.0, 1.08)
        for i, glyph in enumerate(glyphs):
            for stroke in glyph:
                pts = [(x + .14 * side, y + side * ((i - 2) * 1.06 + .088 * (int(u) - 4.5)), z - .088 * (int(v) - 4.5))
                       for u, v in stroke.split()]
                for a, c in zip(pts, pts[1:]):
                    b.bar(WHITE, a, c, .048, .048)


def canopy():
    b = f.Batch()
    def h(y):
        return LIFT + 5.73 + .078 * (y - 41)
    for y in (42.1, 50.9):
        b.box(PEARL, 0, y, LIFT + 4.44, .391, .42, 1.71)
        b.box(RAIL, 0, y, LIFT + 3.82, .47, .49, .18)
        b.box(STEEL, 0, y, LIFT + 5.21, .51, .54, .19)
    b.bar(RAIL, (0, 50.9, LIFT + 3.85), (0, 56, h(56) - 1.03), .176, .17)
    b.bar(RAIL, (0, 42.1, LIFT + 3.88), (0, 46, h(46) - 1.03), .13, .14)
    for side in (-1, 1):
        x = .175 * side
        b.bar(WHITE, (x, 41, h(41)), (x, 60, h(60)), .104, .11)
        b.bar(WHITE, (x, 41, h(41) - 1), (x, 60, h(60) - 1), .098, .095)
        for j in range(20):
            y = 41 + j * .95
            b.bar(WHITE, (x, y, h(y) - (j % 2)), (x, y + .95, h(y + .95) - (1 - j % 2)), .069, .07)
        for y in (41, 60):
            b.bar(WHITE, (x, y, h(y)), (x, y, h(y) - 1), .095, .09)
    for j in range(11):
        y = 41 + 1.9 * j
        b.box(RAIL, 0, y, h(y) - .96, .42, .074, .079)
    place(b, 'SteelTruss', ROOF, [(121.8 + 5.4 * i, 0, 0) for i in range(7)])
    b = f.Batch()
    pitch = atan(.078)
    b.box(WHITE, 138, 50.5, h(50.5) + .268, 33.84, 19.94, .172, (pitch, 0, 0))
    for i in range(48):
        b.box(WHITE, 121.55 + i * .70, 50.5, h(50.5) + .37, .056, 19.89, .06, (pitch, 0, 0))
    for i in range(11):
        y = 41 + i * 1.9
        b.box(RAIL, 138, y, h(y) + .117, 33.71, .11, .124)
    for y in (40.6, 60.4):
        b.box(WHITE, 138, y, h(y) + .20, 33.90, .124, .435)
        b.box(RAIL, 138, y + (.47 if y < 50 else -.47), h(y) - .98, 32.67, .090, .098)
    for y in (45, 53.4, 58.0):
        for x in (124.5, 135.3, 140.7, 151.5):
            b.box(STEEL, x, y, h(y) + .065, 2.12, .46, .134)
            b.box(LAMP, x, y, h(y) - .012, 2.00, .344, .035)
    for x in (136.34, 139.66):
        b.bar(STEEL, (x, 52.4, h(52.4) + .04), (x, 54.3, h(54.3) + .04), .095, .095)
        b.bar(STEEL, (x, 53.4, h(53.4) + .04), (x, 53.4, LIFT + 4.54), .061, .061)
    for y, s in ((41.85, -1), (53.4, 1)):
        nameplate(b, 138, y, LIFT + 4.12, s)
    b.finish('STAND_Wing', ROOF)


def north_portal():
    """Monumental 11.2 m wide open North Entrance Portal at X = 240, Y = 112 (Z = 0 flush)."""
    b = f.Batch()
    # Flat stone entrance apron connecting north plaza directly onto the red track (top Z = 0.0),
    # widened to tuck under the piers and cover the curved terrace cut ends cleanly.
    b.box(PEARL, 239.0, 112.0, -0.095, 17.0, 14.0, 0.19)
    # Twin pearl-concrete piers with terracotta recessed panels flanking the opening.
    for s in (-1, 1):
        py = 112.0 + s * (NORTH_GATE_HALF + 0.95)
        b.box(PEARL, 240.2, py, 2.75, 2.9, 1.9, 5.7)
        b.box(BRICK, 240.2, py - s * 0.02, 2.6, 2.98, 1.15, 4.4)
        b.box(CUT, 240.2, py, 0.35, 3.12, 2.12, 0.72)
        b.box(PEARL, 240.2, py, 5.72, 3.16, 2.16, 0.26)
        b.box(LAMP, 241.68, py, 4.15, .08, .32, .56)
        # Cheek return wall closing the sliver between curved terrace steps and pier (inner face at ±5.60).
        b.box(CUT, 236.8, 112.0 + s * (NORTH_GATE_HALF + 0.50), 1.45, 5.2, 1.0, 3.2)
        b.box(PEARL, 236.8, 112.0 + s * (NORTH_GATE_HALF + 0.50), 3.12, 5.25, 1.08, 0.16)
    # Overhead lintel beam and subtle cornice spanning the 11.2 m north portal.
    b.box(PEARL, 240.2, 112.0, 4.98, 2.6, 13.8, 1.12)
    b.box(WHITE, 240.2, 112.0, 5.66, 3.1, 14.3, 0.24)
    b.box(NAVY, 240.2, 112.0, 4.40, 2.64, 11.6, 0.14)
    nameplate(b, 241.52, 112.0, 5.02, 1, axis='x')
    nameplate(b, 238.88, 112.0, 5.02, -1, axis='x')
    b.finish('STAND_NorthPortal', STAND)


def ramps():
    """Four 15% descending underground parking ramps at real OSM corners (P1-P4)."""
    b = f.Batch()
    length = hypot(RAMP_LEN, RAMP_DROP)
    slope = atan(RAMP_DROP / RAMP_LEN)
    for idx, (label, mx, my, dx, mz) in enumerate(GARAGE_PORTALS):
        end_x = mx + dx * RAMP_LEN
        mid_x = (mx + end_x) * 0.5
        # Pitch around Y: descending toward +X -> positive angle; toward -X -> negative angle.
        pitch_y = slope if dx > 0 else -slope
        # Flat mouth apron grounded down with a skirt so sloped banks never expose an underside.
        b.box('Driveway', mx - dx * 1.995, my, mz - 0.09, 4.01, 4.2, 0.18)
        b.box(CUT, mx - dx * 1.995, my, mz - 0.72, 4.01, 4.24, 1.1)
        b.box(VENT, mx + dx * 0.3, my, mz + 0.004, 0.24, 3.2, 0.01)
        # Descending concrete ramp slab (exact top Z = mz at mx -> mz - RAMP_DROP at end_x).
        b.box('Driveway', mid_x, my, mz - RAMP_DROP * 0.5 - 0.08 / cos(slope), length, RAMP_HALF_W * 2, 0.16, (0, pitch_y, 0))
        # Side retaining walls and steel guardrails.
        for s in (-1, 1):
            wy = my + s * (RAMP_HALF_W + 0.12)
            b.box(CUT, mid_x, wy, mz - RAMP_DROP * 0.5, RAMP_LEN + 0.3, 0.24, RAMP_DROP + 0.65)
            b.box(RAIL, mid_x, wy, mz + 0.34, RAMP_LEN + 0.3, 0.26, 0.06)
            b.box(RAIL, mid_x, wy, mz + 0.86, RAMP_LEN + 0.3, 0.06, 0.06)
            for k in range(8):
                px = mx + dx * (k * RAMP_LEN / 7)
                b.box(STEEL, px, wy, mz + 0.58, 0.06, 0.06, 0.56)
            b.box(YELLOW, mid_x, my + s * (RAMP_HALF_W - 0.16), mz - RAMP_DROP * 0.5 + 0.01, length, 0.08, 0.012, (0, pitch_y, 0))
        # Underground roll-up shutter closing the portal end cleanly.
        b.box(PEARL, end_x + dx * 0.12, my, mz - RAMP_DROP * 0.45, 0.24, RAMP_HALF_W * 2 + 0.4, RAMP_DROP + 1.2)
        b.box(VENT, end_x - dx * 0.02, my, mz - RAMP_DROP * 0.5 + 0.15, 0.08, RAMP_HALF_W * 2 - 0.1, 2.35)
        for j in range(13):
            b.box(STEEL, end_x - dx * 0.07, my, mz - RAMP_DROP + 0.12 + j * 0.18, 0.03, RAMP_HALF_W * 2 - 0.1, 0.04)
        # Overhead portal header canopy and navy P1-P4 signage facing the approach.
        hx = mx + dx * 1.4
        b.box(WHITE, hx, my, mz + 2.75, 2.8, RAMP_HALF_W * 2 + 0.8, 0.20)
        for s in (-1, 1):
            b.box(STEEL, hx, my + s * (RAMP_HALF_W + 0.12), mz + 1.38, 0.18, 0.18, 2.76)
        sx = hx - dx * 1.38
        b.box(NAVY, sx, my, mz + 2.48, 0.12, RAMP_HALF_W * 2 + 0.4, 0.58)
        # Draw 'P' + number left-to-right on the incoming-facing face of the portal sign.
        # Looking along +X (dx=+1), viewer left is +Y; looking along -X (dx=-1), left is -Y.
        fx = sx - dx * 0.07
        left = dx
        b.box(WHITE, fx, my + left * 0.34, mz + 2.48, .012, .038, .36)
        b.box(WHITE, fx, my + left * 0.23, mz + 2.64, .012, .22, .04)
        b.box(WHITE, fx, my + left * 0.23, mz + 2.48, .012, .22, .04)
        b.box(WHITE, fx, my + left * 0.13, mz + 2.56, .012, .038, .19)
        numbers(b, idx + 1, fx, my - left * 0.26, mz + 2.48, left, .40, axis='x')
        b.box(LAMP, hx, my, mz + 2.63, 0.24, 1.8, 0.06)
        # Yellow guide chevrons on the ramp slope.
        for j in range(5):
            cx = mx + dx * (2.2 + j * 2.4)
            cz = mz - (RAMP_DROP / RAMP_LEN) * (2.2 + j * 2.4) + 0.015
            for s in (-1, 1):
                b.bar(YELLOW, (cx - dx * 0.45, my + s * 0.72, cz + 0.0675), (cx + dx * 0.45, my, cz - 0.0675), 0.07, 0.012)
    b.finish('STAND_ParkingPortals', PARK)


def terraces():
    """Raised curved stadium bowl (Z = 0 -> +3.0 m) + closed solid exterior retaining wall."""
    b = f.Batch()

    def segment(r, h, a, d):
        points = [(x, y, z) for z in (h - .41, h) for (x, y) in (a[0], a[1], d[1], d[0])]
        b.add(AQUA if r % 3 else SKY, points, f.face6)

    def wall_quad(a, d, z0=-0.80, z1=LIFT + 0.32, out_sign=1):
        # Solid exterior facade offset 0.18 m outside the r=60.0 blue tier back
        # (with brick/pearl relief at +0.26 m and a solid top cap) so zero z-fighting occurs at range.
        dx_w, dy_w = d[0] - a[0], d[1] - a[1]
        lw = hypot(dx_w, dy_w) or 1.0
        # Compute outward unit normal pointing away from the oval interior center.
        mx_w, my_w = 0.5 * (a[0] + d[0]), 0.5 * (a[1] + d[1])
        cx_w = 95.805 if mx_w < 95.805 else (180.195 if mx_w > 180.195 else mx_w)
        nx, ny = -dy_w / lw, dx_w / lw
        if nx * (mx_w - cx_w) + ny * (my_w - 112.0) < 0:
            nx, ny = -nx, -ny
        def emit_band(mat, off, lo, hi):
            p0 = (a[0] + nx * off, a[1] + ny * off)
            p1 = (d[0] + nx * off, d[1] + ny * off)
            b.panel(mat, [(p0[0], p0[1], lo), (p1[0], p1[1], lo), (p1[0], p1[1], hi), (p0[0], p0[1], hi)])
            b.panel(mat, [(p1[0], p1[1], lo), (p0[0], p0[1], lo), (p0[0], p0[1], hi), (p1[0], p1[1], hi)])
        emit_band(CUT, 0.18, z0, LIFT)
        emit_band(BRICK, 0.26, 2.05, 2.62)
        emit_band(PEARL, 0.26, LIFT, z1)
        # Solid coping cap closing r = 60.0 -> 60.26 at parapet top z1.
        o0 = (a[0] + nx * 0.26, a[1] + ny * 0.26)
        o1 = (d[0] + nx * 0.26, d[1] + ny * 0.26)
        b.panel(PEARL, [(a[0], a[1], z1), (d[0], d[1], z1), (o1[0], o1[1], z1), (o0[0], o0[1], z1)])
        b.panel(PEARL, [(o0[0], o0[1], z1), (o1[0], o1[1], z1), (d[0], d[1], z1), (a[0], a[1], z1)])
        # Inner concrete back covering blue tiers on the coping step (r=60.0..60.18, z=3.0..3.32).
        emit_band(CUT, 0.04, LIFT, z1)

    def in_north_gate(side_x, s, y_mid):
        return s > 0 and abs(y_mid - 112.0) < NORTH_GATE_HALF + 0.45

    for i in range(10):
        r = 51 + i * .9
        h = LIFT + (i - 9) * .3
        for x, s in ((95.805, -1), (180.195, 1)):
            def pt(rad, t):
                alpha = asin(6.405 / rad)
                angle = alpha + t * (pi - alpha)
                return (x + s * rad * sin(angle), 112 - rad * cos(angle))
            last = [pt(r, 0), pt(r + .9, 0)]
            for k in range(1, 121):
                nxt = [pt(r, k / 120), pt(r + .9, k / 120)]
                ym = 0.5 * (last[0][1] + nxt[0][1])
                if not in_north_gate(x, s, ym):
                    if s > 0:
                        segment(i, h, last, nxt)
                    else:
                        segment(i, h, nxt, last)
                    if i == 9:
                        if s > 0:
                            wall_quad(last[1], nxt[1])
                        else:
                            wall_quad(nxt[1], last[1])
                    if not k % 15:
                        b.bar(PEARL, (*nxt[0], h + .002), (*nxt[1], h + .002), .032, .008)
                last = nxt
        b.box(AQUA if i % 3 else SKY, 138, 112 + r + .45, h - .205, 84.39, .9, .41)
        for x in (96, 108, 120, 132, 144, 156, 168, 180):
            b.box(PEARL, x, 112 + r + .45, h + .002, .032, .89, .008)
    # West straight exterior retaining wall (X in [95.805, 180.195], Y = 171.95).
    wall_quad((95.805, 171.95), (180.195, 171.95))
    b.finish('STAND_Bowl', STAND)


def build():
    f.register({
        PEARL: 'b8b9b8', BRICK: '994c39', CUT: 'c7bea9', VENT: '414f56',
        LAMP: ('fff3d0', .31), GLASS: ('315063', .22, .35),
        WHITE: ('f0f1ee', .61), RAIL: ('aebbc6', .42, .38), STEEL: ('596d7d', .53, .39),
        BLUE: ('19529a', .44), SKY: ('459fd1', .47), AQUA: ('8abed4', .59),
        NAVY: '17354d', YELLOW: 'f0b23d', 'Driveway': '696e73',
    })
    steps()
    seats()
    pavilion()
    canopy()
    north_portal()
    ramps()
    terraces()
