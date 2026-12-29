"""Sepang A-blocks. The local front faces -Y, and all dimensions are in metres."""
from math import cos, sin, pi

from sepang import (Batch, f, put, blocks, labels, stairs, GLASS, METAL, CUT, STONE,
                    PLASTER, LIGHT, BRICK, MASON, ROOF)


LOBBY, LEVEL = 4.2, 3.45
INNER = 2.67
HANDRAILS = (-9.8, -INNER, INNER, 9.8)
RED = (.76, .48, .68)


def elevation(m, w, depth, sides=4):
    """The same details turn the corners. Work from the surface of each wall."""
    for side in range(sides):
        turn = side * (4 // sides)
        span, across = (w, depth) if turn % 2 == 0 else (depth, w)
        m.tr = f.local(angle=turn * pi / 2) @ f.local((0, -across / 2, 0))
        yield turn, span
    m.tr = None


def arch(m, x, y, spring, r, rise, top, half_width, depth, divisions=12):
    """Solid spandrel with a recessed stone reveal, open from both directions."""
    line = [(x + r * cos(i*pi/divisions), spring + rise * sin(i*pi/divisions))
            for i in range(divisions + 1)]
    m.prism(CUT, line + [(x-half_width, spring), (x-half_width, top),
                         (x+half_width, top), (x+half_width, spring)], y, depth)
    rim = [(x + (r+.115)*cos(i*pi/divisions), spring + (rise+.115)*sin(i*pi/divisions))
           for i in reversed(range(divisions + 1))]
    m.prism(STONE, line + rim, y - depth/2, .12, .88)


def window(m, x, width, sill, top, shade=True):
    """Recessed glazing behind the piers, metal transom and red sun screen."""
    h = top - sill
    m.box(GLASS, x, -.035, sill+h/2, width, .09, h,
          color=[.62]*4 + [1]*4)
    m.box(METAL, x, -.11, sill+.71*h, width, .075, .066)
    m.box(BRICK if shade else METAL, x, -.155, sill+h/2,
          .116 if shade else .075, .21, h, color=RED if shade else 1)
    if shade:
        for offset in (.085, .23, .375):
            m.box(BRICK, x, -.17, top-offset, width, .23, .079, color=RED)


def shopfront(m, x, width):
    window(m, x, width, .10, 3.46, False)
    for s in (-1, 1):
        m.box(METAL, x+s*width*.25, -.112, 1.79, .074, .082, 3.37)
    m.box(STONE, x, -.088, .11, width+.15, .225, .15)


def plinth(m, w, d, steps):
    lift = .15 * steps
    m.box(MASON, 0, 0, -.96-lift/2, w+.6, d+5.7, 2+lift)
    if not steps:
        return
    for _, span in elevation(m, w, d, 2):
        m.box(CUT, 0, -2.852, -.20, span+.6, .05, .32)
        for i in range(steps):
            h = lift - .15*i
            depth = 3.05 + .4*i
            m.box(CUT, 0, -depth, h/2-lift-.08, 20, .405, h+.18)
            # Projecting dressed stone nose, at the surveyed height.
            m.box(STONE, 0, -depth-.19, -.15*i-.017, 20.02, .085, .054)
        for x in HANDRAILS:
            for i in range(0, steps+1, 4):
                m.box(METAL, x, -2.85-.4*i, .43-.15*i, .065, .065, .96)
            m.bar(METAL, (x, -2.85, .91), (x, -2.85-.4*steps, .91-lift), .08, .08)
            m.bar(METAL, (x, -2.85, .46), (x, -2.85-.4*steps, .46-lift), .04, .04)


def lobby(name, x, z, w, d, floor, steps, supports):
    """Draw the columns and survey their footprints from the same layout."""
    m = Batch()
    plinth(m, w, d, steps)
    m.box(PLASTER, 0, 0, LOBBY/2, w, d, LOBBY)
    blocks.append([x, z, d+.3, w+.3])
    for turn, span in elevation(m, w, d):
        if turn % 2:
            count = round(span/3.8)
            for j in range(count):
                shopfront(m, (j-(count-1)/2)*span/count, span/count-.84)
            continue
        sign = -1 if turn == 0 else 1
        if steps:
            top = x+sign*(d/2+2.85)
            stairs.append([top, z, sign, steps, floor-.15*steps])
            # Keep the walk from the plaza to the centre doors clear.
            for u in HANDRAILS:
                blocks.append([round(top+sign*.2*steps, 4), round(z-sign*u, 4), .4*steps+.08, .08])
        def post(u, offset, size, width=None):
            blocks.append([round(x+sign*(d/2+offset), 4), round(z-sign*u, 4), size, width or size])
        supports(m, turn, span, post)
        # The lintel also backs the runtime door number. Its front is 35 mm behind it.
        m.box(CUT, 0, -1.51, 3.79, min(span, 7.2), 3.03, .92)
        m.box(STONE, 0, -1.48, 3.33, min(span, 7.2), 2.99, .09)
        for s in (-1, 1):
            m.box(LIGHT, s*1.57, -1.56, 3.268, .58, .31, .052)
    labels.append([name, x-d/2-3.06, z, floor+3.72])
    return m

# Small original single-stroke Roman capitals for the curved limestone fascia.
# A 4 by 6 grid keeps the engraved name editable without including a font.
LETTERS = {
    'A': ['002640', '1232'], 'E': ['46060040', '0333'], 'G': ['45361605011030414323'],
    'H': ['0006', '0343', '4046'], 'L': ['060040'], 'O': ['103041453616050110'],
    'P': ['00063645443303'], 'R': ['00063645443303', '2340'], 'S': ['453616050413334241301001'],
    'T': ['0646', '2620'], "'": ['2614']
}


def inscription(m):
    for i, char in enumerate("PEOPLE'S GREAT HALL"):
        for path in LETTERS.get(char, []):
            def point(j):
                u = (i-9)*.585 + (int(path[j])-2)*.067
                return (u, -bow(u)-.669, 6.596+int(path[j+1])*.073)
            for k in range(0, len(path)-2, 2):
                m.bar('CampusInsignia', point(k), point(k+2), .042, .045,
                      color=(.98, .53, .125))
    # 百姓大楼, drawn independently on four dressed stones behind the outer
    # colonnade. Grid coordinates run from the upper left of each character.
    strokes = [
        ['0080', '4032', '1218', '127278', '1575', '1878'],
        ['201437', '322608', '0232', '5143', '5282', '4585', '4888', '6068'],
        ['0383', '40432508', '436688'],
        ['0222', '1018', '1206', '1325', '6064', '8071', '3041', '3282',
         '6234', '6284', '644688', '756738', '3585'],
    ]
    # Face the four stones flush with the 3.025 m entrance beam. A recessed
    # panel loses its bottom strokes behind the beam on the upper steps.
    face = -3.025
    m.box(STONE, 0, -1.49, 4.76, 4.38, 2.88, 1.13)
    for i, paths in enumerate(strokes):
        u = (i-1.5)*1.04
        m.box(CUT, u, face+.07, 4.75, 1.022, .14, 1.01, color=.68)
        for path in paths:
            def point(j):
                return (u+.074*(int(path[j])-4), face-.027, 5.044-.074*int(path[j+1]))
            for j in range(0, len(path)-2, 2):
                m.bar('CampusInsignia', point(j), point(j+2), .048, .068,
                      color=(1, .55, .118))

# People's Great Hall. Six free-standing columns follow the bowed entablature.
def bow(x):
    return 2.36 - .63 * (x/8.65)**2


def cornice(m, material, low, high, lip, width):
    pts = []
    faces = []
    for i in range(25):
        u = (i/12-1)*width
        v = -bow(u)-lip
        pts.extend([(u, v, low), (u, 0, low), (u, 0, high), (u, v, high)])
        if i:
            k = 4*(i-1)
            faces.extend(tuple(k+j for j in face) for face in f.shell(4))
    m.add(material, pts, faces+[(3, 2, 1, 0), (96, 97, 98, 99)])


def colonnade(m, turn, span, post):
    for x in range(-22, 23, 4):
        if abs(x) > 2:
            shopfront(m, x, 3.38)
    shopfront(m, 0, 5.94)
    # Wide bronze-framed doors in the middle, between two stone returns.
    for s in (-1, 1):
        post(s*3.11, .37, .94, .82)
        m.box(CUT, s*3.11, -.37, 1.68, .82, .94, 3.35)
        m.box(METAL, s*.19, -.19, 1.21, .041, .14, .62)
        m.box(METAL, s*1.08, -.13, 1.36, .075, .14, 2.46)
        for h in (.97, 1.45):
            m.box(METAL, s*.19, -.12, h, .041, .11, .048)
        for j in range(5):
            u = s*(9.95+3.4*j)
            post(u, 2.21, .90)
            m.box(CUT, u, -2.21, 2.01, .79, .80, 4.02)
            m.box(STONE, u, -2.21, .18, .90, .90, .32)
            m.box(STONE, u, -2.21, 1.99, .89, .88, .13)
            if j < 4:
                arch(m, u+s*1.7, -2.21, 2.05, 1.30, 1.27, 3.96, 1.7, .78)
                m.box(LIGHT, u+s*1.7, -1.13, 3.83, .78, .34, .08)
        m.box(STONE, s*16.6, -1.43, 4.035, 15.64, 3.0, .34)
        m.box(CUT, s*16.6, -2.81, 4.18, 15.78, .47, .12)
        for u in (INNER, 5.46, 8.25):
            v = bow(u)
            post(s*u, v, 1.04)
            m.lathe(PLASTER, s*u, -v,
                    [(.04, .52), (.15, .52), (.205, .46), (.255, .52),
                     (.34, .52), (.405, .455), (5.96, .419), (6.03, .48),
                     (6.16, .48), (6.29, .61), (6.40, .61)], 18)
            m.lathe(CUT, s*u, -v, [(6.14, .49), (6.24, .625), (6.32, .625)], 18)
            m.box(LIGHT, s*u, -.84, 6.35, .36, .36, .07)
    m.box(STONE, 0, -.37, 4.125, 18.4, .91, .26)
    m.box(CUT, 0, -.37, 4.27, 18.42, 1.04, .12)
    cornice(m, CUT, 6.38, 7.21, .64, 8.98)
    cornice(m, STONE, 7.20, 7.51, .71, 9.02)
    cornice(m, PLASTER, 7.49, 7.64, .92, 9.20)
    if turn == 0:
        inscription(m)


def hall_storey(w, d, lower):
    m = Batch()
    m.box(PLASTER, 0, 0, LEVEL/2, w, d, LEVEL)
    sill = .03 if lower else .52
    top = LEVEL-.03 if lower else 2.83
    for turn, span in elevation(m, w, d):
        if turn % 2:
            for i in range(7):
                window(m, (i-3)*3.5, 2.87, sill, top)
            continue
        for s in (-1, 1):
            for i in range(5):
                window(m, s*(5.6 + 3.35*i), 2.91, sill, top)
            # The outside bays step back behind a low parapet.
            m.box(GLASS, s*22.3, -.044, 1.69, 2.76, .12, 2.94, color=.51)
            m.box(CUT, s*22.3, -.51, .43, 3.18, .22, .87)
            m.box(STONE, s*22.3, -.32, .07, 3.18, .76, .15)
        m.box(GLASS, 0, -.055, LEVEL/2, 7.91, .15, LEVEL, color=[.6]*4+[1]*4)
        m.box(STONE, 0, -.297, .055, 7.81, .257, .125)
        for j in (-1, 0, 1):
            m.box(METAL, 0, -.15, LEVEL/2 + 1.12*j, 7.75, .087, .072)
        for j in range(-4, 5):
            m.box(METAL, j*.84, -.156, LEVEL/2, .068, .08, LEVEL)
    return m


def order(w, d, height):
    m = Batch()
    for turn, span in elevation(m, w, d):
        if turn % 2:
            xs = [(i-3.5)*3.5 for i in range(8)]
        else:
            xs = [s*(3.925 + i*3.35) for s in (-1, 1) for i in range(6)]
            # Slender screens in front of the full-height central glass.
            for i in range(-7, 8):
                m.box(BRICK, i*.255, -.30, height/2, .048, .14, height-.21, color=RED)
            spring = height-6.76
            arch(m, 0, -.48, spring, 3.51, 1.94, height-3.14, 3.92, .47, 22)
            m.box(PLASTER, 0, -.58, height-3.10, 8.15, .86, .17)
            # Abstract medallion, no reproduction of a university seal.
            a = height-4.12
            m.tube(METAL, (0, -.69, a), (0, -.89, a), .725, n=32)
            m.tube(CUT, (0, -.89, a), (0, -.98, a), .619, n=32)
            m.tube(METAL, (0, -.98, a), (0, -1.0, a), .555, n=32)
            for i in range(12):
                t = i*pi/6
                m.bar(CUT, (.29*sin(t), -1.024, a+.29*cos(t)),
                      (.47*sin(t), -1.024, a+.47*cos(t)), .050, .052)
            m.tube(CUT, (0, -1.0, a), (0, -1.05, a), .18, n=16)
            for s in (-1, 1):
                m.box(PLASTER, s*23.78, -.30, height/2, .46, .66, height)
        for u in xs:
            m.box(CUT, u, -.28, height/2, .82, .74, height)
            m.box(PLASTER, u, -.617, height/2, .68, .15, height)
            m.box(STONE, u, -.35, height-.18, .94, .89, .36)
            m.box(CUT, u, -.39, height-.04, 1.04, .99, .12)
    return m

def rolls(m, section, count, curved=False):
    """Fold the upper skin into ridges. Close the smooth soffit with wider
    panels. Straight roofs only need two profiles underneath, and curved
    roofs use one per three rolls to follow the arc without duplicating it.
    """
    vertices, faces, colors = [], [], []
    stride = 6 if curved else count*2
    n = len(section(0))
    first = 0
    for i in range(2*count+1):
        profile = section(i/(2*count))
        top = i*n
        vertices.extend((x, y, z+.066*(i%2)) for x, y, z in profile)
        colors.extend([1 if i%2 else .81]*n)
        if i:
            for j in range(top, top+n-1):
                faces.append((j-n, j, j+1, j-n+1))
    for i in range(0, count*2+stride, stride):
        last = min(i, count*2)
        base = len(vertices)
        vertices.extend((x, y, z-.16) for x, y, z in section(last/(2*count)))
        colors.extend([.57]*n)
        if last:
            for j in range(base, base+n-1):
                faces.append((j-n, j-n+1, j+1, j))
            for side in (0, n-1):
                # A sawtooth top edge meets a plain lower edge on each fascia.
                outline = [base-n+side, base+side]
                outline.extend(k*n+side for k in range(last, first-1, -1))
                faces.append(tuple(outline if side == 0 else reversed(outline)))
        if last in (0, 2*count):
            for j in range(n-1):
                a, b = last*n+j, base+j
                end = (a, a+1, b+1, b)
                faces.append(end[::-1] if last else end)
        first = last
    m.add(ROOF, vertices, faces, color=colors)


def pavilion_roof(m, w, d):
    """Half hips below the two gables, with a second pitch facing into the court."""
    for turn, span in elevation(m, w, d):
        end = turn % 2
        a = span/2
        # The four hips meet exactly at the change of pitch.
        def hip(t):
            q = 2*t-1
            line = [(q*a, 0, 3.46), (q*(a-2.62), 2.62, 4.35)]
            if not end:
                line.append((q*(a-2.62), 4.95, 5.72))
            return line
        rolls(m, hip, round(span/.43))
        m.box(BRICK, 0, .22, 3.23, span, .66, .26, color=RED)
        m.box(CUT, 0, .045, 3.38, span+.04, .24, .16)
        m.bar(ROOF, (-a, 0, 3.51), (-a+2.62, 2.62, 4.45), .25, .23)
        if end:
            g = a-2.62
            m.prism(PLASTER, [(-g, 4.25), (-g+2.33, 5.74), (g-2.33, 5.74), (g, 4.25)],
                    2.66, .28)
            m.box(BRICK, 0, 2.45, 4.78, span-10.36, .24, .74, color=RED)
            for j in range(-9, 10):
                m.box(CUT, j*.68, 2.31, 4.78, .086, .12, .78)
            for s in (-1, 1):
                m.bar(CUT, (s*g, 2.42, 4.39), (s*(g-2.33), 2.42, 5.78), .31, .24)
        # Level ventilated parapet around the inward-facing orange pans.
        half = a-(4.95 if end else 2.62)
        ridge = 2.62 if end else 4.95
        inset = 2.3 if end else 8.5
        def inner(t):
            q = 2*t-1
            return [(q*half, ridge, 5.71),
                    (q*(half-inset), ridge+(8.5 if end else 2.3), 3.54)]
        rolls(m, inner, round(2*half/.43))
        m.box(CUT, 0, ridge, 5.76, half*2+.12, .32, .23)
        m.box(STONE, 0, ridge, 6.35, half*2+.28, .29, .14)
        segments = round(half/2.3)
        for i in range(segments+1):
            m.box(PLASTER, half*(2*i/segments-1), ridge, 6.02, .16, .22, .66)
        for s in (-1, 1):
            m.bar(ROOF, (s*half, ridge, 5.84), (s*(half+.46), ridge, 6.08), .21, .19)


def hall_court(w, d):
    m = Batch()
    m.box(STONE, 0, 0, .01, w+1.48, d+1.48, .38)
    m.box(CUT, 0, 0, .23, w+1.83, d+1.83, .17)
    for turn, span in elevation(m, w, d):
        m.box(BRICK, 0, 1.83, 1.82, span-3.4, .33, 3.19, color=RED)
        m.box(GLASS, 0, 1.65, 1.73, span-3.7, .14, 2.62)
        half = span/2-1.08
        count = round(half/1.64)
        for i in range(count):
            x = half*(2*i/count-1)
            m.tube(BRICK, (x, 1.08, .30), (x, 1.08, 3.36), .155, n=8, color=RED)
            m.box(BRICK, x, .6, 3.02, .24, 2.09, .31, color=RED)
            m.box(CUT, x, -.41, .59, .55, .48, .86)
        m.box(CUT, 0, -.41, .97, span-1.75, .56, .15)
        m.box(STONE, 0, -.41, .58, span-1.98, .31, .59)
        m.box(BRICK, 0, 1.25, 3.18, span-1.7, 1.14, .54, color=RED)
    # A red inner gallery surrounds the skylight. The middle is open to the sky.
    for turn, span in elevation(m, w-24.2, d-16.45):
        m.box(BRICK, 0, -.24, 1.94, span+.48, .48, 3.25, color=RED)
        m.box(GLASS, 0, .034, 1.47, span-.68, .12, 2.18)
        for j in range(round(span/2)):
            m.box(BRICK, .91-span/2+j*2, .14, 1.89, .14, .22, 3.14, color=RED)
    m.add(GLASS, [(-4, -1.9, .31), (4, -1.9, .31), (4, 1.9, .31),
                  (-4, 1.9, .31), (0, 0, 1.29)],
          [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)])
    for x in (-4, 4):
        for y in (-1.9, 1.9):
            m.bar(STONE, (x, y, .31), (0, 0, 1.29), .082, .082)
    pavilion_roof(m, w-1.12, d-1.12)
    return m


def great_hall(x, z, base):
    name, w, d, steps = 'A3', 48, 26, 16
    floor = base + .15*steps
    ground = lobby(name, x, z, w, d, floor, steps, colonnade)
    put('Arcade12_26_9_0_0', lambda: ground, name, x, z, floor)
    for i in range(7):
        put(('Curtain' if i < 2 else 'Pale')+'12_26_9_0_0',
            lambda: hall_storey(w, d, i < 2), name, x, z, floor+LOBBY+i*LEVEL)
    put('Order', lambda: order(w, d, 7*LEVEL), name, x, z, floor+LOBBY)
    put('Court', lambda: hall_court(w, d), name, x, z, floor+LOBBY+7*LEVEL)

def pavilion():
    """One linked red-post resting pavilion at each corner of a teaching roof."""
    m = Batch()
    m.box(STONE, 0, 0, .07, 3.34, 3.34, .14)
    for _, _span in elevation(m, 2.74, 2.74):
        m.tube(BRICK, (-1.37, 0, .12), (-1.37, 0, 2.86), .138, n=9, color=RED)
        arch(m, 0, 0, 1.98, 1.26, .59, 2.72, 1.37, .16, 6)
        m.box(BRICK, 0, 0, 2.76, 3.45, .28, .26, color=RED)
        m.box(CUT, 0, -.51, 2.915, 3.93, .19, .13)
        def tile(t):
            u = 2*t-1
            return [(1.95*u, -.58, 3.08), (.36*u, 1.01, 3.85)]
        rolls(m, tile, 8)
        m.bar(ROOF, (-1.98, -.61, 3.07), (-.35, 1.02, 3.94), .14, .15)
        m.box(METAL, 0, .974, 4.08, .33, .13, .30)
    m.box(CUT, 0, 0, 4, .81, .81, .63)
    m.box(STONE, 0, 0, 4.33, 1.06, 1.06, .14)
    return m


def fan_roof(w, d):
    """Quarter-ellipses meet at the four gables. Leave the corners for pavilions."""
    m = Batch()
    m.box(STONE, 0, 0, .04, w+.74, d+.74, .31)
    m.box(PLASTER, 0, 0, .21, w+.98, d+.98, .13)
    m.tube(METAL, (0, 0, .26), (0, 0, .69), 2.38, n=32)
    m.tube(GLASS, (0, 0, .69), (0, 0, .92), 2.24, 1.63, n=32)
    for j in range(12):
        t = pi*j/6
        m.bar(STONE, (0, 0, .94), (2.33*cos(t), 2.33*sin(t), .72), .074, .072)
    for turn in range(4):
        m.tr = f.local(angle=turn*pi/2)
        a, b = (w/2, d/2) if turn%2 == 0 else (d/2, w/2)
        def curve(t, r, height):
            phi = t*pi/2
            return (a*(1-r*cos(phi)), b*(r*sin(phi)-1), height)
        def pan(t):
            return [curve(t, .38, .87), curve(t, .69, 3.21), curve(t, 1, 6.25)]
        rolls(m, pan, round((a+b)*1.25), curved=True)
        # Stone vent rails and posts follow the actual curved ridge.
        for i in range(14):
            for h in (6.29, 6.92):
                m.bar(CUT, curve(i/14, 1, h), curve((i+1)/14, 1, h), .23, .185)
            if not i%2:
                m.box(PLASTER, *curve(i/14, 1, 6.59), .16, .18, .66)
        # The outer edge is open over the pavilions. A shaded, curved
        # clerestory carries the ridge on the light-well side.
        ring = []
        for i in range(15):
            ring.extend([curve(i/14, r, h) for r, h in
                         [(.964, .265), (.997, .265), (.997, 6.11), (.964, 5.82)]])
            if i%2 == 0:
                m.box(STONE, *curve(i/14, .99, 2.99), .24, .24, 5.5)
        shell = [tuple(4*i+j for j in face) for i in range(14) for face in f.shell(4)]
        m.add(METAL, ring, shell+[(3, 2, 1, 0), (56, 57, 58, 59)], color=.67)
        for i in (3, 7, 11):
            m.box(STONE, *curve(i/14, .53, 1.033), .21, .21, 1.57)
        # Pale rain wall facing the approach. The arch below is a real opening.
        g = a*.62
        m.prism(PLASTER, [(-g, .14), (-g, 1.06), (-g/2, 3.47), (0, 6.63),
                          (g/2, 3.47), (g, 1.06), (g, .14)], -b, .43)
        for s in (-1, 1):
            m.bar(CUT, (0, -b-.14, 6.69), (s*g/2, -b-.14, 3.55), .24, .20)
            m.bar(CUT, (s*g/2, -b-.14, 3.55), (s*g, -b-.14, 1.13), .24, .20)
            m.box(METAL, s*.18, -b-.242, 4.51, .23, .09, .88)
        m.box(CUT, 0, -b-.22, 4.03, .96, .28, .16)
        m.box(PLASTER, 0, -b, 6.59, 1.27, .83, .90)
        m.box(CUT, 0, -b, 7.08, 1.55, 1.11, .17)
        m.box(STONE, 0, -b-.01, .48, a*2+.41, .22, .55)
    m.tr = None
    return m

def teaching_walk(m, turn, span, post):
    wings = span > 16
    bays = round(span/4)
    for i in range(bays):
        u = (i-(bays-1)/2)*span/bays
        if abs(u) > 2:
            shopfront(m, u, span/bays-.89)
    shopfront(m, 0, 3.6 if bays%2 else 5.8)
    for s in (-1, 1):
        m.box(METAL, s*.16, -.118, 1.27, .05, .146, .62)
    m.box(PLASTER, 0, -1.43, 4.04, span+.44, 3.02, .32)
    m.box(CUT, 0, -2.79, 4.17, span+.58, .41, .14)
    # The two return wings share a gallery with the rear wall. Keep these
    # passages clear on both sides, including the glass doors at their ends.
    if span == 12 and turn == 0:
        return
    extent = span/2 - (12.38 if wings and turn == 2 else .48)
    count = max(1, round((extent-3.46)/3.91))
    step = (extent-3.46)/count
    for s in (-1, 1):
        for i in range(count+1):
            u = s*(3.46+step*i)
            post(u, 2.22, .86)
            m.box(CUT, u, -2.22, 1.96, .76, .79, 3.92)
            m.box(STONE, u, -2.22, .21, .86, .86, .38)
            m.box(PLASTER, u, -2.22, 3.69, .97, .91, .26)
            if i < count:
                mid = u+s*step/2
                arch(m, mid, -2.22, 2.49, step/2-.38, .71, 3.89, step/2, .69, 8)
                m.box(LIGHT, mid, -1.08, 3.86, .72, .34, .09)


def teaching_storey(w, d):
    m = Batch()
    m.box(PLASTER, 0, 0, LEVEL/2, w, d, LEVEL)
    for _, span in elevation(m, w, d):
        if span <= 23:
            count = round(span/3.3)
            pitch = (span-.5)/count
            for i in range(count):
                u = pitch*(i-(count-1)/2)
                window(m, u, pitch*.68, .61, 2.81)
                m.box(CUT, u-pitch*.46, -.255, LEVEL/2, .35, .61, LEVEL)
            m.box(CUT, (count-.08)*pitch/2, -.255, LEVEL/2, .35, .61, LEVEL)
            m.box(CUT, 0, -.18, .35, span, .41, .23)
            continue
        edge = span/2
        pitch = (edge-10.19)/5
        for s in (-1, 1):
            for j in range(5):
                u = s*(3.23+(j+.5)*pitch)
                window(m, u, .54*pitch, .62, 2.74)
                m.box(CUT, u, -.15, .58, .62*pitch, .47, .13)
            for j in range(2):
                u = s*(edge-1.93-3.32*j)
                m.box(GLASS, u, -.05, 1.87, 2.98, .126, 2.83, color=.59)
                m.box(CUT, u, -.65, .53, 3.31, .22, .82)
                m.box(STONE, u, -.37, .10, 3.33, .88, .19)
                m.box(PLASTER, u+s*1.61, -.38, LEVEL/2, .54, .87, LEVEL)
        m.box(GLASS, 0, -.05, 1.82, 5.96, .15, 2.98, color=.51)
        m.box(CUT, 0, -.47, .29, 6, 1.04, .55)
        m.box(BRICK, 0, -.74, 2.42, 5.62, .17, .12, color=RED)
        for j in range(-7, 8):
            m.box(BRICK, j*.364, -.74, 1.48, .098, .12, 1.88, color=RED)
    return m


def gables(w, d):
    m = Batch()
    height = 4*LEVEL
    for _, span in elevation(m, w, d, 2):
        pitch = (span/2-10.19)/5
        for s in (-1, 1):
            for i in range(6):
                u = s*(3.23+i*pitch)
                m.box(CUT, u, -.225, height/2, .95, .68, height)
                m.box(PLASTER, u, -.59, height-.41, 1.06, .19, .86)
                m.box(STONE, u, -.39, height+.09, 1.37, 1.05, .21)
                if i < 5:
                    centre = u+s*pitch/2
                    m.tube(METAL, (centre, -.14, height-.38),
                           (centre, -.25, height-.38), .158, n=8)
            m.box(CUT, s*2.65, -.43, height/2, .94, 1.02, height)
        arch(m, 0, -.63, height-2.29, 2.18, 2.08, height+.64, 2.67, .69, 18)
        m.box(STONE, 0, -.59, height+.74, 5.92, 1.17, .22)
    return m


def school(name, x, z, base, n, depth):
    """Five storeys, plus a roof terrace. The smaller returns share flat caps."""
    w = 4*n
    wing = n <= 4
    key = f'{n}_{depth}_5_0_0'
    ground = lobby(name, x, z, w, depth, base, 0, teaching_walk)
    put('Arcade'+key, lambda: ground, name, x, z, base)
    # One 52 m linked upper facade and roof for the four teaching blocks.
    # Stretch only along local X. Plinths, door positions and piers stay
    # dimensioned separately at grade. Corner pavilions are rigid copies.
    width = w if wing else 52
    upper = key if wing else '13_19_5_0_0'
    def place(kind, make, h):
        obj = put(kind+upper, make, name, x, z, h)
        obj.scale.x = w/width
    for k in range(4):
        place('Pale', lambda: teaching_storey(width, depth), base+LOBBY+k*LEVEL)
    terrace = base+LOBBY+4*LEVEL
    if wing:
        def parapet():
            m = Batch()
            m.box(STONE, 0, 0, .05, w+.96, depth+.96, .33)
            for _, span in elevation(m, w, depth):
                m.box(PLASTER, 0, 0, .69, span+.34, .44, .98)
                m.box(CUT, 0, 0, 1.22, span+.58, .58, .21)
                m.box(BRICK, 0, -.29, .49, span+.55, .16, .22, color=RED)
            # Low inset hip with a flat ridge, below the adjacent gables.
            for turn in range(4):
                m.tr = f.local(angle=turn*pi/2)
                a, b = (w/2, depth/2) if turn%2 == 0 else (depth/2, w/2)
                def hip(t):
                    return [((2*t-1)*(a-.21), -b+.21, 1.11),
                            ((2*t-1)*(a-3.83), -b+3.83, 2.02)]
                rolls(m, hip, round(a*3))
                m.bar(ROOF, (a-.21, -b+.21, 1.16), (a-3.83, -b+3.83, 2.09), .18, .18)
            m.tr = None
            m.box(CUT, 0, 0, 1.98, w-7.57, depth-7.57, .25)
            return m
        put('Parapet'+key, parapet, name, x, z, terrace)
        return
    place('Gables', lambda: gables(width, depth), base+LOBBY)
    place('Petals', lambda: fan_roof(width, depth), terrace)
    for s in (-1, 1):
        for t in (-1, 1):
            put('Pavilion', pavilion, name, x+s*(depth/2-1.73), z+t*(w/2-2.48), terrace+.27)
