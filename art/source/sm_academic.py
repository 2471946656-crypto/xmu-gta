"""Siming Core Academic & Guoguang/North quarter (#77).
Origin at Qunxian Gate (X north, Y west, Z up; metres).
Reads src/scene/simingAcademic.json (OSM ODbL 1.0 + Copernicus GLO-30 terrain levels).
"""
from __future__ import annotations

import json
import math
import os
import sys
from math import atan2, cos, hypot, pi, sin
from pathlib import Path
from shutil import copy2
from time import time_ns

sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
from campus import (
    BRICK,
    CUT,
    LIGHT,
    MASON,
    METAL,
    PLASTER,
    ROOF,
    ROOT,
    STONE,
    base,
    coll,
    export,
    register,
    window,
)
from fabricate import Batch, B, local
from sm_academic_hero import (
    CELADON,
    LACQUER,
    METALWORK,
    SIGN,
    VENT,
    WATER,
    add_entrance_portico,
    bay_academic,
    bay_chem,
    bay_dorm,
    bay_econ,
    bay_jiageng_arcade,
    bay_jiageng_shutter,
    bay_lib_ground,
    bay_lib_upper,
    bay_visitor,
    build_library_pool,
    ear_clip_2d,
    hip_roof,
    winged_roof,
)

PLAN = json.loads((ROOT / "src/scene/simingAcademic.json").read_text(encoding="utf-8"))
CAT_HERO = "77 · Academic heroes"
CAT_GUOGUANG = "77 · Guoguang & Keli"
CAT_ACAD = "77 · Academic halls"
CAT_DORM = "77 · North dorms"
CAT_POOL = "77 · Library pool"

LINKS: dict[str, object] = {}


def linked(key: str, factory, name: str, category: str, xyz, angle: float = 0.0, scale=(1.0, 1.0, 1.0)):
    if key not in LINKS:
        obj = factory().finish(name, category)
        LINKS[key] = obj
    else:
        obj = LINKS[key].copy()
        coll(category).objects.link(obj)
        obj.name = name
    obj.location = xyz
    obj.rotation_euler.z = angle
    obj.scale = scale
    return obj


def point_in_poly(x: float, y: float, poly: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(poly)
    for i in range(n):
        ax, ay = poly[i]
        bx, by = poly[(i + 1) % n]
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
            inside = not inside
    return inside


def dominant_angle(poly: list[tuple[float, float]]) -> float:
    bins: dict[float, float] = {}
    n = len(poly)
    for i in range(n):
        dx = poly[(i + 1) % n][0] - poly[i][0]
        dy = poly[(i + 1) % n][1] - poly[i][1]
        L = hypot(dx, dy)
        if L < 1.5:
            continue
        ang = atan2(dy, dx) % (pi / 2)
        key = round(ang, 2)
        bins[key] = bins.get(key, 0.0) + L
    return max(bins.items(), key=lambda kv: kv[1])[0] if bins else 0.0


def rect_in_frame(poly: list[tuple[float, float]], angle: float):
    ca, sa = cos(-angle), sin(-angle)
    pts = [(p[0] * ca - p[1] * sa, p[0] * sa + p[1] * ca) for p in poly]
    us = [p[0] for p in pts]
    vs = [p[1] for p in pts]
    return min(us), max(us), min(vs), max(vs), pts


def extract_wing_rects(poly: list[tuple[float, float]], angle: float, max_wings: int = 4):
    """Decompose an orthogonal/L/U/H polygon in its dominant frame into non-overlapping wing rectangles."""
    u0, u1, v0, v1, pts = rect_in_frame(poly, angle)
    du, dv = u1 - u0, v1 - v0
    if len(poly) == 4:
        return [((u0 + u1) * 0.5, (v0 + v1) * 0.5, du, dv, 0.0)]

    # Build a crisp occupancy grid aligned to dominant axes and greedily extract largest axis-aligned rects.
    step = 2.0
    nu = max(4, min(48, int(round(du / step))))
    nv = max(4, min(48, int(round(dv / step))))
    su, sv = du / nu, dv / nv
    grid = [
        [point_in_poly(u0 + (i + 0.5) * su, v0 + (j + 0.5) * sv, pts) for j in range(nv)]
        for i in range(nu)
    ]
    used = [[False] * nv for _ in range(nu)]
    wings = []

    for _ in range(max_wings):
        best = None
        best_area = 0
        # Histogram maximum rectangle over remaining cells
        heights = [0] * nv
        for i in range(nu):
            for j in range(nv):
                heights[j] = heights[j] + 1 if (grid[i][j] and not used[i][j]) else 0
            stack = []
            for j in range(nv + 1):
                cur = heights[j] if j < nv else 0
                start = j
                while stack and stack[-1][1] > cur:
                    sj, sh = stack.pop()
                    area = sh * (j - sj)
                    if area > best_area:
                        best_area = area
                        best = (i - sh + 1, i, sj, j - 1)
                    start = sj
                stack.append((start, cur))
        if not best or best_area * su * sv < 70.0:
            break
        i0, i1, j0, j1 = best
        for i in range(i0, i1 + 1):
            for j in range(j0, j1 + 1):
                used[i][j] = True
        cu = u0 + (i0 + i1 + 1) * 0.5 * su
        cv = v0 + (j0 + j1 + 1) * 0.5 * sv
        wings.append((cu, cv, (i1 - i0 + 1) * su, (j1 - j0 + 1) * sv, 0.0))

    if not wings:
        wings.append(((u0 + u1) * 0.5, (v0 + v1) * 0.5, du * 0.9, dv * 0.9, 0.0))
    return wings


def add_extruded_poly(b: Batch, pts_b: list[tuple[float, float]], z0: float, z1: float, mat: str, color: float = 0.94, cap_top: bool = True):
    """Extrude a CCW 2D polygon in Blender (x, y) from z0 to z1 with outward normals."""
    n = len(pts_b)
    for i in range(n):
        ax, ay = pts_b[i]
        bx, by = pts_b[(i + 1) % n]
        # Outward normal for CCW polygon (ax,ay)->(bx,by)
        b.panel(mat, [(ax, ay, z0), (bx, by, z0), (bx, by, z1), (ax, ay, z1)], color=color)
    if cap_top:
        for i0, i1, i2 in ear_clip_2d(pts_b):
            p0, p1, p2 = pts_b[i0], pts_b[i1], pts_b[i2]
            b.panel(mat, [(p0[0], p0[1], z1), (p1[0], p1[1], z1), (p2[0], p2[1], z1)], color=0.92)


def add_parapet_and_table(b: Batch, pts_b: list[tuple[float, float]], h: float, roof_z: float, z_bot: float):
    """Solid sloped foundation plinth, water-table ledge, roof terrace deck, and parapet coping."""
    # Foundation plinth slightly outside facade bottom to eliminate floating gaps on hills
    add_extruded_poly(b, pts_b, z_bot, h + 0.14, MASON, color=0.72, cap_top=True)
    # Inset backing shell so recessed window planes never z-fight or reveal empty space
    # Compute centroid-ward tiny inset (0.28 m along average edge normal)
    n = len(pts_b)
    inset = []
    for i in range(n):
        p_prev = pts_b[(i - 1) % n]
        p_cur = pts_b[i]
        p_next = pts_b[(i + 1) % n]
        e1x, e1y = p_cur[0] - p_prev[0], p_cur[1] - p_prev[1]
        e2x, e2y = p_next[0] - p_cur[0], p_next[1] - p_cur[1]
        l1, l2 = hypot(e1x, e1y) or 1.0, hypot(e2x, e2y) or 1.0
        # Inward normals for CCW: (-ey, ex)
        n1x, n1y = -e1y / l1, e1x / l1
        n2x, n2y = -e2y / l2, e2x / l2
        bx, by = n1x + n2x, n1y + n2y
        bl = hypot(bx, by)
        if bl > 0.25:
            scale = min(1.35, 0.90 / max(0.35, (bx * n1x + by * n1y) / bl))
            inset.append((p_cur[0] + bx / bl * scale, p_cur[1] + by / bl * scale))
        else:
            inset.append((p_cur[0] + n1x * 0.90, p_cur[1] + n1y * 0.90))
    add_extruded_poly(b, inset, h, roof_z, STONE, color=0.80, cap_top=False)

    # Full crisp roof terrace deck + stone parapet coping + water-table ledge along all edges
    for i0, i1, i2 in ear_clip_2d(pts_b):
        p0, p1, p2 = pts_b[i0], pts_b[i1], pts_b[i2]
        b.panel(CUT, [(p0[0], p0[1], roof_z + 0.04), (p1[0], p1[1], roof_z + 0.04), (p2[0], p2[1], roof_z + 0.04)], color=0.86)

    for i in range(n):
        ax, ay = pts_b[i]
        bx, by = pts_b[(i + 1) % n]
        dx, dy = bx - ax, by - ay
        L = hypot(dx, dy)
        if L < 0.2:
            continue
        ang = atan2(dy, dx)
        b.tr = local(((ax + bx) * 0.5, (ay + by) * 0.5, 0.0), ang)
        b.box(CUT, 0.0, -0.06, h + 0.08, L + 0.44, 0.42, 0.24)
        # Parapet & coping cap
        b.box(PLASTER, 0.0, 0.14, roof_z + 0.42, L + 0.36, 0.34, 0.78)
        b.box(CUT, 0.0, 0.14, roof_z + 0.85, L + 0.48, 0.48, 0.16)
    b.tr = None

    # Carved corner pilasters at every vertex sealing miter seams cleanly
    for px, py in pts_b:
        b.box(CUT, px, py, (z_bot + roof_z + 0.90) * 0.5, 0.62, 0.62, (roof_z + 0.90) - z_bot, color=0.92)


def add_lattice_attic(b: Batch, cx: float, cy: float, angle: float, a: float, r: float, roof_z: float, mat: str = ROOF):
    """Authentic Jiageng raised central attic with red timber lattice & double winged roof."""
    T = local((cx, cy, roof_z), angle)
    for q in (-1, 1):
        b.tr = T @ local((0.0, -r / 2 * q, 0.0), 0.0 if q > 0 else pi)
        b.box(LACQUER, 0.0, 0.24, 1.95, a, 0.48, 3.90)
        nwin = max(3, min(7, round(a / 3.0)))
        for j in range(nwin):
            u = a * ((j + 0.5) / nwin - 0.5)
            window(b, None, u, 1.05, a / nwin - 0.34, 2.24, -0.04, n=3, m=LACQUER)
        b.tr = T @ local((q * a / 2, 0.0, 0.0), pi / 2 * q)
        b.box(STONE, 0.0, 0.24, 1.92, r, 0.48, 3.84)
        for j in range(3):
            window(b, None, (j - 1) * r / 3, 1.08, r / 3 - 0.44, 2.08, -0.05, n=3, m=LACQUER)
    b.tr = T
    winged_roof(b, a + 2.8, r + 2.6, 4.10, 1.85, mat)
    b.tr = None


def add_hero_roofs(b: Batch, bld: dict, pts_b: list[tuple[float, float]], roof_z: float):
    """Place bespoke multi-wing crowning roofs for heroes, or dominant-frame wing hip roofs for all others."""
    bid = bld["id"]
    h = bld["h"]
    arch = bld["archetype"]
    roof_style = bld["roof"]

    if bid == "Library":
        # Exact 7-vertex Library landmark: raised Jiageng winged pavilions + diagonal east wing hip + clerestory crown!
        # West grand wing (along X = North): center (168.6, -274.2)
        b.tr = local((168.6, -274.2, roof_z + 1.05), 0.0)
        winged_roof(b, 89.0, 28.0, 0.0, 5.2, ROOF)
        # SE wing (along Y = -Z): center (156.5, -335.0) rotated 90 deg
        b.tr = local((156.5, -335.0, roof_z + 1.05), pi / 2)
        winged_roof(b, 74.0, 31.0, 0.0, 4.6, ROOF)
        # Diagonal East wing roof aligned with edge 5 so no exposed flat gray triangle remains
        b.tr = local((185.0, -327.0, roof_z + 1.05), 1.194)
        hip_roof(b, 84.0, 25.0, 0.0, 3.8, ROOF, overhang=1.15)
        # Central stepped clerestory atrium lantern rising cleanly above terracotta pavilions
        b.tr = local((170.0, -304.0, roof_z + 1.05), 0.0)
        b.box(STONE, 0.0, 0.0, 2.1, 38.0, 26.0, 4.20)
        for q in (-1, 1):
            b.tr = local((170.0, -304.0, roof_z + 1.05), 0.0) @ local((0.0, -13.0 * q, 0.0), 0.0 if q > 0 else pi)
            for j in range(6):
                window(b, None, (j - 2.5) * 6.0, 1.05, 4.8, 2.6, y=0.05, n=4, m=METALWORK, depth=0.22)
            b.tr = local((170.0, -304.0, roof_z + 1.05), 0.0) @ local((19.0 * q, 0.0, 0.0), pi / 2 * q)
            for j in range(4):
                window(b, None, (j - 1.5) * 6.0, 1.05, 4.8, 2.6, y=0.05, n=4, m=METALWORK, depth=0.22)
        b.tr = local((170.0, -304.0, roof_z + 1.05), 0.0)
        hip_roof(b, 38.6, 26.6, 4.35, 3.5, CELADON, overhang=1.8, eave_mat=CUT, rafter_mat=LACQUER)
        b.tr = None
        return

    if bid == "Economics":
        wings = [
            (217.6, -76.2, 74.0, 38.5, pi / 2, 4.1),
            (227.5, -126.5, 35.0, 28.0, 0.0, 3.2),
            (259.5, -121.2, 69.5, 14.8, pi / 2, 2.8),
            (248.0, -145.5, 25.5, 17.5, 0.0, 2.9),
        ]
        for cx, cy, w, d, ang, rise in wings:
            b.tr = local((cx, cy, roof_z + 0.78), ang)
            hip_roof(b, w, d, 0.0, rise, ROOF, overhang=1.25)
        b.tr = None
        return

    if bid == "Chemistry":
        wings = [
            (135.6, -121.9, 105.0, 15.3, pi / 2, 3.1),
            (93.1, -179.1, 75.3, 17.6, pi / 2, 3.3),
            (114.6, -157.7, 27.0, 12.2, 0.0, 2.5),
        ]
        for cx, cy, w, d, ang, rise in wings:
            b.tr = local((cx, cy, roof_z + 0.78), ang)
            winged_roof(b, w + 1.8, d + 1.8, 0.0, rise, ROOF)
        b.tr = None
        return

    if bid == "Nanqiang2":
        for cx, cy, w, d, ang, rise in [
            (79.9, -324.8, 54.6, 13.0, pi / 2, 2.7),
            (78.5, -301.0, 24.0, 13.0, pi / 2, 2.7),
            (78.5, -280.6, 38.5, 13.0, pi / 2, 2.7),
        ]:
            b.tr = local((cx, cy, roof_z + 0.78), ang)
            hip_roof(b, w, d, 0.0, rise, ROOF, overhang=1.15)
        b.tr = None
        return

    if bid == "VisitorCenter":
        # Fitted stepped curved-spine roofs shifted (-1.0, -2.0) in Blender to match the road-cleared footprint.
        b.tr = local((-87.2, 40.6, roof_z + 0.78), -0.35)
        hip_roof(b, 35.0, 15.8, 0.0, 2.5, ROOF, overhang=1.05)
        b.tr = local((-57.2, 24.8, roof_z + 0.78), -0.46)
        hip_roof(b, 33.5, 11.2, 0.0, 2.3, ROOF, overhang=1.0)
        b.tr = local((-73.8, 34.2, roof_z + 0.78), -0.41)
        hip_roof(b, 19.5, 8.2, 1.55, 1.7, CELADON, overhang=0.85)
        b.tr = None
        return

    # Generic exact-frame roof generator (winged Jiageng for heritage, crisp terracotta hip for all others)
    ang = dominant_angle(pts_b)
    ca, sa = cos(ang), sin(ang)
    max_w = 1 if len(pts_b) == 4 else (4 if bld["area"] > 900 else 3)
    wings = extract_wing_rects(pts_b, ang, max_wings=max_w)
    for cu, cv, w, d, _ in wings:
        cx, cy = cu * ca - cv * sa, cu * sa + cv * ca
        rot = ang if w >= d else ang + pi / 2
        W, D = (w, d) if w >= d else (d, w)
        b.tr = local((cx, cy, roof_z + 0.78), rot)
        rise = max(1.8, min(4.3, D * (0.21 if roof_style == "winged" else 0.18)))
        if roof_style == "winged":
            winged_roof(b, W + 2.2, D + 2.2, 0.0, rise, CELADON if arch == "jiageng-celadon" else ROOF)
        else:
            hip_roof(b, W, D, 0.0, rise, ROOF, overhang=0.95 if bld["group"] == "dorm" else 1.15)
    b.tr = None

    # Raised central timber-lattice attic on iconic heritage halls
    if bid in ("ZhongMingxuan", "Guoguang1", "Guoguang2", "Guoguang3", "Tongan2"):
        cu, cv, w, d, _ = wings[0]
        cx, cy = cu * ca - cv * sa, cu * sa + cv * ca
        rot = ang if w >= d else ang + pi / 2
        W, D = (w, d) if w >= d else (d, w)
        add_lattice_attic(b, cx, cy, rot, min(W * 0.42, 18.0), min(D * 0.68, 12.0), roof_z + 0.78,
                          CELADON if arch == "jiageng-celadon" else ROOF)


def place_facade_bays(bld: dict, pts_b: list[tuple[float, float]], category: str):
    """Walk every perimeter edge and place linked modular 3D facade bays facing outward."""
    arch = bld["archetype"]
    floors = bld["floors"]
    fh = bld["floorH"]
    h = bld["h"]
    bid = bld["id"]
    target_bay = 5.4 if bld["group"] == "dorm" else 5.0

    # Skip bays immediately straddling a portico doorway? We leave continuous bays behind the projecting portico
    # so there are zero side gaps, and the portico's recessed lobby door sits cleanly flush in front.
    n = len(pts_b)
    all_ents = ([bld["entrance"]] if bld.get("entrance") else []) + list(bld.get("extraEntrances") or [])
    for i in range(n):
        ax, ay = pts_b[i]
        bx, by = pts_b[(i + 1) % n]
        dx, dy = bx - ax, by - ay
        L = hypot(dx, dy)
        if L < 1.6:
            continue
        ang = atan2(dy, dx)
        nb = max(1, round(L / target_bay))
        step = L / nb
        sx = step / 5.0
        edge_ents = [e for e in all_ents if e["edge"] == i]
        for j in range(nb):
            t = (j + 0.5) / nb
            px, py = ax + dx * t, ay + dy * t
            # Skip protruding ground-floor arcade bays inside a portico opening so stair landings stay unobstructed.
            in_portico = any(hypot(px - e["x"], py + e["z"]) < e["width"] * 0.5 + 0.15 for e in edge_ents)
            if arch == "library":
                if not in_portico:
                    linked("Lib_G", bay_lib_ground, f"{bid}_LibG", category, (px, py, h), ang, (sx, 1.0, 1.0))
                linked(f"Lib_U{floors-1}", lambda: bay_lib_upper(floors - 1), f"{bid}_LibU", category, (px, py, h + 4.2), ang, (sx, 1.0, 1.0))
            elif arch == "economics":
                linked(f"Econ_{floors}", lambda: bay_econ(floors), f"{bid}_Econ", category, (px, py, h), ang, (sx, 1.0, 1.0))
            elif arch == "chemistry":
                linked(f"Chem_{floors}", lambda: bay_chem(floors), f"{bid}_Chem", category, (px, py, h), ang, (sx, 1.0, 1.0))
            elif arch in ("jiageng-red", "jiageng-celadon", "guoguang"):
                sz = fh / 4.0
                if not in_portico:
                    linked("JG_Arc", lambda: bay_jiageng_arcade(4.0), f"{bid}_Arc", category, (px, py, h), ang, (sx, 1.0, sz))
                for k in range(1, floors):
                    linked("JG_Sh", lambda: bay_jiageng_shutter(4.0), f"{bid}_Sh", category, (px, py, h + fh * k), ang, (sx, 1.0, sz))
            elif arch == "visitor":
                linked("Visitor_2", lambda: bay_visitor(2), f"{bid}_Vis", category, (px, py, h), ang, (sx, 1.0, 1.0))
            elif arch == "dorm-hillside":
                linked(f"Dorm_{floors}", lambda: bay_dorm(floors), f"{bid}_Dorm", category, (px, py, h), ang, (sx, 1.0, 1.0))
            elif arch in ("nanqiang", "keli", "academic-stone"):
                sz = fh / 3.7
                linked(f"Acad_S_{floors}", lambda: bay_academic(floors, True, 3.7), f"{bid}_AcadS", category, (px, py, h), ang, (sx, 1.0, sz))
            else:
                sz = fh / 3.7
                linked(f"Acad_B_{floors}", lambda: bay_academic(floors, False, 3.7), f"{bid}_AcadB", category, (px, py, h), ang, (sx, 1.0, sz))


def sanitize_blend_bytes(path: Path) -> None:
    """Scrub stale NUL-terminated host-path tails left in Blender's file-browser buffer."""
    import re
    import shutil
    import subprocess
    username = Path.home().name
    zstd = shutil.which("zstd")
    if not zstd:
        raise RuntimeError("zstd is required to scrub and verify decompressed .blend privacy")
    raw = bytearray(subprocess.check_output([zstd, "-dc", str(path)]))
    pats = [
        re.compile(rb"//\x00[^\x00]{1,160}"),
        re.compile(rb"/Users/[^\x00\"'\n\r]{1,160}"),
        re.compile(rb"/home/[^\x00\"'\n\r]{1,160}"),
    ]
    if username and len(username) >= 3:
        pats.append(re.compile(re.escape(username.encode("utf-8"))))
    for pat in pats:
        for m in list(pat.finditer(raw)):
            # Preserve leading "//\x00" length while wiping stale bytes after the terminator.
            start = m.start() + (3 if pat.pattern.startswith(rb"//\x00") else 0)
            for k in range(start, m.end()):
                raw[k] = 0
    # Final hard assertion against personal path leaks in decompressed bytes
    check_needles = [b"/Users/", b"/home/"]
    if username and len(username) >= 3:
        check_needles.append(username.encode("utf-8"))
    for needle in check_needles:
        if needle in raw:
            raise RuntimeError(f"Privacy leak remains in decompressed {path.name}: {needle!r}")
    tmp = path.with_suffix(".blend.tmp")
    proc = subprocess.run([zstd, "-15", "-f", "-q", "-o", str(tmp)], input=bytes(raw), check=True)
    tmp.replace(path)
    _ = proc


def save_district(name: str):
    path = ROOT / "art" / f"{name}.blend"
    if path.exists():
        archive = ROOT / ".work" / "sm-academic-backup"
        archive.mkdir(exist_ok=True, parents=True)
        copy2(path, archive / f"{name}-{time_ns()}.blend")
    (ROOT / "art/exports").mkdir(exist_ok=True)
    B.context.scene.render.filepath = "//"
    for screen in B.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type == "FILE_BROWSER" and space.params:
                    space.params.directory = b"//"
    B.ops.wm.save_as_mainfile(filepath=str(path), compress=True)
    sanitize_blend_bytes(path)
    B.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    export(name)


def build():
    base()
    register({
        LACQUER: ("85432e", 0.48),
        CELADON: ("2c6860", 0.38),
        VENT: ("47241f", 0.57),
        SIGN: "ffffff",
        METALWORK: ("514631", 0.46, 0.53),
        WATER: ("214b4a", 0.14, 0.16),
    })

    HERO_SHELL_IDS = {
        "Library", "Economics", "Chemistry", "Nanqiang2", "Keli",
        "VisitorCenter", "ZhongMingxuan", "Guoguang1", "Guoguang2", "Guoguang3",
    }
    merged_batches = {
        "CoreAcademic_Shells": Batch(),
        "NorthAcademic_Shells": Batch(),
        "NorthDorms_West": Batch(),
        "NorthDorms_Mid": Batch(),
        "NorthDorms_East": Batch(),
    }

    for bld in PLAN["buildings"]:
        bid = bld["id"]
        grp = bld["group"]
        pts_b = [(p[0], -p[1]) for p in bld["poly"]]
        h = bld["h"]
        z_bot = min(bld["hMin"] - 1.5, h - 1.8)
        roof_z = h + bld["floors"] * bld["floorH"]

        cat = CAT_HERO if grp == "hero" else (CAT_GUOGUANG if grp == "guoguang" else (CAT_DORM if grp == "dorm" else CAT_ACAD))

        if bid in HERO_SHELL_IDS:
            b = Batch()
        elif grp == "dorm":
            key = "NorthDorms_West" if bld["cz"] < 570 else ("NorthDorms_Mid" if bld["cz"] < 640 else "NorthDorms_East")
            b = merged_batches[key]
        else:
            key = "CoreAcademic_Shells" if bld["cz"] < 420 else "NorthAcademic_Shells"
            b = merged_batches[key]

        add_parapet_and_table(b, pts_b, h, roof_z, z_bot)
        add_hero_roofs(b, bld, pts_b, roof_z)

        if bld.get("entrance"):
            add_entrance_portico(b, bld["entrance"], h, bld["hMin"], bld["archetype"], bld["entrance"].get("plaque"))
        for xe in bld.get("extraEntrances") or []:
            add_entrance_portico(b, xe, h, bld["hMin"], bld["archetype"], xe.get("plaque"))
        b.tr = None

        if bid in HERO_SHELL_IDS:
            b.finish(f"{bid}_Shell", cat)

        place_facade_bays(bld, pts_b, cat)

    for key, batch in merged_batches.items():
        cat = CAT_DORM if key.startswith("NorthDorms_") else CAT_ACAD
        batch.finish(key, cat)

    if PLAN.get("pool"):
        pool_b = build_library_pool(PLAN["pool"], CAT_POOL)
        pool_b.finish("LibraryPool_Basin", CAT_POOL)

    save_district("SM_AcademicNorth")
    print(f"Built SM_AcademicNorth: {len(PLAN['buildings'])} buildings, {len(LINKS)} unique linked bay prototypes")


if __name__ == "__main__":
    build()
