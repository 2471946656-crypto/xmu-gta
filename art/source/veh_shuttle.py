"""Original east-gate shuttle. Metres, nose +X, driver's left +Y, ground Z=0.

Run in factory-startup Blender. The source keeps linked wheels, hinge and
steering origins. Stationary instances are batched by the runtime after loading.
"""
from math import cos, sin, pi
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix

ART = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.render.filepath = '//'
scene.render.use_stamp_filename = scene.render.use_stamp_date = False
bpy.context.preferences.filepaths.save_version = 0


def finish(name, hex_color, rough=.44, metal=0., light=0., opacity=1.):
    m = bpy.data.materials.new('Shuttle_' + name)
    rgb = tuple((int(hex_color[i:i+2], 16) / 255) ** 2.2 for i in (0, 2, 4))
    m.diffuse_color = (*rgb, opacity)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF').inputs
    bsdf['Base Color'].default_value = m.diffuse_color
    bsdf['Metallic'].default_value = metal
    bsdf['Roughness'].default_value = rough
    if opacity < 1:
        bsdf['Alpha'].default_value = opacity
        m.surface_render_method = 'BLENDED'
    if light:
        bsdf['Emission Color'].default_value = (*rgb, 1.)
        bsdf['Emission Strength'].default_value = light
    return m


ivory = finish('Porcelain', 'f8f8ee', .28, .08)
sea = finish('Lagoon', '087c80', .28, .22)
pool = finish('Upholstery', '56c9b2', .66)
gold = finish('Saffron', 'ffb434', .36)
trim = finish('Graphite', '1d333f', .39, .18)
tire = finish('Rubber', '22282c', .78)
chrome = finish('Aluminium', 'b6cbd1', .29, .61)
glass = finish('Glass', '67b8ca', .13, .15, opacity=.26)
head = finish('Head', 'fff3ce', .18, .05, .12)
tail = finish('Tail', 'f93828', .24, .1, .12)
led = finish('LED', 'ffc652', .42, 0, 1.)


def link(name, data, parent, at=(0, 0, 0)):
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    if data is None:
        obj.empty_display_size = .09
    obj.parent = parent
    obj.location = at
    return obj


class Part:
    """Build independent manifold shells. Coordinates are local to the pivot."""
    def __init__(self):
        self.verts, self.faces, self.slots, self.indices = [], [], [], []

    def shell(self, mat, rings, loop=False):
        if mat not in self.slots:
            self.slots.append(mat)
        start = len(self.verts)
        n = len(rings[0])
        for ring in rings:
            self.verts.extend(ring)
        rows = range(start, len(self.verts), n)
        if not loop:
            self.faces.extend([list(range(i, i+n)) for i in (start, rows[-1])])
        for i, j in zip(rows, [*rows[1:], start] if loop else rows[1:]):
            for a in range(n):
                b = (a+1) % n
                self.faces.append((i+a, i+b, j+b, j+a))
        self.indices.extend([self.slots.index(mat)] * (len(self.faces)-len(self.indices)))

    def build(self, name, parent, at=(0, 0, 0)):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        for m in self.slots:
            mesh.materials.append(m)
        mesh.polygons.foreach_set('material_index', self.indices)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        assert all(e.is_manifold for e in bm.edges), name
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        for face in bm.faces:
            face.smooth = True
        for edge in bm.edges:
            edge.smooth = edge.calc_face_angle() < .73
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        return link(name, mesh, parent, at)

    def box(self, mat, xyz, size, r=0., axis=2, tilt=0., steps=2):
        """Rounded profile extruded along axis. Tilt about local Y."""
        a, b = (axis+1) % 3, (axis+2) % 3
        w, h, d = size[a]*.5, size[b]*.5, size[axis]*.5
        r = min(r, w*.99, h*.99)
        rot = Matrix.Rotation(tilt, 3, 'Y')
        def ring(depth, inset):
            result = []
            for j, (u, v) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
                for k in range(steps+1 if r else 1):
                    angle = (j + k/steps)*pi/2
                    pt = Vector()
                    pt[a] = u*(w-r) + (r-inset)*cos(angle)
                    pt[b] = v*(h-r) + (r-inset)*sin(angle)
                    pt[axis] = depth
                    result.append(Vector(xyz) + rot @ pt)
            return result
        edge = min(d*.45, r*.52, .029) if r > .025 and not far else 0
        profile = [(-d, edge), (-d+edge, 0), (d-edge, 0), (d, edge)] if edge else [(-d, 0), (d, 0)]
        self.shell(mat, [ring(z, inset) for z, inset in profile])

    def tube(self, mat, path, r=.016, sides=6, loop=False):
        pts = list(map(Vector, path))
        rings = []
        u = None
        for i, p in enumerate(pts):
            t = (pts[(i+1) % len(pts)] if loop or i+1<len(pts) else p) - (pts[i-1] if loop or i else p)
            t.normalize()
            if u is None:
                u = t.orthogonal().normalized()
            v = t.cross(u).normalized()
            u = v.cross(t)
            rings.append([p + r*(cos(j*2*pi/sides)*u + sin(j*2*pi/sides)*v) for j in range(sides)])
        self.shell(mat, rings, loop)

    def hub(self, mat, profile, sides=24, loop=False):
        self.shell(mat, [[(r*cos(i*2*pi/sides), y, r*sin(i*2*pi/sides))
                          for i in range(sides)] for y, r in profile], loop)


def wheels(root):
    rim = Part()
    if far:
        rim.hub(tire, [(-.091,.285), (.091,.285)], 12)
        rim.hub(chrome, [(-.098,.157), (.098,.157)], 12)
    else:
        rim.hub(tire, [(-.084,.151), (-.102,.224), (-.093,.265), (-.068,.285),
                       (.068,.285), (.093,.265), (.102,.224), (.084,.151)], 24, True)
        rim.hub(chrome, [(-.083,.157), (.083,.157)])
        rim.hub(chrome, [(.079,.164), (.1,.164), (.105,.15), (.105,.13), (.08,.123)], 24, True)
        rim.hub(trim, [(.082,.127), (.092,.127)])
        rim.hub(chrome, [(.091,.078), (.111,.065)], 16)
        rim.hub(sea, [(.11,.041), (.116,.035)], 12)
        for i in range(6):
            a = i*pi/3
            rim.box(chrome, (.104*cos(a),.099,.104*sin(a)), (.088,.014,.037), tilt=-a)
            rim.box(trim, (.051*cos(a),.114,.051*sin(a)), (.014,.01,.014), tilt=-a)
        for i in range(24):
            a = i*pi/12
            rim.box(tire, (.282*cos(a),0,.282*sin(a)), (.004,.156,.033), tilt=-a)
    model = None
    for x, axle in ((1.55, 'F'), (-1.55, 'R')):
        for s, side in ((1, 'L'), (-1, 'R')):
            suffix = axle + side
            off = (x, .65*s, .285)
            if far:
                parent = root
            else:
                parent = link('Steer_'+suffix, None, root, off) if x>0 else root
                parent = link('Wheel_'+suffix, None, parent, (0,0,0) if x>0 else off)
                off = (0,0,0)
            name = ('Tyre_' if not far else 'FarTyre_') + suffix
            if model is None:
                model = rim.build(name, parent, off)
                obj = model
            else:
                obj = link(name, model.data, parent, off)
            if s < 0:
                obj.rotation_euler.z = pi


def chassis(p):
    box = p.box
    # A narrow chassis between the axles leaves room for full steering lock.
    box(trim, (0,0,.325), (4.42,.92,.23))
    box(trim, (0,0,.42), (2.43,1.48,.16))
    box(ivory, (0,0,.536), (2.45,1.48,.095))
    for s in (-1, 1):
        box(ivory, (s*1.75,0,.643), (1.11,1.49,.08), .10 if not far else 0)
        box(ivory, (s*2.09,0,.555), (.43,1.5,.50), .14 if not far else 0)
        box(trim, (s*2.2,0,.315), (.40,1.51,.136), .092 if not far else 0)
        if not far:
            box(chrome, (s*2.22,0,.386), (.312,1.455,.036), .082)
            box(trim, (s*1.55,0,.285), (.084,1.32,.094))
        # Running boards, anti-slip treads and the amber step edge.
        box(trim, (0,s*.74,.296), (2.36,.252,.054), .046 if not far else 0)
        box(gold, (0,s*.863,.299), (2.27,.011,.028))
        if not far:
            for y in (.771,.802,.833):
                box(chrome, (0,s*y,.325), (2.23,.011,.007))
            for x in (-1.04,0,1.04):
                box(trim, (x,s*.676,.256), (.066,.303,.043))
            for x in (-1.55,1.55):
                # Concentric, closed wheel-arch section with a recessed dark liner.
                for m, ri, ro, yi, yo in [(trim,.304,.344,.485,.763),(ivory,.333,.376,.719,.785)]:
                    rings = []
                    for i in range(17):
                        t = -.10+i*(pi+.20)/16
                        rings.append([(x+r*cos(t), s*y, .285+r*sin(t))
                                      for r,y in ((ri,yi),(ri,yo),(ro,yo),(ro,yi))])
                    p.shell(m, rings)
        box(sea, (0,s*.739,.453), (2.40,.028,.094))

    # Two different ends: sloped nose, sculpted lower intake and rear hatch.
    box(ivory, (1.992,0,.846), (.701,1.522,.42), .15 if not far else 0)
    box(ivory, (-2.242,0,.868), (.174,1.522,.484), .125 if not far else 0)
    box(sea, (2.328,0,.739), (.053,1.34,.230), .102 if not far else 0, 0)
    for s in (-1,1):
        if not far:
            box(trim, (2.353,s*.473,.741), (.036,.303,.186), .082, 0)
        box(head, (2.373,s*.498,.743), (.023,.182,.108), .052 if not far else 0, 0)
        if not far:
            box(gold, (2.374,s*.363,.742), (.022,.052,.093), .023, 0)
            box(chrome, (2.383,s*.501,.738), (.012,.187,.012))
            box(gold, (2.302,s*.61,.503), (.017,.139,.037), .017, 0)
    if not far:
        box(trim, (2.309,0,.502), (.037,.924,.14), .068, 0)
        for z in (.473,.51,.547):
            box(chrome, (2.33,0,z), (.011,.84,.011))
        box(ivory, (2.36,0,.74), (.023,.342,.105), .025, 0)
        # Tiny original sun and wing mark.
        p.tube(gold, [(2.371,0,.75),(2.38,0,.75)], .029, 12)
        for s in (-1,1):
            p.tube(sea, [(2.378,s*.007,.702),(2.378,s*.069,.745),(2.378,s*.14,.755)],.009)

    # Rear service hatch, paired vertical tail stacks and a recessed fleet tag.
    box(sea, (-2.33,0,.775), (.043,1.301,.091), .035 if not far else 0, 0)
    for side in (1,-1):
        y = .576*side
        box(trim, (-2.338,y,.712), (.058,.181,.413), .064 if not far else 0, 0)
        box(tail, (-2.37,y,.817), (.03,.136,.14), .041 if not far else 0, 0)
        if not far:
            box(gold, (-2.371,y,.681), (.028,.135,.072), .024, 0)
            box(ivory, (-2.37,y,.586), (.026,.135,.069), .025, 0)
            box(tail, (-2.401,side*.489,.315), (.014,.193,.035), .017, 0)
            for z in (.782,.815,.85):
                box(tail, (-2.388,y,z), (.011,.101,.009))
    if not far:
        box(trim, (-2.337,0,.567), (.042,.493,.167), .047, 0)
        box(sea, (-2.36,0,.567), (.013,.426,.124), .012, 0)
        # XA 01. Read from behind, positive Y starts at the left.
        for line in [
            [(.153,.607),(.099,.527)],[(.153,.527),(.099,.607)],
            [(.08,.527),(.052,.607),(.022,.527)],[(.073,.558),(.031,.558)],
            [(-.029,.527),(-.029,.607),(-.081,.607),(-.081,.527),(-.029,.527)],
            [(-.113,.584),(-.139,.607),(-.139,.527)]]:
            p.tube(ivory,[(-2.37,y,z) for y,z in line],.007)
        for y in (-.412,.412):
            box(chrome, (-2.331,y,.883), (.021,.064,.042))
            box(trim, (-2.331,y,.526), (.015,.088,.049), .012, 0)
        box(trim, (-2.33,0,.988), (.021,.236,.046), .022, 0)
        for z in (.453,.496,.539):
            for s in (-1,1):
                box(trim, (-2.079,s*.75,z), (.212,.013,.013))


def canopy(p):
    box = p.box
    box(trim, (-.085,0,2.094), (4.35,1.566,.101), .173 if not far else 0)
    box(sea, (-.085,0,2.149), (4.465,1.65,.08), .224 if not far else 0)
    box(ivory, (-.085,0,2.201), (4.454,1.639,.086), .232 if not far else 0)
    if not far:
        for y in (-.49,-.245,0,.245,.49):
            box(ivory, (-.085,y,2.246), (3.86,.043,.014), .021)
    box(glass, (2.061,0,1.523), (.016,1.424,.997), 0, 0, -.224)
    for s in (-1,1):
        box(trim, (2.059,s*.704,1.524), (.077,.062,1.096), 0, 0, -.224)
        for x in (.67,-.30,-1.27,-2.176):
            box(ivory, (x,s*.717,1.324), (.044,.048,1.505))
            if not far:
                box(sea, (x,s*.717,.879), (.056,.06,.758))
                p.tube(chrome, [(x,s*.718,1.82),(x,s*.705,1.999),(x,s*.55,2.062)],.02)
        if not far:
            box(gold, (-.1,s*.826,2.148), (3.96,.007,.013))
            for x in (-2.,-.13,1.81):
                box(gold, (x,s*.786,2.096), (.096,.012,.039), .016, 1)
            p.tube(trim, [(2.11,s*.699,1.321),(2.079,s*.902,1.293),(1.98,s*.925,1.344)],.023)
            box(trim, (1.963,.913*s,1.392), (.082,.132,.219), .042, 0)
            box(chrome, (1.92,.913*s,1.392), (.013,.113,.199), .033, 0)
            box(gold, (2.006,.913*s,1.36), (.012,.099,.012))
            # Cabin handrail with three individual hanging grips.
            p.tube(chrome, [(-2.13,.54*s,2.064),(-2.04,.54*s,1.955),(.585,.54*s,1.955),(.68,.54*s,2.064)],.018)
            for x in (.285,-.685,-1.655):
                p.tube(gold, [(x,.54*s,1.963),(x-.085,.54*s,1.787),(x+.085,.54*s,1.787)],.014,6,True)
    for s in (-1,1):
        box(ivory, (1.642,.715*s,1.007), (.048,.06,.328))
        if not far:
            p.tube(chrome, [(1.637,.72*s,1.15),(1.867,.72*s,1.15),(2.126,.71*s,1.185)], .02)
    box(trim, (2.17,0,1.053), (.064,1.44,.049))
    if not far:
        p.tube(trim, [(2.20,-.43,1.079),(2.17,.019,1.202),(2.128,.222,1.34)],.012)
        p.tube(tire, [(2.179,-.055,1.17),(2.082,.526,1.568)],.014)
        for x in (-1.53,-.525,.49,1.497):
            box(ivory, (x,0,2.039), (.221,.367,.018), .063)
            box(head, (x,0,2.024), (.157,.299,.013), .048)
        box(tail, (-2.266,0,2.086), (.021,.414,.039), .015, 0)


def saloon(p, root):
    box = p.box
    for i, x in enumerate((1.016,.046,-.924,-1.894)):
        box(ivory, (x+.032,0,.727), (.421,1.36,.296))
        if far:
            box(pool, (x+.036,0,.903), (.432,1.369,.094))
            box(pool, (x-.185,0,1.171), (.095,1.36,.522), tilt=-.11)
            continue
        # A split front row, three seat shells per passenger row.
        count = 2 if i == 0 else 3
        width = 1.33 / count
        for j in range(count):
            y = (j - (count-1)*.5)*width
            box(ivory, (x+.048,y,.85), (.473,width-.005,.069), .064)
            box(pool, (x+.066,y,.907), (.425,width-.022,.084), .069)
            box(ivory, (x-.198,y,1.163), (.082,width-.011,.565), .064, 0, -.115)
            box(pool, (x-.158,y,1.158), (.059,width-.048,.443), .062, 0, -.115)
            box(sea, (x-.24,y,1.168), (.018,width-.047,.355), .047, 0, -.115)
            # The opening above each backrest is a real grab handle.
            w = width*.269
            p.tube(ivory, [(x-.227,y+d,z) for d,z in
                           ((-w,1.42),(-w,1.508),(-w+.031,1.54),(w-.031,1.54),(w,1.508),(w,1.42))],.019)
        for s in (-1,1):
            p.tube(trim, [(x-.09,s*.666,.884),(x-.09,s*.666,1.082),
                          (x+.175,s*.666,1.082),(x+.175,s*.666,.884)],.018)
            box(sea, (x+.043,s*.666,1.092), (.268,.055,.045), .022)
        box(trim, (x+.071,0,.73), (.293,1.371,.042))

    for i, a in enumerate((.67,-.30,-1.27,-2.176)):
        gap = (.97 if i<3 else .906)
        mid = a + gap/2
        # Fixed rail on the left, mechanically separate half doors on the right.
        box(ivory, (mid,.72,.846), (gap-.036,.043,.337), .046 if not far else 0, 1)
        box(sea, (mid,.743,.78), (gap-.038,.011,.086))
        if not far:
            p.tube(chrome, [(a,.72,1.15),(a+gap,.72,1.15)],.02)
            box(gold, (mid,.745,.843), (gap-.04,.01,.018))
        door = p if far else Part()
        cx = mid if far else gap/2
        cy = -.731 if far else 0
        cz = .852 if far else 0
        door.box(ivory, (cx,cy,cz), (gap-.064,.058,.353), .058 if not far else 0, 1)
        door.box(sea, (cx,cy-.031,cz-.072), (gap-.067,.009,.091))
        if not far:
            door.box(gold, (cx,cy-.031,.001), (gap-.065,.011,.018))
            door.box(trim, (gap-.149,-.038,.097), (.133,.022,.039), .018, 1)
            door.tube(chrome, [(.065,0,.143),(.065,0,.269),(.097,0,.305),
                               (gap-.097,0,.305),(gap-.065,0,.269),(gap-.065,0,.143)],.018)
            for z in (-.105,.107):
                door.box(chrome, (.04,-.031,z), (.099,.018,.047), .011, 1)
                door.tube(trim, [(0,-.043,z-.033),(0,-.043,z+.033)],.012)
            pivot = link('Hinge_'+str(i+1), None, root, (a,-.774,.852))
            door.build('HalfDoor_'+str(i+1), pivot, (0,.043,0))
    if not far:
        for x in (.457,-.51):
            box(trim, (x,0,.594), (.413,1.394,.019), .025)
            for n in range(5):
                box(chrome, (x-.16+n*.08,0,.605), (.009,1.35,.005))


def driver(p):
    p.box(trim, (1.828,0,1.034), (.48,1.394,.134), .113)
    p.box(sea, (1.621,0,1.036), (.079,1.281,.067), .029)
    p.box(trim, (1.728,.333,1.152), (.218,.427,.143), .068, 0)
    for y in (.242,.416):
        p.tube(chrome, [(1.63,y,1.157),(1.603,y,1.157)], .058, 16)
        p.tube(trim, [(1.608,y,1.157),(1.598,y,1.157)], .05, 16)
        p.tube(gold, [(1.591,y,1.157),(1.591,y-.026,1.187)], .005)
    p.box(trim, (1.612,-.073,1.146), (.03,.226,.121), .016, 0)
    p.box(sea, (1.593,-.073,1.146), (.016,.189,.088))
    for i in range(5):
        p.box(pool, (1.584,-.143+i*.035,1.151), (.007,.021,.041))
    p.tube(trim, [(1.659,.333,.795),(1.423,.333,1.199)], .037, 10)
    wheel = [(1.423+.14*cos(t*pi/10),.333+.169*sin(t*pi/10),1.199+.09*cos(t*pi/10))
             for t in range(20)]
    p.tube(trim, wheel, .018, 8, True)
    for i in (5,10,15):
        p.tube(chrome, [(1.423,.333,1.199),wheel[i]], .017)
    p.tube(sea, [(1.438,.333,1.18),(1.404,.333,1.235)], .046, 12)
    for y in (.219,.427):
        p.box(tire, (1.583,y,.72), (.044,.088,.129), .017, 0, .403)
    p.box(trim, (1.936,0,1.815), (.05,.303,.093), .026, 0)
    p.box(chrome, (1.906,0,1.818), (.016,.271,.074), .02, 0)
    p.tube(trim, [(1.944,0,1.81),(1.982,0,1.921)], .015)


# Original line lettering in 12-unit cells. No system font or image dependency.
EAST_GATE = (
    # 翔
    [[(0,0),(1,2)],[(4,0),(3,2)],[(0,2),(5,2)],[(0,5),(5,5)],[(0,8),(5,8)],[(2.5,2),(2.5,9),(1,12)],
     [(5.5,1),(8,1),(8,11),(7,11)],[(9,1),(11.7,1),(11.7,11),(10.6,11)],
     [(5.7,3),(6.6,5)],[(5.5,9),(7,7)],[(9.2,3),(10.2,5)],[(9,9),(10.5,7)]],
    # 安
    [[(5.6,0),(6.5,1.3)],[(.5,4),(.5,2.4),(11.5,2.4),(11.1,4)],[(0,5.6),(12,5.6)],
     [(5.2,3.7),(2.6,8),(7,9.3),(11,11.6)],[(9,5.7),(7.6,8.4),(5,10.3),(.5,11.6)]],
    # 东
    [[(0,2),(12,2)],[(5.3,0),(1.5,6),(10.8,6)],[(6.5,3.8),(6.5,11.5),(4.6,11.5)],
     [(3.6,7.8),(.5,10.5)],[(9,7.8),(11.8,10.3)]],
    # 门
    [[(1,0),(2.6,1.9)],[(1,3.4),(1,11.8)],[(4,1.3),(11,1.3),(11,11.5),(9.4,11.5)]],
)


def display(p):
    for f, x in ((1,1.99),(-1,-2.21)):
        p.box(trim, (x,0,1.972), (.111,1.326,.223), .055 if not far else 0, 0)
        if far:
            p.box(led, (x+f*.059,0,1.962), (.009,.678,.045))
            continue
        for i, glyph in enumerate(EAST_GATE):
            for stroke in glyph:
                for (y,z), (u,v) in zip(stroke, stroke[1:]):
                    mid = ((i-1.5)*.201+((u+y)/2-6)*.012)*f
                    height = 1.972+(6-(v+z)/2)*.012
                    p.tube(led, [(x+f*.062,mid+f*t*(u-y)*.006,height-t*(v-z)*.006) for t in (-1,1)],.007,6)
        for s in (-1,1):
            for z in (1.944,1.988):
                p.box(sea, (x+f*.059,s*.516,z), (.01,.157,.018))


for far in (False, True):
    root = link('Shuttle_Far' if far else 'Shuttle_Near', None, None)
    p = Part()
    chassis(p)
    canopy(p)
    saloon(p, root)
    display(p)
    if not far:
        driver(p)
    p.build('DistantBody' if far else 'Coachwork', root)
    wheels(root)
    if far:
        for obj in [root, *root.children_recursive]:
            obj.hide_set(True)
            obj.hide_render = True

# File-browser state in the default workspace can retain local paths.
for screen in bpy.data.screens:
    for area in screen.areas:
        for space in area.spaces:
            if space.type == 'FILE_BROWSER' and space.params:
                space.params.directory = b'//'

dest = ART/'Veh_Shuttle.blend'
if dest.exists():
    raise FileExistsError('Keep the existing master. Move it to a backup before rebuilding.')
bpy.ops.wm.save_as_mainfile(filepath=str(dest), compress=True)
# Reopen the master so export reflects what the next artist will actually see.
bpy.ops.wm.open_mainfile(filepath=str(dest))
for obj in bpy.context.scene.objects:
    obj.hide_set(False)
    obj.hide_render = False
    assert tuple(obj.scale) == (1,1,1)
for group in ('Shuttle_Near', 'Shuttle_Far'):
    node = bpy.data.objects[group]
    objects = [o for o in node.children_recursive if o.type == 'MESH']
    assert abs(min((o.matrix_world @ v.co).z for o in objects for v in o.data.vertices)) < 1e-6
    print(group, sum(sum(len(f.vertices)-2 for f in o.data.polygons) for o in objects))
(ART/'exports').mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(ART/'exports/Veh_Shuttle.glb'), export_format='GLB',
                          export_yup=True, export_cameras=False, export_lights=False)
