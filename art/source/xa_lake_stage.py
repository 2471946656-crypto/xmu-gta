"""Junhai Haoyun Student Square, Xiang'an. Metres. +X north, +Y west.

The drawing frame looks towards the audience (+u) with +v to its west.
Build one petal and link it around the three shared springing points.
"""
import json
from math import cos, sin, pi, sqrt, tau
from pathlib import Path
import sys

import bpy as B
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fabricate as f

plan = json.loads((f.ROOT / 'src/scene/lakeStage.json').read_text())
north, east = plan['center']
stage, seats = plan['stage'], plan['seats']
deck = stage['count'] * stage['rise']
hall = plan['backstage']
support = plan['columns']
PETAL = '01 · Bougainvillea'
HOUSE = '02 · Backstage'
SITE = '03 · Student square'
DISTANT = '04 · Distant ribs'
materials = {
    'Petal': ('d53523', .38, .24), 'Rib': ('a92b20', .42, .34),
    'Fabric': ('efe0d1', .73), 'Steel': ('c0b8b2', .35, .57),
    'Louvers': ('454957', .39, .4), 'BackGlass': ('345368', .2, .52),
    'Cabinet': ('202332', .55), 'Screen': ('172c40', .54),
    'Bamboo': ('b37954', .63), 'CampusPearl': ('c4c1bd', .77),
    'Edge': ('656873', .48, .18), 'Wash': 'ffe6bd', 'Marker': 'd5f3ff'
}


def mount(batch, name, collection, copies=1, phase=0):
    original = batch.finish(name, collection)
    for i in range(copies):
        ob = original
        if i:
            ob = original.copy()
            f.coll(collection).objects.link(ob)
        ob.location = north, -east, plan['grade']
        ob.rotation_euler.z = plan['angle'] + tau * (i+phase) / copies
        if collection == DISTANT:
            ob.hide_set(True)
            ob.hide_render = True


def samples(lo, hi, n):
    return [lo + (hi - lo)*i/n for i in range(n + 1)]


def skin(b, material, grid, reverse=False):
    """Continuous normals across a rectangular grid, e.g. a membrane strip."""
    n = len(grid[0])
    faces = []
    for row in range(len(grid)-1):
        for col in range(n-1):
            k = row*n + col
            face = (k, k+1, k+n+1, k+n)
            faces.append(face[::-1] if reverse else face)
    b.add(material, [p for row in grid for p in row], faces, smooth=True)


# An arch at each depth s. The rim projects beyond the chord. At the
# inner edge the three petals leave a shallow triangular skylight.
def arch(t, s, lift=0):
    r = support['radius']
    c = cos(t)
    u = r/2 + 10.45 * (1-s) * max(0, c)**1.85 - 3.72*s*c*c
    h = 9.0 + 10.4*s - 7.45*s*s
    return Vector((u, r*sin(t)*sqrt(3)/2, deck+.34 + h*c + lift))


def crown(t, a, lift=0):
    # An elliptical meridian, tangent to the horizontal at the apex.
    # A straight fan from the foot to the apex would cut through the hall.
    x, y, z = arch(t, 1)
    h = sqrt((12.09*cos(a))**2 + ((z-deck-.34)*sin(a))**2)
    return Vector((x*sin(a), y*sin(a), deck+.34+h+lift))


def canopy():
    shell, ribs, slats, fittings = (f.Batch() for _ in range(4))
    half = pi/2
    angles = samples(-half, half, 36)
    # Both faces have thickness. Leave the outer comb open to the sky.
    for offset in [-.104, -.041]:
        skin(shell, 'Fabric', [[arch(t, s, offset) for t in angles[2:-2]]
                               for s in samples(.21, 1, 8)], offset < -.05)
    sections = samples(0, half, 12)
    for dz in [-.104, -.041]:
        skin(shell, 'Fabric', [[crown(t,a,dz) for t in angles]
                               for a in sections[1:]], dz > -.05)
        for t0, t1 in zip(angles, angles[1:]):
            tri = [crown(t0,sections[1],dz),crown(t1,sections[1],dz),crown(0,0,dz)]
            shell.panel('Fabric', tri if dz > -.05 else tri[::-1], smooth=True)
    for t in angles[::6]:
        if t < half:
            ribs.sweep('Rib', [crown(t,a,-.147) for a in sections], .07, 6)
    for i in range(6):
        s = i/5
        ribs.sweep('Rib', [arch(t, s, -.14) for t in angles], .145 if i in (0,5) else .094)
    for t in angles[2:-2:2]:
        ribs.sweep('Rib', [arch(t, s, .075) for s in samples(0, 1, 9)], .061, 6)
    for i in range(31):
        s = i/30
        slats.sweep('Petal', [arch(t, s, .195) for t in angles[2:-2]],
                    [.025+.092*cos(t) for t in angles[2:-2]], 4, aspect=.76)
    # Cantilevered lighting bars run under the lining.
    for i in (0, 2, 4):
        for t in angles[9:-9:3]:
            p = arch(t, i/5, -.39)
            fittings.box('Cabinet', *p, .42, .29, .32)
            fittings.tube('Wash', p-Vector((0,0,.17)), p-Vector((0,0,.19)), .118, n=8)
    foot = support['foot']
    x, y = support['radius']/2, support['radius']*sqrt(3)/2
    ribs.lathe('Steel', x, y, [(deck,foot),(deck+.15,foot),(deck+.27,.46),(deck+.62,.31)], 16)
    for i in range(6):
        a = tau*i/6
        ribs.tube('Louvers', (x+.6*cos(a),y+.6*sin(a),deck+.14),
                  (x+.6*cos(a),y+.6*sin(a),deck+.208), .048, n=6)
    mount(shell, 'Membrane', PETAL, 3)
    mount(ribs, 'Truss', PETAL, 3)
    mount(slats, 'Comb', PETAL, 3)
    mount(fittings, 'Spots', PETAL, 3)


def distant_ribs():
    # Across the lake the individual rods are subpixel. Pair them into
    # wider louvres on the same arches and keep the common lining.
    b = f.Batch()
    angles = samples(-pi/2, pi/2, 20)
    for i in range(16):
        s = i/15
        strip = [[arch(t, u, .215) for t in angles[1:-1]]
                 for u in [max(0,s-.020), min(1,s+.020)]]
        skin(b, 'Petal', strip)
        skin(b, 'Petal', strip, True)
    for s in [0,.6,1]:
        b.sweep('Rib',[arch(t,s,-.1) for t in angles],.15,5)
    x, y = support['radius']/2, support['radius']*sqrt(3)/2
    b.lathe('Steel', x,y, [(deck, support['foot']), (deck+.6,.32)], 8)
    mount(b, 'Distant', DISTANT, 3)


def backstage():
    glass, trim, rig = f.Batch(), f.Batch(), f.Batch()
    front, r, h = hall['front'], hall['radius'], hall['height']
    # A glazed half dome on the lake side with a vertical proscenium.
    spring = 2.55
    def rear(a, z, offset=0):
        radius = r*sqrt(max(0, 1 - (max(0, z-spring)/(h-spring))**2)) + offset
        return front - radius*cos(a), -radius*sin(a), deck+z

    angles = samples(-pi/2, pi/2, 40)
    levels = [0, spring] + [spring+(h-spring)*sin(a) for a in samples(0, pi/2, 12)[1:-1]]
    skin(glass, 'BackGlass', [[rear(a, z) for a in angles] for z in levels])
    top = (front,0,deck+h)
    for a, b in zip(angles, angles[1:]):
        glass.panel('BackGlass', [rear(a, levels[-1]), rear(b, levels[-1]), top])
    for i, a in enumerate(angles):
        if i%4 == 0:
            path = [rear(a,z,.146) for z in levels] + [top]
            trim.sweep('Steel', path, .12, 8)
        else:
            trim.sweep('Louvers', [rear(a,z,.042) for z in levels[:7]], .048, 6)
    # Pairs of pull handles on the centre doors of the control room.
    for side in [-1,1]:
        for a in [.31, .94]:
            lower, upper = rear(side*a,.81,.192), rear(side*a,1.52,.192)
            trim.tube('Steel', lower,upper,.031,n=8)
            for z in (.84,1.49):
                trim.tube('Steel', rear(side*a,z,.021),rear(side*a,z,.192),.034,n=8)
    for z in [0.17,2.46,2.72,3,3.28,3.56,3.84,4.12,4.4,4.68,4.96,5.24,6.96]:
        trim.sweep('Louvers', [rear(a,z,.077) for a in angles], .077, 6)
    # The stage-facing side is closed. A separate, UV-mapped LED surface
    # carries the idle graphic drawn by the game.
    outline = [rear(a,0) for a in (pi/2, -pi/2)]
    outline += [rear(-pi/2,z) for z in levels[1:]] + [top]
    outline += [rear(pi/2,z) for z in reversed(levels[1:])]
    trim.panel('Cabinet', outline)
    trim.box('Louvers', front+.06, 0, deck+3.49, .19, 15.1, 5.43)
    trim.panel('Screen', [(front+.16,y,deck+z) for y,z in
                           [(-7.4,.91),(7.4,.91),(7.4,6.07),(-7.4,6.07)]],
               uv=[(0,0),(1,0),(1,1),(0,1)])
    for sign in (-1,1):
        # Fly the two line arrays from the same arch as the lighting rig.
        top = arch(sign*.76, .6, -.14)
        for dy in [-.21,.21]:
            end = Vector((top.x,top.y+dy,deck+6.7))
            rig.tube('Louvers', top, end, .036, n=6)
        for j in range(8):
            x, y, z = top.x-.007*j*j, top.y, deck+6.56-.31*j
            rig.box('Cabinet', x, y, z, .51, .85, .29, (0,j*.033,0))
            rig.box('Louvers', x+.252, y, z-.03, .034, .76, .23, (0,j*.033,0))
    mount(glass, 'ControlRoom', HOUSE)
    mount(trim, 'Backline', HOUSE)
    mount(rig, 'LineArrays', HOUSE)


def terrace(b, center, angles, inner, outer, base, top, tone):
    """Stone ring with two risers, a light tread and a recessed edge."""
    u, v = center
    def row(r, z):
        return [(u + r*cos(t), v + r*sin(t), z) for t in angles]
    rows = [row(inner,base),row(inner,top),row(outer,top),row(outer,top-.038),row(outer,base)]
    for i in range(4):
        layer = 'Edge' if i==3 else 'CampusPearl'
        for j in range(len(angles)-1):
            b.panel(layer,[rows[i][j],rows[i+1][j],rows[i+1][j+1],rows[i][j+1]],
                    color=tone if i==1 else .84)
    if angles[-1]-angles[0] < tau-.001:
        for j in [0,-1]:
            edge = [rows[i][j] for i in [0,1,2,4]]
            b.panel('Edge', edge if j==-1 else edge[::-1])


def square():
    stone, bamboo, bleachers, path = (f.Batch() for _ in range(4))
    angles = samples(0,tau,stage['segments'])
    radius = stage['radius']
    terrace(stone, (0,0), angles, radius-.04, plan['apron'], -.65, 0, .82)
    for i in range(stage['count']):
        top = stage['rise']*(i+1)
        radius = stage['radius'] - i*stage['tread']
        terrace(stone, (0,0), angles, radius-stage['tread'], radius,
                top-stage['rise'], top, 1-i*.045)
    # Clip parallel bamboo courses to the circular timber floor.
    edge = radius - stage['tread']
    bamboo.lathe('Bamboo', 0,0, [(deck-.17,edge+.01),(deck-.016,edge+.01)],stage['segments'])
    for t0,t1 in zip(angles[:len(angles)//2],angles[1:]):
        u0,u1 = edge*cos(t0),edge*cos(t1)
        v0,v1 = edge*sin(t0),edge*sin(t1)
        a = [(u0,-v0,deck),(u0,v0,deck),(u1,v1,deck),(u1,-v1,deck)]
        if t0==0: a.pop(0)
        if t1>=pi-.00001: a.pop()
        bamboo.panel('Bamboo', a, color=.8+.14*cos(4*t0))
    angles = samples(*seats['angle'], seats['segments'])
    for i in range(seats['count']):
        radius = seats['radius']+seats['tread']*i
        top = (i+1)*seats['rise']
        terrace(bleachers, seats['center'], angles, radius, radius+seats['tread'],
                top-seats['rise']-.13, top, .98-.043*(i%2))
    # Low U-shaped lights. Offset by half a pitch for a clear central aisle.
    light = plan['lamps']
    x, h = light['radius'], light['height']
    for side in [-.098,.098]:
        path.box('Cabinet',x,side,h/2,.135,.042,h)
    path.box('Cabinet',x,0,h-.019,.135,.196,.038)
    path.box('Marker',x,0,h-.068,.126,.156,.06)
    mount(stone, 'Apron', SITE)
    mount(bamboo, 'BambooFloor', SITE)
    mount(bleachers, 'Gallery', SITE)
    mount(path, 'Bollard', SITE, light['count'], .5)


def build():
    f.clean()
    f.register(materials)
    canopy()
    distant_ribs()
    backstage()
    square()
    path = f.ROOT/'art/XA_LakeStage.blend'
    if path.exists():
        from shutil import copy2
        from time import time_ns
        backup = f.ROOT/'.work/stage-backup'
        backup.mkdir(parents=True, exist_ok=True)
        copy2(path, backup/f'{time_ns()}.blend')
    (f.ROOT/'art/exports').mkdir(exist_ok=True)
    B.context.scene.render.filepath = '//'
    for screen in B.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type=='FILE_BROWSER' and space.params:
                    space.params.directory=b'//'
    B.ops.wm.save_as_mainfile(filepath=str(path), compress=True)
    B.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    for ob in f.coll(DISTANT).objects:
        ob.hide_set(False)
        ob.hide_render = False
    f.export('XA_LakeStage')


if __name__ == '__main__':
    build()
