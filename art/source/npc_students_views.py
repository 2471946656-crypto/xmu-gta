"""Open the saved NPC master with --disable-autoexec before running this script."""
import bpy as B
from pathlib import Path
from mathutils import Vector
from math import radians
scene = B.context.scene
assert scene.unit_settings.system=='METRIC' and scene.unit_settings.scale_length==1
sample = 'Sample' in B.data.filepath
dest = Path(__file__).resolve().parents[2]/('.work' if sample else 'docs/previews/npc-students')
for obj in list(scene.objects):
    if obj.type != 'MESH':
        continue
    assert obj.material_slots
    if not obj.name.endswith('_Near'):
        obj.hide_render = True
    for m in obj.data.materials:
        if m.get('preview'):
            continue
        m['preview'] = True
        nodes = m.node_tree.nodes
        shader = nodes.get('Principled BSDF')
        attr = nodes.new('ShaderNodeVertexColor')
        attr.layer_name = 'Tone'
        m.node_tree.links.new(attr.outputs[0], shader.inputs['Base Color'])
for i, tag in enumerate(['TrackA'] if sample else ['TrackA','TrackB']):
    rig = B.data.objects[tag+'_Rig']
    assert len(rig.pose.bones)>20
    for side, sign in [('L',1-2*i), ('R',2*i-1)]:
        for name, angle in [('Arm',sign*27+9), ('Fore',-84), ('Thigh',-sign*28-11), ('Shin',42-26*sign), ('Foot',-14)]:
            bone = rig.pose.bones[tag+'_'+name+side]
            bone.rotation_mode='XYZ'
            bone.rotation_euler.x=radians(angle)
        for name,angle in [('Curl',-49),('Fold',-55),('Thumb',-20)]:
            bone=rig.pose.bones[tag+'_'+name+side]
            bone.rotation_mode='XYZ'
            # Local bone Y points up in the source file.
            bone.rotation_euler.z=radians(angle if side=='L' else -angle)
    B.context.view_layer.update()
    obj=B.data.objects[tag+'_Near'].evaluated_get(B.context.evaluated_depsgraph_get())
    rig.location.z -= min(v.co.z for v in obj.data.vertices)
scene.render.engine='CYCLES'
scene.cycles.samples=8
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.use_stamp=False
scene.render.use_stamp_filename=False
scene.render.use_stamp_date=False
scene.render.use_stamp_filename=False
scene.render.use_stamp_date=False
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=92
scene.render.resolution_x=1000
scene.render.resolution_y=760
scene.render.resolution_percentage=100
scene.world=B.data.worlds.new('Sea mist')
scene.world.color=(.48,.58,.72)
B.ops.mesh.primitive_plane_add(size=100)
floor=B.context.object
mat=B.data.materials.new('Sand')
mat.diffuse_color=(.48,.58,.62,1)
floor.data.materials.append(mat)
for loc, power in [((-2,-3,4),285), ((3,2,4),340)]:
    B.ops.object.light_add(type='AREA',location=loc)
    lamp=B.context.object
    lamp.rotation_euler=(Vector((.4,0,1))-lamp.location).to_track_quat('-Z','Y').to_euler()
    lamp.data.energy=power
    lamp.data.size=3
B.ops.object.camera_add()
cam=scene.camera=B.context.object
cam.data.lens=56
views=[('front',(0,-4.32,.17),(.4,0,.89)),('detail',(-1,-1.38,.15),(0,0,1.44)),('oblique',(3.32,-3.32,1.02),(.4,0,.94)),('rear',(-.65,4.37,.25),(.4,0,.91))]
if not sample:
    views.extend([('classmates',(0,-5.15,.07),(-2.075,0,.94)),
                  ('portrait',(.28,-1.36,.09),(-3.32,0,1.52))])
for name, vec, target in views:
    for tag in ('DayA','DayB','QuadA','QuadB'):
        if not sample:
            B.data.objects[tag+'_Near'].hide_render=name not in ('classmates','portrait')
    if sample and name!='front':
        continue
    target=Vector(target)
    if sample:
        target.x=0
    cam.location=target+Vector(vec)
    cam.rotation_euler=(-Vector(vec)).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=str(dest/('blender-'+name+'.jpg'))
    B.ops.render.render(write_still=True)
