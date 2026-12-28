"""Original 8.5 m enclosed electric campus transit bus (南强1线).

Metres, nose +X, driver's left +Y, curbside/doors -Y, ground Z=0.
Blender -> glTF maps (X, Y, Z) -> (X, Z, -Y), so:
  - Nose points +X in both Blender and glTF.
  - Doors sit on Blender -Y = glTF +Z (right-hand curb).
  - Wheels spin about Blender Y (= glTF -Z), steer about Blender Z (= glTF +Y).
  - Door hinges rotate about Blender Z (= glTF +Y).
"""
from math import cos, sin, pi
from pathlib import Path
import sys

import bpy
import bmesh
from mathutils import Vector, Matrix

ART = Path(__file__).resolve().parents[1]
ROOT = ART.parent

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.render.filepath = '//'
scene.render.use_stamp_filename = scene.render.use_stamp_date = False
bpy.context.preferences.filepaths.save_version = 0


def finish(name, hex_color, rough=.42, metal=0., light=0., opacity=1.):
    m = bpy.data.materials.new('CampusBus_' + name)
    rgb = tuple((int(hex_color[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))
    m.diffuse_color = (*rgb, opacity)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF').inputs
    bsdf['Base Color'].default_value = m.diffuse_color
    bsdf['Metallic'].default_value = metal
    bsdf['Roughness'].default_value = rough
    if opacity < 1:
        bsdf['Alpha'].default_value = opacity
        m.surface_render_method = 'BLENDED'
    if light:
        bsdf['Emission Color'].default_value = (*rgb, 1.)
        bsdf['Emission Strength'].default_value = light
    return m


# Classic Xiamen pure-electric low-floor transit bus palette.
paint_white = finish('White', 'f4f6f7', .26, .08)
paint_blue = finish('Blue', '0c5f93', .28, .16)
accent_gold = finish('Gold', 'f4aa24', .34, .05)
trim_dark = finish('Trim', '19232b', .42, .16)
rubber = finish('Rubber', '1e2226', .80, 0.)
alloy = finish('Alloy', 'bcc7ce', .28, .72)
steel = finish('Pole', 'd5dbe0', .24, .82)
rail_yellow = finish('Rail', 'efb41e', .34, .12)
floor_mat = finish('Floor', '2e353b', .78, 0.)
seat_cushion = finish('Seat', '1a7f99', .68, 0.)
seat_shell = finish('SeatBack', 'dce4e8', .48, 0.)
ev_plate = finish('Plate', '6ad38a', .32, .05)
glass = finish('Glass', '49788e', .08, .15, opacity=.34)
glass_far = finish('GlassFar', '1a2d38', .14, .28)
head_lamp = finish('Head', 'fff6d8', .14, .05, .18)
tail_lamp = finish('Tail', 'f33224', .20, .08, .18)
led_board = finish('LED', '151a1f', .38, .10)
marker_amber = finish('Amber', 'ffa01c', .26, .05, .35)


def link(name, data, parent, at=(0, 0, 0)):
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    if data is None:
        obj.empty_display_size = .12
    obj.parent = parent
    obj.location = at
    return obj


class Part:
    """Manifold solid builder relative to parent pivot."""
    def __init__(self, low_detail=False):
        self.verts, self.faces, self.slots, self.indices = [], [], [], []
        self.low_detail = low_detail

    def add_mat(self, mat):
        if mat not in self.slots:
            self.slots.append(mat)
        return self.slots.index(mat)

    def box(self, mat, center, size, bevel=0.):
        """Axis-aligned box with optional chamfer."""
        mi = self.add_mat(mat)
        hx, hy, hz = size[0] * .5, size[1] * .5, size[2] * .5
        cx, cy, cz = center
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((hx * 2, hy * 2, hz * 2, 1.0)))
        if bevel > 1e-4 and not self.low_detail:
            b = min(bevel, hx * .45, hy * .45, hz * .45)
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, segments=2, affect='EDGES', clamp_overlap=True)
        bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=list(bm.verts))
        self._append_bm(bm, mi)
        bm.free()

    def cyl(self, mat, center, radius, length, axis='Y', segs=24, r2=None):
        mi = self.add_mat(mat)
        bm = bmesh.new()
        bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            cap_tris=False,
            segments=max(8, segs // 2 if self.low_detail else segs),
            radius1=radius,
            radius2=radius if r2 is None else r2,
            depth=length,
        )
        if axis == 'Y':
            bmesh.ops.rotate(bm, matrix=Matrix.Rotation(pi * .5, 3, 'X'), verts=list(bm.verts))
        elif axis == 'X':
            bmesh.ops.rotate(bm, matrix=Matrix.Rotation(pi * .5, 3, 'Y'), verts=list(bm.verts))
        bmesh.ops.translate(bm, vec=center, verts=list(bm.verts))
        self._append_bm(bm, mi)
        bm.free()

    def tube(self, mat, pts, r, segs=10):
        mi = self.add_mat(mat)
        s = max(6, segs // 2 if self.low_detail else segs)
        rings = []
        pts = [Vector(p) for p in pts]
        for i, p in enumerate(pts):
            if i == 0:
                t = (pts[1] - p).normalized()
            elif i == len(pts) - 1:
                t = (p - pts[i - 1]).normalized()
            else:
                t = (pts[i + 1] - pts[i - 1]).normalized()
            ref = Vector((0, 0, 1)) if abs(t.z) < .85 else Vector((1, 0, 0))
            u = t.cross(ref).normalized()
            v = t.cross(u).normalized()
            rings.append([p + (u * cos(2 * pi * k / s) + v * sin(2 * pi * k / s)) * r for k in range(s)])
        start = len(self.verts)
        for ring in rings:
            self.verts.extend(ring)
        rows = range(start, len(self.verts), s)
        self.faces.append(list(reversed(range(start, start + s))))
        self.indices.append(mi)
        self.faces.append(list(range(rows[-1], rows[-1] + s)))
        self.indices.append(mi)
        for i0, i1 in zip(rows, rows[1:]):
            for a in range(s):
                b = (a + 1) % s
                self.faces.append((i0 + a, i0 + b, i1 + b, i1 + a))
                self.indices.append(mi)

    def quad_box(self, mat, p0, p1, p2, p3, thick_vec):
        """Extruded quad slab for angled windshield/pillars."""
        mi = self.add_mat(mat)
        t = Vector(thick_vec)
        pts = [Vector(p0), Vector(p1), Vector(p2), Vector(p3)]
        b = len(self.verts)
        self.verts.extend(pts)
        self.verts.extend([p + t for p in pts])
        quads = [
            (b + 0, b + 1, b + 2, b + 3),
            (b + 7, b + 6, b + 5, b + 4),
            (b + 0, b + 4, b + 5, b + 1),
            (b + 1, b + 5, b + 6, b + 2),
            (b + 2, b + 6, b + 7, b + 3),
            (b + 3, b + 7, b + 4, b + 0),
        ]
        self.faces.extend(quads)
        self.indices.extend([mi] * 6)

    def _append_bm(self, bm, mi):
        off = len(self.verts)
        self.verts.extend([v.co.copy() for v in bm.verts])
        bm.verts.index_update()
        for f in bm.faces:
            self.faces.append([off + v.index for v in f.verts])
            self.indices.append(mi)

    def build(self, name, parent, at=(0, 0, 0)):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        for m in self.slots:
            mesh.materials.append(m)
        mesh.polygons.foreach_set('material_index', self.indices)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            e.smooth = e.calc_face_angle() < .68
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        return link(name, mesh, parent, at)


def build_wheel(parent, name, at, far=False):
    p = Part(low_detail=far)
    # 22.5" city bus tire (R=0.45 m, width=0.27 m)
    p.cyl(rubber, (0, 0, 0), 0.45, 0.27, axis='Y', segs=28)
    if not far:
        for side in (-1, 1):
            p.cyl(rubber, (0, side * 0.132, 0), 0.41, 0.025, axis='Y', segs=24)
            p.cyl(alloy, (0, side * 0.118, 0), 0.275, 0.055, axis='Y', segs=22)
            p.cyl(trim_dark, (0, side * 0.145, 0), 0.115, 0.04, axis='Y', segs=16)
            for k in range(8):
                a = 2 * pi * k / 8
                p.cyl(alloy, (0.165 * cos(a), side * 0.148, 0.165 * sin(a)), 0.017, 0.026, axis='Y', segs=8)
    else:
        for side in (-1, 1):
            p.cyl(alloy, (0, side * 0.125, 0), 0.26, 0.04, axis='Y', segs=12)
    return p.build(name, parent, at)


def build_door_leaf(parent, hinge_name, mesh_name, hinge_at, leaf_dx, far=False):
    """Build a tall double-leaf city bus door leaf relative to its vertical hinge."""
    hinge = link(hinge_name, None, parent, hinge_at)
    w = abs(leaf_dx)
    cx = leaf_dx * .5
    p = Part(low_detail=far)
    h = 2.00
    p.box(trim_dark, (cx, 0, h - 0.06), (w, 0.055, 0.12))
    p.box(paint_blue, (cx, 0, 0.26), (w, 0.060, 0.52))
    p.box(accent_gold, (cx, -0.024, 0.54), (w - 0.01, 0.02, 0.06))
    p.box(trim_dark, (cx, 0, 1.05), (w, 0.055, 0.08))
    p.box(trim_dark, (0.04 * (1 if leaf_dx > 0 else -1), 0, h * .5), (0.08, 0.055, h))
    p.box(trim_dark, (leaf_dx - 0.04 * (1 if leaf_dx > 0 else -1), 0, h * .5), (0.08, 0.055, h))
    gm = glass_far if far else glass
    p.box(gm, (cx, 0, 1.49), (w - 0.13, 0.018, 0.78))
    p.box(gm, (cx, 0, 0.80), (w - 0.13, 0.018, 0.42))
    if not far:
        hx = leaf_dx * .72
        p.tube(rail_yellow, [(hx, 0.075, 0.82), (hx, 0.075, 1.45)], 0.014, 8)
    p.build(mesh_name, hinge)
    return hinge


def build_seat(p, x, y, floor_z, facing_front=True):
    s = 1 if facing_front else -1
    p.box(trim_dark, (x - s * 0.05, y, floor_z + 0.20), (0.07, 0.10, 0.40))
    p.box(seat_cushion, (x + s * 0.03, y, floor_z + 0.44), (0.44, 0.42, 0.07), bevel=0.02)
    p.box(seat_shell, (x - s * 0.19, y, floor_z + 0.74), (0.055, 0.42, 0.56), bevel=0.02)
    p.box(seat_cushion, (x - s * 0.155, y, floor_z + 0.74), (0.035, 0.37, 0.48), bevel=0.015)
    p.box(rail_yellow, (x - s * 0.19, y, floor_z + 1.03), (0.04, 0.24, 0.032))


def build_bus(far=False):
    root = link('CampusBus_Far' if far else 'CampusBus_Near', None, None)
    body = Part(low_detail=far)
    L = 8.50
    W = 2.42
    hx = L * .5       # 4.25
    hy = W * .5       # 1.21
    wall_t = 0.085
    belt_z = 1.12
    win_top_z = 2.38
    roof_z = 2.94

    # Floor & chassis underbody skirt
    body.box(floor_mat, (0, 0, 0.36), (L - 0.16, W - 0.14, 0.09))
    body.box(floor_mat, (-2.85, 0, 0.58), (2.65, W - 0.18, 0.18))
    body.box(trim_dark, (0, 0, 0.26), (L - 0.30, W - 0.46, 0.14))

    # Yellow step edges at right-side front & rear doorways
    body.box(rail_yellow, (3.27, -hy + 0.10, 0.39), (0.94, 0.12, 0.04))
    body.box(rail_yellow, (-0.10, -hy + 0.10, 0.39), (1.04, 0.12, 0.04))

    # Left wall (driver side, y=+hy) with wheel-arch cutouts
    left_y = hy - wall_t * .5
    for x0, x1 in [(-hx + 0.08, -2.73), (-1.57, 1.57), (2.73, hx - 0.08)]:
        cx = (x0 + x1) * .5
        body.box(paint_blue, (cx, left_y, 0.62), (x1 - x0, wall_t, 0.64))
        body.box(accent_gold, (cx, hy - 0.015, 0.96), (x1 - x0, 0.035, 0.065))
        body.box(paint_white, (cx, left_y, 1.055), (x1 - x0, wall_t, 0.13))
    for wx in (-2.15, 2.15):
        body.box(paint_white, (wx, left_y, 1.055), (1.18, wall_t, 0.13))
        body.box(accent_gold, (wx, hy - 0.015, 0.97), (1.18, 0.035, 0.055))
        for sy in (-1, 1):
            body.box(trim_dark, (wx, sy * (hy - 0.19), 0.98), (1.18, 0.38, 0.05))
            body.box(trim_dark, (wx - 0.58, sy * (hy - 0.19), 0.64), (0.04, 0.38, 0.68))
            body.box(trim_dark, (wx + 0.58, sy * (hy - 0.19), 0.64), (0.04, 0.38, 0.68))
            body.box(trim_dark, (wx, sy * (hy + 0.008), 0.99), (1.20, 0.03, 0.045))

    # Right wall (curb side, y=-hy): cutouts for Front Door [2.80,3.74], Rear Door [-0.62,0.42], and wheel arches
    right_y = -hy + wall_t * .5
    for x0, x1 in [(-hx + 0.08, -2.73), (-1.57, -0.62), (0.42, 1.57), (2.73, 2.80), (3.74, hx - 0.08)]:
        if x1 - x0 < 0.03:
            continue
        cx = (x0 + x1) * .5
        body.box(paint_blue, (cx, right_y, 0.62), (x1 - x0, wall_t, 0.64))
        body.box(accent_gold, (cx, -hy + 0.015, 0.96), (x1 - x0, 0.035, 0.065))
        body.box(paint_white, (cx, right_y, 1.055), (x1 - x0, wall_t, 0.13))
    for wx in (-2.15, 2.15):
        body.box(paint_white, (wx, right_y, 1.055), (1.18, wall_t, 0.13))
        body.box(accent_gold, (wx, -hy + 0.015, 0.97), (1.18, 0.035, 0.055))

    # Upper white fascia frieze above windows
    for sy in (-1, 1):
        body.box(paint_white, (0, sy * (hy - wall_t * .5), (win_top_z + roof_z) * .5), (L - 0.22, wall_t, roof_z - win_top_z), bevel=0.04)
        body.box(paint_blue, (0, sy * (hy - 0.012), roof_z - 0.09), (L - 0.24, 0.03, 0.07))

    # Flush black window mullions
    for px in (-4.16, -2.78, -1.40, 0.00, 1.40, 2.75, 4.02):
        pw = 0.22 if px in (-4.16, 4.02) else 0.12
        body.box(trim_dark, (px, left_y, (belt_z + win_top_z) * .5), (pw, wall_t, win_top_z - belt_z))
    for px, pw in [(-4.16, 0.22), (-2.78, 0.12), (-1.40, 0.12), (-0.68, 0.12), (0.48, 0.12), (1.60, 0.12), (2.74, 0.12), (3.86, 0.24)]:
        body.box(trim_dark, (px, right_y, (belt_z + win_top_z) * .5), (pw, wall_t, win_top_z - belt_z))

    # Translucent tinted side glass panes (skip front/rear doorways on right side)
    gm = glass_far if far else glass
    body.box(gm, (-0.06, hy - 0.024, (belt_z + win_top_z) * .5), (8.05, 0.02, win_top_z - belt_z - 0.03))
    for x0, x1 in [(-4.08, -0.64), (0.44, 2.78)]:
        body.box(gm, ((x0 + x1) * .5, -hy + 0.024, (belt_z + win_top_z) * .5), (x1 - x0, 0.02, win_top_z - belt_z - 0.03))
    for sy in (-1, 1):
        body.box(trim_dark, (0, sy * (hy - 0.012), win_top_z - 0.04), (L - 0.20, 0.035, 0.08))
    body.box(trim_dark, (0, hy - 0.012, belt_z + 0.03), (L - 0.20, 0.035, 0.06))
    for x0, x1 in [(-4.08, -0.64), (0.44, 2.78)]:
        body.box(trim_dark, ((x0 + x1) * .5, -hy + 0.012, belt_z + 0.03), (x1 - x0, 0.035, 0.06))

    # Side route LED board recess on right wall above windows between doors
    body.box(led_board, (1.60, -hy - 0.008, 2.50), (1.38, 0.032, 0.24))

    # Roof + electric battery pod + HVAC unit
    body.box(paint_white, (0, 0, roof_z - 0.04), (L - 0.16, W - 0.06, 0.12), bevel=0.05)
    body.box(paint_white, (hx - 0.15, 0, roof_z - 0.12), (0.28, W - 0.06, 0.26), bevel=0.09)
    body.box(paint_white, (-hx + 0.12, 0, roof_z - 0.12), (0.24, W - 0.06, 0.26), bevel=0.08)
    body.box(paint_white, (0.25, 0, roof_z + 0.14), (2.75, 1.56, 0.26), bevel=0.09)
    for sy in (-1, 1):
        body.box(trim_dark, (0.25, sy * 0.785, roof_z + 0.14), (1.85, 0.025, 0.13))
    body.box(paint_white, (-2.55, 0, roof_z + 0.10), (1.80, 1.62, 0.20), bevel=0.08)
    for my in (-0.98, 0.0, 0.98):
        body.box(marker_amber, (hx - 0.04, my, roof_z - 0.04), (0.04, 0.10, 0.045))
        body.box(tail_lamp, (-hx + 0.02, my, roof_z - 0.05), (0.04, 0.10, 0.045))

    # Front face (x=+hx)
    body.box(paint_white, (hx - 0.08, 0, 0.74), (0.20, W - 0.06, 0.62), bevel=0.07)
    body.box(paint_blue, (hx - 0.01, 0, 0.66), (0.08, W - 0.12, 0.42), bevel=0.03)
    body.box(accent_gold, (hx + 0.005, 0, 0.96), (0.04, W - 0.14, 0.055))
    body.box(trim_dark, (hx - 0.02, 0, 0.36), (0.24, W - 0.08, 0.18), bevel=0.05)
    body.box(trim_dark, (hx + 0.025, 0, 0.56), (0.04, 1.05, 0.16))
    body.box(ev_plate, (hx + 0.106, 0, 0.36), (0.018, 0.46, 0.13))
    for sy in (-1, 1):
        body.box(trim_dark, (hx + 0.022, sy * 0.86, 0.58), (0.04, 0.42, 0.14), bevel=0.02)
        body.box(head_lamp, (hx + 0.04, sy * 0.86, 0.58), (0.025, 0.34, 0.085))
        body.box(marker_amber, (hx + 0.04, sy * 1.05, 0.58), (0.025, 0.07, 0.07))
        body.box(head_lamp, (hx + 0.102, sy * 0.90, 0.36), (0.02, 0.12, 0.065))

    # Front header LED destination box
    body.box(paint_white, (hx - 0.14, 0, 2.70), (0.24, W - 0.06, 0.42), bevel=0.07)
    body.box(trim_dark, (hx - 0.04, 0, 2.66), (0.08, W - 0.16, 0.34), bevel=0.02)
    body.box(led_board, (hx - 0.005, 0, 2.66), (0.04, 1.62, 0.26))

    # Raked panoramic front windshield
    body.quad_box(
        gm,
        (hx - 0.02, -1.10, 1.05),
        (hx - 0.02, 1.10, 1.05),
        (hx - 0.11, 1.10, 2.50),
        (hx - 0.11, -1.10, 2.50),
        (-0.025, 0, 0),
    )
    for sy in (-1, 1):
        body.quad_box(
            trim_dark,
            (hx - 0.01, sy * 1.08, 1.02),
            (hx - 0.01, sy * 1.21, 1.02),
            (hx - 0.10, sy * 1.21, 2.54),
            (hx - 0.10, sy * 1.08, 2.54),
            (-0.10, 0, 0),
        )
    if not far:
        for wy in (-0.42, 0.46):
            body.tube(trim_dark, [(hx + 0.015, wy, 1.08), (hx - 0.015, wy - 0.12, 1.68)], 0.012, 6)
            body.box(trim_dark, (hx + 0.01, wy - 0.10, 1.48), (0.02, 0.025, 0.62))
        for sy in (-1, 1):
            y_out = sy * (hy + 0.28)
            arm_pts = [(hx - 0.22, sy * hy, 2.18), (hx + 0.08, y_out, 2.24), (hx + 0.22, y_out, 2.02)]
            body.tube(trim_dark, arm_pts, 0.022, 8)
            body.tube(trim_dark, [(hx - 0.18, sy * hy, 1.72), (hx + 0.18, y_out, 1.72)], 0.018, 8)
            body.box(trim_dark, (hx + 0.22, y_out, 1.90), (0.11, 0.16, 0.36), bevel=0.02)
            body.box(alloy, (hx + 0.162, y_out, 1.90), (0.015, 0.13, 0.31))

    # Rear face (x=-hx)
    body.box(paint_blue, (-hx + 0.06, 0, 0.64), (0.18, W - 0.06, 0.66), bevel=0.06)
    body.box(accent_gold, (-hx - 0.005, 0, 0.96), (0.04, W - 0.14, 0.055))
    body.box(paint_white, (-hx + 0.06, 0, 1.18), (0.18, W - 0.06, 0.42), bevel=0.05)
    body.box(trim_dark, (-hx + 0.02, 0, 0.35), (0.22, W - 0.08, 0.16), bevel=0.04)
    body.box(trim_dark, (-hx - 0.02, 0, 0.62), (0.03, 0.85, 0.22))
    body.box(ev_plate, (-hx - 0.03, 0, 1.08), (0.02, 0.46, 0.13))
    body.box(gm, (-hx + 0.02, 0, 1.90), (0.03, W - 0.42, 0.92))
    for sy in (-1, 1):
        body.box(paint_white, (-hx + 0.06, sy * (hy - 0.12), 1.92), (0.18, 0.24, 1.04))
    body.box(paint_white, (-hx + 0.06, 0, 2.66), (0.20, W - 0.06, 0.48), bevel=0.06)
    body.box(trim_dark, (-hx - 0.038, 0, 2.56), (0.03, 1.50, 0.28))
    body.box(led_board, (-hx - 0.046, 0, 2.56), (0.024, 1.38, 0.22))
    # Rear dark corner wraps for seamless panoramic glass look
    for sy in (-1, 1):
        body.box(trim_dark, (-hx + 0.05, sy * (hy - 0.06), 1.90), (0.14, 0.13, 0.96))
    for sy in (-1, 1):
        body.box(trim_dark, (-hx - 0.01, sy * 1.02, 1.02), (0.04, 0.19, 0.66), bevel=0.02)
        body.box(tail_lamp, (-hx - 0.026, sy * 1.02, 1.12), (0.02, 0.12, 0.38))
        body.box(marker_amber, (-hx - 0.026, sy * 1.02, 0.82), (0.02, 0.12, 0.12))

    # Interior (visible through glass & in interior passenger camera)
    if not far:
        body.box(trim_dark, (3.86, 0.56, 0.98), (0.58, 0.98, 0.36), bevel=0.04)
        body.tube(trim_dark, [(3.66, 0.56, 1.02), (3.44, 0.56, 1.18)], 0.028, 10)
        sw = []
        for k in range(13):
            a = 2 * pi * k / 12
            sw.append((3.42 - 0.08 * cos(a), 0.56 + 0.20 * sin(a), 1.19 + 0.16 * cos(a)))
        body.tube(rubber, sw, 0.018, 8)
        build_seat(body, 2.98, 0.56, 0.38, facing_front=True)
        body.box(trim_dark, (2.60, 0.64, 1.02), (0.05, 0.86, 1.24))
        body.box(glass, (2.60, 0.64, 1.88), (0.025, 0.78, 0.48))
        body.box(paint_blue, (3.64, -0.32, 0.78), (0.28, 0.24, 0.82), bevel=0.02)
        body.box(accent_gold, (3.58, -0.32, 1.20), (0.20, 0.20, 0.06))

        for sx in (1.92, 1.14, 0.36, -0.42, -1.20):
            build_seat(body, sx, 0.76, 0.40, facing_front=True)
        for sx in (1.92, 1.14):
            build_seat(body, sx, -0.76, 0.40, facing_front=True)
        for sx in (-2.42, -3.12):
            build_seat(body, sx, 0.76, 0.66, facing_front=True)
            build_seat(body, sx, -0.76, 0.66, facing_front=True)
        for sy in (-0.86, -0.43, 0.0, 0.43, 0.86):
            build_seat(body, -3.82, sy, 0.66, facing_front=True)

        for px, py in [
            (2.58, -0.36), (1.35, -0.36), (0.48, -0.36), (-0.70, -0.36), (-1.75, -0.36),
            (1.35, 0.36), (0.05, 0.36), (-1.75, 0.36),
        ]:
            body.tube(rail_yellow, [(px, py, 0.38), (px, py, 2.38)], 0.019, 8)
        for py in (-0.36, 0.36):
            body.tube(steel, [(2.55, py, 2.28), (-3.10, py, 2.28)], 0.018, 8)
            for sx in (1.95, 1.10, 0.25, -0.55, -1.35):
                body.tube(trim_dark, [(sx, py, 2.28), (sx, py, 2.02)], 0.008, 6)
                body.box(rail_yellow, (sx, py, 1.98), (0.02, 0.08, 0.08), bevel=0.01)

    body.build('CampusBus_Body_Far' if far else 'CampusBus_Body_Near', root)

    if not far:
        build_door_leaf(root, 'Hinge_1', 'Door_FL', (3.74, -1.20, 0.34), -0.46, far=False)
        build_door_leaf(root, 'Hinge_2', 'Door_FR', (2.80, -1.20, 0.34), 0.46, far=False)
        build_door_leaf(root, 'Hinge_3', 'Door_RL', (0.42, -1.20, 0.34), -0.51, far=False)
        build_door_leaf(root, 'Hinge_4', 'Door_RR', (-0.62, -1.20, 0.34), 0.51, far=False)
    else:
        doors_far = Part(low_detail=True)
        doors_far.box(trim_dark, (3.27, -1.20, 1.34), (0.94, 0.06, 2.00))
        doors_far.box(glass_far, (3.27, -1.21, 1.58), (0.78, 0.03, 1.24))
        doors_far.box(trim_dark, (-0.10, -1.20, 1.34), (1.04, 0.06, 2.00))
        doors_far.box(glass_far, (-0.10, -1.21, 1.58), (0.86, 0.03, 1.24))
        doors_far.build('Doors_Far', root)

    fl_steer = link('Steer_FL', None, root, (2.15, 1.01, 0.45)) if not far else root
    fr_steer = link('Steer_FR', None, root, (2.15, -1.01, 0.45)) if not far else root
    build_wheel(fl_steer, 'Wheel_FL' + ('_Far' if far else ''), (0, 0, 0) if not far else (2.15, 1.01, 0.45), far=far)
    build_wheel(fr_steer, 'Wheel_FR' + ('_Far' if far else ''), (0, 0, 0) if not far else (2.15, -1.01, 0.45), far=far)
    build_wheel(root, 'Wheel_RL' + ('_Far' if far else ''), (-2.15, 1.01, 0.45), far=far)
    build_wheel(root, 'Wheel_RR' + ('_Far' if far else ''), (-2.15, -1.01, 0.45), far=far)

    return root


build_bus(far=False)
build_bus(far=True)

render_dir = None
if '--' in sys.argv:
    args = sys.argv[sys.argv.index('--') + 1:]
    if '--render-dir' in args:
        render_dir = Path(args[args.index('--render-dir') + 1])

blend_path = ART / 'Veh_CampusBus.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))

glb_path = ROOT / 'public/veh/CampusBus.glb'
glb_path.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(glb_path),
    export_format='GLB',
    export_apply=False,
    export_yup=True,
    export_materials='EXPORT',
    export_cameras=False,
    export_lights=False,
)
print(f'SAVED {blend_path} and {glb_path}')

if render_dir is not None:
    render_dir.mkdir(parents=True, exist_ok=True)
    bpy.data.objects['CampusBus_Far'].hide_render = True
    for o in bpy.data.objects:
        if o.parent and o.parent.name == 'CampusBus_Far':
            o.hide_render = True
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
    ground = bpy.context.active_object
    gm = bpy.data.materials.new('Ground')
    gm.use_nodes = True
    gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.34, .36, .38, 1.)
    ground.data.materials.append(gm)

    world = bpy.data.worlds.new('World')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (.76, .84, .92, 1.)
    bg.inputs['Strength'].default_value = 0.85

    sun = bpy.data.lights.new('Sun', type='SUN')
    sun.energy = 3.2
    sun_obj = bpy.data.objects.new('Sun', sun)
    scene.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = (0.78, 0.25, -0.95)

    cam_data = bpy.data.cameras.new('Cam')
    cam_data.lens = 35
    cam = bpy.data.objects.new('Cam', cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 3
    scene.cycles.samples = 12
    scene.render.resolution_x = 640
    scene.render.resolution_y = 400
    scene.render.resolution_percentage = 100

    def aim(pos, target, name, open_doors=False):
        ang = 1.25 if open_doors else 0.0
        for hname, s in (('Hinge_1', 1), ('Hinge_2', -1), ('Hinge_3', 1), ('Hinge_4', -1)):
            bpy.data.objects[hname].rotation_euler = (0, 0, s * ang)
        cam.location = Vector(pos)
        direction = Vector(target) - cam.location
        cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = str(render_dir / name)
        bpy.ops.render.render(write_still=True)

    aim((10.5, -7.8, 2.7), (0.6, 0.0, 1.4), 'front_right_open.png', open_doors=True)
    aim((-9.5, 6.8, 2.8), (-0.4, 0.0, 1.4), 'rear_left.png', open_doors=False)
