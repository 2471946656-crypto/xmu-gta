import xml.etree.ElementTree as ET, numpy as np
from pathlib import Path
o=ET.parse(Path(__file__).parent/'east.osm')
nodes={n.get('id'):(float(n.get('lat')),float(n.get('lon'))) for n in o.findall('node')}
def attrs(a):return {e.get('k'):e.get('v') for e in a.findall('tag')}
def way(n):
 return np.array([nodes[e.get('ref')] for e in n.findall('nd')])
def local(a):return np.round((np.array(a)-[24.610522,118.315232])*[110781,101248],1)
for n in o.findall('node'):
 t=attrs(n);pt=local(nodes[n.get('id')])
 if '东门' in t.get('name','') or abs(pt[0])<25 and abs(pt[1])<50: print(n.get('id'),t.get('name'),t.get('barrier'),pt)
for n in o.findall('way'):
 t=attrs(n);w=way(n);p=local(w)
 if any(q in t.get('name','') for q in ['敬贤','能源','运动场','沙美路','群贤','东门','材料']) or t.get('junction')=='roundabout' or ('highway' in t and min(abs(p[:,0]))<19 and min(p[:,1])<15):print(n.get('id'),t.get('name'),t.get('highway'),t.get('junction'),p.min(axis=0),p.max(axis=0),len(p),p[::max(1,len(p)//5)].tolist()[:6])
