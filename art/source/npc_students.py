"""Warm-weather track kit cut from the public Cast master; props use local grip origins.
Run with Blender from the repository root. Set NPC_SAMPLE=1 for just the first runner.
"""
from math import cos, pi, sin, exp
from mathutils import Vector
import os
import shutil
import sys
from pathlib import Path
import bmesh
import bpy as B
sys.path.insert(0, str(Path(__file__).resolve().parent))
from fabricate import ROOT, Batch, clean, coll, export, register, rgb, save

from student_tailoring import tailor
from cast_base import smooth


def student(letter, offset, family='Track'):
    sport = family == 'Track'
    light = family == 'Quad'
    female = letter == 'A'
    source, tag = 'Campus'+letter, family+letter
    with B.data.libraries.load(str(ROOT/'art/Cast.blend'), link=False) as (_, data):
        data.objects = [source+'_Rig', source+'_Near']
    arm, mesh = data.objects
    group = coll(tag)
    for obj in (arm, mesh):
        group.objects.link(obj)
        obj.name = obj.name.replace(source, tag)
        obj.data.name = obj.name
    arm.location.x = 0
    for bone in arm.data.bones:
        bone.name = bone.name.replace(source, tag)
    for vg in mesh.vertex_groups:
        vg.name = vg.name.replace(source, tag)
    # Remove only the pieces replaced by this outfit before reducing the mesh.
    geo = mesh.data
    bm = bmesh.new()
    bm.from_mesh(geo)
    weights = bm.verts.layers.deform.active
    def ids(*parts):
        return {mesh.vertex_groups['Wardrobe • '+p].index for p in parts}
    remove = set()
    if sport or light:
        remove |= ids('Daypack','Pack zips','Silhouette')
    if light:
        remove |= ids('Shirt print')
    if sport:
        remove |= ids('Trousers')
        if not female:
            remove |= ids('Cargo pockets')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if remove.intersection(v[weights].keys())], context='VERTS')
    bm.to_mesh(geo)
    bm.free()
    geo.update()
    # Two-tone raglan sleeves, reflective cuffs and high visibility heel tabs.
    # UV.x selects the existing cast shader's tint slot. Keep prints neutral.
    slots = {}
    # Follow the sloped cuff around the arm. The original sleeves have nine
    # 19-vertex rows followed by the two end caps, for each side.
    sleeve_id = mesh.vertex_groups['Wardrobe • Sleeves'].index
    sleeve_rows = [v.index for v in geo.vertices if any(w.group==sleeve_id for w in v.groups)]
    assert len(sleeve_rows)==2*11*19
    cuffs = {idx for j,idx in enumerate(sleeve_rows) if (j//19)%11 in (0,1,2,9)}
    primary, accent = ('137b81','fbc648') if letter=='A' else ('ce4332','f8eada')
    colors = geo.color_attributes.active_color.data
    for v in geo.vertices:
        names = {mesh.vertex_groups[g.group].name.split(' • ')[-1] for g in v.groups}
        x,y,z = v.co
        c = Vector(colors[v.index].color[:3])
        if 'Face' in names:
            smooth_neck = smooth((1.543-z)/.045)
            r = ((x/.052)**2+((y+.006)/.055)**2)**.5
            taper = 1-smooth_neck*max(0,1-(.92-.18*smooth_neck)/max(.001,r))
            v.co.x *= taper
            v.co.y = (y+.006)*taper-.006
            # Keep the side of the jaw intact but tuck the rear lip of
            # the scan into the neck even during a full downward glance.
            k = smooth((y+.025)/.044)*smooth((1.585-z)/.056)
            v.co.x *= 1-.28*k
            v.co.y = (v.co.y+.006)*(1-.26*k)-.006
            jaw = smooth((1.62-z)/.082)
            v.co.x *= 1+jaw*(.087 if light else -.033 if sport else 0)
            hair_shadow=max(smooth((y-.029)/.041)*smooth((z-1.54)/.038),smooth((z-1.688)/.021))
            c=c.lerp(Vector(rgb('302322')),hair_shadow)
            if y < -.06:
                blush = exp(-((abs(x)-.043)/.025)**2-((z-1.604)/.016)**2)
                c = c.lerp(Vector(rgb('dd7864')), (.34 if sport else .21)*blush)
        elif 'Tee' in names or 'Sleeves' in names:
            fold = sin(z*54 + x*19 + y*7) + .48*sin(z*95 - x*37)
            tension = smooth((1.286-z)/.21)
            v.co.y += .0031 * fold * tension
            if light and female and 'Tee' in names and 1.216<z<1.38:
                c*=.93+.05*cos(34*x+4*y)
            if sport:
                sleeve = 'Sleeves' in names
                tone = (accent if v.index in cuffs else '162e49') if sleeve else primary
                base = ('e4dbc8' if female else '364f59')
                c = Vector(rgb(tone))*min(1.2,c.length/Vector(rgb(base)).length)
                slots[v.index] = 0 if sleeve else 3
            elif light and v.index in cuffs:
                c = Vector(rgb('ede6cf'))
                slots[v.index] = 0
            c *= (1+.11*fold*tension)*(1-.21*smooth((abs(x)-.13)/.056)*smooth((1.42-z)/.06))
        elif sport and ('Heel tabs' in names or 'Rib knit' in names):
            c = Vector(rgb(accent))
            slots[v.index] = 0
        elif 'Daypack' in names and y<-.05:
            v.co.y+=.009*smooth((-y-.05)/.04)
        elif 'Neck' in names:
            c*=.76+.24*smooth((z-1.469)/.042)
            v.co.y += .006*smooth((z-1.46)/.045)*smooth((y+.01)/.05)
        elif 'Forearm' in names:
            c*=.95+.05*smooth((z-.875)/.064)
            v.co.y+=.002*sin(33*z)*smooth((z-.90)/.11)
        elif 'Shirt print' in names:
            v.co.x*=.87
            v.co.y-=.006*(abs(x)/.086)**2
        elif 'Uppers' in names:
            c *= .86-.32*smooth((z-.046)/.064)
        elif 'Trousers' in names:
            c *= 1+.085*sin(55*z+46*x+11*y)
        colors[v.index].color=(*c,1)
    uv = geo.uv_layers.active.data
    for loop in geo.loops:
        if loop.vertex_index in slots:
            uv[loop.index].uv.x = slots[loop.vertex_index]/16
    tailor(arm,mesh,tag,female,sport,light)
    arm.location.x = offset
    geo = mesh.data
    # Generate all three levels from the same outfit, sharing a single skeleton.
    for name, ratio in [('Middle',.163),('Far',.035)]:
        lod = mesh.copy()
        lod.data = geo.copy()
        lod.name = lod.data.name = tag+'_'+name
        group.objects.link(lod)
        B.context.view_layer.objects.active = lod
        lod.modifiers.clear()
        mod = lod.modifiers.new('Silhouette','DECIMATE')
        mod.ratio = ratio
        mod.use_collapse_triangulate = True
        B.ops.object.modifier_apply(modifier=mod.name)
        lod.data.validate()
        # Collapse can extrapolate across triangles with different finishes.
        for loop in lod.data.uv_layers.active.data:
            loop.uv.x=max(0,min(7,round(loop.uv.x*16)))/16
            loop.uv.y=max(.23,min(.94,loop.uv.y))
        # Limit the decimated skin only. Keep wardrobe selection groups intact.
        for vert in lod.data.vertices:
            joints = sorted([(w.weight,w.group) for w in vert.groups
                             if lod.vertex_groups[w.group].name.startswith(tag+'_')],reverse=True)
            if len(joints)>4:
                total = sum(weight for weight,_ in joints[:4])
                for weight,idx in joints[4:]:
                    lod.vertex_groups[idx].remove([vert.index])
                for weight,idx in joints[:4]:
                    lod.vertex_groups[idx].add([vert.index],weight/total,'REPLACE')
        lod.modifiers.new('Costume','ARMATURE').object = arm
        lod.hide_set(True)
    return arm

def props():
    # One vertex-colour draw per accessory. Blender +Z is up, -Y faces forward.
    register({'CampusKit': ('ffffff',.56)})
    pieces = []
    dark, white = '20283b', 'f8f3de'
    b = Batch()
    def finish(name, bevel=0):
        nonlocal b
        obj = b.finish(name,'Student kit',bevel,2,uv=False)
        obj.location = (1.6+.58*(len(pieces)%3),0,1.44-.66*(len(pieces)//3))
        pieces.append(obj)
        b = Batch()
    def box(c,*vals):
        b.box('CampusKit',*vals,color=rgb(c))
    def line(c,p,q,r):
        b.tube('CampusKit',p,q,r,n=8,color=rgb(c))
    def oval(c,*vals):
        b.sphere('CampusKit',*vals,color=rgb(c))

    # Notebook stack, printed margin, two cloth spines and a bookmark.
    for i,cover in enumerate(['c95536','164261']):
        z = .015+i*.032
        box(white,0,0,z,.205,.153,.026)
        for dz in [-.014,.014]:
            box(cover,0,0,z+dz,.212,.159,.003)
        box(cover,0,.078,z,.213,.006,.03)
        for x in [-.08,-.075,.075]:
            box('ebb749',x,.082,z,.003,.003,.026)
    box('d57935',-.03,-.073,.047,.012,.044,.002)
    box('91bdbe',0,0,.064,.14,.066,.001)
    finish('Textbooks',.0006)
    # The screen faces the owner (+Y); lenses face away.
    box(dark,0,0,.042,.078,.011,.153)
    box('92d4dd',0,.006,.042,.069,.002,.139)
    for i,width in enumerate([.041,.029,.048,.034]):
        box(white if i%2 else '224160',(-1)**i*.005,.0075,.093-i*.024,width,.001,.012)
    for x in [-.025,-.009]:
        line('556778',(x,-.005,.103),(x,-.009,.103),.006)
    finish('Phone',.002)
    # Ear cushions, sliding band and contrasting metal yokes.
    for s in (-1,1):
        oval(dark,s*.092,0,.111,.025,.05,.057)
        oval('f2e5cf',s*.111,0,.111,.02,.045,.05)
        line('ce7636',(s*.127,0,.11),(s*.133,0,.11),.022)
    arch=[(.115*cos(j*pi/18),.004,.126+.14*sin(j*pi/18)) for j in range(19)]
    b.sweep('CampusKit',arch,.011,color=rgb('f2e5cf'),aspect=1.35)
    finish('Headphones')
    # Open-face helmet with rim, peak, ear guards, straps and rear reflector.
    b.lathe('CampusKit',0,.016,[(.191,.12),(.223,.123),(.25,.112),
            (.276,.094),(.294,.068),(.305,.035),(.309,.008)],24,color=rgb('ffe8a2'))
    oval(dark,0,-.087,.2,.126,.1,.009,24,6)
    for s in (-1,1):
        oval('ffdd88',s*.098,.017,.12,.022,.083,.073)
        line(dark,(s*.095,-.009,.105),(s*.049,-.075,.014),.007)
        line(dark,(s*.049,-.075,.014),(0,-.078,.01),.006)
        line(dark,(s*.118,.006,.129),(s*.124,.006,.129),.016)
    box('dd4125',0,.137,.209,.062,.009,.021)
    finish('Helmet')
    # Ten stitched gores with alternating fabric, scalloped hem and radial ribs.
    line('363949',(0,0,-.074),(0,0,.909),.006)
    line('152034',(0,0,-.09),(0,0,.047),.014)
    for i in range(10):
        def pt(t,r):
            a=(i+t)*pi/5
            return (.565*r*cos(a),.565*r*sin(a),.885-.185*r*r+.027*r**3*sin(t*pi))
        line('404859',(0,0,.674),pt(0,.83),.004)
        for j in range(4):
            for k in range(4):
                a,d=j/4,(j+1)/4
                r,R=max(.006,k/4),(k+1)/4
                points=[pt(a,r),pt(a,R),pt(d,R),pt(d,r)]
                fabric = rgb('f6edce' if i%2 else '2595a7')
                b.add('CampusKit',points,[(0,1,2,3)],fabric)
                b.add('CampusKit',[(x,y,z-.001) for x,y,z in points],[(3,2,1,0)],fabric)
            line(white,pt(j/4,1),pt((j+1)/4,1),.003)
            line(dark,pt(0,j/4),pt(0,(j+1)/4),.003)
    oval(dark,0,0,.9,.017,.017,.016)
    finish('Umbrella')
    pieces[-1].location = (3.7,0,.93)
    oval('d96722',0,0,0,.12,.12,.12,24,14)
    for j in range(3):
        seam=[]
        for k in range(40):
            a=2*pi*k/40
            p=[.12*cos(a),.12*sin(a),0]
            seam.append(p[j:]+p[:j])
        b.sweep('CampusKit',seam,.0028,5,color=rgb('331f19'),closed=True)
    finish('Basketball')
    b.lathe('CampusKit',0,-.001,[(.159,.101),(.195,.108),(.226,.096),
            (.241,.079),(.253,.057),(.26,.012)],24,color=rgb('f5edd5'))
    # Crescent sweatband and front panel clear the fringe on both heads.
    for height,color,r in [(.169,'2e596b',.009),(.181,'f5edd5',.013),(.196,'f5edd5',.012)]:
        b.sweep('CampusKit',[(.098*sin(a*pi/24),-.111*cos(a*pi/24)-.004,height)
            for a in range(-12,13)],r,8,color=rgb(color))
    oval('2e596b',0,-.113,.163,.103,.082,.009,22,5)
    oval('e16638',0,-.122,.205,.017,.006,.019)
    finish('Cap')
    return pieces


if __name__ == '__main__':
    clean()
    sample = bool(os.getenv('NPC_SAMPLE'))
    name = 'NPC_Students' + ('Sample' if sample else '')
    register({'Cast': ('ffffff',.68)})
    actors = [student('A',0)]
    if not sample:
        actors.append(student('B',.83))
        for family,x in [('Day',-1.66),('Quad',-3.32)]:
            actors.extend([student('A',x,family),student('B',x+.83,family)])
        actors += props()
    path = ROOT/'art'/(name+'.blend')
    (ROOT/'.work').mkdir(exist_ok=True)
    if path.exists():
        backup = ROOT/'.work'/f'{name}-{path.stat().st_mtime_ns}.blend'
        if not backup.exists():
            shutil.copyfile(path, backup)
    # Factory Shading workspace can store the local home in its file browser.
    for screen in B.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type == 'FILE_BROWSER' and space.params:
                    space.params.directory = b'/' * len(space.params.directory)
                    space.params.directory = b'//'
    save(name)
    for actor in actors:
        actor.location = (0,0,0)
    (ROOT/'art/exports').mkdir(exist_ok=True)
    export(name)
