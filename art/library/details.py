import sys
sys.argv=sys.argv[:1]
from fetch import fetch,ThreadPoolExecutor,json
def get(k):
 s,key=k
 data=json.load(open(s+'.json'))[key]['1k']
 e='jpg' if 'jpg' in data else 'png'
 fetch(data[e]['url'],s+'_'+key+'.'+e)
with ThreadPoolExecutor(4) as pool:
 list(pool.map(get,[(s,key) for s in ['shrub_01','shrub_02','shrub_03','shrub_04','tree_small_02','island_tree_01','island_tree_03','jacaranda_tree'] for key in (['Diffuse','Alpha'] if 'shrub' in s else ['leaves_diff','leaves_alpha'])]))
