"""Sepang residences, LY court blocks and D6 food hall."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from sepang import *

for key,x,z in [('D1',419,330),('D2',481,326),('D3',424,251),('D4',481,169),('D5',556,182)]:
    for offset in [-14,14]:
        wing(key+('S' if offset<0 else 'N'),x+offset,z,1.25,15,7,13,dorm=True)
    arcade(key+'Passage',x,z,1.25,3,0)
wing('D6',518,264,1.25,13,3,25,shop=True)
for i,(x,z) in enumerate([(478,-191),(485,-131),(547,-66),(498,4),(498,79),
                           (562,-220),(562,-146),(566,2),(568,95)]):
    wing('LY'+str(i+1),x,z,1.25,9,2 if i==2 else 5,18,dorm=True,shop=i in [2,4])
arcade('Cafe',495,255,1.25,10)
finish('MY_LifeDorms')
