"""Reopen the complete district and check scale before five Cycles proofs.

Run in Blender through tools/slot. Neutral studio ground only. All pads use
the source datum. The game applies the road grade and paints the paths.
"""
from math import isfinite
from pathlib import Path
import sys

import bpy as b
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
target = root / '.work/northwest-render'
target.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(root / 'art/source'))
import fabricate as f

b.ops.wm.open_mainfile(filepath=str(root / 'art/XA_DormsNW.blend'),
                       load_ui=False, use_scripts=False)
scene = b.context.scene
assert scene.unit_settings.scale_length == 1
assert len(b.data.meshes)>=20
assert sum(ob.name.startswith('G14_Rooms') for ob in scene.objects)==24
for ob in scene.objects:
    assert ob.type == 'MESH'
    assert len(ob.data.vertices) and all(slot.material for slot in ob.material_slots)
    assert all(isfinite(v) for row in ob.matrix_world for v in row)
    assert ob.scale[:] == (1, 1, 1)
print('Reopened', len(scene.objects), 'objects,',len(b.data.meshes),'meshes', flush=True)
f.register({'Lawn':'82945c','Path':'c7c3b4'})
ground = f.Batch()
ground.box('Lawn',497,1599,-1.59,3000,3000,.28)
# The game applies the rigid pad grade at mount. Put a studio plinth
# under each low-rise parcel for its proof at the source datum.
import json
pads=json.loads((root/'src/scene/northwest.json').read_text())['pads']
for key, (l,r,a,d,_) in pads.items():
    if key in ('G12','G13','G14','G15'):
        continue
    # The track beds overlap for terrain interpolation. Clip them to
    # contiguous strips here so the studio floor has no coplanar faces.
    if key=='TurnA':
        r=pads['Track'][0]
    elif key=='TurnB':
        l=pads['Track'][1]
    elif key=='TurnC':
        l=pads['TurnB'][1]
    ground.box('Path',(l+r)/2,-(a+d)/2,-.748,r-l,d-a,1.49)
for y in (-28,28):
    ground.box('Path',497+y,1599,-1.56,7.21,123,.24)
for x in (-32,32):
    ground.box('Path',497,1599+x,-1.554,108,7.04,.24)
ground.finish('Siting plane','Studio')

world = scene.world = b.data.worlds.new('Soft coastal daylight')
world.use_nodes = True
nodes, links = world.node_tree.nodes, world.node_tree.links
bg = nodes['Background']
bg.inputs['Strength'].default_value = .90
coords=nodes.new('ShaderNodeTexCoord')
sep=nodes.new('ShaderNodeSeparateXYZ')
gradient=nodes.new('ShaderNodeValToRGB')
gradient.color_ramp.elements[0].color=(.81,.88,.99,1)
gradient.color_ramp.elements[1].color=(.26,.53,.92,1)
gradient.color_ramp.elements[1].position=.5
links.new(coords.outputs['Generated'],sep.inputs[0])
links.new(sep.outputs['Z'],gradient.inputs[0])
links.new(gradient.outputs[0],bg.inputs['Color'])
b.ops.object.light_add(type='SUN', location=(75,150,90))
sun=b.context.object
sun.data.angle=.105
sun.data.energy=3.35
sun.data.color=(1,.89,.75)
sun.rotation_euler=Vector((.58,.39,-1)).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add()
cam=scene.camera=b.context.object
cam.data.clip_start=.025
cam.data.clip_end=2200
cam.data.sensor_width=36
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=2
scene.cycles.max_bounces=2
scene.cycles.use_denoising=True
scene.render.threads_mode='FIXED'
scene.render.threads=3
scene.render.resolution_x=960
scene.render.resolution_y=600
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGB'
scene.render.image_settings.compression=97
scene.render.use_stamp=False
scene.render.use_stamp_filename=False
scene.render.use_stamp_date=False
scene.view_settings.look='AgX - Medium High Contrast'
views = [
    ('front',(447,1587,18),(496,1597.5,20),23),
    ('detail',(466,1591,1.28),(481,1598,1.65),26),
    ('oblique',(376,1481,104),(484,1582,9),29),
    ('track',(64,1588,96),(185,1736,2),29),
    ('rear',(562,1627,18),(496,1597.5,18),29),
]
select=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
for name,eye,at,lens in views:
    if select and name not in select:
        continue
    if name=='rear':
        sun.rotation_euler=Vector((-.58,-.34,-1)).to_track_quat('-Z','Y').to_euler()
    cam.location=eye
    cam.rotation_euler=(Vector(at)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    cam.data.type='PERSP' if lens else 'ORTHO'
    if lens:
        cam.data.lens=lens
    else:
        cam.data.ortho_scale=595
    scene.render.filepath=str(target / f'blender-{name}.png')
    b.ops.render.render(write_still=True)
    print('Rendered',name,flush=True)
