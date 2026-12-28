"""Reopen the editable arrival model and light it from both sides for inspection."""
from pathlib import Path
import bpy as B
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
out = ROOT/'.work/arrival-views'
out.mkdir(parents=True,exist_ok=True)
B.ops.wm.open_mainfile(filepath=str(ROOT/'art/Char_Arrival.blend'), load_ui=False, use_scripts=False)
scene = B.context.scene
obj = B.data.objects['Arrival_Near']
assert obj.parent.name=='Arrival_Rig' and len(obj.parent.data.bones)==30
assert obj.data.uv_layers.active.name=='Finish' and obj.data.color_attributes.active_color.name=='Tone'
assert abs(min(v.co.z for v in obj.data.vertices)) < 1.e-6
assert scene.unit_settings.system=='METRIC' and scene.unit_settings.scale_length == 1
assert all(any(obj.vertex_groups[w.group].name.startswith('CampusB_') for w in v.groups)
           for v in obj.data.vertices)
scene.render.engine='CYCLES'
scene.cycles.samples=6
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.threads_mode='FIXED'
scene.render.threads=3
scene.render.resolution_percentage=100
scene.render.use_stamp=False
scene.render.use_stamp_filename=scene.render.use_stamp_date=False
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=94
world=B.data.worlds.new('Pearl')
world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.35,.4,.45,1)
scene.world=world
B.ops.mesh.primitive_plane_add(size=200)
mat=B.data.materials.new('Studio floor')
mat.diffuse_color=(.31,.355,.39,1)
B.context.object.data.materials.append(mat)
for loc,power,size,c in [((-2.6,-3.5,4),350,3.6,(1,.92,.81)),
                          ((2.6,-1,3.1),215,2.5,(.69,.82,1)),
                          ((-1,2.6,3.4),345,2.35,(1,.91,.84))]:
    B.ops.object.light_add(type='AREA', location=loc)
    key=B.context.object
    key.data.energy=power
    key.data.color=c
    key.data.shape='DISK'
    key.data.size=size
    key.rotation_euler=(Vector((0,0,1.13))-key.location).to_track_quat('-Z','Y').to_euler()
B.ops.object.camera_add()
cam=scene.camera=B.context.object
cam.data.type='ORTHO'
for name,loc,h,span,w,tall in [
    ('pack',(-1.05,3,2),1.26,1.14,760,860),
    ('portrait',(.88,-3,1.75),1.51,.69,720,740),
    ('front',(0,-4,1.35),.885,2.02,560,920),
    ('oblique',(3,-3,1.88),.89,2.02,560,920),
    ('back',(0,4,1.42),.89,2.02,560,920),
    ('side',(-4,0,1.09),.89,2.02,560,920)]:
    cam.location=loc
    cam.rotation_euler=(Vector((0,0,h))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=span
    scene.render.resolution_x=w
    scene.render.resolution_y=tall
    scene.render.filepath=str(out/(name+'.jpg'))
    B.ops.render.render(write_still=True)
