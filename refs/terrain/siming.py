"""Bake the Siming terrain. See SIMING.md for the source snapshots and datum."""
import argparse
import base64
import gzip
import json
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates, percentile_filter
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'src/scene/survey-siming.json'
# Public road names are orientation labels. Several OSM service ways have no
# name. Widths, the road datum, the stadium cut and deck levels are estimates.
STREETS = {
    '群贤路': (8, 151338223, 151338239, 151338226, 152570665),
    '嘉庚路': (7, 155906971, 152570698, 152570699),
    '芙蓉路': (8, 152570675, 151338238),
    '博学路': (7, 167145465),
    '凌云路': (6, 127162425),
    '山麓支路': (5, 1240889779, 152570661, 425103818, 164548748),
    '思明南路': (11, 551716659, 167145464),
    '演武路': (13, 436816941, 551716658),
    '大学路': (11, 183328694, 106280904, 127162345),
    '建南环路': (6, 425103825, 425103824, 152570695, 152570658),
    '湖东支路': (5, 152570631, 155228883, 151338203),
    '群贤内街': (5, 156412906, 156412904, 300925941, 300925942, 300925943,
                300925944, 300925945, 300928061, 424922842),
    '环岛南路': (16, 1329802046, 1329802045),
    '海韵园': (7, 127162296, 479151595, 479151669, 479151670, 479151672,
             479151674, 479151675, 479151677, 1486350772),
    '曾厝垵': (7, 127162244, 127162465, 129281220, 127162282, 127162412),
}
# Per carriageway. One continuous raised deck each way; the two slip roads
# descend to the corresponding junctions on Daxue Road.
DECKS = (
    ('演武大桥东行', 8.8, 1551188279, 1551188282, 1551188280, 1551188286, 1551188288, 152446096),
    ('演武大桥西行', 8.8, 152446094, 1551188283, 177861871, 1551188281, 127162259, 106281064),
    ('环岛干道匝道', 6, 127162288, 560160679),
    ('环岛干道匝道', 6, 166294755, 177433002, 1551188289),
)


def fade(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def blend(a, b, t):
    return a + (b - a) * t


def dense(points):
    """One-metre line samples used only for offline distance queries."""
    lengths = np.linalg.norm(np.diff(points, axis=0), axis=1)
    assert lengths.min() > 0
    chain = np.r_[0, lengths.cumsum()]
    return np.column_stack([np.interp(np.arange(0, chain[-1] + 1), chain, a)
                            for a in np.asarray(points).T])


def bake(folder):
    xml = ET.parse(folder / 'siming.osm')
    nodes = {n.get('id'): (float(n.get('lat')), float(n.get('lon')))
             for n in xml.findall('node')}
    ways = {int(w.get('id')): np.array([nodes[n.get('ref')] for n in w.findall('nd')])
            for w in xml.findall('way')}
    gate = ways[1362798450]
    assert len(gate) == 5 and np.array_equal(gate[0], gate[-1])
    lat, lon = gate[:-1].mean(axis=0)

    def way(key):
        return np.round((ways[key] - (lat, lon)) * [110778, 101418], 1)

    def chain(ids):
        p = way(ids[0])
        for k in ids[1:]:
            q = way(k)
            if not np.array_equal(p[-1], q[0]):
                raise ValueError(f'OSM changed, check joint before way {k}')
            p = np.vstack([p, q[1:]])
        return p

    roads = []
    for name, (width, *ids) in STREETS.items():
        for key in ids:
            points = way(key)
            if key == 127162425:
                # Shift the one surveyed centreline that grazes the bank.
                points[22:29, 0] -= np.array([0, 4, 7, 7, 6, 4, 1])
            roads.append(dict(name=name, way=key, width=width, points=points[points[:, 1] < 2880].tolist()))
    decks = [dict(name=name, width=width, points=chain(ids).tolist()) for name, width, *ids in DECKS]
    coast = chain([334467977, 240390729])
    field = way(1485932619)[:-1]
    centre = field.mean(axis=0)
    direction = field[-1] - field[0]
    direction /= np.linalg.norm(direction)

    # Filter the source before resampling. The tile is pixel-is-point, not area.
    tile = Image.open(folder / 'cop30.tif')
    assert tile.size == (3600, 3600) and tile.tag_v2[33922][3:5] == (118., 25.)
    row, col = (25 - lat) * 3600, (lon - 118) * 3600
    i, j = int(row) - 120, int(col) - 75
    crop = np.asarray(tile.crop((j, i, j + 250, i + 200)), dtype=float)
    assert np.isfinite(crop).all() and crop.min() >= -100
    relief = gaussian_filter(.25 * crop + .75 * percentile_filter(crop, 30, size=3), .78)
    # A lower envelope limits the climb out of streets between buildings.
    # Every intersection shares the same scalar field, irrespective of way order.
    grade = gaussian_filter(relief, 1.25)
    for _ in range(48):
        old = grade.copy()
        for left, right, limit in ((grade[:-1], grade[1:], 2.95), (grade[:, :-1], grade[:, 1:], 2.7)):
            np.minimum(left, right + limit, out=left)
            np.minimum(right, left + limit, out=right)
        if np.array_equal(grade, old):
            break
    grade = gaussian_filter(grade, 1)
    # 4 m vertices in the campus and along the beach, 16 m background.
    xs = np.r_[-1600:-1152:16, -1152:576:4, 576:2529:16]
    zs = np.r_[-1280:-384:16, -384:2688:4, 2688:3841:16]
    x, z = np.meshgrid(xs, zs)
    xy = np.column_stack((x.ravel(), z.ravel()))
    uv = [row - i - x * (3600 / 110778), col - j + z * (3600 / 101418)]
    raw = np.maximum(1., map_coordinates(relief, uv))
    street = np.maximum(3., map_coordinates(grade, uv))

    def distance(points, limit=150):
        return np.minimum(limit, cKDTree(points).query(xy, distance_upper_bound=limit)[0]).reshape(x.shape)

    def inside(points):
        # Rasterize in local metres (the render grid is non-uniform).
        im = Image.new('1', (int(np.ptp(xs)) + 1, int(np.ptp(zs)) + 1))
        ImageDraw.Draw(im).polygon([tuple(p) for p in np.round(points - [xs[0], zs[0]]).astype(int)], 1)
        return np.asarray(im)[z - zs[0], x - xs[0]]

    road = distance(np.vstack([dense(r['points']) for r in roads]))
    # The coastal avenue runs below the elevated bridge, not on its deck.
    avenue = distance(np.vstack([dense(r['points']) for r in roads if r['name'] in ('大学路','环岛南路')]))
    # For roads near the reservoir, match the dam contour on both sides.
    # Bounds change in metres, so approach grades remain continuous.
    reservoir = distance(dense(way(152570681)), 640)
    offset = np.maximum(0., reservoir - 12) * .086
    rim_grade = np.clip(street, 53.1 - offset, 53.1 + offset)
    street = blend(rim_grade, street, fade((reservoir - 425) / 195))
    coastal_grade = 6.5 + .076 * np.maximum(0., avenue - 12)
    street = blend(np.minimum(street, coastal_grade), street, fade((avenue - 90) / 55))
    # Preserve the uphill road behind Shangxian at the top of its 25 terraces.
    ridge = distance(dense(way(425103825)[3:7]), 220)
    street = np.maximum(street, 16.15 - .083 * ridge)
    # Keep the Huandao landing level across both carriageways. Match the
    # centre and both edges of the deck before restoring the uphill grade.
    landing = np.hypot(x + 473, z - 961)
    street = blend(9.35, street, fade((landing - 19) / 34))
    # Apply a second Lipschitz envelope after setting coastal and reservoir
    # control levels. Distances here use the non-uniform output grid.
    for axis, coordinates in ((0, zs[:, None]), (1, xs[None, :])):
        delta = .088 * coordinates
        street = np.minimum.accumulate(street - delta, axis=axis) + delta
        reverse = np.flip(street + delta, axis=axis)
        street = np.flip(np.minimum.accumulate(reverse, axis=axis), axis=axis) - delta
    street = gaussian_filter(street, 1.35)
    h = blend(street, raw, fade((road - 12) / 55))
    water = np.vstack([coast, [-2600, 4800], [-2600, -1700], [659, -1700]])
    coast_d = distance(dense(coast)) * np.where(inside(water), -1, 1)
    beach = np.maximum(-7, coast_d * .052)
    h = blend(beach, h, fade((coast_d - 16) / 80))
    h = blend(h, street, 1 - fade((road - 10) / 24))

    # North-facing bowl: follow the long axis of the soccer pitch. The
    # flattened sports pad opens to the sea; the north rim steps up to Jiannan.
    dx, dz = x - centre[0], z - centre[1]
    side = dx * direction[1] - dz * direction[0]
    along = dx * direction[0] + dz * direction[1]
    radius = np.hypot(side, np.maximum(0, abs(along) - 47))
    rim = 7 + 10 * fade((radius - 39) / 26) * fade((side + 12) / 41)
    h = blend(rim, h, fade((radius - 67) / 35))
    lakes = []
    for key, name, level in [(177695044, '芙蓉湖', 5.), (152570681, '思源谷', 51.8)]:
        points = way(key)
        assert np.array_equal(points[0], points[-1])
        d = distance(dense(points)) * np.where(inside(points), -1, 1)
        if key == 177695044:
            island = way(177695045)
            d = np.maximum(d, 4 - np.hypot(x - island[:, 0].mean(), z - island[:, 1].mean()))
        bank = np.clip(.27 * d, -3, 1.25)
        h = blend(level + bank, h, fade((d - 6) / 30))
        lakes.append(dict(name=name, level=level, points=points.tolist()))
    # Hold the road grade except on the bank itself. On the tight reservoir
    # bend the shore has less than one grid cell of clearance.
    road_grade = (1 - fade((road - 10) / 18)) * fade((radius - 39) / 9)
    h = blend(h, street, road_grade * fade((d + 2) / 4))

    # Orthometric sea level is zero. The render world subtracts the gate
    # datum from BOTH the relief and every water plane.
    datum = round(float(h[(x == 0) & (z == 0)][0]), 2)
    heights = np.rint(100 * (h - datum)).astype(np.int32)
    delta = np.diff(heights.ravel(), prepend=0)
    assert max(abs(delta)) <= 32767 and heights.max() > 12000
    payload = base64.b64encode(gzip.compress(delta.astype('<i2').tobytes(), mtime=0)).decode()
    return dict(origin=[round(lat, 8), round(lon, 8)], datum=datum,
                xs=xs.tolist(), zs=zs.tolist(), roads=roads, decks=decks, lakes=lakes,
                field=dict(center=centre.tolist(), axis=direction.tolist()), heights=payload)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=ROOT / '.work')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    data = bake(args.input)
    print('Siming', data['origin'], data['datum'], len(data['roads']), 'roads')
    if args.check:
        existing = json.loads(OUT.read_text(encoding='utf8'))
        def decode(d):
            return gzip.decompress(base64.b64decode(d.pop('heights')))
        if decode(data) != decode(existing) or data != existing:
            raise SystemExit('Review input changes before updating the Siming survey')
    else:
        OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf8')
