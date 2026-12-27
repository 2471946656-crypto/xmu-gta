"""Bake the campus OSM extract offline. See README.md for provenance and inputs."""
import argparse
from collections import defaultdict
import json
from pathlib import Path
from xml.etree import ElementTree as ET

from shapely import LineString, Polygon, line_merge, MultiLineString, set_precision
from shapely.geometry.polygon import orient

if __package__:
    from .xiangan_projection import local
else:
    from xiangan_projection import local

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "src/scene/xiangan.json"
# Full carriageway widths in metres. The gate uses site.ts, others are estimates.
WIDTHS = {
    "敬贤路": 12.36, "群贤东路": 10, "群贤西路": 10, "群贤南路": 10, "群贤北路": 10,
    "南强北路": 8, "南强西路": 8, "南强东路": 7.7, "博学路": 9, "芙蓉路": 8,
    "南光路": 8, "凌云路": 8,
}
# Descriptive labels for unnamed OSM ways, not official street names.
LINKS = {
    1467193125: ("东门接线", 12.36), 795652653: ("南门接线", 9),
    211094844: ("南3门接线", 9), 768462102: ("西区接线", 7),
    211094873: ("东区支路", 9.2), 1466964828: ("东区支路", 8),
    **dict.fromkeys([1467256464, 1467256465, 1467256466, 1467256467], ("南区支路", 7)),
    **dict.fromkeys([1283323917, 1283323918, 1283323927, 1283323928, 1495747070,
                     1495747071, 1455903019, 1485552893], ("八闽园支路", 5)),
}
# Snap by OSM node ID, so every incident road receives the same adjustment.
GATE = {
    "4605190412": (0, -12), "7197430272": (0, -152),
    "2211030945": (0, -320), "13514463885": (12, -332),
    "2211030395": (-12, -332),
}


def load(path):
    osm = ET.parse(path)
    nodes = {
        n.get("id"): local(float(n.get("lat")), float(n.get("lon")))
        for n in osm.findall("node")
    }
    if GATE.keys() - nodes.keys():
        raise ValueError("Review East Gate OSM node changes")
    nodes.update(GATE)
    ways = {int(w.get("id")): [nodes[p.get("ref")] for p in w.findall("nd")]
            for w in osm.findall("way")}
    tags = {int(w.get("id")): {p.get("k"): p.get("v") for p in w.findall("tag")}
            for w in osm.findall("way")}
    outer = osm.findall("relation[@id='20674745']/member[@role='outer']")
    border = line_merge(MultiLineString([ways[int(m.get("ref"))] for m in outer]))
    if not border.is_ring:
        raise ValueError("Expected one closed campus boundary")
    return ways, tags, ring(Polygon(border))


def ring(shape):
    if shape.geom_type != "Polygon" or not shape.is_valid or shape.interiors or shape.is_empty:
        raise ValueError("Expected a single simple water or campus polygon")
    return list(orient(shape).exterior.coords)[:-1]


def roads(ways, tags):
    missing = LINKS.keys() - ways.keys()
    if missing:
        raise ValueError(f"Review split or deleted connector ways {missing}")
    for key, pts in sorted(ways.items()):
        t = tags[key]
        name = t.get("name")
        if key in LINKS:
            name, width = LINKS[key]
        elif t.get("highway") == "residential" and t.get("junction") == "roundabout":
            name, width = "环岛", 9
        elif name in WIDTHS and t.get("highway") in ("residential", "service"):
            width = WIDTHS[name]
        else:
            continue

        if key in (211094883, 1503536778):
            # Existing gate scene has a smaller, more easterly roundabout.
            pts = [(x, z) if (x, z) in GATE.values() else
                   (round((x + 0.9) * 0.82, 1), round((z + 346.5) * 0.82 - 332, 1))
                   for x, z in pts]
        if name in ("敬贤路", "东门接线"):
            pts = [(0, z) for _, z in pts]
        elif name in ("南强东路", "群贤东路", "东区支路"):
            # Keep the existing +/-64 m paved cross sections straight.
            z0 = {"南强东路": -12, "群贤东路": -332, "东区支路": -152}[name]
            pts = [(x, z0 if abs(x) <= 64 else z) for x, z in pts]
            if name == "群贤东路":
                # Ease the southern bend back to its OSM centreline.
                pts = [(x, round(z0 + (z - z0) * min(1, max(0, (abs(x)-64)/40)), 1))
                       for x, z in pts]
            if abs(pts[0][0]) < 64 < abs(pts[-1][0]):
                pts.insert(next(i for i, p in enumerate(pts) if abs(p[0]) > 64), (64, z0))
            elif abs(pts[-1][0]) < 64 < abs(pts[0][0]):
                pts.insert(next(i for i, p in enumerate(pts) if abs(p[0]) < 64), (-64, z0))
        if key == 1503536781:
            # A short arc here is tagged cycleway only. Close the gap for traversal.
            pts.extend(ways[1503536790][1:] + [ways[1105302762][0]])
        road = dict(name=name, width=width, points=pts)
        if t.get("bridge") == "yes":
            road["bridge"] = True
        yield road


def waters(ways, tags):
    def lake(key):
        pts = ways[key]
        if pts[0] != pts[-1] or tags[key].get("natural") != "water":
            raise ValueError(f"Review water outline {key}")
        return Polygon(pts)

    # One exterior prevents an internal ridge and two water levels at the mouth.
    east = lake(935759341)
    creek = LineString(ways[541094580]).buffer(6, cap_style="flat", join_style="mitre")
    yield dict(name="芙蓉湖", points=ring(lake(935730240)))
    basin = set_precision(east.union(creek.simplify(0.1)), 0.1)
    yield dict(name="芙蓉湖东区·东园溪", points=ring(basin))
    # The two halves share a common edge just north of the bridge.
    yield dict(name="埕前水库", points=ring(lake(935752739).union(lake(935752740))))
    for key in (935752736, 935752737, 935752738, 1472969112, 1466753116,
                1472969113, 1472969114, 1497825023):
        yield dict(name=tags[key]["name"], points=ring(lake(key)))


def build(source):
    ways, tags, border = load(source)
    lines = list(roads(ways, tags))
    areas = list(waters(ways, tags))
    if WIDTHS.keys() - {r["name"] for r in lines}:
        raise ValueError("Missing campus road")
    shapes = [Polygon(w["points"]) for w in areas]
    for i, shape in enumerate(shapes):
        if any(shape.intersection(other).area > 0 for other in shapes[:i]):
            raise ValueError(f"Overlapping water at {areas[i]['name']}")
    neighbours = defaultdict(set)
    for r in lines:
        path = LineString(r["points"])
        if not path.is_simple:
            raise ValueError(f"Degenerate road {r['name']}")
        for a, b in zip(r["points"], r["points"][1:]):
            if a == b:
                raise ValueError(f"Repeated point on {r['name']}")
            neighbours[a].add(b)
            neighbours[b].add(a)
        if any(path.crosses(p) for p in shapes) != bool(r.get("bridge")):
            raise ValueError(f"Review bridge {r['name']}")
    pending = {(0, -12)}
    visited = set()
    while pending:
        point = pending.pop()
        visited.add(point)
        pending.update(neighbours[point] - visited)
    if visited != neighbours.keys():
        raise ValueError("Road graph disconnected from East Gate")
    return dict(roads=lines, waters=areas, boundary=border)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("input", nargs="?", type=Path, default=ROOT / ".work/xiangan.osm")
    cli.add_argument("--check", action="store_true", help="compare without writing")
    args = cli.parse_args()
    data = build(args.input)
    text = json.dumps(data, separators=(",", ":"), ensure_ascii=False, allow_nan=False) + "\n"
    if args.check:
        if OUTPUT.read_text(encoding="utf-8") != text:
            raise SystemExit("xiangan.json differs from this extract")
    else:
        OUTPUT.write_text(text, encoding="utf-8")
    for key, rows in data.items():
        print(key, len(rows), "" if key == "boundary" else sum(len(r["points"]) for r in rows))
