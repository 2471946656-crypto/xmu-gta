#!/usr/bin/env python3
"""Extract reproducible Siming Core Academic & Guoguang/North building footprints from OSM.

Inputs (local, gitignored):
  .work/siming_core.osm  (OpenStreetMap 0.6 API map slice covering Siming core, ODbL 1.0)
Tracked inputs:
  src/scene/survey-siming.json  (Siming terrain origin, roads, elevation grid)
Output:
  src/scene/simingAcademic.json
"""
from __future__ import annotations

import base64
import bisect
import gzip
import json
import math
import struct
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SURVEY_PATH = ROOT / "src" / "scene" / "survey-siming.json"
CORE_PATH = ROOT / "src" / "scene" / "simingCore.json"
OSM_PATH = ROOT / ".work" / "siming_core.osm"
OUT_PATH = ROOT / "src" / "scene" / "simingAcademic.json"

SCALE_LAT = 110778.0
SCALE_LON = 101418.0

# Already built in SM_QunxianSongen, SM_ShangxianBaicheng, SM_FurongTunnel, or Gate.
ALREADY_BUILT_WAYS = {
    "156122776", "156122784", "156122777", "156122793", "156122783", "156122775", "156122801",
    "154987231", "155906957", "1362798450",
    "560033573", "560033572", "560033574", "152570691", "151338227", "560033570", "560033571",
    "154987227", "154987221", "156166982", "154987217", "154987228", "154987224",
    "560033621", "560033622", "560033623", "560033626", "560033627",
    "560033614", "560033635",
}

# Plaque atlas rows (0..15) rendered in src/scene/simingAcademic.ts.
# Spec: osm_id -> (id, group, archetype, floors, roof, plaque_row, entrance_side_hint)
# entrance_side_hint is a unit target direction (dx, dz) in Siming (North, East) to pick best entrance edge.
SPEC = {
    "409154036":  ("Library",          "hero",     "library",         5, "library",  0, (0.0, -1.0)),
    "409154035":  ("Economics",        "hero",     "economics",       5, "hip",      1, (-0.3, 1.0)),
    "156165997":  ("Chemistry",        "hero",     "chemistry",       5, "winged",   2, (0.0, 1.0)),
    "1345636219": ("Nanqiang2",        "hero",     "nanqiang",        5, "hip",      3, (1.0, 0.0)),
    "1345636218": ("Nanqiang1",        "academic", "nanqiang",        4, "hip",      4, (1.0, 0.0)),
    "1345636217": ("Nanqiang0",        "academic", "nanqiang",        4, "hip",     None, (1.0, 0.0)),
    "1213243560": ("VisitorCenter",    "hero",     "visitor",         2, "hip",      5, (-0.4, 0.9)),
    "156122773":  ("ZhongMingxuan",    "hero",     "jiageng-red",     4, "winged",   6, (-0.9, -0.4)),
    "560033661":  ("Keli",             "hero",     "keli",            5, "hip",      7, (-0.4, -0.9)),
    "459839527":  ("Guoguang1",        "guoguang", "guoguang",        3, "winged",   8, (-0.4, -0.9)),
    "459839526":  ("Guoguang2",        "guoguang", "guoguang",        3, "winged",   9, (-0.4, -0.9)),
    "459839525":  ("Guoguang3",        "guoguang", "guoguang",        3, "winged",  10, (-0.4, -0.9)),
    "560033662":  ("Jianwen",          "guoguang", "academic-stone",  5, "hip",     11, (-0.4, -0.9)),
    "156122782":  ("Tongan2",          "academic", "jiageng-celadon", 3, "winged",  12, (-0.9, -0.4)),
    "560033656":  ("ChemNorth",        "academic", "chemistry",       5, "hip",     13, (0.0, -1.0)),
    "560035880":  ("NorthCourtS",      "academic", "academic-brick",  5, "hip",     14, (-0.4, -0.9)),
    "560035879":  ("NorthCourtN",      "academic", "academic-brick",  5, "hip",     None, (-0.4, -0.9)),
    "560035877":  ("NorthCourtNE",     "academic", "academic-stone",  4, "hip",     None, (-0.4, -0.9)),
    "156412908":  ("ChemSW",           "academic", "academic-brick",  5, "hip",     None, (-0.5, -0.9)),
    "156412903":  ("ChemWest",         "academic", "academic-stone",  5, "hip",     None, (0.0, -1.0)),
    "156165999":  ("CoreHallA",        "academic", "academic-stone",  3, "hip",     None, (0.0, -1.0)),
    "156165998":  ("CoreHallB",        "academic", "academic-stone",  3, "hip",     None, (0.0, -1.0)),
    "156122794":  ("JimeiAnnex",       "academic", "jiageng-celadon", 2, "winged",  None, (-0.4, -0.9)),
    "156166981":  ("FurongNorth",      "academic", "jiageng-red",     4, "winged",  None, (-0.4, -0.9)),
    "156166984":  ("FurongNorthAnnex", "academic", "jiageng-red",     2, "hip",     None, (-0.4, -0.9)),
    "560033658":  ("KeliEast",         "academic", "academic-stone",  4, "hip",     None, (-0.4, -0.9)),
    "560035883":  ("DananNorth1",      "academic", "academic-stone",  4, "hip",     None, (0.0, -1.0)),
    "560035882":  ("DananNorth2",      "academic", "academic-brick",  4, "hip",     None, (0.0, -1.0)),
    "560035881":  ("DananNorth3",      "academic", "academic-stone",  3, "hip",     None, (0.0, -1.0)),
}

FLOOR_H = {
    "library": 4.2,
    "economics": 3.85,
    "chemistry": 3.9,
    "nanqiang": 3.8,
    "visitor": 4.4,
    "jiageng-red": 4.0,
    "jiageng-celadon": 4.0,
    "guoguang": 3.9,
    "keli": 4.0,
    "academic-stone": 3.7,
    "academic-brick": 3.7,
    "dorm-hillside": 3.2,
}


def make_ground(xs: list[float], zs: list[float], heights: list[float]):
    def ground(x: float, z: float) -> float:
        i = max(0, min(len(xs) - 2, bisect.bisect_right(xs, x) - 1))
        j = max(0, min(len(zs) - 2, bisect.bisect_right(zs, z) - 1))
        u = max(0.0, min(1.0, (x - xs[i]) / (xs[i + 1] - xs[i])))
        v = max(0.0, min(1.0, (z - zs[j]) / (zs[j + 1] - zs[j])))
        a = i + j * len(xs)
        b = a + len(xs)
        if u + v <= 1:
            return heights[a] * (1 - u - v) + heights[a + 1] * u + heights[b] * v
        return heights[b + 1] * (u + v - 1) + heights[b] * (1 - u) + heights[a + 1] * (1 - v)

    return ground


def load_terrain():
    survey = json.loads(SURVEY_PATH.read_text(encoding="utf-8"))
    raw = gzip.decompress(base64.b64decode(survey["heights"]))
    vals = struct.unpack(f"<{len(raw)//2}h", raw)
    heights = []
    cm = 0
    for v in vals:
        cm += v
        heights.append(cm * 0.01)
    return survey, heights, make_ground


def signed_area(pts: list[tuple[float, float]]) -> float:
    return 0.5 * sum(
        pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1]
        for i in range(len(pts))
    )


def centroid(pts: list[tuple[float, float]]) -> tuple[float, float]:
    a = signed_area(pts)
    if abs(a) < 1e-6:
        return sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    cx = cz = 0.0
    for i in range(len(pts)):
        x0, z0 = pts[i]
        x1, z1 = pts[(i + 1) % len(pts)]
        c = x0 * z1 - x1 * z0
        cx += (x0 + x1) * c
        cz += (z0 + z1) * c
    return cx / (6 * a), cz / (6 * a)


def point_in_poly(x: float, z: float, pts: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(pts)
    for i in range(n):
        ax, az = pts[i]
        bx, bz = pts[(i + 1) % n]
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax:
            inside = not inside
    return inside


def clean_poly(pts: list[tuple[float, float]]) -> list[tuple[float, float]]:
    # Remove consecutive near-duplicate vertices (< 0.15 m) and collinear points.
    out = []
    for p in pts:
        if not out or math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) >= 0.15:
            out.append(p)
    if len(out) > 2 and math.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) < 0.15:
        out.pop()
    # Ensure CCW in Blender (x, y=-z) => CW in Siming (x, z) => signed_area(x, z) < 0.
    if signed_area(out) > 0:
        out.reverse()
    return out


def min_road_dist(x: float, z: float, roads) -> float:
    best = 1e9
    for r in roads:
        w = r["width"] / 2.0
        pts = r["points"]
        for i in range(1, len(pts)):
            a, b = pts[i - 1]
            u, v = pts[i][0] - a, pts[i][1] - b
            t = max(0.0, min(1.0, ((x - a) * u + (z - b) * v) / (u * u + v * v or 1.0)))
            d = math.hypot(x - a - u * t, z - b - v * t) - w
            if d < best:
                best = d
    return best


def min_poly_road_dist(poly: list[tuple[float, float]], roads, spacing: float = 0.5) -> float:
    best = 1e9
    n = len(poly)
    for i in range(n):
        ax, az = poly[i]
        bx, bz = poly[(i + 1) % n]
        L = math.hypot(bx - ax, bz - az)
        steps = max(1, int(math.ceil(L / spacing)))
        for k in range(steps + 1):
            t = k / steps
            d = min_road_dist(ax + (bx - ax) * t, az + (bz - az) * t, roads)
            if d < best:
                best = d
    return best


def poly_signed_distance(x: float, z: float, pts: list[list[float]] | list[tuple[float, float]]) -> float:
    inside = False
    min_d2 = float("inf")
    n = len(pts)
    j = n - 1
    for i in range(n):
        ax, az = pts[j][0], pts[j][1]
        bx, bz = pts[i][0], pts[i][1]
        if (az > z) != (bz > z) and x < ((bx - ax) * (z - az)) / (bz - az) + ax:
            inside = not inside
        ux, uz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz or 1.0)))
        dx, dz = x - ax - ux * t, z - az - uz * t
        d2 = dx * dx + dz * dz
        if d2 < min_d2:
            min_d2 = d2
        j = i
    d = math.sqrt(min_d2)
    return -d if inside else d


def settle_academic_heights(survey, raw_heights: list[float], buildings: list[dict], pool: dict | None) -> list[float]:
    """Port settleAcademic() from src/scene/simingAcademicSite.ts verbatim onto a copy of raw heights."""
    xs, zs, roads, lakes = survey["xs"], survey["zs"], survey["roads"], survey["lakes"]
    core_plan = json.loads(CORE_PATH.read_text(encoding="utf-8"))
    core_wings = []
    for row in core_plan["wings"]:
        _, wx, wz, a, L, D, *_ = row
        core_wings.append((wx, wz, math.cos(a), math.sin(a), L, D))

    def near_core_wing(x: float, z: float, margin: float) -> bool:
        for wx, wz, c, s, L, D in core_wings:
            dx, dz = x - wx, z - wz
            if abs(dx) > 66 + margin or abs(dz) > 66 + margin:
                continue
            u = abs(dx * c - dz * s) - L / 2.0
            v = abs(dx * s + dz * c) - D / 2.0
            if max(u, v) < margin:
                return True
        return False

    def poly_bbox(poly):
        pxs = [p[0] for p in poly]
        pzs = [p[1] for p in poly]
        return min(pxs), max(pxs), min(pzs), max(pzs)

    b_boxes = [(b, *poly_bbox(b["poly"])) for b in buildings]
    p_box = poly_bbox(pool["poly"]) if pool else None
    all_min_x = min([bb[1] for bb in b_boxes] + ([p_box[0]] if p_box else [])) - 12.0
    all_max_x = max([bb[2] for bb in b_boxes] + ([p_box[1]] if p_box else [])) + 12.0
    all_min_z = min([bb[3] for bb in b_boxes] + ([p_box[2]] if p_box else [])) - 12.0
    all_max_z = max([bb[4] for bb in b_boxes] + ([p_box[3]] if p_box else [])) + 12.0

    settled = list(raw_heights)
    road_margin = math.sqrt(2.0) * 4.0
    for j, z in enumerate(zs):
        if z < all_min_z or z > all_max_z:
            continue
        for i, x in enumerate(xs):
            if x < all_min_x or x > all_max_x:
                continue
            best_dist = float("inf")
            target = 0.0
            for b, bmin_x, bmax_x, bmin_z, bmax_z in b_boxes:
                if x < bmin_x - 10.0 or x > bmax_x + 10.0 or z < bmin_z - 10.0 or z > bmax_z + 10.0:
                    continue
                d = poly_signed_distance(x, z, b["poly"])
                if d < best_dist:
                    best_dist = d
                    target = b["h"]
            if p_box is not None:
                pmin_x, pmax_x, pmin_z, pmax_z = p_box
                if pmin_x - 8.0 <= x <= pmax_x + 8.0 and pmin_z - 8.0 <= z <= pmax_z + 8.0:
                    dp = poly_signed_distance(x, z, pool["poly"])
                    if dp < best_dist:
                        best_dist = dp
                        target = pool["h"] - 0.15 if dp < -0.5 else pool["h"]
            if best_dist > 10.0:
                continue
            if min_road_dist(x, z, roads) < road_margin:
                continue
            if any(point_in_poly(x, z, lake["points"]) for lake in lakes):
                continue
            if near_core_wing(x, z, 9.0):
                continue
            k = min(1.0, max(0.0, (10.0 - best_dist) / 5.0))
            idx = i + j * len(xs)
            settled[idx] += (target - settled[idx]) * k * k * (3.0 - 2.0 * k)
    return settled


def pick_entrance(poly, hint, roads, h, settled_ground):
    best_score = -1e9
    best_edge = None
    n = len(poly)
    for i in range(n):
        ax, az = poly[i]
        bx, bz = poly[(i + 1) % n]
        dx, dz = bx - ax, bz - az
        L = math.hypot(dx, dz)
        if L < 9.0:
            continue
        nx, nz = -dz / L, dx / L
        align = nx * hint[0] + nz * hint[1]
        mx, mz = (ax + bx) * 0.5, (az + bz) * 0.5
        if point_in_poly(mx + nx * 0.8, mz + nz * 0.8, poly):
            continue
        score = align + min(L, 45.0) * 0.008
        if score > best_score:
            best_score = score
            best_edge = (i, mx, mz, nx, nz, L)
    if best_edge is None:
        return None
    i, mx, mz, nx, nz, L = best_edge
    ax, az = poly[i]
    bx, bz = poly[(i + 1) % n]
    angle_b = math.atan2(-(bz - az), bx - ax)
    w = min(11.0 if L > 30 else 6.4, max(4.8, L * 0.36))
    rd_mid = min_road_dist(mx, mz, roads)
    max_proj = max(1.65, min(2.85, rd_mid - 0.35)) if rd_mid < 6.0 else 2.85
    c, s = math.cos(angle_b), math.sin(angle_b)
    # 2 fixed-point iterations against settled approach terrain so first tread meets settled pavement cleanly.
    depth = max_proj
    base_z = h
    steps = 3
    rise = 0.13
    tread = 0.31
    for _ in range(2):
        g_vals = [
            settled_ground(mx + u * c + (depth + 0.15) * s, mz - u * s + (depth + 0.15) * c)
            for u in (-w * 0.28, 0.0, w * 0.28)
        ]
        base_z = min(h, sorted(g_vals)[1])
        delta = max(0.39, h - base_z)
        steps = max(3, min(7, int(math.ceil(delta / 0.145))))
        rise = round(max(0.125, delta / steps), 4)
        tread = 0.31
        depth = round(min(max_proj, 0.90 + (steps - 1) * tread + 0.28), 3)
        if depth < 0.80 + (steps - 1) * tread:
            tread = round(max(0.22, (depth - 0.80) / max(1, steps - 1)), 4)
    return {
        "edge": i,
        "x": round(mx, 3),
        "z": round(mz, 3),
        "nx": round(nx, 5),
        "nz": round(nz, 5),
        "angle": round(angle_b, 5),
        "width": round(w, 3),
        "depth": round(depth, 3),
        "tread": tread,
        "steps": steps,
        "rise": rise,
        "baseZ": round(base_z, 3),
    }


def main():
    survey, raw_heights, mk_ground = load_terrain()
    ground = mk_ground(survey["xs"], survey["zs"], raw_heights)
    lat0, lon0 = survey["origin"]
    roads = survey["roads"]

    def proj(lat: float, lon: float) -> tuple[float, float]:
        return (lat - lat0) * SCALE_LAT, (lon - lon0) * SCALE_LON

    tree = ET.parse(OSM_PATH)
    root = tree.getroot()
    nodes = {n.attrib["id"]: (float(n.attrib["lat"]), float(n.attrib["lon"])) for n in root.findall("node")}
    campus_poly = [proj(*nodes[nd.attrib["ref"]]) for w in root.findall("way") if w.attrib["id"] == "154986493" for nd in w.findall("nd") if nd.attrib["ref"] in nodes]
    nanputuo_poly = [proj(*nodes[nd.attrib["ref"]]) for w in root.findall("way") if w.attrib["id"] == "151181439" for nd in w.findall("nd") if nd.attrib["ref"] in nodes]

    buildings = []
    dorm_idx = 0
    for w in root.findall("way"):
        wid = w.attrib["id"]
        tags = {t.attrib["k"]: t.attrib["v"] for t in w.findall("tag")}
        if "building" not in tags or wid in ALREADY_BUILT_WAYS:
            continue
        nds = [nd.attrib["ref"] for nd in w.findall("nd")]
        if len(nds) < 4 or nds[0] != nds[-1]:
            continue
        pts_raw = [proj(*nodes[r]) for r in nds[:-1] if r in nodes]
        if len(pts_raw) < 3:
            continue
        pts = clean_poly(pts_raw)
        area = abs(signed_area(pts))
        if area < 120:
            continue
        cx, cz = centroid(pts)
        in_campus = point_in_poly(cx, cz, campus_poly) or wid == "1213243560"
        if not in_campus or point_in_poly(cx, cz, nanputuo_poly):
            continue
        is_core = -110 <= cx <= 280 and -80 <= cz <= 440
        is_north = 130 <= cx <= 500 and 400 <= cz <= 730
        is_fn = wid in ("156166981", "156166984")
        if not (is_core or is_north or is_fn):
            continue

        # Shift Tongan2 4.6 m along its long axis northwest away from 群贤内街 so every vertex clears roads >= 0.9 m.
        if wid == "156122782":
            sx, sz = 0.4310 * 4.6, -0.9023 * 4.6
            pts = [(p[0] + sx, p[1] + sz) for p in pts]
            cx, cz = centroid(pts)

        # Shift VisitorCenter (-1.0, +2.0) away from 演武路 bend so entire long perimeter segment clears road >= 0.95 m.
        if wid == "1213243560":
            pts = [(p[0] - 1.0, p[1] + 2.0) for p in pts]
            cx, cz = centroid(pts)

        min_rd = min_poly_road_dist(pts, roads)

        if wid in SPEC:
            bid, group, archetype, floors, roof, plaque, hint = SPEC[wid]
        else:
            dorm_idx += 1
            bid = f"NorthDorm{dorm_idx:02d}"
            group = "dorm"
            archetype = "dorm-hillside"
            # Vary hillside dorm heights organically 4-6 floors based on area
            floors = 6 if area >= 420 else (5 if area >= 250 else 4)
            roof = "hip"
            plaque = None
            hint = (-0.4, -0.9)

        # Check elevation across all vertices + centroid
        perim_elevs = [ground(p[0], p[1]) for p in pts] + [ground(cx, cz)]
        e_min, e_max = min(perim_elevs), max(perim_elevs)
        # Set terrace near upper-median ground, while keeping landmark West/front entrances reachable in reasonable stair flights.
        sorted_e = sorted(perim_elevs)
        h = sorted_e[int(len(sorted_e) * 0.55)] + 0.15
        if wid == "409154036":  # Library podium sits moderately above west road so west & south entrances both stay natural
            h = 4.55
        elif wid == "1213243560":  # Visitor center near flat Qunxian entrance
            h = 0.85
        elif wid == "459839525":  # Guoguang 3
            h = 18.85
        elif wid == "459839526":  # Guoguang 2
            h = 14.80
        elif wid == "560035880":  # NorthCourtS
            h = 12.40
        elif wid == "560033661":  # Keli
            h = 9.75
        elif wid in ("156122773", "156122782"):
            h = max(h, e_min + 0.35)

        # Verify vertex winding: Blender (x, y=-z) CCW check
        b_area = 0.5 * sum(
            pts[i][0] * (-pts[(i + 1) % len(pts)][1]) - pts[(i + 1) % len(pts)][0] * (-pts[i][1])
            for i in range(len(pts))
        )
        assert b_area > 0, f"Polygon {bid} not CCW in Blender: {b_area}"

        buildings.append({
            "id": bid,
            "osm": wid,
            "name": tags.get("name", ""),
            "group": group,
            "archetype": archetype,
            "floors": floors,
            "floorH": FLOOR_H[archetype],
            "roof": roof,
            "area": round(area, 1),
            "cx": round(cx, 3),
            "cz": round(cz, 3),
            "h": round(h, 3),
            "hMin": round(e_min - 0.25, 3),
            "hMax": round(e_max, 3),
            "minRoadDist": round(min_rd, 2),
            "poly": [[round(p[0], 3), round(p[1], 3)] for p in pts],
            "entrance": None,
            "extraEntrances": [],
            "_hint": hint,
            "_plaque": plaque,
        })

    # Extract Library reflecting pool (way 156166000)
    pool = None
    for w in root.findall("way"):
        if w.attrib["id"] == "156166000":
            pts_raw = [proj(*nodes[nd.attrib["ref"]]) for nd in w.findall("nd")[:-1] if nd.attrib["ref"] in nodes]
            pts = clean_poly(pts_raw)
            cx, cz = centroid(pts)
            elevs = [ground(p[0], p[1]) for p in pts]
            pool = {
                "id": "LibraryPool",
                "osm": "156166000",
                "cx": round(cx, 3),
                "cz": round(cz, 3),
                "h": round(sum(elevs) / len(elevs), 3),
                "poly": [[round(p[0], 3), round(p[1], 3)] for p in pts],
            }

    # Second pass: compute exact settled heights mirroring settleAcademic(), then build entrances.
    settled_heights = settle_academic_heights(survey, raw_heights, buildings, pool)
    settled_ground = mk_ground(survey["xs"], survey["zs"], settled_heights)
    for b in buildings:
        hint = b.pop("_hint")
        plaque = b.pop("_plaque")
        if b["group"] in ("hero", "guoguang") or plaque is not None:
            entrance = pick_entrance(b["poly"], hint, roads, b["h"], settled_ground)
            if entrance is not None and plaque is not None:
                entrance["plaque"] = plaque
            b["entrance"] = entrance
        if b["osm"] == "409154036":
            s_ent = pick_entrance(b["poly"], (-1.0, 0.1), roads, b["h"], settled_ground)
            if s_ent and b["entrance"] and s_ent["edge"] != b["entrance"]["edge"]:
                s_ent["plaque"] = 0
                b["extraEntrances"].append(s_ent)

    # Sort deterministically: heroes first, then academic, guoguang, dorm
    order = {"hero": 0, "guoguang": 1, "academic": 2, "dorm": 3}
    buildings.sort(key=lambda b: (order[b["group"]], -b["area"], b["id"]))

    # Verify all buildings clear roads >= 0.5 m across complete perimeter segments
    bad_roads = [(b["id"], b["minRoadDist"]) for b in buildings if b["minRoadDist"] < 0.5]
    assert not bad_roads, f"Buildings violating perimeter road clearance >= 0.5 m: {bad_roads}"
    out = {
        "origin": survey["origin"],
        "attribution": "OpenStreetMap contributors (ODbL 1.0); Copernicus GLO-30",
        "buildings": buildings,
        "pool": pool,
    }
    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(buildings)} buildings + pool={pool is not None} to {OUT_PATH.relative_to(ROOT)}")
    print(f"Total footprint area: {sum(b['area'] for b in buildings):.0f} m2")
    print(f"Road clearance < 0.5m: {bad_roads}")
    for b in buildings:
        if b["group"] in ("hero", "guoguang") or b["entrance"]:
            e = b["entrance"]
            ed = f"edge={e['edge']} ({e['x']},{e['z']}) n=({e['nx']},{e['nz']}) steps={e['steps']}" if e else "NONE"
            print(f"  {b['id']:<16} {b['group']:<8} {b['archetype']:<15} {b['area']:6.0f}m2 fl={b['floors']} h={b['h']:5.2f} [{b['hMin']:4.2f}..{b['hMax']:4.2f}] rd={b['minRoadDist']:5.2f} {ed}")


if __name__ == "__main__":
    main()
