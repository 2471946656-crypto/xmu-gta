"""Reopen SM_AcademicNorth.blend and render 4 Cycles verification views.

Run from repo root:
  python3 tools/slot --budget 2800,0,400 blender --factory-startup -b -t 3 \
    --disable-autoexec --python-exit-code 1 -P tests/arch/siming_academic_render.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bpy as b
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / ".work" / "sm-academic-north"
OUT.mkdir(parents=True, exist_ok=True)

b.ops.wm.open_mainfile(filepath=str(ROOT / "art" / "SM_AcademicNorth.blend"), load_ui=False, use_scripts=False)
scene = b.context.scene

for ob in scene.objects:
    assert ob.type == "MESH" and ob.data.vertices and all(s.material for s in ob.material_slots), ob.name

for mat in b.data.materials:
    if not mat.name.startswith(("Campus", "Siming", "Academic")):
        continue
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bs = nodes.get("Principled BSDF")
    if not bs:
        continue
    tone = nodes.new("ShaderNodeVertexColor")
    tone.layer_name = "Tone"
    mix = nodes.new("ShaderNodeMixRGB")
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1.0
    mix.inputs[1].default_value = bs.inputs["Base Color"].default_value
    links.new(tone.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], bs.inputs["Base Color"])
    if mat.name.startswith("CampusGlass"):
        bs.inputs["Roughness"].default_value = 0.21
    elif mat.name.startswith("AcademicLettering"):
        mix.inputs[1].default_value = (0.28, 0.14, 0.09, 1.0)


def studio_pad(x: float, y: float, h: float, w: float, d: float, color):
    b.ops.mesh.primitive_cube_add(location=(x, y, h - 10.0))
    obj = b.context.object
    obj.dimensions = (w, d, 20.0)
    m = b.data.materials.new("Backdrop")
    m.diffuse_color = (*color, 1.0)
    obj.data.materials.append(m)


plan = json.loads((ROOT / "src/scene/simingAcademic.json").read_text(encoding="utf-8"))
pool = plan.get("pool")
for bld in plan["buildings"]:
    xs = [p[0] for p in bld["poly"]]
    ys = [-p[1] for p in bld["poly"]]
    studio_pad(
        (min(xs) + max(xs)) * 0.5,
        (min(ys) + max(ys)) * 0.5,
        bld["h"],
        (max(xs) - min(xs)) + 4.0,
        (max(ys) - min(ys)) + 4.0,
        (0.40, 0.41, 0.37),
    )
if pool:
    # Keep studio ground strictly below the sculpted pool water so it stays unoccluded.
    studio_pad(pool["cx"], -pool["cz"], pool["h"] - 1.5, 72.0, 72.0, (0.38, 0.39, 0.35))
studio_pad(180.0, -340.0, 1.0, 1400.0, 1400.0, (0.26, 0.32, 0.22))

world = scene.world = b.data.worlds.new("Daylight")
world.use_nodes = True
nodes, links = world.node_tree.nodes, world.node_tree.links
sky = nodes.new("ShaderNodeTexEnvironment")
sky.image = b.data.images.load(str(ROOT / "public/materials/sky-day.webp"))
links.new(sky.outputs[0], nodes["Background"].inputs[0])
nodes["Background"].inputs[1].default_value = 1.15

b.ops.object.light_add(type="SUN", location=(120, -180, 140))
sun = b.context.object
sun.data.angle = 0.12
sun.data.energy = 3.4
sun.data.color = (1.0, 0.91, 0.78)

b.ops.object.camera_add()
cam = scene.camera = b.context.object
cam.data.clip_start = 0.05
cam.data.clip_end = 2600

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 4
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.render.threads_mode = "FIXED"
scene.render.threads = 3
scene.render.resolution_x = 960
scene.render.resolution_y = 600
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.image_settings.compression = 95
scene.render.use_stamp = False
scene.render.use_stamp_filename = False
scene.render.use_stamp_date = False
scene.view_settings.look = "AgX - Medium High Contrast"

# Blender coords: (X north, Y west = -Z east, Z up)
views = [
    ("front", (166.0, -162.0, 32.0), (168.0, -295.0, 16.0), 22),
    ("detail", (164.0, -242.0, 10.6), (168.6, -261.0, 9.2), 24),
    ("oblique", (-90.0, 60.0, 185.0), (185.0, -260.0, 10.0), 28),
    ("rear", (195.0, -370.0, 68.0), (335.0, -530.0, 20.0), 24),
]
select = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
for name, eye, at, lens in views:
    if select and name not in select:
        continue
    sun.rotation_euler = Vector((-0.62 if name == "rear" else 0.58, 0.52, -1.0)).to_track_quat("-Z", "Y").to_euler()
    cam.location = eye
    cam.rotation_euler = (Vector(at) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    scene.render.filepath = str(OUT / f"blender-{name}.png")
    b.ops.render.render(write_still=True)
    print("Rendered", name, flush=True)
