"""XMUM A wings. Gate at (0,0), main entrance facing south."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from sepang import *
from sepang_halls import great_hall, school

for key,x,z,n in [('A1',150,-180,14),('A2',175,-111,13),
                  ('A4',195,65,12),('A5',182,137,13)]:
    school(key,x,z,2.1,n,19)
    for u in [-1,1]:
        school(key+'_'+('W' if u<0 else 'E'),x+20,z+u*(2*n-6),2.1,3,16)
great_hall(198,-22,2.1)
for s in [-1,1]:
    school('A3'+('W' if s<0 else 'E'),205,-22+s*33,2.1,4,23)
    arcade('Portico'+str(s),176,-22+s*34,2.1,7)
m=Batch()
for u in [-14,-6,6,14]:
    column(m,u,0,6.2)
    blocks.append([0,u,1,1])
m.box(STONE,0,0,6.25,31,2.4,.64)
m.box(BRICK,0,-1.26,6.25,20,.23,.91)
roof(m,32,4,6.84,1.19)
put('Arrival',lambda:m,'MainGate',0,0,0)
labels.append(['XMUM',-1.41,0,6.25])
finish('MY_CentralAxis')
