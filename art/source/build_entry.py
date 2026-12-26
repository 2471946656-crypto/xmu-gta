import os,sys
sys.path.insert(0,os.path.abspath('art/source'))
from fabricate import *
import entry
clean(); random.seed(904)
entry.detail()
if hasattr(entry, "station"): entry.station()
save('Entry');export('Entry')
