"""Proof views from the reopened master. Do not save studio props in the asset."""
import sys
from math import cos, sin, pi
from pathlib import Path
import bpy
from mathutils import Vector

out = Path('.work/shuttle-views')
out.mkdir(exist_ok=True, parents=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.sample_clamp_indirect = 2.0
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 3
scene.cycles.diffuse_bounces = 1
scene.cycles.glossy_bounces = 2
scene.cycles.transparent_max_bounces = 6
scene.render.resolution_percentage = 100
scene.render.resolution_x = 1020
scene.render.resolution_y = 680
scene.render.use_stamp = scene.render.use_stamp_filename = scene.render.use_stamp_date = False
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new('Overcast studio')
scene.world.color = (.48,.57,.66)
# A continuous cyclorama keeps the front and rear silhouettes easy to judge.
profile = [(5.7,0),(6,0)]+[(6+3*sin(i*pi/32),3-3*cos(i*pi/32)) for i in range(1,17)]+[(9,12)]
verts = [(r*cos(i*pi/48),r*sin(i*pi/48),z) for r,z in profile for i in range(96)]
faces = [list(range(96))]
for start in range(0,len(verts)-96,96):
    for i in range(96):
        a,b = start+i,start+(i+1)%96
        faces.append((a,a+96,b+96,b))
mesh = bpy.data.meshes.new('Studio cove')
mesh.from_pydata(verts,[],faces)
for face in mesh.polygons:
    face.use_smooth = True
ground = bpy.data.objects.new(mesh.name,mesh)
scene.collection.objects.link(ground)

mat = bpy.data.materials.new('Slate')
mat.diffuse_color = (.14,.21,.255,1)
ground.data.materials.append(mat)


def aim(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()


for pos, power, size, rgb in [((4,-4,6),820,4.5,(1,.94,.84)),((-4,2,5),1050,4,(.82,.94,1)),
                              ((-.5,-4,3),240,3,(.78,.9,1)),((3,3,4),470,3,(1,.86,.74))]:
    bpy.ops.object.light_add(type='AREA', location=pos)
    light = bpy.context.object
    light.data.energy, light.data.size, light.data.color = power, size, rgb
    aim(light, (0,0,1))
bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
views = {
    'quarter': ((5.48,-5.48,3.12),(0,0,1.04),47),
    'front': ((7.6,0,1.68),(0,0,1.09),51),
    'rear': ((-7.7,.55,2.05),(0,0,1.07),51),
    'contact': ((1.32,-3.86,.79),(1.3,0,.616),53),
    'cab': ((1.02,-.55,1.685),(1.523,.229,1.112),31),
}
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
for name in args or views:
    camera.location, target, camera.data.lens = views[name]
    aim(camera,target)
    scene.render.filepath = str((out/(name+'.png')).resolve())
    bpy.ops.render.render(write_still=True)
