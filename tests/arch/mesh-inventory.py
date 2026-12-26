from pathlib import Path
import json,sys
for f in Path('public').glob('Campus*.glb'):
 tri=0;calls=0
 with f.open('rb') as fp:
  fp.seek(12)
  n=int.from_bytes(fp.read(4),'little')
  fp.seek(20)
  g=json.loads(fp.read(n))
  print(f)
  for node in g['nodes']:
   if 'mesh' not in node:continue
   name=node['name']
   ps=g['meshes'][node['mesh']]['primitives']
   faces=sum(g['accessors'][p['indices']]['count']//3 for p in ps)
   tri+=faces
   calls+=len(ps)
   print(f'{name:22} {faces:6}t {len(ps):2}  {tuple(round(k,1) for k in node.get("translation",[]))}')
  print('triangles',tri,'calls',calls)
