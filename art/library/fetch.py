"""Local development copies of Poly Haven CC0 surfaces. No runtime dependency."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import subprocess,json,sys,os
os.chdir(Path(__file__).parent)
def fetch(url,p):
 p=Path(p);p.parent.mkdir(parents=True,exist_ok=True)
 if not p.exists():
  subprocess.run(['curl','--retry','2','--max-time','90','-fsSL','-A','XmuEast/0.2 campus game material study',url,'-o',str(p)+'.part'],check=True)
  Path(str(p)+'.part').rename(p)
 return p
def collect(s):
 try:
  res='1k'
  if ':' in s:s,res=s.split(':')
  a=json.load(open(fetch('https://api.polyhaven.com/files/'+s,s+'.json')))
  if 'hdri' in a:
   h=a['hdri'][res]['hdr'];fetch(h['url'],s+'.hdr')
  else:
   if s in ('island_tree_01','shrub_01','shrub_02','tree_small_02','island_tree_03','jacaranda_tree','periwinkle_plant','shrub_03','shrub_04'):
    print(s,[n for n in a if 'diff' in n.lower() or 'alpha' in n.lower()],flush=True)
    return
   for key in ('Diffuse','nor_gl','arm'):
    if key not in a:continue
    m=a[key][res];k=next(k for k in ['jpg','png'] if k in m)
    fetch(m[k]['url'],s+'_'+key+'.'+k)
  print(s,'ok',flush=True)
 except Exception as e:print('failure',s,e,flush=True)
with ThreadPoolExecutor(4) as pool:list(pool.map(collect,sys.argv[1:]))
