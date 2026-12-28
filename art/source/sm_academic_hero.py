"""Modular facade bays, hero roofs, porticos, stairs, and Library reflecting pool
for Siming Core Academic & Guoguang/North quarter (#77).

All facade helpers use local coordinates: x = along facade, y = inward, z = up.
Polygon winding is CCW in Blender (x = North, y = West).
"""
from __future__ import annotations

import math
from math import atan2, cos, hypot, pi, sin
from random import Random

from campus import (
    BRICK,
    CUT,
    GLASS,
    LIGHT,
    METAL,
    MASON,
    PLASTER,
    ROOF,
    STONE,
    door,
    panel,
    rect,
    room,
    window,
)
from fabricate import Batch, local

LACQUER = "SimingOxide"
CELADON = "SimingCeladon"
VENT = "CampusVent"
SIGN = "AcademicLettering"
METALWORK = "SimingBronze"
WATER = "SimingWater"


def sign_plate(b: Batch, row: int, x: float, y: float, z: float, w: float, h: float) -> None:
    """Place a single plaque row (0..15) onto a 16-row atlas."""
    a, d = row / 16.0 + 0.002, (row + 1) / 16.0 - 0.002
    panel(b, SIGN, x - w / 2, x + w / 2, z - h / 2, z + h / 2, y, uv=[(0, a), (1, a), (1, d), (0, d)])


def hip_roof(
    b: Batch,
    w: float,
    d: float,
    h: float,
    rise: float,
    mat: str = ROOF,
    overhang: float = 1.15,
    eave_mat: str = CUT,
    rafter_mat: str = LACQUER,
) -> None:
    """Crisp pitched MinNan terracotta/celadon hip roof with ridges and eave fascia."""
    u = w / 2 + overhang
    v = d / 2 + overhang
    ridge = max(0.0, u - v * 0.92) if u >= v else 0.0
    if d > w:
        u, v = d / 2 + overhang, w / 2 + overhang
        ridge = max(0.0, u - v * 0.92)
        rotated = True
    else:
        rotated = False

    def pt(x: float, y: float, z: float) -> tuple[float, float, float]:
        return (-y, x, z) if rotated else (x, y, z)

    c0 = pt(-u, -v, h)
    c1 = pt(u, -v, h)
    c2 = pt(u, v, h)
    c3 = pt(-u, v, h)
    r0 = pt(-ridge, 0.0, h + rise)
    r1 = pt(ridge, 0.0, h + rise)

    # Four sloped roof planes (outward normals)
    b.panel(mat, [c0, c1, r1, r0], color=0.96)
    b.panel(mat, [c2, c3, r0, r1], color=0.89)
    b.panel(mat, [c1, c2, r1], color=0.93)
    b.panel(mat, [c3, c0, r0], color=0.91)

    # White plaster hips & main ridge
    if ridge > 0.05:
        b.bar(PLASTER, r0, r1, 0.34, 0.24)
    for a, c in [(c0, r0), (c1, r1), (c2, r1), (c3, r0)]:
        b.bar(PLASTER, a, c, 0.26, 0.20)
    # Eave fascia trim & soffit closure
    b.box(rafter_mat, 0.0, 0.0, h - 0.14, (w if not rotated else d) + overhang * 2 - 0.06,
          (d if not rotated else w) + overhang * 2 - 0.06, 0.28)
    b.box(eave_mat, 0.0, 0.0, h - 0.38, w + 0.36 if not rotated else d + 0.36,
          d + 0.36 if not rotated else w + 0.36, 0.26)


def winged_roof(b: Batch, w: float, d: float, h: float, rise: float, mat: str = ROOF) -> None:
    """Authentic swept Jiageng hip roof with curved hips, white ridges, upturned eaves, and rafters."""
    u, v = w / 2, d / 2
    crest = u * 0.64

    def field(t: float, s: float, q: float) -> tuple[float, float, float]:
        rim = (1 - t) * abs(s) ** 9
        return ((u - (u - crest) * t) * s, q * v * (1 - t), h + rise * (t * 0.56 + 0.44 * t * t) + rim * 0.62)

    for q in (-1, 1):
        for k in range(4):
            for j in range(12):
                pts = [
                    field(k1 * 0.25, j1 / 6.0 - 1.0, q)
                    for j1, k1 in ((j, k), (j + 1, k), (j + 1, k + 1), (j, k + 1))
                ]
                b.panel(mat, pts if q < 0 else pts[::-1], color=0.89 + 0.08 * (j % 2))
        for j in range(12):
            x0, y0, z0 = field(0, j / 6.0 - 1.0, q)
            x1, y1, z1 = field(0, (j + 1) / 6.0 - 1.0, q)
            b.bar(CUT, (x0, y0, z0), (x1, y1, z1), 0.26, 0.16)
            b.bar(LACQUER, (x0, y0, z0 - 0.18), (x1, y1, z1 - 0.18), 0.28, 0.22)
        for s in (-1, 1):
            for j in range(6):
                a = field(j / 6.0, s, q)
                c = field((j + 1) / 6.0, s, q)
                b.bar(PLASTER, a, c, 0.28, 0.22)
                p = (s * u, q * v * (1 - j / 6.0), h + 0.62 * (1 - j / 6.0))
                r = (s * u, q * v * (5 / 6.0 - j / 6.0), h + 0.62 * (5 / 6.0 - j / 6.0))
                pts = [p, r, c, a] if j else [p, r, c]
                b.panel(mat, pts if s * q < 0 else pts[::-1], color=0.92)
                b.bar(CUT, p, r, 0.22, 0.22)
            ex, ey, ez = field(0, s, q)
            b.bar(PLASTER, (ex, ey, ez), (ex + s * 0.30, ey + q * 0.26, ez + 0.78), 0.22, 0.16)
    b.box(LACQUER, 0, 0, h - 0.34, w - 0.16, d - 0.16, 0.24)
    b.box(CUT, 0, 0, h - 0.60, w - 0.56, d - 0.56, 0.28)
    b.box(PLASTER, 0, 0, h + rise + 0.08, crest * 2, 0.50, 0.26)
    for s in (-1, 1):
        rx = s * crest
        for j in range(5):
            def tip(t: float) -> tuple[float, float, float]:
                return rx + s * 2.15 * t, 0.0, h + rise + 0.10 + 0.90 * t * t * t
            b.bar(PLASTER, tip(j / 5.0), tip((j + 1) / 5.0), 0.30, 0.22)
    rafter_n = max(4, min(28, round(w / 1.4)))
    for s in (-1, 1):
        for j in range(1, rafter_n):
            b.box(LACQUER, (j / rafter_n - 0.5) * w, s * (v - 0.78), h - 0.58, 0.16, 1.18, 0.32, color=0.82)


# ---------- Modular Linked Facade Bays (nominal width 5.0 m) ----------

def bay_lib_ground() -> Batch:
    """Monumental Library ground-floor rusticated granite arched colonnade."""
    b = Batch()
    h = 4.2
    b.box(STONE, 0, 0.78, h / 2, 5.0, 0.42, h, color=0.76)
    b.box(CUT, 0, 0.46, 0.24, 5.0, 0.34, 0.48)
    room(b, 0, 0.40, 0.48, 3.68, 3.12)
    for i in range(5):
        rect(b, METALWORK, (i - 2) * 0.90, 0.38, 2.04, 0.075, 0.12, 3.12)
    rect(b, METALWORK, 0, 0.38, 2.66, 3.70, 0.12, 0.09)
    b.arch(STONE, 0, 1.98, 1.82, 2.26, -0.45, 0.78, n=12, gap=0.004)
    # Fill arch shoulder spandrels cleanly from extrados up to cornice (eliminates hollow dark corners).
    for j in range(12):
        a0, a1 = pi * j / 12.0, pi * (j + 1) / 12.0
        x0, x1 = 2.26 * cos(a1), 2.26 * cos(a0)
        z0, z1 = 1.98 + 2.26 * sin(a1), 1.98 + 2.26 * sin(a0)
        if z0 < 4.08 or z1 < 4.08:
            b.panel(STONE, [(x0, -0.82, min(4.08, z0)), (x1, -0.82, min(4.08, z1)), (x1, -0.82, 4.10), (x0, -0.82, 4.10)], color=0.88)
    b.prism(CUT, [(-0.15, 3.72), (0.15, 3.72), (0.28, 4.20), (-0.28, 4.20)], -0.82, 0.22)
    for s in (-1, 1):
        x = s * 2.16
        b.box(MASON, x, -0.10, 0.30, 0.68, 1.56, 0.60)
        b.box(STONE, x, -0.12, 1.82, 0.56, 1.44, 2.48)
        rect(b, CUT, x, 0.28, 3.14, 0.68, 1.54, 0.18)
        b.box(STONE, s * 2.30, -0.02, 3.70, 0.42, 1.50, 1.00)
    b.box(CUT, 0, -0.06, 4.10, 5.0, 1.52, 0.22)
    b.lathe(METALWORK, 0, -0.34, [(3.48, 0.11), (3.60, 0.19), (3.92, 0.07)], 8)
    b.lathe(LIGHT, 0, -0.34, [(3.36, 0.095), (3.50, 0.125)], 8)
    return b


def bay_lib_upper(floors: int = 4) -> Batch:
    """Tall monumental Library reading-room bays with bronze mullions and louvers."""
    b = Batch()
    fh = 4.2
    total = floors * fh
    for j in range(floors):
        z = j * fh
        rect(b, PLASTER, 0, 0.58, z + fh * 0.5, 5.0, 0.22, fh, 0.96)
        rect(b, STONE, 0, 0.20, z + 0.32, 4.46, 0.52, 0.64, 0.92)
        window(b, None, 0, z + 0.66, 3.72, 2.86, y=0.22, n=4, m=STONE, depth=0.28)
        # Projecting horizontal aluminum solar louver blade
        rect(b, METAL, 0, -0.12, z + 2.52, 3.82, 0.32, 0.075, 0.85)
        rect(b, CUT, 0, 0.12, z + 3.68, 4.64, 0.56, 0.20)
        if j == floors - 1:
            rect(b, CUT, 0, -0.14, z + fh - 0.14, 5.0, 0.92, 0.28)
            rect(b, LACQUER, 0, -0.02, z + fh - 0.36, 5.0, 0.66, 0.16)
    for s in (-1, 1):
        rect(b, STONE, s * 2.18, 0.36, total * 0.5, 0.64, 0.78, total, 0.96)
        rect(b, CUT, s * 2.18, -0.42, total * 0.5, 0.12, 0.05, total - 0.2, 0.84)
    return b


def bay_econ(floors: int = 5) -> Batch:
    """Modern-Jiageng Economics bay: cream granite piers, terracotta spandrels, sun hoods."""
    b = Batch()
    fh = 3.85
    total = floors * fh
    for j in range(floors):
        z = j * fh
        rect(b, STONE if j == 0 else PLASTER, 0, 0.56, z + fh * 0.5, 5.0, 0.22, fh, 0.95)
        if j > 0:
            rect(b, BRICK, 0, 0.14, z + 0.48, 3.92, 0.16, 0.78, 0.90)
        window(b, None, 0, z + 0.88 if j > 0 else z + 0.52, 3.74, 2.38 if j > 0 else 2.74, y=0.18, n=3, m=STONE, depth=0.26)
        rect(b, CUT, 0, 0.04, z + fh - 0.36, 4.18, 0.54, 0.18)
        rect(b, PLASTER, 0, 0.20, z + fh - 0.12, 5.0, 0.44, 0.16)
    for s in (-1, 1):
        rect(b, STONE if floors <= 4 else PLASTER, s * 2.18, 0.30, total * 0.5, 0.64, 0.68, total, 0.94)
    rect(b, CUT, 0, -0.10, total - 0.14, 5.0, 0.72, 0.28)
    return b


def bay_chem(floors: int = 5) -> Batch:
    """Chemistry / Lu Jiaxi bay: MinNan red brick vertical piers, tall lab windows, louver frieze."""
    b = Batch()
    fh = 3.9
    total = floors * fh
    for j in range(floors):
        z = j * fh
        rect(b, STONE if j == 0 else BRICK, 0, 0.54, z + fh * 0.5, 5.0, 0.22, fh, 0.92)
        rect(b, CUT, 0, 0.18, z + 0.54, 4.02, 0.34, 0.20)
        window(b, None, 0, z + 0.66, 3.60, 2.58, y=0.16, n=4, m=CUT, depth=0.25)
        rect(b, PLASTER, 0, 0.14, z + fh - 0.34, 4.24, 0.42, 0.22)
        if j == floors - 1:
            rect(b, VENT, 0, 0.12, z + fh - 0.10, 4.10, 0.18, 0.22)
    for s in (-1, 1):
        rect(b, BRICK if floors > 0 else STONE, s * 2.18, 0.30, total * 0.5, 0.64, 0.66, total, 0.95)
        rect(b, STONE, s * 2.18, 0.26, 1.95, 0.68, 0.74, 3.90, 0.92)
    rect(b, CUT, 0, -0.06, total - 0.12, 5.0, 0.72, 0.26)
    return b


def bay_jiageng_arcade(fh: float = 4.0) -> Batch:
    """Historic Siming stone-arched colonnade ground floor with red timber doors and lantern."""
    b = Batch()
    b.box(STONE, 0, 0.74, fh * 0.5, 5.0, 0.44, fh, color=0.74)
    b.box(CUT, 0, 0.42, 0.24, 5.0, 0.28, 0.52)
    room(b, 0, 0.26, 0.44, 3.56, 2.86)
    for i in range(5):
        rect(b, LACQUER, (i - 2) * 0.88, 0.24, 1.88, 0.08, 0.14, 2.86)
    for z in (0.48, 2.38, 2.86):
        rect(b, LACQUER, 0, 0.24, z, 3.64, 0.14, 0.095)
    b.arch(STONE, 0, 1.82, 1.72, 2.12, -0.52, 0.62, n=12, gap=0.004)
    for j in range(12):
        a0, a1 = pi * j / 12.0, pi * (j + 1) / 12.0
        x0, x1 = 2.12 * cos(a1), 2.12 * cos(a0)
        z0, z1 = 1.82 + 2.12 * sin(a1), 1.82 + 2.12 * sin(a0)
        if z0 < fh - 0.16 or z1 < fh - 0.16:
            b.panel(STONE, [(x0, -0.82, min(fh - 0.16, z0)), (x1, -0.82, min(fh - 0.16, z1)), (x1, -0.82, fh - 0.14), (x0, -0.82, fh - 0.14)], color=0.88)
    b.prism(CUT, [(-0.13, 3.32), (0.13, 3.32), (0.24, 3.74), (-0.24, 3.74)], -0.86, 0.20)
    for s in (-1, 1):
        x = s * 2.14
        b.box(MASON, x, -0.10, 0.28, 0.62, 1.54, 0.64)
        b.box(STONE, x, -0.10, 1.38, 0.48, 1.42, 1.58)
        b.lathe(PLASTER, x, -0.84, [(0.58, 0.20), (0.78, 0.16), (0.86, 0.12), (1.82, 0.12), (1.96, 0.18)], 8)
        rect(b, CUT, x, 0.36, 2.04, 0.62, 1.42, 0.16)
        b.box(STONE, s * 2.30, -0.02, 2.98, 0.40, 1.48, 1.76)
    b.box(STONE, 0, -0.04, fh - 0.18, 5.0, 1.50, 0.36)
    b.box(LACQUER, 0, -0.80, fh - 0.10, 2.02, 0.16, 0.28)
    b.lathe(METALWORK, 0, -0.34, [(3.18, 0.10), (3.30, 0.18), (3.62, 0.06)], 8)
    b.lathe(LIGHT, 0, -0.34, [(3.06, 0.085), (3.20, 0.115)], 8)
    return b


def bay_jiageng_shutter(fh: float = 4.0) -> Batch:
    """Historic Siming upper bay with deep red wooden louvered shutters."""
    b = Batch()
    b.box(STONE, 0, 0.26, fh * 0.5, 5.0, 0.36, fh, color=0.95)
    rect(b, CUT, 0, 0.19, 0.14, 5.0, 0.58, 0.28)
    window(b, None, 0, 0.72, 2.66, 2.42, y=0.05, n=4, m=STONE, depth=0.22)
    for i in range(4):
        rect(b, LACQUER, 0, -0.04, 0.80 + i * 0.74, 2.70, 0.085, 0.06)
    for i in range(5):
        rect(b, LACQUER, (i - 2) * 0.64, -0.03, 1.94, 0.07, 0.08, 2.38)
    for s in (-1, 1):
        x = s * 1.68
        rect(b, LACQUER, x, 0.12, 1.94, 0.56, 0.28, 2.46, 0.78)
        rect(b, VENT, x, -0.15, 1.94, 0.46, 0.04, 2.28)
        for j in range(10):
            rect(b, LACQUER, x, -0.18, 0.90 + j * 0.22, 0.46, 0.06, 0.11)
        for j in range(4):
            rect(b, CUT, 2.26 * s, 0.18, 0.68 + 0.82 * j, 0.44, 0.16, 0.74, 0.90)
    rect(b, MASON, 0, 0.22, 0.54, 4.10, 0.52, 0.18)
    rect(b, PLASTER, 0, 0.26, fh - 0.56, 4.24, 0.56, 0.22)
    return b


def bay_visitor(floors: int = 2) -> Batch:
    """Double-height glazed Visitor Center bay with bronze fins and warm soffit light."""
    b = Batch()
    fh = 4.4
    total = floors * fh
    rect(b, STONE, 0, 0.34, 0.34, 5.0, 0.48, 0.68, 0.92)
    room(b, 0, 0.28, 0.68, 4.32, total - 1.38)
    for i in range(5):
        rect(b, METALWORK, (i - 2) * 1.06, 0.18, total * 0.5, 0.095, 0.18, total - 0.68)
    for j in range(floors):
        z = j * fh
        rect(b, METALWORK, 0, 0.16, z + fh * 0.66, 4.48, 0.16, 0.10)
        if j > 0:
            rect(b, CUT, 0, 0.14, z + 0.22, 5.0, 0.52, 0.34)
    for s in (-1, 1):
        rect(b, STONE, s * 2.22, 0.24, total * 0.5, 0.56, 0.78, total, 0.96)
    rect(b, LACQUER, 0, -0.34, total - 0.44, 5.0, 1.34, 0.24)
    rect(b, CUT, 0, -0.42, total - 0.18, 5.0, 1.56, 0.30)
    rect(b, LIGHT, 0, -0.58, total - 0.57, 3.60, 0.16, 0.06)
    return b


def bay_academic(floors: int, stone_face: bool, fh: float = 3.7) -> Batch:
    """Rhythmic campus academic facade bay (stone or MinNan brick variant)."""
    b = Batch()
    total = floors * fh
    wall = STONE if stone_face else BRICK
    for j in range(floors):
        z = j * fh
        rect(b, STONE if j == 0 else wall, 0, 0.52, z + fh * 0.5, 5.0, 0.20, fh, 0.94)
        window(b, None, 0, z + 0.68, 3.48, fh - 1.32, y=0.14, n=3, m=STONE if not stone_face else CUT, depth=0.22)
        rect(b, CUT, 0, 0.16, z + 0.56, 3.92, 0.34, 0.18)
        rect(b, PLASTER, 0, 0.20, z + fh - 0.18, 5.0, 0.38, 0.18)
    for s in (-1, 1):
        rect(b, STONE if stone_face else PLASTER, s * 2.18, 0.30, total * 0.5, 0.64, 0.62, total, 0.95)
    rect(b, CUT, 0, -0.04, total - 0.12, 5.0, 0.62, 0.24)
    return b


def bay_dorm(floors: int) -> Batch:
    """Hillside residential dorm bay with recessed balcony loggia, rail, door, and AC louver."""
    b = Batch()
    fh = 3.2
    total = floors * fh
    for j in range(floors):
        z = j * fh
        rect(b, STONE if j == 0 else PLASTER, 0, 0.56, z + fh * 0.5, 5.0, 0.20, fh, 0.93)
        if j == 0:
            window(b, None, 0, z + 0.62, 3.40, 1.98, y=0.14, n=3, m=CUT, depth=0.20)
        else:
            # Recessed balcony loggia on left + window & AC grille on right
            room(b, -0.68, 0.24, z + 0.22, 2.26, 2.40)
            rect(b, METAL, -0.68, 0.20, z + 1.42, 0.08, 0.08, 2.38)
            # Balcony parapet + top rail
            rect(b, BRICK, -0.68, -0.06, z + 0.52, 2.44, 0.14, 0.86, 0.90)
            rect(b, METAL, -0.68, -0.06, z + 1.02, 2.48, 0.09, 0.06)
            # Adjacent window + AC unit louver
            window(b, None, 1.18, z + 1.06, 1.32, 1.36, y=0.16, n=2, m=CUT, depth=0.18)
            rect(b, VENT, 1.18, 0.06, z + 0.52, 0.88, 0.14, 0.58)
        rect(b, CUT, 0, -0.02, z + fh - 0.10, 5.0, 0.54, 0.18)
    for s in (-1, 1):
        rect(b, PLASTER, s * 2.24, 0.28, total * 0.5, 0.52, 0.56, total, 0.95)
    return b


def add_entrance_portico(
    b: Batch,
    ent: dict,
    h: float,
    h_min: float,
    archetype: str,
    plaque_row: int | None,
) -> None:
    """Build exact-dimensioned granite stairs matching simingAcademicSite.ts plus portico canopy & plaque."""
    w = ent["width"]
    d = ent["depth"]
    tread = ent["tread"]
    steps = ent["steps"]
    rise = ent["rise"]
    base_z = ent.get("baseZ", h)
    base_rel = base_z - h
    top_rel = base_rel + steps * rise
    # Extend stair/cheek foundations deep below both terrace and natural terrain min so stairs never float.
    foot_rel = min(base_rel - 1.5, h_min - h - 1.5)

    b.tr = local((ent["x"], -ent["z"], h), ent["angle"])
    top_landing_d = max(0.75, d - (steps - 1) * tread)

    # Outer step 0 sits right at base_z + rise (matching settled approach pavement);
    # top landing sits at top_rel (>= 0, flush with building door threshold).
    for k in range(steps):
        y_front = -(d - k * tread)
        y_back = 0.25
        step_top = base_rel + (k + 1) * rise
        height = step_top - foot_rel
        b.box(STONE, 0.0, (y_front + y_back) * 0.5, step_top - height * 0.5, w, y_back - y_front, height, color=0.92 - 0.02 * (steps - k))
        b.box(CUT, 0.0, y_front + 0.03, step_top - 0.02, w + 0.04, 0.06, 0.04)

    # Side cheek walls & bronze handrails
    for s in (-1, 1):
        sx = s * (w * 0.5 + 0.20)
        wall_top = top_rel + 0.06
        wall_h = wall_top - foot_rel
        b.box(STONE, sx, -d * 0.5, wall_top - wall_h * 0.5, 0.40, d + 0.18, wall_h)
        b.box(CUT, sx, -d * 0.5, wall_top + 0.04, 0.46, d + 0.24, 0.12)
        b.tube(METALWORK, (sx, -d + 0.12, base_rel + rise + 0.90), (sx, -0.22, top_rel + 0.92), 0.038, n=8)
        b.tube(METALWORK, (sx, -d + 0.18, base_rel + rise), (sx, -d + 0.18, base_rel + rise + 0.90), 0.03, n=6)
        b.tube(METALWORK, (sx, -0.28, top_rel), (sx, -0.28, top_rel + 0.92), 0.03, n=6)

    # Grand portico canopy & columns sized to stay neatly inside stair cheek walls
    col_h = 4.6 if archetype == "library" else (4.2 if archetype in ("visitor", "economics", "chemistry", "keli") else 3.9)
    canopy_d = min(d, 2.25)
    canopy_w = min(w + 0.8, 12.2 if archetype == "library" else w + 0.6)
    z_top = max(top_rel, 0.35) + col_h
    b.box(CUT, 0.0, -canopy_d * 0.5 + 0.10, z_top, canopy_w, canopy_d + 0.28, 0.66)
    b.box(PLASTER, 0.0, -canopy_d * 0.5 + 0.10, z_top + 0.42, canopy_w + 0.34, canopy_d + 0.42, 0.24)
    b.box(LACQUER, 0.0, -canopy_d * 0.5 + 0.10, z_top - 0.36, canopy_w - 0.28, canopy_d + 0.04, 0.10)
    b.box(LIGHT, 0.0, -canopy_d * 0.65, z_top - 0.42, min(4.8, canopy_w * 0.58), 0.20, 0.07)

    # Paired granite portico columns resting on the top landing (clear of the stairs!)
    col_y = -max(0.46, min(top_landing_d - 0.20, canopy_d - 0.28))
    col_pairs = [-0.40, -0.18, 0.18, 0.40] if canopy_w >= 9.0 else [-0.36, 0.36]
    for f in col_pairs:
        cx = f * canopy_w
        b.box(MASON, cx, col_y, top_rel + 0.28, 0.56, 0.56, 0.56)
        b.lathe(STONE, cx, col_y, [(top_rel + 0.56, 0.23), (z_top - 0.45, 0.20), (z_top - 0.32, 0.27)], 10)

    # Solid projecting granite entrance vestibule framing the recessed lobby doors (zero pier clipping!)
    door_w = min(4.6, w * 0.56)
    wide_back = archetype in ("library", "jiageng-red", "jiageng-celadon", "guoguang")
    vest_w = (w + 1.8 if wide_back else door_w + 1.35)
    b.box(STONE, 0.0, 0.24, (z_top + top_rel) * 0.5, vest_w, 0.56, (z_top - top_rel) + 0.15, color=0.95)
    if wide_back:
        for s in (-1, 1):
            fx = s * (w * 0.5 + 0.65)
            b.box(STONE, fx, 0.06, (z_top + top_rel) * 0.5, 2.6, 0.64, (z_top - top_rel) + 0.15, color=0.94)
            window(b, None, fx, top_rel + 0.48, 1.5, min(2.4, (z_top - top_rel) - 1.3), y=0.0, n=2, m=CUT, depth=0.20)
    for s in (-1, 1):
        b.box(CUT, s * (door_w * 0.5 + 0.32), -0.10, (z_top + top_rel) * 0.5, 0.62, 0.42, (z_top - top_rel) + 0.10, color=0.92)
    b.box(CUT, 0.0, -0.10, top_rel + min(3.1, (z_top - top_rel) - 0.8) + 0.32, door_w + 1.45, 0.46, 0.58)
    door(b, None, 0.0, door_w, min(3.1, (z_top - top_rel) - 0.8), -0.18, top_rel + 0.02)

    # Crisp plaque mounted on front fascia of canopy
    if plaque_row is not None:
        pw = min(5.4, canopy_w * 0.68)
        ph = 0.68
        b.box(METALWORK, 0.0, -canopy_d - 0.07, z_top + 0.02, pw + 0.16, 0.10, ph + 0.12)
        sign_plate(b, plaque_row, 0.0, -canopy_d - 0.13, z_top + 0.02, pw, ph)


def build_library_pool(pool: dict, category: str) -> Batch:
    """Build stepped granite reflecting garden basin matching OSM way 156166000."""
    b = Batch()
    pts_b = [(p[0], -p[1]) for p in pool["poly"]]
    h = pool["h"]
    water_z = h + 0.10
    curb_top = h + 0.44
    floor_z = h - 1.40

    # Stepped perimeter granite coping walls + recessed water bottom
    n = len(pts_b)
    for i in range(n):
        ax, ay = pts_b[i]
        bx, by = pts_b[(i + 1) % n]
        dx, dy = bx - ax, by - ay
        L = hypot(dx, dy)
        if L < 0.2:
            continue
        ang = atan2(dy, dx)
        b.tr = local(((ax + bx) * 0.5, (ay + by) * 0.5, 0.0), ang)
        b.box(STONE, 0.0, -0.35, (curb_top + floor_z) * 0.5, L + 0.55, 0.72, curb_top - floor_z, color=0.90)
        b.box(CUT, 0.0, -0.35, curb_top + 0.05, L + 0.62, 0.90, 0.12)
    b.tr = None

    # Triangulate pool surface (CCW fan from centroid or ear-clip)
    tris = ear_clip_2d(pts_b)
    for i0, i1, i2 in tris:
        p0, p1, p2 = pts_b[i0], pts_b[i1], pts_b[i2]
        b.panel(WATER, [(p0[0], p0[1], water_z), (p1[0], p1[1], water_z), (p2[0], p2[1], water_z)], color=0.96)
        b.panel(MASON, [(p0[0], p0[1], h - 0.55), (p1[0], p1[1], h - 0.55), (p2[0], p2[1], h - 0.55)], color=0.45)

    # 4 perimeter granite benches + 8 warm bollard lanterns positioned safely outside coping
    cx, cy = pool["cx"], -pool["cz"]
    for idx in range(0, n, max(1, n // 8)):
        px, py = pts_b[idx]
        vx, vy = px - cx, py - cy
        d = hypot(vx, vy) or 1.0
        ox, oy = px + vx / d * 1.55, py + vy / d * 1.55
        b.tr = local((ox, oy, h), atan2(-vx, vy))
        b.box(MASON, 0.0, 0.0, 0.20, 0.28, 0.28, 1.05)
        b.box(LIGHT, 0.0, 0.0, 0.74, 0.22, 0.22, 0.18)
        b.box(CUT, 0.0, 0.0, 0.86, 0.34, 0.34, 0.06)
        if idx % (max(1, n // 4)) == 0:
            bx, by = px + vx / d * 2.15, py + vy / d * 2.15
            b.tr = local((bx, by, h), atan2(vy, vx) + pi / 2)
            for s in (-0.75, 0.75):
                b.box(MASON, s, 0.0, 0.05, 0.18, 0.44, 0.82)
            b.box(CUT, 0.0, 0.0, 0.48, 1.85, 0.50, 0.10)
    b.tr = None
    return b


def ear_clip_2d(poly: list[tuple[float, float]]) -> list[tuple[int, int, int]]:
    """Robust ear-clipping triangulator for simple CCW 2D polygons."""
    n = len(poly)
    if n < 3:
        return []
    if n == 3:
        return [(0, 1, 2)]

    def cross(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

    def in_tri(p, a, b, c):
        c1, c2, c3 = cross(a, b, p), cross(b, c, p), cross(c, a, p)
        return c1 >= -1e-7 and c2 >= -1e-7 and c3 >= -1e-7

    idx = list(range(n))
    tris: list[tuple[int, int, int]] = []
    guard = n * n + 10
    while len(idx) > 3 and guard > 0:
        guard -= 1
        clipped = False
        m = len(idx)
        for i in range(m):
            i0, i1, i2 = idx[(i - 1) % m], idx[i], idx[(i + 1) % m]
            a, b, c = poly[i0], poly[i1], poly[i2]
            if cross(a, b, c) <= 1e-6:
                continue
            if any(in_tri(poly[k], a, b, c) for k in idx if k not in (i0, i1, i2)):
                continue
            tris.append((i0, i1, i2))
            idx.pop(i)
            clipped = True
            break
        if not clipped:
            # Degenerate vertex fallback: fan remaining vertices safely
            for i in range(1, len(idx) - 1):
                tris.append((idx[0], idx[i], idx[i + 1]))
            return tris
    if len(idx) == 3:
        tris.append((idx[0], idx[1], idx[2]))
    return tris
