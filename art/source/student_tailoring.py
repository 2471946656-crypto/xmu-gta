"""Editable wardrobe pieces for the East Gate and running track, in metres."""
from math import sin, cos, pi, exp, tau
import bpy as B
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from cast_base import Tailor, dual, smooth, rgb
from cast_portrait import hair
from char_arrival import FACIAL, portrait


def torso_surface(body):
    # Project trims onto the actual shaped chest, not an ideal ellipse.
    mesh=body.data
    tee=body.vertex_groups['Wardrobe • Tee'].index
    keep={v.index for v in mesh.vertices if any(w.group==tee for w in v.groups)}
    surface=BVHTree.FromPolygons([v.co for v in mesh.vertices],
        [p.vertices[:] for p in mesh.polygons if p.vertices[0] in keep])
    def at(x,z,side=-1,offset=.002):
        loc=surface.ray_cast((x,side*.35,z),(0,-side,0))[0]
        if loc is None:
            loc=surface.find_nearest((x,side*.10,z))[0]
        return (loc.x,loc.y+side*offset,loc.z)
    return at


def running_kit(g, female, at):
    # Preserve Cast's ankle, knee and hip joint centres. Two rows straddle
    # the kneecap and carry the joint across the bend under compression.
    skin = 'dda584' if female else 'd59c7a'
    cuff = 'ffc459' if female else 'eaf3fd'
    for s, side in [(1,'L'),(-1,'R')]:
        x = s * (.094 if female else .105)
        q = .927 if female else 1.03
        thigh, shin = 'Thigh'+side, 'Shin'+side
        g.use('Leg', lambda x,y,z: dual(shin,thigh,smooth((z-.448)/.122)),1,.59)
        rows = [
            (.160,0,0,.031,.038,.78),(.217,0,0,.032,.040,.86),
            (.258,0,.003,.037,.044,.99),(.304,.002,.006,.046,.052,1),
            (.354,.003,.009,.054,.063,1),(.394,.003,.005,.055,.061,.99),
            (.452,.001,-.011,.047,.051,.94),(.479,0,-.016,.047,.053,.94),
            (.498,0,-.020,.051,.056,.98),(.514,0,-.021,.052,.059,1),
            (.537,-.001,-.019,.051,.058,.98),(.567,-.002,-.014,.057,.068,1),
            (.609,-.003,-.010,.065,.075,.97),(.663,-.002,-.008,.072,.084,.76),
            (.72,0,-.008,.077,.088,.68)]
        g.loft(skin,[(z,x+s*dx,y,w*q,d*q,c) for z,dx,y,w,d,c in rows],18)
        for z,color,h in [(.16,'f7f4e8',.069),(.21,'213a52',.006),(.22,cuff,.004)]:
            g.use('Sock rib', shin,0,.86)
            w = .041 if z==.16 else .042
            g.loft(color,[(z,x,-.002,w,.047,.86),(z+h,x,-.002,w+.001,.048)],16)
        g.use('Split shorts',lambda x,y,z: dual(thigh,'Pelvis',smooth((z-.81)/.113)),4,.77)
        def fold(pos,angle,u,v,j):
            X,y,z=pos
            rise=smooth((z-.785)/.124)
            seam=.026*max(0,u*s)**8*(1-smooth((z-.64)/.1))
            r=sin(6*angle+10*z)+.55*sin(10*angle-8*z)
            X=(X+.003*u*r)*(1-rise)+rise*s*max(0,s*u)*(.178 if female else .19)
            return (X,y+.002*v*r,z+seam+.003*sin(4*angle)),.92+.084*r
        start=len(g.v)
        g.loft('203653',[(.632,x,-.009,.092*q,.104,.63),(.64,x,-.009,.094*q,.106),
            (.658,x,-.01,.094*q,.106),(.733,x,-.008,.093*q,.111),
            (.797,x,-.003,.099*q,.115),(.855,x,.004,.103*q,.122,.86),
            (.913,x,.004,.097,.126,.87),(1.041,x,.004,.083,.109,.72)],22,.88,fold)
        g.use('Split piping',thigh,0,.62)
        # Trace the outside face of each real row, including the cloth folds.
        edge=[]
        for i in range(5):
            band=g.v[start+22*i:start+22*(i+1)]
            j=5 if s>0 else 16
            edge.append(.5*(Vector(band[j])+Vector(band[j+1])))
        g.sweep(cuff,edge,.005,7)
        g.use('Racing shoe', 'Foot'+side, 0,.58)
        for k in [-1,1]:
            g.sweep(cuff,[(x+k*.049,-.114,.045),(x+k*.052,-.078,.053),
                          (x+k*.049,-.03,.065),(x+k*.043,.015,.088)],.005,6)
    # Race singlet seams and a contrast yoke visible from the chase camera.
    g.use('Raglan piping','Chest',0,.68)
    for s in [-1,1]:
        for back in [-1,1]:
            g.stitch(cuff,lambda u:at(s*(.056+.107*u),1.456-.162*u**1.52,back),.0035,16,6)
    for z,w in [(1.322,.073),(1.308,.056),(1.294,.036)]:
        g.stitch(cuff,lambda u:at(w*(2*u-1),z-.022*(1-abs(2*u-1)),1),.0035,10,6)


def street_kit(g, female, light, at):
    # One light outfit has a small crossbody pouch. The other has a
    # contrast placket and knit collar. Both keep the arms free.
    g.use('Everyday trim','Chest',0,.71)
    if light and female:
        for back in [1,-1]:
            pts=[(-.113,.015,1.479),(-.10,.090*back,1.445),(-.079,.13*back,1.394),
                 (-.042,.168*back,1.334),(.004,.169*back,1.274),(.051,.158*back,1.213),
                 (.103,.14*back,1.143),(.146,.107*back,1.081),(.163,.068*back,1.044)]
            g.sweep('593b31',pts,.015,8,aspect=.55)
        g.use('Satchel','Chest',0,.65)
        g.loft('aa5934',[(.958,.122,.007,.047,.073,.68),(.97,.129,.007,.077,.098),
               (1.058,.129,.007,.082,.097),(1.10,.129,.007,.071,.094,.8)],20,.51)
        g.sweep('ffcf80',[(.181,-.086,1.07),(.21,-.056,1.066),(.214,.058,1.066),(.179,.099,1.07)],.003,6)
    elif light:
        for s in [-1,1]:
            g.patch('f6ecd5',lambda u,v:at(s*(.009+.077*u+.024*v),
                   1.385+.072*v+.036*u*(1-v),-1,.005),8,8,reverse=s<0)
        g.stitch('ead2ac',lambda u:at(0,1.286+.157*u),.009,13,8,aspect=.44)
        for z in (1.39,1.351,1.312):
            g.sphere('533b30',*at(0,z,-1,.011),.005,.003,.005,8,5)
    else:
        # The original front straps stop short of the waist. Return the
        # adjustable webbing under each arm to the bag's lower side panel.
        g.use('Load straps','Chest',5,.83)
        pack='856749' if female else '263643'
        for s in [-1,1]:
            # Bridge the strap over the shoulder as the chest twists.
            g.sweep(pack,[at(s*.103,1.397,-1,.011),at(s*.106,1.421,-1,.012),
                          (s*.111,-.064,1.454),(s*.114,-.024,1.464)],.018,8,aspect=.58)
            a=at(s*.136,1.119,-1,.012)
            width=.185 if female else .208
            g.sweep(pack,[a,(s*(width-.024),-.087,1.089),(s*width,-.046,1.069),
                     (s*width,.036,1.049),(s*(width-.021),.109,1.035),
                     (s*.115,.169,1.041)],.015,8,aspect=.52)
            g.use('Adjusters','Chest',0,.49)
            g.box('353d42',*a,.038,.015,.024,(0,0,s*.62))
            g.use('Load straps','Chest',5,.83)
        g.use('Pocket stitching','Chest',0,.71)
        # Patch and two sewn bands on the front pocket of the daypack.
        for z in (1.062,1.155):
            g.sweep('c19763',[(-.106,.287,z),(-.07,.309,z),(0,.315,z),(.07,.309,z),(.106,.287,z)],.0025,6)
        g.box('e5c081',0,.313,1.115,.062,.007,.036)
        for i in range(3):
            g.box('584339',0,.317,1.107+.007*i,.021+.009*i,.002,.003)
    if light:
        g.use('Spectacles','Head',0,.31)
        metal='90623e' if female else '252533'
        for s in [-1,1]:
            def point(a):
                return (s*(.032+.026*cos(a)),-.114+.005*cos(a),1.629+.019*sin(a)+.002*cos(a))
            g.sweep(metal,[point(tau*i/28) for i in range(28)],.00175,6,closed=True)
            g.sweep(metal,[point(.22),(s*.063,-.105,1.635),(s*.072,-.012,1.631),(s*.073,.01,1.613)],.0016,6)
        g.sweep(metal,[(-.009,-.118,1.633),(0,-.12,1.637),(.009,-.118,1.633)],.00155,6)


def tailor(arm, body, tag, female, sport, light):
    g = Tailor(tag+'Details')
    at=torso_surface(body)
    if sport:
        running_kit(g,female,at)
    else:
        street_kit(g,female,light,at)
    g.use('Ribbed binding','Chest',0,.82)
    collar=('ffc459' if female else 'eaf3fd') if sport else ('e6dfc5' if light else '2a4862')
    # Bury the underside of the knit ring in the tee. The wider cut uses
    # a deeper front so the opening follows the neckline on both bodies.
    q=.94 if female else 1.025
    g.loft(collar,[(1.443,0,0,.108,.084*q,.83),(1.446,0,0,.107,.100*q,.97),
                   (1.453,0,0,.104,.096*q),(1.464,0,0,.094,.086*q),
                   (1.471,0,-.002,.080,.079),(1.474,0,-.002,.062,.059,.76)],32)
    if sport or light:
        g.female,g.style,g.job = female, (7 if sport else 9), ('volunteer' if sport else 'staff')
        g.hair = ('281e23' if sport else '4a3028') if female else ('19191d' if sport else '302528')
        hair(g)
    # Imported portrait data is already bound to the Cast lids. Add six
    # local joints for eye focus, brow lift and the corners of the mouth.
    portrait(body,tag+'_')
    # Give the lower lip and chin their own soft weight. Expressions on
    # the corners and lids must remain independent of the speaking jaw.
    jaw=body.vertex_groups.new(name=tag+'_Jaw')
    head=body.vertex_groups[tag+'_Head']
    face=body.vertex_groups['Wardrobe • Face'].index
    for v in body.data.vertices:
        x,y,z=v.co
        if not (y<-.04 and 1.51<z<1.566 and any(w.group==face for w in v.groups)):
            continue
        base=next((w.weight for w in v.groups if w.group==head.index),0)
        w=.94*smooth((1.564-z)/.008)*smooth((z-1.51)/.024)*smooth((.055-abs(x))/.035)
        if w*base>.002:
            head.add([v.index],base*(1-w),'REPLACE')
            jaw.add([v.index],base*w,'REPLACE')
    g.bone('Jaw',(0,-.02,1.605),'Head')
    B.ops.object.select_all(action='DESELECT')
    B.context.view_layer.objects.active = arm
    arm.select_set(True)
    B.ops.object.mode_set(mode='EDIT')
    bones = arm.data.edit_bones
    for name,parent,pos in FACIAL + [(k,p,v) for k,(v,p,_) in g.bones.items()]:
        bone=bones.new(tag+'_'+name)
        bone.head=pos
        bone.tail=Vector(pos)+Vector((0,0,.014))
        bone.parent=bones[tag+'_'+parent]
    B.ops.object.mode_set(mode='OBJECT')
    parts = g.build_mesh(tag)
    parts.data.materials[0] = body.data.materials[0]
    for i,binding in enumerate(g.weights):
        for key,w in ({binding:1} if isinstance(binding,str) else binding).items():
            name=tag+'_'+key
            vg=parts.vertex_groups.get(name) or parts.vertex_groups.new(name=name)
            vg.add([i],w,'REPLACE')
    B.context.view_layer.update()
    B.ops.object.select_all(action='DESELECT')
    for obj in (body,parts):
        obj.select_set(True)
    B.context.view_layer.objects.active=body
    B.ops.object.join()
    body.data.update()
    # Cover the entire occipital curve at rest and at full head turn.
    color=body.data.color_attributes['Tone'].data
    silhouette=body.vertex_groups['Wardrobe • Silhouette'].index
    for v in body.data.vertices:
        if not any(w.group==silhouette for w in v.groups):
            continue
        x,y,z=v.co
        back=smooth((y+.017)/.084)
        v.co.x*=1.015+.042*back
        v.co.y+=back*(.010+.0017*sin(181*x+12*z))
        v.co.z+=.004*smooth((z-1.65)/.088)-.011*back*smooth((1.607-z)/.058)
        if not female:
            # Taper the cut to the nape rather than extending the crown
            # radius all the way to a horizontal edge behind the ear.
            nape=back*smooth((1.631-z)/.076)
            v.co.x*=1-.22*nape
            v.co.y-=nape*(.030+.003*cos(85*x))
            v.co.z+=nape*(.013+.0022*sin(197*x+53*y))
        c=Vector(color[v.index].color[:3])
        c*=.96+.19*sin(125*x+z*23)+.11*cos(147*y+x*54)
        color[v.index].color=(*c,1)
    assert len(body.data.materials)==1
