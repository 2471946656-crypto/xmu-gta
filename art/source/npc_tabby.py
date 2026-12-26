"""Original Xiang'an tabby. Metres, Z up, facing -Y (+Z in the game).

From the repository root:
tools/slot blender -b -t 3 --disable-autoexec --python-exit-code 1 -P art/source/npc_tabby.py
npm run pack -- npc-tabby
The empty pivots are animated by src/scene/npc.ts. Only the rain awning moves
relative to its frame. The cat's feet stay fixed relative to the pavement.
"""
import os
import sys
from math import sin, cos, pi

sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
from fabricate import B, Batch, ROOT, clean, export, material, parent, rgb, save, shell

FUR = 'Tabby'
GROUP = 'Xiang’an · Welcome desk'
OCHRE, GOLD, RUSSET = map(rgb, ('e77b32', 'ffab4a', 'aa431e'))
CREAM, PINK, INK = map(rgb, ('fff1cc', 'f08b83', '3a2123'))


def oval(b, colour, x, y, z, rx, ry, rz, n=12, k=6):
    b.sphere(FUR, x, y, z, rx, ry, rz, n=n, k=k, color=colour)


def part(b, name, pivot=None):
    ob = b.finish(name, GROUP, parent=pivot, uv=False)
    for face in ob.data.polygons:
        face.use_smooth = False
    return ob


def coat():
    b = Batch()
    # A single variable section from breast to haunches. The darker bands taper
    # down the flanks. Vertex colours keep all fur on one material.
    sections = [
        (-.157,.118,.032,.036),(-.125,.112,.086,.086),(-.078,.102,.103,.099),
        (-.013,.097,.111,.094),(.057,.105,.117,.103),(.143,.111,.12,.108),
        (.19,.106,.103,.096),(.225,.096,.062,.062),(.236,.095,.024,.032)]
    n = 18
    points = []
    for y,z,w,h in sections:
        for i in range(n):
            ang = 2*pi*i/n
            points.append((w*sin(ang),y,z+h*cos(ang)))
    for j in range(len(sections)-1):
        for i,quad in enumerate(shell(n)):
            colour = CREAM if j < 2 and 4 <= i < 14 else OCHRE if 3 <= i < 15 else GOLD
            b.add(FUR, [points[q+j*n] for q in quad], [(0,1,2,3)], colour)
    for start,order in [(0,-1),(-n,1)]:
        edge = points[:n] if not start else points[-n:]
        b.add(FUR, edge, [tuple(range(n))[::order]], OCHRE)
    for j in (2,3,4,5):
        for i in (*range(4), *range(n-4,n)):
            patch = []
            for k,side in ((i,-1),(i+1,-1),(i+1,1),(i,1)):
                t = min(k,n-k)/4
                v = points[j*n+k%n]
                d = points[(j+1)*n+k%n]
                f = .23+.32*t+.163*(1-t)*side
                x,y,z = [a+(c-a)*f for a,c in zip(v,d)]
                patch.append((1.013*x,y,z+.0013))
            b.panel(FUR,patch,color=RUSSET)
    for s in (-1,1):
        oval(b,OCHRE,s*.087,.131,.08,.06,.093,.076)
        oval(b,CREAM,s*.106,.046,.026,.037,.054,.026)
        oval(b,GOLD,s*.06,-.124,.043,.043,.088,.041)
        oval(b,CREAM,s*.06,-.192,.029,.04,.05,.029)
        for i in (-1,0,1):
            oval(b,CREAM,s*.06+.021*i,-.224,.019,.014,.022,.019,8,4)
        for y in (-.119,-.149):
            b.bar(FUR,(s*.098,y,.057),(s*.064,y-.008,.084),.011,.006,RUSSET)
    oval(b,CREAM,0,-.128,.093,.067,.038,.071)
    part(b,'TabbyCoat')


def ears(b, s):
    # Solid folded ears with an inset pinna and lighter fur along the rim.
    def at(points):
        return [(s*x,y,z) for x,y,z in points][::s]
    rim = at([(.026,-.018,.067),(.089,-.014,.046),(.1,.005,.124),(.092,.003,.129)])
    inner = at([(.044,-.018,.074),(.084,-.015,.062),(.094,.002,.113),(.089,.001,.116)])
    back = at([(.032,.029,.048),(.09,.033,.043),(.1,.017,.123),(.09,.016,.124)])
    b.add(FUR,rim+back,[q[::-1] for q in shell(4)]+[(7,6,5,4)],OCHRE)
    b.add(FUR,rim+inner,shell(4),GOLD)
    b.panel(FUR,inner,color=PINK)


def face():
    neck = parent('TabbyNeck',GROUP,(0,-.158,.143))
    b = Batch()
    # A broad face with upper cheekbones, a cream chin, and an M-shaped blaze.
    rings = [(-.078,.044,.045),(-.054,.089,.069),(-.025,.112,.087),
             (.006,.116,.092),(.04,.103,.087),(.067,.084,.074),
             (.084,.054,.056),(.093,.021,.026)]
    n = 20
    for j,((z,w,d),(Z,W,D)) in enumerate(zip(rings,rings[1:])):
        def ring(i,h,a,r):
            return (a*sin(2*pi*i/n),-r*cos(2*pi*i/n),h)
        for i in range(n):
            v = [ring(i,z,w,d),ring(i+1,z,w,d),ring(i+1,Z,W,D),ring(i,Z,W,D)]
            c = CREAM if j == 0 or (j==1 and min(i,n-i-1)<4) else GOLD if j>=3 else OCHRE
            if j>=4 and i in (1,18,8,11): c = RUSSET
            b.panel(FUR,v,color=c)
    for (z,w,d),sign in ((rings[0],-1),(rings[-1],1)):
        b.panel(FUR,[ring(i,z,w,d) for i in range(n)][::sign],color=GOLD if sign>0 else CREAM)
    for s in (-1,1):
        ears(b,s)
        b.sweep(FUR,[(s*.026,-.058,.081),(s*.021,-.075,.062),
                     (s*.014,-.083,.049),(0,-.086,.041)], [.005,.007,.006,.002],n=5,color=RUSSET)
        for j in range(2):
            b.sweep(FUR,[(s*.114,-.018,.016-j*.019),(s*.105,-.04,.012-j*.018),
                         (s*.084,-.063,.001-j*.014)],[.005,.007,.001],n=5,color=RUSSET)
        oval(b,CREAM,s*.021,-.086,-.029,.032,.025,.024)
        for i in range(3):
            x = s*(.034+i*.005)
            z = -.024-i*.006
            b.sweep(FUR,[(x,-.102,z),(s*.088,-.101,z+.01-i*.009),
                         (s*(.154-i*.007),-.085,z+.017-i*.02)],[.0015,.0011,.00025],n=5,color=CREAM)
        b.sweep(FUR,[(0,-.112,-.021),(0,-.111,-.032),(s*.01,-.11,-.038),
                     (s*.019,-.11,-.036)],[.0018,.002,.0018,.0007],n=6,color=INK)
        b.sweep(FUR,[(s*.026,-.09,.006),(s*.047,-.086,.011),(s*.069,-.074,.01)],
                [.0015,.003,.002],n=6,color=INK)
    b.prism(FUR,[(-.012,-.015),(-.009,-.012),(.009,-.012),(.012,-.015),(0,-.025)],-.112,.011,PINK)
    part(b,'TabbyFace',neck)
    lids = parent('TabbyBlink',GROUP,(0,0,.008))
    lids.parent = neck
    b = Batch()
    for s in (-1,1):
        x = s*.046
        oval(b,INK,x,-.083,0,.022,.012,.025)
        oval(b,rgb('9ebe57'),x,-.088,0,.019,.011,.021)
        oval(b,rgb('201925'),x,-.094,.002,.013,.007,.019)
        oval(b,rgb('fffefa'),x-.006,-.1,.01,.005,.003,.005,8,4)
        oval(b,CREAM,x+.006,-.1,-.005,.002,.002,.002,8,4)
    part(b,'TabbyEyes',lids)


def tail():
    pivot = parent('TabbyWag',GROUP,(.032,.165,.072))
    b = Batch()
    arc = [(0,0,0),(.034,.049,-.005),(.078,.062,-.019),(.119,.045,-.026),
           (.149,.009,-.031),(.16,-.032,-.031),(.161,-.074,-.032),
           (.152,-.116,-.03),(.143,-.154,-.024),(.146,-.188,-.013),
           (.151,-.204,-.006),(.155,-.214,0)]
    # Derive each cross section once so the rings coincide across colour changes.
    radii = [.032,.031,.03,.03,.029,.028,.028,.027,.027,.025,.021,.009]
    path = Batch()
    path.sweep(FUR,arc,radii,n=10)
    for band in range(len(arc)-1):
        colour = CREAM if band>=9 else RUSSET if band%2 else GOLD
        b.add(FUR,path.v[band*10:band*10+20],shell(10),colour)
    b.add(FUR,path.v[-10:],[tuple(range(10))],CREAM)
    part(b,'TabbyTail',pivot)


def shelter():
    wood,slate,canvas = map(rgb,('bc754a','354253','ce2939'))
    b = Batch()
    for s in (-1,1):
        for y in (.062,.282):
            b.box(FUR,s*.274,y,.211,.026,.026,.422,color=wood)
        b.box(FUR,s*.274,.172,.405,.032,.28,.033,color=slate)
        b.box(FUR,s*.274,.172,.046,.017,.213,.034,color=wood)
        b.box(FUR,s*.274,.172,.338,.017,.213,.054,color=wood)
        b.box(FUR,s*.256,.165,.394,.012,.343,.049,color=slate)
        b.box(FUR,s*.247,.165,.391,.01,.343,.009,color=slate)
        b.bar(FUR,(s*.274,.065,.293),(s*.274,.17,.394),.021,.026,wood)
    for h in (.033,.325):
        b.box(FUR,0,.284,h,.55,.017,.042,color=wood)
    b.box(FUR,0,.175,.434,.641,.343,.024,color=canvas)
    for s in (-1,1):
        b.box(FUR,s*.302,.175,.447,.013,.344,.004,color=CREAM)
    b.box(FUR,0,.337,.418,.648,.018,.05,color=slate)
    part(b,'TabbyShelter')
    b = Batch()
    b.box(FUR,0,0,.403,.599,.316,.015,color=canvas)
    for s in (-1,1):
        b.box(FUR,s*.279,0,.412,.012,.316,.004,color=CREAM)
    b.box(FUR,0,-.156,.385,.606,.012,.046,color=canvas)
    b.box(FUR,0,-.163,.369,.605,.003,.007,color=CREAM)
    for i in (-1,0,1):
        oval(b,CREAM,i*.019,-.164,.386,.005,.002,.005,8,4)
    part(b,'TabbyAwning',parent('TabbySlide',GROUP,(0,.125,0)))


def build():
    clean()
    mat = material(FUR,'ffffff',.8)
    tree = mat.node_tree
    tone = tree.nodes.new('ShaderNodeVertexColor')
    tone.layer_name = 'Tone'
    tree.links.new(tone.outputs['Color'],tree.nodes.get('Principled BSDF').inputs['Base Color'])
    coat()
    face()
    tail()
    shelter()
    # The glTF exporter reads the active colour attribute directly.
    (ROOT/'art'/'exports').mkdir(exist_ok=True)
    save('NPC_Tabby')
    export('NPC_Tabby')


if __name__ == '__main__':
    build()
