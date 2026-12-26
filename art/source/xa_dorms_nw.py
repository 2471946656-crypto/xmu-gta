"""Xiangan northwest residences, Fengting canteen and athletics ground.

The drawing follows the H plan of OSM way 1326449474. The two wings
have one linked upper floor with balconies and courtyard galleries.
Local X east, Y north. Build from the repository root with tools/slot.
"""
from math import atan2, cos, hypot, pi, sin
from pathlib import Path
from random import Random
from shutil import copy2
import json
import sys
from time import time_ns

import bpy as B
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fabricate as f
from campus import MATERIALS, STONE, PLASTER, BRICK, CUT, METAL, ROOF, LIGHT, MASON, room

VENT, SAND = 'CampusVent', 'GuoguangStone'
SPAN, DEPTH, GAP = 43.6, 11, 8
BAY, HIGH_BASE, HIGH_FLOOR = SPAN/10, 4.54, 3.06
TOP = HIGH_BASE + 12*HIGH_FLOOR
rng = Random(145)
links = {}
pads, walls, doors, towers = {}, [], [], []
front = -pi/2


def plot(key,x,w,angle=front):
    global origin, rotation, site
    site,rotation = key,angle
    origin = f.local((x,w,0),angle)


def solid(x0,x1,y0,y1,h):
    p = origin @ Vector(((x0+x1)/2,(y0+y1)/2,0))
    walls.append([p.x,-p.y,x1-x0,y1-y0,rotation,h])


def place(tag,builder,x=0,y=0,z=0,angle=0):
    name = site+'_'+tag
    if tag not in links:
        o = builder().finish(name,site)
        links[tag] = o.data
    else:
        o = B.data.objects.new(name,links[tag])
        f.coll(site).objects.link(o)
    o.location = origin @ Vector((x,y,z))
    o.rotation_euler.z = rotation+angle


def glazing(b, x, y, z, w, h, n=2):
    room(b,x,y-.022,z,w,h,rng.uniform(.31,.9))
    for j in range(n+1):
        b.box(METAL,x+w*(j/n-.5),y-.064,z+h/2,.058,.075,h+.04)
    b.box(METAL,x,y-.059,z+h*.79,w,.085,.073)
    for level in (z,z+h):
        b.box(CUT,x,y-.095,level,w+.15,.245,.103)


def upper():
    b = f.Batch()
    b.box(PLASTER,0,5.26,HIGH_FLOOR/2,SPAN,7.32,HIGH_FLOOR)
    b.box(STONE,0,DEPTH/2,.065,SPAN,DEPTH,.13)
    for j in range(10):
        x = (j-4.5)*BAY
        b.box(PLASTER,x-BAY/2+.12,.82,HIGH_FLOOR/2,.25,1.7,HIGH_FLOOR)
        if j in (1,3,6,8):
            # Open loggias, split sliding door, drying bars, grey blades.
            glazing(b,x,1.6,.19,2.98,2.37,3)
            b.box(PLASTER,x,.19,.35,BAY,.36,.48)
            for k in range(-10,11):
                b.box(STONE,x+.19*k,.16,.88,.047,.07,.61)
            b.box(CUT,x,.16,1.21,BAY,.13,.086)
            for y in (.61,1.07):
                b.box(METAL,x,y,2.48,BAY,.034,.034)
            for k in range(5):
                b.box(VENT,x,.17,2.55+.105*k,BAY,.19,.04,(-.41,0,0))
        else:
            b.box(PLASTER,x,.995,HIGH_FLOOR/2,BAY,1.36,HIGH_FLOOR)
            for side in (-1,1):
                glazing(b,x+.672*side,.315,.9,.964,1.76,1)
                b.box(PLASTER,x+1.45*side,.211,HIGH_FLOOR/2,.15,.26,HIGH_FLOOR)
            b.box(STONE,x,.289,.41,2.73,.1,.66)
            b.box(PLASTER,x,.182,.809,2.84,.31,.143)
        # The screened side of the wing looks onto the courtyard.
        b.tr = f.local((x,8.92,0),pi)
        glazing(b,-.92,0,.16,1.13,2.28)
        glazing(b,.77,0,1.02,1.26,1.26)
        b.box(LIGHT,-.92,-.115,2.77,.46,.2,.094)
        b.box(PLASTER,-BAY/2+.12,-1.94,HIGH_FLOOR/2,.24,.35,HIGH_FLOOR)
        b.box(SAND,0,-1.93,.61,BAY,.22,1.07)
        b.box(CUT,0,-1.93,1.19,BAY,.31,.085)
        b.tr = None
    for side in (-1,1):
        b.box(PLASTER,side*(SPAN/2-.12),DEPTH/2,HIGH_FLOOR/2,.276,DEPTH,HIGH_FLOOR)
        b.tr = f.local((side*(SPAN/2+.018),DEPTH/2,0),side*pi/2)
        for x in (-2.32,2.32):
            glazing(b,x,0,.95,1.69,1.73)
            for s in (-1,1):
                b.box(PLASTER,x+1.08*s,-.064,HIGH_FLOOR/2,.2,.23,HIGH_FLOOR)
        b.box(STONE,0,-.04,.15,DEPTH,.11,.16)
        b.tr = None
    return b


def arch(b,x,y,pitch):
    # Stone spandrel with a true elliptical soffit, moulding and keystone.
    half = pitch/2-.41
    spring, rise = 2.49, 1.006
    def point(t,delta):
        return (x+(half+delta)*cos(t),spring+(rise+delta)*sin(t))
    outline = [point(pi*i/24,0) for i in range(25)]
    b.prism(SAND,outline+[(x-half,3.89),(x+half,3.89)],y,.55)
    for i in range(24):
        a,z = pi*i/24,pi*(i+1)/24
        b.prism(CUT,[point(a,0),point(z,0),point(z,.119),point(a,.119)],y,.71)
    b.prism(CUT,[(x-.136,3.43),(x+.136,3.43),(x+.197,3.78),(x-.197,3.78)],y,.82)


def lower():
    b = f.Batch()
    pitch = SPAN/8
    b.box(SAND,0,DEPTH/2,4.12,SPAN+.33,DEPTH+.38,.83)
    for side in (-1,1):
        b.tr = f.local((0,DEPTH if side>0 else 0,0),0 if side<0 else pi)
        b.box(CUT,0,.024,3.821,SPAN+.65,.91,.18)
        b.box(CUT,0,-.061,4.43,SPAN+.93,1.15,.19)
        for j in range(9):
            x = (j-4)*pitch
            b.box(SAND,x,0,1.81,.827,.86,3.99)
            b.box(STONE,x,0,.265,.99,.998,.88)
            for h,w in ((.72,.915),(2.54,.95),(2.71,1.08)):
                b.box(CUT,x,0,h,w,w,.115)
            if j<8:
                arch(b,x+pitch/2,0,pitch)
                b.box(LIGHT,x+pitch/2,1.37,3.66,.71,.71,.105)
        b.tr = None
    for side in (-1,1):
        b.tr = f.local((side*SPAN/2,DEPTH/2,0),side*pi/2)
        for x in (-2.75,2.75):
            arch(b,x,0,5.5)
        b.box(SAND,0,0,1.81,.83,.88,4.02)
        b.box(CUT,0,0,2.64,1.05,1.08,.22)
        b.box(STONE,0,0,.25,.97,1,.83)
        b.tr = None
    # Glazed lobby set behind the open arches.
    b.box(STONE,0,5.5,1.67,9.9,5.8,4.03)
    for a in (0,pi):
        b.tr = f.local((0,8.4 if a else 2.6,0),a)
        for j in range(-1,2):
            glazing(b,j*3.06,0,.06 if not j else .64,2.74,3.02 if not j else 2.44,3)
        for j in (-1,1):
            b.box(CUT,j*.127,-.16,1.17,.047,.107,.58)
    return b


def bridge():
    b = f.Batch()
    b.box(PLASTER,0,0,HIGH_FLOOR/2,16.8,8.1,HIGH_FLOOR)
    for side in (-1,1):
        b.tr = f.local((side*8.4,0,0),side*pi/2)
        for x in (-2.37,0,2.37):
            glazing(b,x,0,.45,1.81,2.21)
            b.box(PLASTER,x-1.08,-.19,HIGH_FLOOR/2,.25,.4,HIGH_FLOOR)
        b.box(CUT,0,-.122,.18,7.68,.36,.18)
    return b


def deck():
    b = f.Batch()
    b.box(SAND,0,0,4.12,17,8.28,.83)
    for x in (-8.4,8.4):
        for y in (-3.47,3.47):
            b.box(SAND,x,y,1.63,.76,.76,4.27)
            b.box(STONE,x,y,.24,.89,.89,.91)
    return b


def roof():
    b = f.Batch()
    reach,rise = 6.26,2.97
    angle,length = atan2(rise,reach),hypot(rise,reach)
    b.box(CUT,0,5.5,.12,SPAN+.83,12.22,.33)
    b.box(PLASTER,0,5.5,.36,SPAN+1.45,12.65,.22)
    for s in (-1,1):
        b.box(ROOF,0,5.5+s*reach/2,.5+rise/2,SPAN+1.35,length,.22,(-s*angle,0,0))
        for i in range(151):
            x = (i-75)*.298
            b.box(ROOF,x,5.5+s*reach/2,.62+rise/2,.066,length,.08,(-s*angle,0,0))
        for end in (-1,1):
            x = end*(SPAN/2+.61)
            b.box(PLASTER,x,5.5+s*reach/2,.59+rise/2,.31,length+.22,.39,(-s*angle,0,0))
            b.bar(CUT,(x,5.5+s*1.32,rise+.17),(x+end*.44,5.5,rise+1.09),.19,.19)
    b.tube(ROOF,(-22.51,5.5,rise+.58),(22.51,5.5,rise+.58),.18,n=12)
    for side in (-1,1):
        b.tr = f.local((side*(SPAN/2+.34),5.5,.45),side*pi/2)
        b.prism(PLASTER,[(-reach,0),(reach,0),(0,rise)],0,.36)
        b.prism(VENT,[(-4.4,.31),(4.4,.31),(0,2.51)],-.26,.19)
        for j in range(13):
            b.box(METAL,0,-.39,.36+j*.15,8.63-j*.599,.25,.073,(-.34,0,0))
    return b


def tank():
    b = f.Batch()
    b.box(PLASTER,0,0,.15,17.89,9.31,.44)
    b.box(STONE,0,0,1.42,8.61,6.19,2.61)
    b.box(CUT,0,0,2.74,9.12,6.68,.34)
    for side in (-1,1):
        b.tr = f.local((side*4.31,0,0),side*pi/2)
        for x in (-1.34,1.34):
            b.box(VENT,x,0,1.53,1.69,.14,1.38)
            for j in range(7):
                b.box(CUT,x,-.15,1.01+j*.17,1.73,.24,.059,(-.47,0,0))
    return b


def terrace():
    b = f.Batch()
    b.box(CUT,0,0,-.753,50,43,1.49)
    for side in (-1,1):
        b.box(STONE,0,side*21.46,-.646,50,.36,1.23)
        b.box(PLASTER,0,side*21.54,-.08,50.22,.49,.16)
        for i in range(-17,18):
            b.box(MASON,i*1.43,side*21.66,-.71,.022,.055,1.07)
        for j in range(1,9):
            height=1.44-j*.16
            b.box(STONE,0,side*(21.65+j*.36),-1.44+height/2,8.35,.38,height)
            b.box(CUT,0,side*(21.67+j*.36),-1.457+height,8.46,.39,.053)
        for x in (-4.1,4.1):
            for j in (0,4,8):
                z = -.16*j
                y = side*(21.54+j*.36)
                b.tube(METAL,(x,y,z-.16),(x,y,z+.95),.047,n=10)
            b.tube(METAL,(x,side*21.45,1.0),(x,side*24.68,-.442),.063,n=12)
        for x in (-14.35,14.35):
            b.box(CUT,x,side*18.36,.143,15.4,2.16,.3)
            b.box('Grass',x,side*18.36,.31,15.01,1.87,.09)
        for y in (16,20.19):
            b.box(MASON,0,side*y,.002,49,.15,.019)
    # A continuous border avoids coplanar faces where mirrored runs meet.
    for x in (-24,24):
        b.box(BRICK,x,0,-.009,.29,38,.032)
    return b


def shrub():
    b=f.Batch()
    for i in range(16):
        x,y = rng.uniform(-.56,.56),rng.uniform(-.55,.55)
        z = .24+rng.random()*.42
        b.sphere('Leaf',x,y,z,.33,.32,.36,n=7,k=4,color=rng.uniform(.63,1))
        for _ in range(3):
            b.sphere('Flowers',x+rng.uniform(-.17,.17),y,z+.33,.109,.108,.103,n=5,k=3)
    return b


def fan_palm():
    b=f.Batch()
    b.lathe('Bark',0,0,[(-.08,.21),(.25,.159),(3.79,.11),(4.13,.17)],n=12)
    for i in range(22):
        a = i*2.4
        u,v = Vector((cos(a),sin(a),0)),Vector((-sin(a),cos(a),0))
        top = i/21
        length = 2.04-1.33*top**3
        def stem(t):
            return u*t*length+Vector((0,0,3.91+(1.34+top*1.16)*t-(2.16-top*1.46)*t*t))
        for j in range(1,13):
            p,q = stem((j-1)/12),stem(j/12)
            b.tube('Leaf',p,q,.028,.022,n=5,caps=False)
            for side in (-1,1):
                down = (.11+.24*sin(j*pi/13))
                tip = q+v*side*down+Vector((0,0,-.16-.14*j/12))+u*.14
                b.panel('Palm',[p,q,tip,tip-(q-p)*.34],color=.57+.37*top)
    return b


PITCH = 3.7
BASE = 3.4
FLOOR = 3.15
EAVE = BASE + FLOOR*5
ANGLE = atan2(2.81, 7.29)
SLOPE = hypot(7.29, 2.81)


def section(count, core, detail):
    """Two and three room bays, or a glazed two-bay stair tower.
    Keep the open ground floor and recessed balconies in the silhouette
    mesh. Trim, rods and individual railing pickets are camera-local.
    """
    b = f.Batch()
    length = count*PITCH
    if not detail:
        b.box(PLASTER, 0, 0, EAVE-.14, length, 14.6, .31)
        for side in (-1,1):
            b.box(ROOF, 0, side*3.645, EAVE+1.405, length,
                  SLOPE, .21, (-side*ANGLE,0,0))
        b.tube(ROOF, (-length/2,0,EAVE+2.89), (length/2,0,EAVE+2.89), .16, n=10)
    if core:
        if not detail:
            b.box(PLASTER, 0, 0, EAVE/2-.2, length, 13.52, EAVE+.4)
        for side in (-1,1):
            b.tr = f.local((0,side*6.76,0),0 if side<0 else pi)
            if not detail:
                b.box(CUT, 0, -.81, 2.97, 7.08, 1.85, .18)
                b.box(PLASTER, 0, -.91, 3.11, 6.74, 1.65, .13)
                room(b,0,-.03,0,4.19,2.94,.74)
            else:
                b.box(LIGHT, 0, -.84, 2.854, 2.45, .25, .07)
                for x in (-2.07,-1.04,0,1.04,2.07):
                    b.box(METAL, x, -.08, 1.43, .058, .1, 2.86)
                for x in (-.13,.13):
                    b.box(CUT, x, -.15, 1.16, .039, .09, .53)
                b.box(METAL, 0, -.08, 2.43, 4.19, .1, .075)
                for x in (-3.22,3.22):
                    b.box(BRICK, x, -.043, EAVE/2, .47, .096, EAVE)
                    b.box(STONE, x, -.085, .45, .62, .22, 1.24)
            for i in range(5):
                z = BASE + i*FLOOR
                if not detail:
                    room(b,0,-.03,z+.17,5.7,2.79,rng.uniform(.48,.84))
                    b.box(PLASTER,0,-.08,z,5.79,.21,.31)
                else:
                    for j in range(-3,4):
                        b.box(METAL,j*.95,-.082,z+1.52,.054,.092,2.84)
                    for h in (1.08,2.01):
                        b.box(METAL,0,-.078,z+h,5.74,.09,.05)
        return b
    if not detail:
        b.box(STONE, 0,0,(BASE+EAVE)/2, length,9.32,EAVE-BASE)
    for j in range(count):
        x = (j+.5-count/2)*PITCH
        if not detail:
            for y in (-5.91,5.91):
                b.box(PLASTER,x-PITCH/2,y,1.58,.46,.49,3.82)
                b.box(MASON,x-PITCH/2,y,.25,.62,.65,.84)
        else:
            b.box(LIGHT,x,0,3.19,.23,1.36,.09)
        for i in range(5):
            z = BASE+i*FLOOR
            if not detail:
                b.box(PLASTER,x-PITCH/2,-5.51,z+1.55,.21,1.94,3.16)
                b.box(PLASTER,x-PITCH/2,6.19,z+1.55,.23,.29,3.16)
                room(b,x,-4.692,z+.25,2.68,2.39,rng.uniform(.27,.97))
            else:
                # Balcony sliders, paired drying rods, baluster and tie.
                for dx in (-1.34,-.4,.41,1.34):
                    b.box(METAL,x+dx,-4.74,z+1.44,.058,.08,2.43)
                b.box(METAL,x,-4.74,z+2.17,2.68,.08,.059)
                for y in (-6.03,-5.66):
                    b.box(METAL,x,y,z+2.47,PITCH,.039,.039)
                for k in range(-7,8):
                    b.box(METAL,x+.22*k,-6.28,z+.68,.035,.043,.87)
                b.box(METAL,x,-6.28,z+.91,PITCH,.049,.038)
                b.box(METAL,x,-6.28,z+.26,PITCH,.061,.068)
            b.tr = f.local((x,4.66,z),pi)
            if not detail:
                room(b,-.92,-.039,.22,1.04,2.21,rng.uniform(.38,.83))
                room(b,.65,-.039,1.05,1.42,1.27,rng.uniform(.23,.91))
            else:
                # The corridor remains open along the full north face.
                b.box(BRICK,-1.48,-.082,1.36,.099,.14,2.55)
                b.box(METAL,.65,-.093,1.7,.061,.094,1.3)
                b.box(METAL,-.92,-.093,2.07,1.05,.094,.07)
                b.box(CUT,.65,-.16,1.04,1.64,.38,.09)
                b.box(VENT,.65,-.099,2.55,1.48,.18,.37)
                for k in range(4):
                    b.box(STONE,.65,-.23,2.42+k*.09,1.53,.16,.037,(-.42,0,0))
                b.box(LIGHT,-.92,-.13,2.64,.51,.16,.101)
            b.tr = None
    if not detail:
        for i in range(5):
            z = BASE+i*FLOOR
            b.box(PLASTER,0,0,z,length,13.05,.29)
            b.box(METAL,0,-6.28,z+1.13,length,.076,.084)
            b.box(BRICK,0,6.31,z+.55,length,.15,.83)
            b.box(PLASTER,0,6.31,z+1.01,length,.21,.123)
    return b


def gable():
    b = f.Batch()
    b.box(PLASTER,0,0,11.21,.24,12.86,15.72)
    b.tr = f.local((0,0,EAVE),pi/2)
    b.prism(PLASTER,[(-7,0),(7,0),(0,2.71)],0,.35)
    b.prism(VENT,[(-4.74,.27),(4.74,.27),(0,2.19)],-.21,.12)
    for j in range(10):
        b.box(METAL,0,-.32,.31+j*.17,9.18-j*.83,.21,.063,(-.35,0,0))
    b.tr = None
    for side in (-1,1):
        b.box(PLASTER,.18,side*3.645,EAVE+1.46,.45,SLOPE+.14,.39,(-side*ANGLE,0,0))
        b.bar(CUT,(.09,side*1.38,EAVE+2.33),(.46,0,EAVE+3.35),.19,.18)
    for i in range(5):
        b.box(CUT,.09,0,BASE+i*FLOOR,.23,13.06,.26)
    return b


def wing(key, x, w, parts, angle=front):
    # 0 stands for the two-bay stair. Room sections never extend
    # individual walls into the open passages on the ground floor.
    plot(key,x,w,angle)
    half = sum(n or 2 for n in parts)*PITCH/2
    left = -half
    for n in parts:
        size = (n or 2)*PITCH
        mid = left+size/2
        for detail in (False,True):
            tag = ('Trim' if detail else 'Mass')+str(n)
            place(tag,lambda:section(n or 2,not n,detail),mid)
        if n:
            for j in range(n):
                centre = left+j*PITCH
                for y in (-5.91,5.91):
                    solid(centre-.31,centre+.31,y-.325,y+.325,EAVE)
        else:
            solid(left,left+size,-6.84,6.84,EAVE)
            p = origin @ Vector((mid, -6.76, 0))
            doors.append([key,round(p.x,4),round(-p.y,4),round(angle,6)])
        left += size
    place('Gable',gable,half)
    place('Gable',gable,-half,angle=pi)
    # The first pier belongs to the next section. Cap the last one.
    def end_pier():
        b = f.Batch()
        for y in (-5.91,5.91):
            b.box(PLASTER,0,y,1.58,.46,.49,3.82)
            b.box(MASON,0,y,.25,.62,.65,.84)
        return b
    place('Piers',end_pier,half)
    for y in (-5.91,5.91):
        solid(half-.31,half+.31,y-.325,y+.325,EAVE)



def tower(key,x,w):
    # Finished arcade level is 1.44 m above the lower walk. Walkable
    # steps and guard rails are both resolved against this same datum.
    plot(key,x,w)
    towers.append([key,x,w])
    pads[key] = [x-25,x+25,-w-25.18,-w+25.18,2.6]
    for y,a in ((-15,0),(15,pi)):
        place('Arcade',lower,0,y,0,a)
        for level in range(12):
            place('Rooms',upper,0,y,HIGH_BASE+level*HIGH_FLOOR,a)
        place('PitchedRoof',roof,0,y,TOP,a)
        sign = 1 if y>0 else -1
        for dy in (4,15):
            for j in range(-4,5):
                u,v = j*SPAN/8,sign*dy
                solid(u-.5,u+.5,v-.5,v+.5,TOP+1.44)
        for u in (-SPAN/2,SPAN/2):
            v = sign*9.5
            solid(u-.5,u+.5,v-.5,v+.5,TOP+1.44)
        solid(-4.95,4.95,sign*9.5-2.9,sign*9.5+2.9,TOP+1.44)
    place('Crossing',deck,-2.03)
    for i in range(12):
        place('Gallery',bridge,-2.03,0,HIGH_BASE+i*HIGH_FLOOR)
    place('RoofPlant',tank,-2.03,0,TOP)
    for u in (-10.43,6.37):
        for v in (-3.47,3.47):
            solid(u-.45,u+.45,v-.45,v+.45,TOP+1.44)
    place('RetainingWall',terrace)
    for u in (-25,25):
        solid(u-.1,u+.1,-21.58,21.58,1.46)
    for side in (-1,1):
        for s in (-1,1):
            solid(s*14.5-10.5,s*14.5+10.5,side*21.53-.24,side*21.53+.24,1.48)
            solid(s*4.1-.07,s*4.1+.07,side*23.07-1.68,side*23.07+1.68,2.35)
            solid(s*14.35-7.8,s*14.35+7.8,side*18.36-1.11,side*18.36+1.11,1.94)
        for x in (-20,-10,10,20):
            place('FanPalm',fan_palm,x,side*18.36,.35,rng.random()*pi)
        for j in range(11):
            for s in (-1,1):
                place('Flowerbed',shrub,s*(7.55+j*1.34),side*18.36,.344,rng.random()*2*pi)


def bar_house(key,x,w,n):
    # Even numbers are ordinary residential bays, zeros denote stairs.
    layouts = {8:[3,0,3],10:[2,2,0,2,2],12:[2,0,2,2,0,2],
               14:[3,0,2,2,0,3],16:[3,0,2,2,2,0,3],
               18:[3,0,2,2,2,2,0,3],20:[3,0,3,2,2,3,0,3]}
    half = round(n*PITCH/2+1.31,2)
    pads[key] = [x-8.2,x+8.2,-w-half,-w+half,4]
    wing(key,x,w,layouts[n])


def court_link():
    b = f.Batch()
    # A continuous stone base carries the link down to the terrace.
    # The upper galleries run into the open corridor on each wing.
    b.box(STONE,0,0,9.415,8.41,7.64,19.35)
    for x in (-3.34,3.34):
        b.box(MASON,x,0,.22,1.81,7.67,.76)
    for i in range(5):
        b.box(PLASTER,0,0,BASE+FLOOR*i,11.6,7.36,.24)
    b.box(CUT,0,0,19.226,8.7,8.06,.42)
    for sign in (-1,1):
        b.tr = f.local((0,sign*3.82,0),0 if sign<0 else pi)
        for j in range(5):
            z = BASE+FLOOR*j
            glazing(b,0,0,z+.46,6.5,2.28,5)
            b.box(BRICK,0,-.058,z,8.38,.19,.655)
        b.box(CUT,0,-.68,3.06,6.7,1.56,.18)
        glazing(b,0,0,.1,4.6,2.84,4)
    return b


def courtyard(key,x,w,tilt,reverse=False,short=False):
    # The opening faces one of the hillside paths, following the surveyed
    # U or L rather than imposing a single direction on the whole group.
    a = front+tilt
    for s in (-1,1):
        if short and s==1:
            continue
        wing(key,x+s*10.83*cos(tilt),w+s*10.83*sin(tilt),[3,0,3],a)
    end = -10.7 if reverse else 10.7
    # Connect the wings at the closed end, leaving the other end open.
    plot(key,x-end*sin(tilt),w+end*cos(tilt),tilt)
    place('CourtLink',court_link)
    solid(-4.205,4.205,-3.82,3.82,EAVE)
    radius = 22 if abs(tilt)>.3 else 21
    pads[key]=[x-radius,x+radius,-w-radius,-w+radius,3.8]


def canteen():
    b = f.Batch()
    b.box(STONE,0,0,6.25,51.4,47.8,13.12)
    for side in (-1,1):
        for span,depth,angle in [(51.4,23.9,0 if side<0 else pi),
                                  (47.8,25.7,side*pi/2)]:
            b.tr = f.local((0,side*depth,0) if span==51.4 else (side*depth,0,0),angle)
            for i in range(3):
                z=4.23*i
                b.box(BRICK,0,-.091,z+.358,span,.32,.942)
                b.box(PLASTER,0,-.347,z+.849,span+.59,.74,.18)
                for j in range(-4,5):
                    x=j*span/9
                    low = .05 if not i and not j else .97
                    glazing(b,x,0,z+low,span/9-1.22,3.75-low,4)
                    b.box(CUT,x-span/18,-.41,z+2.05,.63,1.02,4.28)
            b.box(CUT,0,-2,3.92,18.4,4.1,.43)
            for x in (-7.94,7.94):
                b.box(PLASTER,x,-3.3,1.84,.67,.68,4.02)
                b.box(MASON,x,-3.3,.31,.96,.98,.94)
            b.box(LIGHT,0,-2.2,3.642,6.44,.47,.118)
    b.tr=None
    b.box(PLASTER,0,0,12.85,54.5,50.7,.68)
    b.box(METAL,0,-28.03,4.438,6.2,.22,1.11)
    for j in (-1,1):
        # Two separate ridges and raised gable ends.
        for s in (-1,1):
            b.box(ROOF,0,j*12.51+s*6.27,14.86,54.1,13.03,.31,(-s*.26,0,0))
            b.tr=f.local((s*26.76,j*12.51,13),s*pi/2)
            b.prism(PLASTER,[(-12.6,0),(12.6,0),(0,3.59)],0,.56)
            b.prism(VENT,[(-6,.3),(6,.3),(0,2.32)],-.35,.12)
            b.tr=None
        b.tube(ROOF,(-27.14,j*12.51,16.65),(27.14,j*12.51,16.65),.29,n=10)
    return b


def field():
    # X along the home straight, Y across the pitch in the local frame.
    b=f.Batch()
    for i in range(18):
        b.box('TurfA' if i%2==0 else 'TurfB',-50.15+i*5.9,0,-.075,5.9,67,.197)
    for lane in range(9):
        radius=35.6+lane*1.22
        for side in (-1,1):
            if lane<8:
                b.box('Track',0,side*(radius+.61),-.055,88,1.22,.158)
            b.box('Line',0,side*radius,.033,88,.058,.017)
            for j in range(56):
                a = (j/56-.5)*pi+(0 if side>0 else pi)
                def pt(angle,r,h):
                    return (side*44+r*cos(angle),r*sin(angle),h)
                def band(r,width,z,mat):
                    t = a+pi/56
                    b.panel(mat,[pt(a,r,z),pt(a,r+width,z),pt(t,r+width,z),pt(t,r,z)])
                if lane<8:
                    band(radius,1.22,.024,'Track')
                band(radius-.029,.058,.04,'Line')
            if lane<8:
                b.box('Line',-35,side*(radius+.61),.048,.086,1.22,.024)
    for side in (-1,1):
        b.box('Line',side*52.5,0,.039,.13,66,.024)
        b.box('Line',0,side*33,.039,105,.13,.024)
        for dx,y in [(16.5,20.15),(5.5,9.15)]:
            b.box('Line',side*(52.5-dx),0,.039,.12,y*2,.024)
            for s in (-1,1):
                b.box('Line',side*(52.5-dx/2),s*y,.039,dx,.12,.024)
        for s in (-1,1):
            b.tube('Line',(side*52.5,s*3.66,0),(side*52.5,s*3.66,2.44),.063,n=10)
            b.bar('Line',(side*52.5,s*3.66,2.44),(side*54,s*3.66,.05),.061,.061)
            for j in range(13):
                b.box('Net',side*(52.5+j*.125),s*3.66,1.22-j*.1,.023,.023,2.44-j*.2)
        b.tube('Line',(side*52.5,-3.66,2.44),(side*52.5,3.66,2.44),.063,n=10)
        for j in range(-24,25):
            b.bar('Net',(side*52.5,j*.15,2.44),(side*54,j*.15,.05),.019,.019)
        for j in range(1,15):
            z=j*.16
            b.box('Net',side*(54-z*.625),0,z,.021,7.33,.021)
    b.box('Line',0,0,.039,.13,66,.024)
    # Back board tied to the central seating canopy.
    b.box(METAL,0,-47.1,6.476,7.01,.18,1.18)
    for i in range(48):
        def point(j):
            return (9.15*cos(j*pi/24),9.15*sin(j*pi/24),.039)
        b.bar('Line',point(i),point(i+1),.129,.018)
    return b


def stand():
    b=f.Batch()
    for j in range(5):
        b.box(CUT,0,-j*.86,.124+j*.163,9.9,.89,.414+j*.33)
        for i in range(14):
            x=(i-6.5)*.63
            tone = 'SeatA' if (i+j)%5 else 'SeatB'
            b.box(tone,x,-j*.86,j*.33+.46,.516,.44,.128)
            b.box(tone,x,-j*.86-.19,j*.33+.68,.516,.119,.46,(-.154,0,0))
    for x in (-4.71,4.71):
        b.box(METAL,x,-3.49,3,.146,.162,6.4)
        b.bar(METAL,(x,-3.49,3.86),(x,-.02,6.11),.121,.134)
    b.box('SeatA',0,-1.84,6.21,9.96,6.41,.17,(-.049,0,0))
    b.box(CUT,0,1.32,6.06,10,.155,.23)
    return b


def floodlight():
    b=f.Batch()
    b.lathe(METAL,0,0,[(-.18,.25),(.49,.21),(14,.133),(15,.12)],n=12)
    for j in range(2):
        b.box(METAL,0,0,14.8+j*.73,3.61,.33,.703)
        for k in range(5):
            b.box(LIGHT,(k-2)*.69,-.19,14.8+j*.73,.565,.084,.556)
    return b


def sports():
    plot('Track',185,1736,0)
    # Rounded ends taper along Nanqiang West Road. Identical spot levels
    # on overlapping pieces keep the running surface perfectly level.
    pads['Track']=[121,249,-1782,-1682,5.8]
    pads['TurnA']=[94,124,-1779,-1693,4]
    pads['TurnB']=[246,263,-1778,-1693,3.3]
    pads['TurnC']=[262,276,-1769,-1703,4]
    place('Stadium',field)
    for s in (-1,1):
        solid(s*53.25-.79,s*53.25+.79,-3.73,3.73,2.58)
        for t in (-1,1):
            x,y=s*55,t*44.8
            place('Mast',floodlight,x,y,0,0 if t>0 else pi)
            solid(x-.25,x+.25,y-.25,y+.25,15.94)
    for i in range(-3,4):
        x=i*11.11
        place('Seats',stand,x,-48.5)
        solid(x-5,x+5,-52.6,-47.95,6.4)


def build():
    f.clean()
    f.register({**MATERIALS,VENT:'56606b',SAND:'ccb798','Grass':'81994b',
                'Bark':'846253','Leaf':'476833','Palm':'81a045','Flowers':'c44261',
                'TurfA':'71954e','TurfB':'659048','Line':'f5f0e5','Net':'c8dbcb',
                'Track':'b4533b','SeatA':'256683','SeatB':'f5eac7'})
    # Author the approved 14 first so the linked stochastic details match.
    for n,x,w in [(14,496,1597.5),(12,437,1551),(13,437,1624),(15,532,1543)]:
        tower('G'+str(n),x,w)
    for group,plots in {
        'X':[(490,1122,16),(536,1123,16),(409,1201,16),(452,1200,16),
             (498,1202,16),(546,1202,16)],
        'B':[(407,1284,18),(441,1284,18),(480,1284,18),(516,1284,18),
             (550,1284,18),(371,1381,18),(405,1369,18),(441,1369,18),
             (481,1368,18),(516,1368,18),(551,1368,18)],
        'L':[(482,1431,8),(516,1431,8),(550,1431,8),
             (439,1488,12),(474,1488,12),(516,1483,12),(550,1483,12)],
        'G':[(282,1458,10),(318,1458,10),(282,1520,18),(318,1520,18),
             (355,1461,10),(355,1527,18),(392,1527,18),(283,1634,14),
             (318,1634,14),(356,1624,20),(391,1624,20)],
        'D':[(104,1526,20),(139,1526,20),(173,1526,20),(211,1510,20),
             (247,1510,20),(103,1626,20),(137,1626,20),(171,1626,20),
             (210,1626,20),(247,1626,20)],
        'F':[(-56,1613,16),(-21,1613,16),(18,1600,20),(52,1600,20)]
    }.items():
        for i,(x,w,n) in enumerate(plots):
            bar_house(group+str(i+1),x,w,n)
    for i,(x,w) in enumerate([(-137,1834),(-88,1820),(-32,1811),(20,1816)]):
        courtyard('Z'+str(i+1),x,w,.387,True,i==0)
    for i,(x,w,t) in enumerate([(53,1995,-.224),(100,1964,-.224),(148,1942,-.224),
                                (198,1850,-.242),(250,1895,.403),(211,1948,.403),
                                (266,1963,.403),(304,1950,.403),(330,1894,.403)]):
        courtyard('Y'+str(i+1),x,w,t,3<=i<=7,i in (6,7))
    pads['Y7']=[243,276,-1985,-1941,4]
    pads['Y8']=[281,314,-1972,-1928,4]
    plot('Dining',19,1703)
    pads['Dining']=[-10,48,-1734,-1672,9]
    place('Restaurant',canteen)
    solid(-25.81,25.81,-24.1,24.1,16.9)
    for s in (-1,1):
        for t in (-1,1):
            for x,y in [(s*7.94,t*27.2),(s*29,t*7.94)]:
                solid(x-.48,x+.48,y-.49,y+.49,4.123)
    sports()
    path=f.ROOT/'art/XA_DormsNW.blend'
    (f.ROOT/'art/exports').mkdir(exist_ok=True)
    if path.exists():
        backup=f.ROOT/'.work/northwest-backup'
        backup.mkdir(parents=True,exist_ok=True)
        copy2(path,backup/f'{time_ns()}.blend')
    schedule = dict(pads=pads,towers=towers,doors=doors,
                    walls=[[round(v,4) for v in wall] for wall in walls])
    (f.ROOT/'src/scene/northwest.json').write_text(
        json.dumps(schedule,separators=(',',':')).replace('],[','],\n[')+'\n',
        encoding='utf-8')
    B.context.scene.render.filepath = '//'
    for screen in B.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type=='FILE_BROWSER' and space.params:
                    space.params.directory = b'//'
    B.ops.wm.save_as_mainfile(filepath=str(path),compress=True)
    B.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
    f.export('XA_DormsNW')


if __name__=='__main__':
    build()
