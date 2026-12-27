import xml.etree.ElementTree as ET,numpy as np
import sys
from pathlib import Path

root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root))
from refs.terrain.xiangan_projection import ORIGIN, METRES_PER_DEGREE

tree=ET.parse(root/'refs/terrain/east.osm')
origin=np.array(ORIGIN)
scale=np.array(METRES_PER_DEGREE)
pts={n.get('id'):(np.array([float(n.get(k)) for k in ['lat','lon']])-origin)*scale for n in tree.findall('node')}
def local(n):
 return np.stack([pts[e.get('ref')] for e in n.findall('nd')])
for n in tree.findall('way'):
 p=local(n)
 a,b=p.min(axis=0),p.max(axis=0)
 if np.any(a>[258,40]) or np.any(b<[-154,-390]):continue
 t={e.get('k'):e.get('v') for e in n.findall('tag')}
 name=t.get('name',t.get('leisure',t.get('building',t.get('highway',''))))
 if not name:continue
 if not ('building' in t or 'leisure' in t or 'sport' in t or 'name' in t):continue
 if t.get('highway') and len(p)>22:continue
 print(n.get('id'),name,t.get('sport',''),t.get('building:levels',''),[int(v) for v in np.round([a[0],b[0],a[1],b[1]])],len(p), p.round().astype(int).tolist() if len(p)<18 else '')
