"""Covered walks between B halls and the aquatic centre. Dimensions in m."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from sepang import *
from sepang_stand import grandstand

wing('B1',329,316,-.45,26,5,24)
wing('B2',257,-142,2.1,14,5,19)
wing('B3',301,-144,2.1,15,5,19)
wing('B4',356,-152,1.32,16,3,28,porch=6)
arcade('B2Walk',279,-151,2.1,5,0)
arcade('B3Walk',326,-151,2.1,6,0)
arcade('PoolWalk',300,311,-.45,24)
m=Batch()
for u in [-1,1]:
    for i in [0,1,2]:
        m.box(CUT,i*6*u,2,.33,4,1.1,.58)
        m.box(SLAT,i*6*u,2,.65,4.28,1.22,.13)
        for j in [-1,1]:
            m.box(LEAF,i*6*u+1.36*j,2,.81,.78,.81,.48)
put('Benches',lambda:m,'LakeGardens',318,-144,2.1)
m=Batch()
# Water-facing fan of individual stone seats around the music stage.
m.lathe(CUT,0,0,[(-.98,9.4),(.1,9.4),(.16,9.1)],40)
for j in range(5):
    r=9.4+j*.73
    for i in range(25):
        a=(i-12)*.096
        m.box(STONE,r*sin(a),-r*cos(a),.12*j-.4,r*.095,.77,1+.24*j,(0,0,a))
        m.box(SLAT,r*sin(a),-r*cos(a),.15+.24*j,r*.094,.54,.085,(0,0,a))
for u in [-1,1]:
    column(m,u*6,4,5)
    m.box(LIGHT,u*6,4,5.1,1,.9,.26)
put('MusicalIsland',lambda:m,'Music',417,-99,1.12)
m=Batch()
# Standard 50 x 25 m outdoor pool and lane dividers.
m.box(CUT,0,0,-.5,56,31,1.14)
m.box(WATER,0,0,.12,50,25,.08)
for lane in range(-4,5):
    m.box(PLASTER,0,lane*2.5,.19,50,.09,.09)
    for side in [-1,1]:
        m.box(ROOF,side*22.4,lane*2.5,.21,5,.14,.14)
        m.box(STONE,side*25.65,lane*2.5,.43,.84,.88,.74)
put('Aquatics',lambda:m,'Pool',230,355,-.9)
blocks.append([230,355,25,50])
m=Batch()
m.box(BRICK,0,0,5.52,72,28,11.1)
for s in [-1,1]:
    for i in range(-8,9):
        m.box(GLASS,i*4,s*14.04,5.4,3.38,.22,8.1)
        m.box(STONE,i*4-1.87,s*14.2,5.61,.42,.94,11.23)
    for j in range(-6,7):
        m.box(METAL,s*36.09,2*j,6,.28,1.56,6)
for i in range(17):
    a=(i-8)*.067
    y=32*sin(a)
    h=32*cos(a)-16.27
    m.box(PLASTER,0,y,h,75,2.26,.32,(-a,0,0))
    for u in [-37,37]:
        m.box(ROOF,u,y,h+.19,1.1,2.3,.23,(-a,0,0))
for s in [-1,1]:
    profile=[(-14.3,11),(14.3,11)]+[(32*sin(i*.067),32*cos(i*.067)-16.28) for i in range(7,-8,-1)]
    m.add(CUT,[(s*36,y,h) for y,h in profile],[tuple(range(len(profile)))[::s]])
put('Barrel',lambda:m,'SportsHall',266,303,-.9)
blocks.append([266,303,29,73])
m=Batch()
m.box(BRICK,0,0,-.21,88,120,.56)
m.box(LEAF,0,0,.09,61,98,.08)
for s in [-1,1]:
    m.box(PLASTER,s*30,0,.16,.14,96,.05)
    m.box(PLASTER,0,s*48,.16,60,.14,.05)
    m.box(PLASTER,0,s*34,.16,34,.14,.05)
    for u in [-17,17]:m.box(PLASTER,u,s*41,.16,.14,14,.05)
    for u in [-3.66,3.66]:m.box(PLASTER,u,s*48,1.32,.12,.12,2.45)
    m.box(PLASTER,0,s*48,2.56,7.5,.16,.15)
m.box(PLASTER,0,0,.16,60,.13,.05)
for i in range(64):
    a=i*pi/32
    for r in [9.15,1]:
        m.box(PLASTER,r*sin(a),r*cos(a),.16,r*.102,.13,.05,(0,0,-a))
for i in range(6):
    for s in [-1,1]:
        m.box(PLASTER,s*(32+i),0,.161,.09,96,.044)
        m.box(PLASTER,0,s*(50+i),.161,64,.09,.044)
        for q in [-1,1]:
            for j in range(12):
                a=(j+.5)*pi/24
                m.box(PLASTER,q*(30+(2+i)*cos(a)),s*(48+(2+i)*sin(a)),.161,.093,(2+i)*.137,.044,(0,0,q*s*a))
put('Track',lambda:m,'Athletics',103,305,-1.15)
m=Batch()
for i in range(3):
    x=(i-1)*26
    m.box(ROOF,x,0,-.1,22,31,.37)
    for u in [-1,1]:
        m.box(PLASTER,x+u*8,0,.11,.1,28,.03)
        m.box(PLASTER,x,u*14,.11,16,.1,.03)
        m.box(METAL,x,u*13,1.74,.13,.13,3.4)
        m.box(PLASTER,x,u*12.8,3.3,1.8,.1,1.15)
    m.box(PLASTER,x,0,.11,16,.1,.03)
put('Courts',lambda:m,'Courts',229,296,-.9)
grandstand()
finish('MY_AcademicSports')
