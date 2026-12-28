"""A-Zhi, the first volunteer. Preserve the three Cast levels and bone names."""
from pathlib import Path
from math import sin, cos, tau, exp
import sys
import bpy as B
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cast_base import Tailor, path, smooth, rgb, ROOT
from char_arrival import portrait, FACIAL, save_outfit

PREFIX = 'WelcomeA_'


def tailor(body):
    groups = body.vertex_groups
    tone = body.data.color_attributes['Tone'].data
    badge = []
    for v in body.data.vertices:
        part = next((groups[w.group].name[11:] for w in v.groups
                     if groups[w.group].name.startswith('Wardrobe • ')), '')
        x, y, z = v.co
        c = Vector(tone[v.index].color[:3])
        if part == 'Face':
            k = smooth((1.543-z)/.045)
            r = ((x/.052)**2 + ((y+.006)/.055)**2)**.5
            f = 1-k*max(0, 1-(.92-.18*k)/max(.001,r))
            v.co.x *= f
            v.co.y = (y+.006)*f-.006
            if y < -.06:
                blush = exp(-((abs(x)-.045)/.024)**2-((z-1.604)/.012)**2)
                c = c.lerp(Vector(rgb('da796a')), .27*blush)
            k = max(smooth((y-.033)/.038)*smooth((z-1.55)/.038),smooth((z-1.69)/.017))
            c = c.lerp(Vector(rgb('382528')), k)
        elif part == 'Silhouette':
            k = smooth((y+.02)/.08)
            v.co.x *= 1.021+.038*k
            v.co.y += k*(.005+.002*sin(170*x+17*z))
            c *= .89+.15*sin(74*x+21*z)
        elif part == 'Ponytail':
            v.co.x += .033*smooth((1.626-z)/.23)
            c *= .96+.18*sin(178*x-16*z)
        elif part == 'Red twill':
            fold = sin(64*z+24*x+7*y)*smooth((1.38-z)/.19)
            v.co.y += .002*fold
            c *= 1+.061*fold-.17*exp(-((abs(x)-.158)/.028)**2)
        elif part == 'Trousers':
            c *= 1+.06*sin(52*z+37*x+3*y)
        elif part == 'Soles':
            v.co.z -= .001
        elif part == 'Lanyard':
            # Continue both bands from the curved chest to the hinge of the
            # badge. The last row ends inside the 12 by 4 mm metal clasp.
            k = smooth((1.264-z)/.058)
            v.co.x *= 1-.76*k
            v.co.y = y*(1-k)-.176*k
            v.co.z += .004*k
        elif part == 'Pass':
            badge.append(v.index)
        tone[v.index].color = (*c,1)
    tips = [v.co for v in body.data.vertices if v.co.z < 1.212 and
            any(w.group == groups['Wardrobe • Lanyard'].index for w in v.groups)]
    assert len(tips)==6 and all(abs(p.x)<.006 and abs(p.y+.176)<.002 for p in tips)
    assert badge
    groups[PREFIX+'Chest'].remove(badge)
    groups.new(name=PREFIX+'Pass').add(badge,1,'REPLACE')


def accents(g):
    # Golden centre and offset ivory petals on the left side of the hair tie.
    g.use('Camellia','Head',0,.44)
    g.sphere('147570',.033,.096,1.689,.009,.021,.022,12,7)
    for i in range(5):
        a = tau*i/5
        g.sphere('ffedcb',.043,.096+.009*cos(a),1.689+.009*sin(a),.004,.0068,.0068,9,6)
    g.sphere('efaa42',.047,.096,1.689,.004,.005,.005,9,6)
    # Tapered locks follow the cheek, independent from the swinging ponytail.
    g.use('Flyaways','Head',2,.61)
    for s in [-1,1]:
        for i in range(3):
            t = i*.003
            curve = path([(s*.055,-.080+t,1.69),(s*(.074+t),-.063,1.65),
                          (s*(.077+t),-.048,1.598),(s*(.07+t),-.05,1.544+.012*i)])
            g.sweep(['312223','412927','543535'][i],curve,
                    [.0037*(1-j/len(curve)) for j in range(len(curve))],6)
    g.use('Badge clasp','Pass',0,.31)
    g.box('185753',0,-.179,1.193,.018,.004,.015)
    g.sphere('efbc70',0,-.182,1.193,.003,.001,.003,10,5)


def build():
    B.ops.wm.open_mainfile(filepath=str(ROOT/'art/Cast.blend'),load_ui=False,use_scripts=False)
    arm, body, mid, far = keep = [B.data.objects[PREFIX+s] for s in ('Rig','Near','Middle','Far')]
    for ob in list(B.data.objects):
        if ob not in keep:
            B.data.objects.remove(ob,do_unlink=True)
    arm.location.x = 0
    tailor(body)
    portrait(body,PREFIX)
    detail = Tailor('WelcomeTrim')
    accents(detail)
    B.context.view_layer.objects.active = arm
    arm.select_set(True)
    B.ops.object.mode_set(mode='EDIT')
    bones = arm.data.edit_bones
    for name, parent, pos in FACIAL+[('Pass','Chest',(0,-.176,1.207))]:
        if name.startswith('Eye'):
            pos = (.030898 if name=='EyeL' else -.030898,-.087561,1.6286)
        bone = bones.new(PREFIX+name)
        bone.head = pos
        bone.tail = Vector(pos)+Vector((0,0,.012))
        bone.parent = bones[PREFIX+parent]
    B.ops.object.mode_set(mode='OBJECT')
    parts = detail.build_mesh('WelcomeTrim')
    for key in sorted(set(detail.weights)):
        vg = parts.vertex_groups.new(name=PREFIX+key)
        vg.add([i for i, joint in enumerate(detail.weights) if joint==key],1,'REPLACE')
    B.context.view_layer.update()
    B.ops.object.select_all(action='DESELECT')
    for ob in (body,parts):
        ob.select_set(True)
    B.context.view_layer.objects.active = body
    B.ops.object.join()
    body.data.update()
    B.data.orphans_purge(do_recursive=True)
    for ob, suffix in zip(keep, ('Rig','Near','Middle','Far')):
        ob.name = ob.data.name = 'Zhi_'+suffix
    assert len(body.data.materials)==1 and len(arm.data.bones)==30
    save_outfit(body,'Welcome')


if __name__ == '__main__':
    build()
