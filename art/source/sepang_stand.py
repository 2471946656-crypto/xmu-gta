"""XMUM track grandstand. u follows the sideline, v points away from the pitch."""
import json
from math import atan, cos, pi, sin
from types import SimpleNamespace

from fabricate import Batch, ROOT
from sepang import BRICK, CUT, LIGHT, MASON, METAL, PLASTER, ROOF, STONE, put


def read(relative):
    return json.loads((ROOT / relative).read_text(encoding='utf8'))


def grandstand():
    p = SimpleNamespace(**read('src/scene/MY_TrackStand.json'))
    yaw = atan(p.slope)
    c, s = cos(yaw), sin(yaw)
    half = p.podium + p.bays * p.bay
    deck, top = p.front + p.rows * p.tread, p.rows * p.rise

    def install(key, mesh, u=0):
        # Reuse the very same seat and staircase meshes on both sides.
        put('TrackStand' + key, lambda: mesh, 'Stand', p.x + c*u, p.z + s*u, p.base, -yaw)

    def flight(width, divisions):
        m = Batch()
        depth = p.tread / divisions
        for i in range(p.rows * divisions):
            v = p.front + (i + .5) * depth
            h = (i+1) * p.rise / divisions
            m.box(CUT, 0, -v, h/2-.08, width, depth, h+.04)
            m.box(STONE if divisions == 1 else PLASTER, 0, -v, h-.03,
                  width-.012, depth, .06)
            # Recessed seat joints and contrasting nosings on the stairs.
            if divisions == 1:
                for j in range(-3, 4):
                    m.box(MASON, j*width/8, -v+depth/2, h-.03, .016, .009, .06)
            else:
                m.box(BRICK, 0, -v+depth/2, h-.047, width-.08, .012, .023)
        return m

    seats = flight(p.bay - p.aisle, 1)
    stairs = flight(p.aisle, 2)
    for side in (-1, 1):
        for i in range(p.bays):
            inner = p.podium + i * p.bay
            install('Terrace', seats, side * (inner + (p.bay + p.aisle)/2))
            install('Stair', stairs, side * (inner + p.aisle/2))

    m = Batch()

    def rail(a, b, count):
        for h in (.47, .95):
            m.tube(METAL, (*a, top+h), (*b, top+h), .031, n=6)
        for i in range(count+1):
            x, y = (l + (r-l)*i/count for l, r in zip(a, b))
            m.tube(METAL, (x, y, top), (x, y, top+.97), .034, n=6)

    # Open-sided central platform with access from the back gallery.
    w = p.podium
    m.box(PLASTER, 0, -(deck+p.front)/2, top/2-.07, 2*w, deck-p.front, top-.02)
    m.box(STONE, 0, -(deck+p.front)/2, top-.04, 2*w, deck-p.front, .08)
    m.box(MASON, 0, -p.front, .14, 2*w, .13, .36)
    m.box(BRICK, 0, -p.front, top-.24, 2*w, .09, .15)
    for j in range(-4, 5):
        m.box(CUT, j*(w-.14)/4, -p.front, top/2, .13, .12, top-.42)
    rail((-w+.1, -p.front-.1), (w-.1, -p.front-.1), 6)
    for side in (-1, 1):
        x = side * (w-.1)
        rail((x, -p.front-.1), (x, -deck), 5)
        x = side * (half-.1)
        rail((x, -deck), (x, -p.rear+.18), 2)
        # Descending outer edge rail. The lower landing stays unobstructed.
        for i in range(0, p.rows+1, 2):
            v = p.front + (i+.2) * p.tread
            h = (i+.5) * p.rise
            m.tube(METAL, (x, -v, h-.22), (x, -v, h+1.05), .044, n=8)
        for h in (.65, 1.21):
            m.tube(METAL, (x, -p.front-.18, h), (x, -deck-.18, top+h), .04, n=8)

    m.box(BRICK, 0, -(deck+p.rear)/2, top/2-.13, 2*half, p.rear-deck, top-.02)
    m.box(STONE, 0, -(deck+p.rear)/2, top-.07, 2*half, p.rear-deck, .14)
    m.box(CUT, 0, -p.rear, .15, 2*half, .14, .4)
    rail((-half+.1, -p.rear+.18), (half-.1, -p.rear+.18), 40)
    for j in range(-4, 4):
        u = 8*j+4
        m.box(METAL, u, -p.rear, 1.41, 4.7, .06, .94)
        for k in range(6):
            m.box(CUT, u, -p.rear-.065, 1.03+.15*k, 4.8, .14, .075, (.32, 0, 0))
    install('Gallery', m)

    # Intersect each transverse rib with the public outline. The stand has
    # flared ends, so extending a constant-depth canopy would leave the site.
    feature = next(f for f in read('tools/terrain/sites.json')['25']['features']
                   if f['osm'] == 'way/616496734')
    polygon = [(c*(x-p.x)+s*(z-p.z), -s*(x-p.x)+c*(z-p.z)) for x, z in feature['points']]

    def roof(u, t):
        hits = [b + (u-a)*(d-b)/(k-a) for (a, b), (k, d) in zip(polygon, polygon[1:]+polygon[:1])
                if min(a, k) <= u < max(a, k)]
        front, rear = min(hits)+.12, max(hits)-.12
        h = 6.22 + 1.76*(u/42)**2 + 2.14*t + .61*sin(pi*t)
        return (u, -front-(rear-front)*t, h)

    def below(point, distance):
        u, y, h = point
        return (u, y, h-distance)

    m = Batch()
    for i in range(-42, 42):
        for j in range(4):
            t = j/4
            a, b = roof(i, t), roof(i, t+.25)
            c1, d = roof(i+1, t+.25), roof(i+1, t)
            m.panel(ROOF, (a, b, c1, d))
            m.panel(PLASTER, [below(q, .16) for q in (d, c1, b, a)])
            # Slim raised seams and a continuous folded fascia.
            m.bar(ROOF, a, b, .047, .066, .76)
            if i in (-42, 41):
                l, r = (a, b) if i == -42 else (c1, d)
                m.panel(ROOF, (r, l, below(l, .16), below(r, .16)))
        for t in (0, 1):
            a, b = roof(i, t), roof(i+1, t)
            m.bar(ROOF, below(a, .09), below(b, .09), .23, .29)
            m.bar(METAL, below(a, .26), below(b, .26), .12, .076)

    # Top of the posts, tapered trusses, braces and covered walkway lights.
    for u in [-p.endPost, *range(-32, 33, 8), p.endPost]:
        end = abs(u) > half
        v, base = (1.6, 0) if end else (p.rear-.37, top)
        front, rear = roof(u, 0), roof(u, 1)
        t = (-v-front[1]) / (rear[1]-front[1])
        h = roof(u, t)[2]-.22
        m.box(CUT, u, -v, (h+base)/2, .45, .48, h-base)
        m.box(STONE, u, -v, base+.16, .65, .68, .4)
        m.box(PLASTER, u, -v, h-.16, .65, .76, .41)
        if not end:
            m.box(STONE, u, -p.rear, top/2-.08, .7, .23, top+.12)
        for j in range(4):
            a, b = roof(u, j/4), roof(u, (j+1)/4)
            m.bar(PLASTER, below(a, .26), below(b, .26), .22, .25)
            m.bar(METAL, below(a, .42), below(b, .42), .09, .09)
        m.bar(PLASTER, (u, -v, h-2.42), below(roof(u, .28), .26), .19, .23)
        m.bar(PLASTER, (u, -v, h-1.8), below(rear, .24), .19, .23)
        m.box(LIGHT, *below(roof(u, .46), .53), .32, .88, .13)
    install('Canopy', m)
