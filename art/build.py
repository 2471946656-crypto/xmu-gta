import sys,os
sys.path.insert(0,os.path.abspath('art/source'))
from fabricate import *
from gate import make_gate
clean();random.seed(1877);make_gate()
save('Jingxian');export('Gate')
