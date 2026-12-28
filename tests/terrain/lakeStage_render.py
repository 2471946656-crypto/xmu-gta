"""Reopen the student square in a neutral studio. Output is local only."""
from math import cos, isfinite, sin
from pathlib import Path
import json
import sys

import bpy as b
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
out = root / '.work/lake-stage'
out.mkdir(parents=True, exist_ok=True)
site = json.loads((root/'src/scene/lakeStage.json').read_text())
b.ops.wm.open_mainfile(filepath=str(root/'art/XA_LakeStage.blend'),
                       load_ui=False, use_scripts=False)
scene = b.context.scene
assert scene.unit_settings.system == 'METRIC' and scene.unit_settings.scale_length == 1
for ob in scene.objects:
    assert ob.type == 'MESH' and len(ob.data.polygons) and len(ob.data.uv_layers)
    assert all(m.material for m in ob.material_slots)
    assert ob.scale[:] == (1, 1, 1)
    assert all(isfinite(n) for row in ob.matrix_world for n in row)
    assert not any(mod.show_viewport != mod.show_render for mod in ob.modifiers)
assert b.data.meshes['Comb'].users == 3
assert b.data.meshes['Distant'].users == 3
assert all(o.hide_render for o in scene.objects if o.data.name=='Distant')
assert b.data.meshes['Bollard'].users == site['lamps']['count']
print('Reopened',len(scene.objects),'objects,',len(b.data.meshes),'meshes')

def point(u, v, height):
    x,z = site['center']
    a = site['angle']
    return Vector((x+cos(a)*u-sin(a)*v, -z+sin(a)*u+cos(a)*v, height+site['grade']))

# Use the game's bank rather than suspending the seats above a flat floor.
# These two objects exist only in the reopened inspection scene.
def studio(name, vertices, faces, color):
    mesh = b.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mat = b.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = color
    bsdf.inputs['Roughness'].default_value = .24 if name=='Lake' else .81
    mesh.materials.append(mat)
    scene.collection.objects.link(b.data.objects.new(name, mesh))


survey = json.loads((root/'.work/lake-stage-ground.json').read_text())
grid = survey['grid']
n = len(grid[0])
studio('Bank', [(i-55,j+530,h) for i,row in enumerate(grid) for j,h in enumerate(row)],
       [(k,k+n,k+n+1,k+1) for k in range(n*(len(grid)-1)) if k%n!=n-1], (.21,.31,.16,1))
shore = [(x,-z,survey['level']) for x,z in survey['points']]
if sum(a*d-b1*c for (a,b1,_),(c,d,_) in zip(shore,shore[1:]+shore[:1])) < 0:
    shore.reverse()
studio('Lake',shore,[tuple(range(len(shore)))],(.08,.26,.30,1))
world = scene.world = b.data.worlds.new('Sea light')
world.use_nodes = True
nodes, links = world.node_tree.nodes, world.node_tree.links
bg = nodes['Background']
bg.inputs['Strength'].default_value = .85
coords = nodes.new('ShaderNodeTexCoord')
sep = nodes.new('ShaderNodeSeparateXYZ')
gradient = nodes.new('ShaderNodeValToRGB')
gradient.color_ramp.elements[0].color = (.78,.85,.98,1)
gradient.color_ramp.elements[1].color = (.27,.51,.85,1)
gradient.color_ramp.elements[1].position = .5
links.new(coords.outputs['Generated'],sep.inputs[0])
links.new(sep.outputs['Z'],gradient.inputs[0])
links.new(gradient.outputs[0],bg.inputs['Color'])
b.ops.object.light_add(type='SUN', location=point(25,-30,46))
sun = b.context.object
sun.data.angle = .11
sun.data.energy = 3.7
sun.data.color = (1,.86,.73)
b.ops.object.camera_add()
cam = scene.camera = b.context.object
cam.data.clip_start = .04
cam.data.clip_end = 600
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 5
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.render.threads_mode = 'FIXED'
scene.render.threads = 3
scene.render.resolution_x = 1000
scene.render.resolution_y = 625
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'JPEG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.quality = 94
scene.render.use_stamp = False
# Blender can still write the full .blend path into JPEG comments.
scene.render.use_stamp_filename = False
scene.render.use_stamp_date = False
scene.view_settings.look = 'AgX - Medium High Contrast'
views = [
    ('front',(59,-1,10.5),(3,0,5.2),39),
    ('detail',(19,-21,3.25),(8,-11,5.3),26),
    ('oblique',(42,-44,39),(4,0,4.25),41),
    ('rear',(-47,23,10),(-2,0,6),39)
]
selected = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
for name, eye, target, lens in views:
    if selected and name not in selected:
        continue
    sun.rotation_euler = Vector((-.64 if eye[0]>0 else .6,.54,-1)).to_track_quat('-Z','Y').to_euler()
    cam.location = point(*eye)
    cam.rotation_euler = (point(*target)-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens = lens
    scene.render.filepath = str(out / f'blender-{name}.jpg')
    b.ops.render.render(write_still=True)
    assert str(root).encode() not in Path(scene.render.filepath).read_bytes()
    print('Rendered',name,flush=True)
