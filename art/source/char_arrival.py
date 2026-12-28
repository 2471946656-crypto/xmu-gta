"""New student for the East Gate. Blender metres, front -Y, left +X.
Run from the repository root. Reads the public Cast master without modifying it.
"""
from pathlib import Path
from math import pi, sin, cos, exp
import sys
import bpy as B
import bmesh
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cast_base import Tailor, path, smooth, rgb, ROOT

INK, SEA, TIDE = '192c3d', '29495a', '436a77'
TAN, RUST, HONEY = 'c98e4c', 'a14f32', 'ffc16a'
CREAM, BRASS = 'f8eaca', 'e0ba77'


def dress(ob):
    """Keep the face, expression weights, finger rig and the authored garment cuts."""
    mesh = ob.data
    groups = {v.index: g.name.split(' • ')[-1] for v in mesh.vertices
              for i in v.groups if (g := ob.vertex_groups[i.group]).name.startswith('Wardrobe')}
    colors = mesh.color_attributes['Tone'].data
    for v in mesh.vertices:
        part = groups[v.index]
        x, y, z = v.co
        c = Vector(colors[v.index].color[:3])
        if part == 'Silhouette':
            # Cover the high occipital arc. Leave the fringe clear of both brows.
            back = smooth((y + .017) / .084)
            v.co.y += back * (.011 + .0016 * sin(180*x + 12*z))
            v.co.x *= 1.026 + .037 * back
            v.co.z += .005 * smooth((z - 1.65) / .088)
            c *= .88 + .15 * sin(103*x + z*26)
        elif part == 'Face':
            # Blend the open edge of the CC0 neck scan into the closed collar.
            # The rear edge of the scan otherwise sticks out in a horizontal lip.
            r = ((x/.052)**2 + ((y+.006)/.055)**2)**.5
            k = smooth((1.543-z)/.045)
            factor = 1 - k * max(0, 1 - (.74+.18*(1-k))/max(.001,r))
            v.co.x *= factor
            v.co.y = (y+.006)*factor-.006
            # Continuous shadow below the hairline and on the nape.
            k = max(smooth((y-.024)/.036) * smooth((z-1.55)/.032), smooth((z-1.674)/.018))
            c = c.lerp(Vector(rgb('2d2525')), k)
            if y < -.058:
                blush = exp(-((abs(x)-.043)/.022)**2 - ((z-1.606)/.014)**2)
                c = c.lerp(Vector(rgb('cb6b55')), .21*blush)
        elif part in ('Sleeves', 'Tee', 'Rib knit'):
            # Pull lines radiate from the straps into the side seams.
            k = smooth((abs(x)-.092)/.089) * smooth((1.423-z)/.095)
            wave = sin(66*z + 17*abs(x) + 13*y) * k
            v.co.y += .0035*wave
            c = Vector((c.x*.84, c.y*1.22, c.z*1.20))*(1+.09*wave)
            if part == 'Sleeves' and z < 1.19 - .009*(abs(x)-.24)/.068:
                c = c.lerp(Vector(rgb('739a98')), .6)
        elif part == 'Shirt print':
            v.co.x *= .86
            v.co.y -= .009*(abs(x)/.086)**2
        elif part == 'Neck':
            c *= .78+.22*smooth((z-1.46)/.038)
        elif part == 'Forearm':
            # Round off the rigid cylindrical contour below the hem and cuff.
            v.co.y += .002*sin(33*z)*smooth((z-.90)/.11)
            c *= .95+.05*smooth((z-.875)/.064)
        elif part in ('Trousers', 'Cargo pockets'):
            c = Vector((.87*c.x, .94*c.y, 1.11*c.z))
            c *= 1 + .045*sin(z*74 + x*30 + y*3)
        elif part == 'Soles':
            v.co.z -= .001
        colors[v.index].color = (*c, 1)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if groups[v.index] in ('Daypack','Pack zips')], context='VERTS')
    bm.to_mesh(mesh)
    bm.free()
    for name in ('Daypack','Pack zips'):
        ob.vertex_groups.remove(ob.vertex_groups['Wardrobe • '+name])


# The centres follow the two spherical eye shells already in the cast master.
# Local +Z in Blender becomes +Y at runtime.
FACIAL = [(part+suffix, 'Head', (s*x, y, z))
          for s,suffix in ((1,'L'),(-1,'R'))
          for part,x,y,z in [('Eye',.030334,-.084478,1.6286),
                             ('Smile',.022,-.104,1.562),('Brow',.032,-.104,1.646)]]


def portrait(ob, prefix='CampusB_'):
    """Shape the nose and cheek planes. Keep lids and lashes on their existing rig."""
    from mathutils.bvhtree import BVHTree
    mesh = ob.data
    palette = mesh.color_attributes['Tone'].data
    groups = {name:ob.vertex_groups.new(name=prefix+name) for name,_,_ in FACIAL}
    head = ob.vertex_groups[prefix+'Head']
    face = []
    for v in mesh.vertices:
        x,y,z = v.co
        if z < 1.488:
            continue
        side = 'L' if x>0 else 'R'
        part = next((ob.vertex_groups[w.group].name[11:] for w in v.groups
                     if ob.vertex_groups[w.group].name.startswith('Wardrobe • ')), '')
        if part in ('Eyes','Brows'):
            head.remove([v.index])
            groups[('Eye' if part=='Eyes' else 'Brow')+side].add([v.index],1,'REPLACE')
            continue
        if part != 'Face':
            continue
        face.append(v.index)
        if y > -.060:
            continue
        def spot(a,b,w,h):
            return exp(-((abs(x)-a)/w)**2 - ((z-b)/h)**2)
        # Bind a soft falloff across the mouth corner and the cheek. Preserve
        # the centre of both lips and the original lid weights.
        smile = spot(.022,1.561,.013,.013)+.36*spot(.036,1.580,.016,.018)
        brow = .74*spot(.031,1.646,.026,.008)
        weight, key = (smile,'Smile') if smile>brow else (brow,'Brow')
        if weight>.012 and abs(x)>.001:
            f = min(.99,weight)*smooth(abs(x)/.012)
            base = next((w.weight for w in v.groups if w.group==head.index),0)
            if base>.02:
                head.add([v.index],base*(1-f),'REPLACE')
                groups[key+side].add([v.index],base*f,'REPLACE')
        # Strengthen the bridge in side light, recess the philtrum and
        # break the symmetry of the cheek planes by less than a millimetre.
        bridge = spot(0,1.601,.009,.020)
        v.co.y += -.0031*bridge + .0011*spot(0,1.573,.0028,.006)
        v.co.y -= (.001 if x>0 else .0016)*spot(.039,1.604,.016,.011)
        v.co.x *= 1+.026*spot(.039,1.556,.024,.032)
        c = Vector(palette[v.index].color[:3])
        shadow = .29*spot(.012,1.601,.005,.014)+.30*spot(.031,1.637,.024,.007)
        shadow += .37*spot(.009,1.582,.005,.003)+.20*spot(.002,1.553,.019,.003)
        shadow += .34*spot(.022,1.562,.005,.004)+.21*spot(.042,1.575,.015,.021)
        c *= 1-shadow+.072*bridge+.095*spot(.037,1.608,.016,.011)
        palette[v.index].color = (*c,1)
    mesh.update()
    # Short-range diffuse occlusion catches the inner ear, nostrils and lip
    # creases even under a flat skylight. Fixed hemisphere pattern, no texture.
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices],[p.vertices[:] for p in mesh.polygons])
    rays = []
    for j in range(36):
        a = 2.39996323*j
        r = ((j+.5)/36)**.5
        rays.append(Vector((r*cos(a),r*sin(a),(1-r*r)**.5)))
    for i in face:
        v = mesh.vertices[i]
        n = v.normal
        if v.co.z > 1.686 or n.length < .5:
            continue
        origin = v.co+.00025*n
        orient = Vector((0,0,1)).rotation_difference(n)
        amount = sum(1-d/.021 for ray in rays
                     if (d:=tree.ray_cast(origin,orient@ray,.021)[3]) is not None)/len(rays)
        c = Vector(palette[i].color[:3])
        palette[i].color = (*(c*(1-.57*amount)),1)


def haircut(g):
    g.use('Crown and nape', 'Head', 2, .72)
    g.sphere('2c2528',.006,-.012,1.751,.048,.048,.021,18,7)
    # A broken side part covers the roots of the front and back locks.
    for j in range(9):
        u = (j-4)/4
        arc = path([(.032,.034,1.747),(.022+.019*u,-.006,1.773-.004*u*u),
                    (-.004+.033*u,-.047,1.768-.009*u*u),
                    (-.03+.042*u,-.076,1.736+.003*sin(j))],4)
        g.sweep(['30282a','241e22','3e3332'][j%3],arc,
                [.003,.007,.009,.010,.01,.011,.010,.009,.008,.008,.006,.004,.001],6,aspect=.53)
    # Tapered locks follow the crown into the nape. Offset both banks of the part.
    for j in range(21):
        a = (j-10)*.137
        strand = []
        for i in range(8):
            t = i/7
            p = .09 + t*(1.98 - .38*abs(a) + .05*sin(5*j))
            u = a + .23*(1-t)**2 - .05*sin(2*t+j)
            strand.append((.094*sin(u)*sin(p)+.008*(1-t),
                           -.009+.125*cos(u)*sin(p), 1.628+.143*cos(p)))
        g.sweep(['29232a','362d2c','241e24','2f292b'][j%4], strand,
                [.005,.012,.015,.015,.014,.012,.008,.0006], 6, aspect=.56)
    for j in range(11):
        u = (j-5)/5
        arc = path([(.025,-.018,1.748), (.006+.032*u,-.054,1.766-.018*u*u),
                    (-.019+.058*u,-.101+.023*u*u,1.72+.008*sin(j)),
                    (-.022+.051*u,-.111+.03*u*u,1.667+.014*cos(j*2))], 3)
        g.sweep(['28232a','3b302f','282127'][j%3], arc,
                [.004,.009,.013,.013,.012,.011,.010,.008,.005,.0003], 6, aspect=.63)


def webbing(g, points, width, depth, color):
    """A padded strap with rounded edges and a normal swept along the shoulder."""
    arc = path(points, 3)
    vertices, faces, values = [], [], []
    sides = 8
    for j, p in enumerate(arc):
        axis = (arc[min(j+1,len(arc)-1)]-arc[max(0,j-1)]).normalized()
        across = (Vector((1,0,0))-axis*axis.x).normalized()
        up = axis.cross(across)
        for i in range(sides):
            a = i*pi/4
            vertices.append(p+across*(width*cos(a)/2)+up*(depth*sin(a)/2))
            values.append(.78+.22*abs(sin(a)))
            if j:
                k = (j-1)*sides
                v, w = k+i, k+(i+1)%sides
                faces.append((v,w,w+sides,v+sides))
    faces.extend([tuple(reversed(range(sides))),tuple(range(len(vertices)-sides,len(vertices)))])
    g.add(color, vertices, faces, values, True)


def pack(g):
    # Waxed canvas, padded base, bellows pocket and storm flap. The back of
    # the bag is +Y, so the pocket trim follows the crown, not a flat plane.
    g.use('Canvas', 'Pack', 0, .84)
    def wrinkles(p,a,u,v,j):
        x,y,z = p
        crease = sin(a*5+z*17)+.6*sin(a*9-z*10)
        return (x+.0014*crease*u, y+.0017*crease*v, z+.0025*sin(a*3+j)), 1+.075*crease
    g.loft(SEA,[(.985,0,.198,.105,.063,.64), (1.01,0,.2,.149,.09),
                (1.066,0,.20,.154,.095), (1.16,0,.196,.155,.094),
                (1.27,0,.187,.149,.092), (1.356,0,.177,.134,.083),
                (1.40,0,.157,.093,.066,.8)],28,.65,wrinkles)
    g.loft(INK,[(.977,0,.202,.113,.066,.5),(.985,0,.202,.14,.086),
                (1.01,0,.2,.155,.096),(1.04,0,.2,.156,.096)],28,.61)
    g.loft(TIDE,[(1.026,0,.282,.10,.029,.54),(1.041,0,.284,.126,.048),
                 (1.142,0,.282,.123,.047),(1.179,0,.279,.107,.035,.91),
                 (1.184,0,.277,.096,.03,.71)],24,.55,wrinkles)
    g.use('Top flap','Pack',0,.69)
    g.loft(TAN,[(1.236,0,.237,.126,.058,.63),(1.246,0,.236,.149,.064),
                (1.279,0,.224,.153,.077),(1.359,0,.189,.14,.091),
                (1.393,0,.167,.123,.081),(1.413,0,.156,.081,.051,.95)],
           30,.58,wrinkles)
    g.sweep(INK,path([(-.054,.151,1.39),(-.041,.151,1.446),(.039,.151,1.446),
                      (.054,.151,1.39)]),.008,7)
    g.use('Shoulder harness','Chest',0,.83)
    for s in (-1,1):
        webbing(g,[(s*x,y,z) for x,y,z in [(.094,.157,1.347),(.121,.091,1.419),
          (.116,.029,1.468),(.11,-.044,1.467),(.109,-.112,1.417),
          (.108,-.155,1.35),(.108,-.165,1.305),(.12,-.151,1.242),
          (.135,-.134,1.169)]],.058,.026,SEA)
        webbing(g,[(s*x,y,z) for x,y,z in [(.135,-.136,1.189),(.16,-.112,1.12),
          (.198,-.049,1.09),(.202,.032,1.067),(.13,.165,1.048)]],.032,.012,INK)
        g.box('132231',.136*s,-.139,1.174,.047,.027,.033,(0,-.16*s,.41*s))
        g.box('bc8653',.136*s,-.151,1.174,.034,.009,.012,(0,-.16*s,.41*s))
        g.sweep('688681',path([(.109*s,-.128,1.416),(.11*s,-.170,1.35),
                 (.11*s,-.18,1.306),(.122*s,-.166,1.24)]),.004,5)
        g.use('Side pockets','Pack',0,.81)
        g.loft(INK,[(1.024,s*.141,.21,.021,.039,.71),(1.039,s*.151,.21,.039,.058),
                   (1.151,s*.153,.21,.041,.057),(1.163,s*.153,.21,.042,.059,.71)],16,.84)
        g.loft(TIDE,[(1.144,s*.153,.21,.042,.059),(1.162,s*.153,.21,.043,.061),
                     (1.168,s*.153,.21,.041,.057,.77)],16,.84)
        webbing(g,[(s*.093,y,z) for y,z in [(.186,1.405),(.242,1.389),(.273,1.361),(.293,1.319),
                 (.301,1.275),(.301,1.245),(.294,1.217),(.293,1.188),(.300,1.174)]],.031,.014,INK)
        g.use('Clasps','Pack',0,.43)
        g.box('131e28',s*.093,.302,1.224,.042,.018,.046)
        g.box(BRASS,s*.093,.315,1.227,.031,.011,.016)
        g.box('7a4a33',s*.093,.311,1.196,.022,.008,.032)
        g.use('Shoulder harness','Chest',0,.83)
    g.use('Thermos','Pack',0,.45)
    g.lathe('bcded3',-.155,.21,[(1.113,.033),(1.229,.033),(1.238,.031),(1.243,.024)],18)
    g.lathe('ced0bc',-.155,.21,[(1.239,.026),(1.25,.026)],18)
    g.lathe(RUST,-.155,.21,[(1.246,.029),(1.271,.029),(1.275,.026)],18)
    g.use('Pocket piping','Pack',0,.72)
    def zip_line(t, extra=0):
        x = .227*(t-.5)
        y = .282 + .047*(1-(abs(x)/.123)**(2/.55))**(.55/2)
        return x, y+.003+extra, 1.132-.002*(2*t-1)**2
    g.stitch(INK,zip_line,.0065,20,7)
    g.stitch('92aba1',lambda t:zip_line(t,.006),.0017,20)
    g.box(BRASS,.074,.337,1.13,.017,.012,.017)
    g.use('Zipper pull','Pull',0,.66)
    g.sweep('e67937',[(.071,.34,1.13),(.052,.345,1.085),(.064,.345,1.081),
                       (.079,.34,1.13)],.004,6)
    g.box(HONEY,.058,.343,1.083,.017,.01,.012)
    # Woven patch: sunset over the strait and a flying egret.
    g.use('Strait patch','Pack',0,.84)
    g.tube(INK,(0,.293,1.306),(0,.305,1.306),.047,n=26)
    g.tube(CREAM,(0,.305,1.306),(0,.307,1.306),.042,n=26)
    g.tube(SEA,(0,.307,1.306),(0,.309,1.306),.037,n=26)
    g.tube(HONEY,(.013,.309,1.32),(.013,.311,1.32),.011,n=16)
    g.prism(CREAM,[(-.032,1.311),(-.021,1.315),(-.008,1.310),(.001,1.318),(.011,1.319),
              (.002,1.314),(-.008,1.303),(-.021,1.311)],.312,.002)
    for j in range(2):
        g.stitch('92d4cc',lambda u:(.052*(u-.5),.311,1.296-.009*j+.002*sin(11*u)),.0017,11)


def finishing(g):
    # A raised neck binding and double top-stitch break up the shirt's flat edge.
    g.use('Rib collar', 'Chest', 0, .85)
    g.loft('244451', [(1.45,0,-.004,.091,.089,.78),(1.459,0,-.004,.088,.086),
                       (1.471,0,-.002,.077,.076),(1.474,0,-.002,.065,.062,.82)],28)
    for s,side in [(-1,'R'),(1,'L')]:
        # Small seam loops and snap tabs follow the thigh rather than the pelvis.
        g.use('Bellows seam', 'Thigh'+side, 0, .86)
        g.sweep('776d5e',[(s*.209,-.076,.69),(s*.215,-.061,.69),
                (s*.215,.04,.69),(s*.207,.057,.69)],.0019,5)
        g.box('716854',.216*s,-.047,.675,.005,.016,.036)
        g.tube('bba27b',(.218*s,-.047,.669),(.221*s,-.047,.669),.0055,n=9)
        # Stacked gum heel and contrast tape on the running shoe.
        g.use('Heel tape','Foot'+side,0,.62)
        g.sweep('385360',[(s*.063,.029,.037),(s*.074,.061,.043),
                          (s*.105,.076,.046),(s*.136,.061,.043),(s*.147,.029,.037)],.004,6)
        g.box('b67741',s*.105,.071,.077,.021,.007,.026,(.33,0,0))
        # Flat-woven laces cross at eyelets, with ends tucked under the tongue.
        for i in range(4):
            z=.058+i*.013
            y=-.147+i*.021
            g.sweep('e7e3d7',[(s*.079,y+.02,z+.018),(s*.105,y+.009,z+.013),
                               (s*.131,y,z+.008)],.0022,5)
    g.use('Watch band','ForeL',0,.55)
    for z in [.894,.914]:
        g.loft('ac7646',[(z,.276,.004,.027,.034),(z+.002,.276,.004,.027,.034)],16)


def build():
    B.ops.wm.open_mainfile(filepath=str(ROOT/'art/Cast.blend'),load_ui=False,use_scripts=False)
    arm, body = (B.data.objects['CampusB_'+s] for s in ('Rig','Near'))
    for ob in list(B.data.objects):
        if ob not in (arm,body):
            B.data.objects.remove(ob,do_unlink=True)
    arm.location.x = 0
    dress(body)
    portrait(body)
    detail = Tailor('Arrival')
    haircut(detail)
    pack(detail)
    finishing(detail)
    # Secondary joints share the original axis convention. The shoulder
    # straps stay on the chest while the load pivots around the top seam.
    B.context.view_layer.objects.active = arm
    arm.select_set(True)
    B.ops.object.mode_set(mode='EDIT')
    bones = arm.data.edit_bones
    for name, parent, pos in FACIAL+[('Pack','Chest',(0,.153,1.354)),('Pull','Pack',(.074,.337,1.13))]:
        bone = bones.new('CampusB_'+name)
        bone.head = pos
        bone.tail = Vector(pos)+Vector((0,0,.012 if parent=='Head' else .033))
        bone.parent = bones['CampusB_'+parent]
    B.ops.object.mode_set(mode='OBJECT')
    parts = detail.build_mesh('Arrival')
    for key in sorted(set(detail.weights)):
        vg = parts.vertex_groups.new(name='CampusB_'+key)
        vg.add([i for i, joint in enumerate(detail.weights) if joint==key],1,'REPLACE')
    B.context.view_layer.update()
    B.ops.object.select_all(action='DESELECT')
    for ob in (body,parts):
        ob.select_set(True)
    B.context.view_layer.objects.active = body
    B.ops.object.join()
    body.data.update()
    arm.name = 'Arrival_Rig'
    B.data.orphans_purge(do_recursive=True)
    body.name = body.data.name = 'Arrival_Near'
    assert len(body.data.materials)==1 and body.data.uv_layers.active.name=='Finish'
    assert body.data.color_attributes.active_color.name=='Tone'
    save_outfit(body, 'Arrival')


def save_outfit(body, name):
    # Material preview uses the same vertex colour attribute as the game.
    mat = body.data.materials[0]
    tree = mat.node_tree
    tone = tree.nodes.new('ShaderNodeVertexColor')
    tone.layer_name = 'Tone'
    tone.location = (-480,230)
    tree.links.new(tone.outputs['Color'],tree.nodes['Principled BSDF'].inputs['Base Color'])
    # Keep workstation paths out of the shared source and preserve hand edits.
    B.context.scene.render.filepath = '//'
    for screen in B.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type == 'FILE_BROWSER' and space.params:
                    # A short RNA string write leaves bytes past the NUL.
                    # Wipe the previous directory before storing the relative path.
                    space.params.directory = b' ' * max(128,len(space.params.directory))
                    space.params.directory = b'//'
    target = ROOT/f'art/Char_{name}.blend'
    if target.exists():
        from shutil import copy2
        from time import time_ns
        (ROOT/'.work').mkdir(exist_ok=True)
        copy2(target, ROOT/'.work'/f'Char_{name}-{time_ns()}.blend')
    B.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
    out = ROOT/f'art/exports/{name}.glb'
    out.parent.mkdir(parents=True, exist_ok=True)
    B.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_apply=True,
        export_animations=False,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False)


if __name__ == '__main__':
    build()
