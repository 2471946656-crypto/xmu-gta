"""Bake a metre-based digital terrain model and plot the public observations and the road fit.
Run with .venv/bin/python refs/terrain/profile.py. No satellite imagery used."""
from pathlib import Path
import json,gzip,math
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, percentile_filter
from scipy.interpolate import PchipInterpolator
import matplotlib as mpl
mpl.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager
if __package__:
    from .xiangan_projection import ORIGIN, METRES_PER_DEGREE
else:
    from xiangan_projection import ORIGIN, METRES_PER_DEGREE
base=Path(__file__).parent
root=base.parents[1]
dsm=np.asarray(Image.open(base/'cop30.tif')).astype(float)
hist=np.frombuffer(gzip.open(base/'N24E118.hgt.gz','rb').read(),dtype='>i2').reshape(3601,3601).astype(float)
lat,lon=ORIGIN
sx,sz=METRES_PER_DEGREE
origin=[(25-lat)*3600,round(lon-118,8)*3600]
def sample(data,n,e):
    n,e=np.broadcast_arrays(n,e)
    return map_coordinates(data,[origin[0]-n*(3600/sx),origin[1]+e*(3600/sz)],order=1)
x=np.arange(-2400,3150,30);z=np.arange(-3150,2100,30)
N,E=np.meshgrid(x,z)
raw=sample(dsm,N,E)
# Retain the ridge profile but favour the lower neighbourhood envelope over buildings.
sm=gaussian_filter(.21*raw+.79*percentile_filter(raw,percentile=35,size=(3,3)),.77)
datum=15.52
# 2024 site drawing and field photos show a graded athletics field and level gate
# apron. Keep those level and fit the rest to the NEWER DSM. Heights are estimates.
s=np.array([0,5.1,12,25,35,39,53,78,98,120,154,176,205,230,251,273,291,322,347,395,430])
y=np.array([0,0,-.066,-.281,-.351,-.351,-.356,-.309,-.273,-.372,-.587,-.5,-.724,-.994,-1.328,-1.395,-1.453,-1.69,-1.762,-1.79,-1.838])
road=PchipInterpolator(s,y)
d=np.arange(0,430.01,.25)
out=dict(spacing=30,ox=int(x[0]),oz=int(z[0]),nx=len(x),nz=len(z),grid=np.rint(10*(sm-datum)).astype(int).flatten().tolist(),grade=np.rint(10000*road(d)).astype(int).tolist())
(root/'src/scene/survey.json').write_text(json.dumps(out,separators=(',',':')))
f=font_manager.FontProperties(fname='/System/Library/Fonts/STHeiti Light.ttc')
font_manager.fontManager.addfont(f.get_file())
mpl.rcParams.update({'font.family':f.get_name(),'axes.unicode_minus':False,'axes.spines.top':False,'axes.spines.right':False,'axes.edgecolor':'#9dafac','axes.labelcolor':'#354752','xtick.color':'#425651','ytick.color':'#425651','font.size':10.5})
fig=plt.figure(figsize=(14,10.2),layout='constrained')
fig.patch.set_facecolor('#f9f9f4')
spec=fig.add_gridspec(3,2,height_ratios=(.18,1,.64),width_ratios=(1.1,1))
tit=fig.add_subplot(spec[0,:]);tit.axis('off')
tit.text(.005,.69,'翔安校区   /   地表高程与东门纵坡',color='#1e3a36',fontsize=21,weight='bold')
tit.text(.005,.15,'以东门拱门中线为局部原点    ·    向西沿敬贤路为正里程    ·    图中均为米    ·    地表模型含树冠和屋顶，仅用来估计趋势',color='#465a5f',fontsize=12)
palette=mpl.colors.LinearSegmentedColormap.from_list('campus',['#c3d8d6','#d9ebdd','#c2dbb3','#99bf87','#7b9b75','#6c7d58','#afa078','#d2be97','#f2e3c7'])
for j in range(2):
 ax=fig.add_subplot(spec[1,j])
 if j==0:
  xlim=(-2270,160);ylim=(-713,1390);floor=7;ceil=89;interval=5;matrix=sm
  ax.set_title('01    校区及周围山地  /  5 m 等高距',loc='left',fontsize=13.2,pad=12)
  a,b=np.meshgrid(np.arange(-2300,200,9),np.arange(-730,1420,9))
 else:
  xlim=(-445,64);ylim=(-180,263);floor=12;ceil=18;interval=1;matrix=gaussian_filter(raw,.59)
  ax.set_title('02    敬贤路东段  /  1 m 等高距，插值示意',loc='left',fontsize=13.2,pad=12)
  a,b=np.meshgrid(np.arange(-450,80,3),np.arange(-185,277,3))
 m=map_coordinates(matrix,[(a-z[0])/30,(b-x[0])/30],order=3)
 levels=np.arange(floor,ceil+.01,interval)
 cs=ax.contourf(a,b,m,levels=np.linspace(floor,ceil,80),cmap=palette,extend='both')
 cc=ax.contour(a,b,m,levels=levels,colors='#283d34',alpha=.68,linewidths=.48)
 ax.clabel(cc,inline=True,fontsize=8,colors='#183632')
 ax.plot([0,-339],[0,0],lw=2.65 if j else 2,c='#cc472f')
 ax.scatter([0,-339],[0,0],s=34,c='#c5301c',zorder=6,edgecolor='#fff')
 ax.annotate('东门',(0,0),xytext=(-5,11),textcoords='offset points',fontweight='bold',ha='center',color='#5c251c')
 ax.annotate('环岛',(-339,0),xytext=(-4,10),textcoords='offset points',ha='right',color='#5c251c')
 ax.set_xlim(*xlim);ax.set_ylim(*ylim);ax.set_aspect('equal');ax.set_facecolor('#e3eada')
 for X,Y,txt in ([(-935,-184,'德旺图书馆'),(-940,101,'湖区'),(-1364,832,'北侧山体'),(-1457,189,'西部丘陵'),(-559,454,'宿舍组团')] if j==0 else [(-96,120,'一期运动场'),(-90,-86,'能源材料大楼'),(-236,59,'篮球场'),(-255,-104,'和木楼组团')]):
  ax.text(X,Y,txt,ha='center',va='center',color='#1e342e',fontsize=10,bbox=dict(boxstyle='round,pad=.25',fc='#f5f5ed',alpha=.85,ec='none'))
 ax.annotate('N',xy=(.957,.95),xytext=(.957,.851),xycoords='axes fraction',arrowprops={'color':'#142c36','width':1,'headlength':8,'headwidth':5},ha='center',color='#142c36')
 ax.set_xlabel('东西向相对位置  /  m');ax.set_ylabel('南北向相对位置  /  m')
ax=fig.add_subplot(spec[2,:]);ax.set_facecolor('#f9f9f4')
r=np.arange(0,358,2)
ranges=np.vstack([sample(dsm,k,-r) for k in [-15,0,15]])
ax.fill_between(r,ranges.min(axis=0),ranges.max(axis=0),color='#97a9a0',alpha=.24,label='中心线两侧 15 m 采样范围')
m=np.arange(0,358,sz/3600)
ax.plot(m,sample(dsm,0,-m),'o--',color='#4a7968',ms=5,lw=1.25,label='Copernicus GLO-30 中线插值')
ax.plot(r,sample(hist,0,-r),':',color='#9a8361',lw=1.55,label='Mapzen 早期地表参考')
ax.plot(r,datum+road(r),color='#d74a31',lw=2.9,label='游戏路面估计曲线')
ax.set_xlim(0,356);ax.set_ylim(11.45,21.29);ax.grid(axis='y',color='#d2dad3',lw=.63)
for z,t in [(11,'南强东路'),(37,'迎新棚'),(88,'5 号楼'),(158,'支路'),(235,'球场'),(339,'群贤东路')]:
 ax.axvline(z,lw=.7,color='#a6b3ae',ls='--')
 ax.text(z,11.8,t,ha='center',color='#1e3435',fontsize=9)
ax.set_title('03    东门至环岛中心线  /  拟合后相对落差约 1.75 m，竖向比例已放大',loc='left',fontsize=13.2,pad=13)
ax.set_ylabel('高程参考值  /  m');ax.set_xlabel('自东门起沿路向西距离  /  m')
ax.legend(loc='upper right',framealpha=0,fontsize=10,ncols=2)
fig.text(.026,-.019,'Source  •  Mapzen Terrain Tiles / SRTM, OpenStreetMap contributors, Xiamen University, Copernicus GLO-30.  Not a cadastral survey.',fontsize=8.5,color='#576b67')
fig.text(.026,-.035,'produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.',fontsize=7.5,color='#576b67')
fig.savefig(base/'翔安地形与敬贤路纵坡.png',dpi=155,bbox_inches='tight',pad_inches=.28)
print('grade min,max',float(road.derivative()(d).min()),float(road.derivative()(d).max()))
print('profile [metres from gate, relative height]', list(zip(s.tolist(), y.tolist())))
