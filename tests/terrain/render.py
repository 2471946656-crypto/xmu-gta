"""Render the Qunxian North bridge proof. Run in Blender, via tools/slot."""

import math
import bpy as b
import numpy as np
from pathlib import Path
from mathutils import Vector

d = Path(".work/terrain-proof").resolve()
if not (d / "deck.verts").is_file():
    raise RuntimeError("Run tests/terrain/export.mjs first")
if (d / "Xiangan-terrain-sample.blend").exists():
    raise RuntimeError("Move the existing editable proof to a backup before rebuilding")
b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
scene.unit_settings.system = "METRIC"


def shader(name, base, rough):
    m = b.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    p = n.get("Principled BSDF")
    p.inputs["Roughness"].default_value = rough
    p.inputs["Base Color"].default_value = (*base, 1)
    return m, p, n, m.node_tree.links


for f in sorted(d.glob("*.verts")):
    name = f.stem
    v = np.fromfile(f, dtype=np.float32).reshape((-1, 3))
    faces = np.fromfile(d / (name + ".faces"), dtype=np.int32).reshape((-1, 3))
    colors = np.fromfile(d / (name + ".colors"), dtype=np.float32).reshape((-1, 3))
    assert np.isfinite(v).all() and faces.min() >= 0 and faces.max() < len(v)
    mesh = b.data.meshes.new(name)
    mesh.from_pydata(v.tolist(), [], faces.tolist())
    mesh.update()
    if mesh.validate(verbose=False):
        print("checked topology", name)
    obj = b.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    if name in ("terrain", "deck"):
        m, p, n, l = shader(name, (0.2, 0.4, 0.1), 0.8)
        a = mesh.color_attributes.new(name="tint", type="FLOAT_COLOR", domain="POINT")
        a.data.foreach_set(
            "color", np.column_stack((colors, np.ones(len(colors), np.float32))).ravel()
        )
        attr = n.new("ShaderNodeVertexColor")
        attr.layer_name = "tint"
        noise = n.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 0.28
        noise.inputs["Detail"].default_value = 5
        tex = n.new("ShaderNodeTexCoord")
        l.new(tex.outputs["Object"], noise.inputs["Vector"])
        blend = n.new("ShaderNodeMixRGB")
        blend.blend_type = "MULTIPLY"
        blend.inputs[0].default_value = 0.63
        l.new(attr.outputs["Color"], blend.inputs[1])
        l.new(noise.outputs[0], blend.inputs[2])
        l.new(blend.outputs[0], p.inputs[0])
        if name == "terrain":
            mesh.polygons.foreach_set("use_smooth", np.ones(len(mesh.polygons), bool))
    elif name == "water":
        m, p, n, l = shader(name, (0.018, 0.119, 0.146), 0.17)
        p.inputs["Metallic"].default_value = 0.31
        noise = n.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 2.6
        tex = n.new("ShaderNodeTexCoord")
        l.new(tex.outputs["Object"], noise.inputs["Vector"])
        bump = n.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.22
        bump.inputs["Distance"].default_value = 0.14
        l.new(noise.outputs[0], bump.inputs["Height"])
        l.new(bump.outputs[0], p.inputs["Normal"])
    else:
        c = bytes.fromhex(name.split("_")[1])
        m, p, n, l = shader(name, [(i / 255) ** 2.2 for i in c], 0.49)
    mesh.materials.append(m)
    print(name, len(v), len(faces))
sky = b.data.worlds.new("Daylight")
sky.use_nodes = True
scene.world = sky
sky.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.72, 0.9, 1)
sky.node_tree.nodes["Background"].inputs[1].default_value = 0.74
b.ops.object.light_add(type="SUN", location=(320, 540, 122))
sun = b.context.object
sun.data.energy = 3.6
sun.data.angle = 0.11
sun.data.color = (1, 0.886, 0.734)
sun.rotation_euler = Vector((0.63, 0.6, -1)).to_track_quat("-Z", "Y").to_euler()
b.ops.object.camera_add()
cam = scene.camera = b.context.object
cam.data.clip_end = 2000
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 5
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
scene.view_settings.look = "AgX - Medium High Contrast"
views = [
    ("front", (345.1, 512, 17), (335.05, 587.15, 0), 34),
    ("detail", (346.2, 536, 3.35), (345.2, 548, 2.35), 35),
    ("oblique", (419, 522, 58), (335, 585, 0), 39),
    ("rear", (322, 685, 25), (335, 585, 0), 40),
]
for frame, (_, eye, at, lens) in enumerate(views, 1):
    cam.location = eye
    cam.rotation_euler = (Vector(at) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    cam.keyframe_insert("location", frame=frame)
    cam.keyframe_insert("rotation_euler", frame=frame)
    cam.data.keyframe_insert("lens", frame=frame)
scene.frame_start = 1
scene.frame_end = 4
scene.frame_set(1)
path = str(d / "Xiangan-terrain-sample.blend")
b.ops.wm.save_as_mainfile(filepath=path)
b.ops.wm.open_mainfile(filepath=path)
scene = b.context.scene
assert scene.unit_settings.scale_length == 1
for obj in scene.objects:
    if obj.type != "MESH":
        continue
    assert (
        len(obj.material_slots) == 1
        and len(obj.data.polygons) > 0
        and obj.scale[:] == (1, 1, 1)
    )
    assert all(math.isfinite(q) for q in obj.matrix_world.translation)
    print("reopened", obj.name, len(obj.data.polygons), flush=True)
for i, (name, *_) in enumerate(views, 1):
    scene.frame_set(i)
    scene.render.filepath = str(d / ("blender-" + name + ".png"))
    b.ops.render.render(write_still=True)
    print(name, "rendered", flush=True)
