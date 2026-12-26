"""Studio cast, in metres. +X is the subject's left, -Y is forward, Z up.
Each garment and accessory has an editable vertex group on the bound costume.
The 'Finish' UV layer stores palette slot / roughness, not projected image UVs.
"""
from fabricate import *
from math import tau, exp, acos, floor, copysign
import numpy as np
from collections import defaultdict
from functools import lru_cache

def sat(x):return max(0,min(1,float(x)))
def smooth(x):
 x=sat(x);return x*x*(3-2*x)
def frac(a,b,t):return a+(b-a)*t
def mul(c,k):
 return tuple(max(0,min(1,float(x*k))) for x in rgb(c))
def mix(a,b,t):return tuple(frac(x,y,sat(t)) for x,y in zip(rgb(a),rgb(b)))
def dual(a,b,t):
 t=sat(t)
 return a if t<.002 else (b if t>.998 else {a:1-t,b:t})
def pwr(x,p):return copysign(abs(x)**p,x)
def path(points,count=4):
 out=[]
 v=[Vector(p) for p in points]
 for i,(a,b) in enumerate(zip(v,v[1:])):
  c=.5*(b-v[max(0,i-1)]);d=.5*(v[min(len(v)-1,i+2)]-a)
  for j in range(count):
   t=j/count;u=t*t
   out.append((2*t-3)*u*(a-b)+a+t*(t-1)**2*c+u*(t-1)*d)
 return out+[v[-1]]

class Tailor(Batch):
 def __init__(self,tag):
  super().__init__()
  self.tag=tag;self.bind='Pelvis';self.weights=[];self.parts=defaultdict(list)
  self.bones={};self.use('Detail');self.finishValues=[]
 def use(self,part,bind=None,slot=0,rough=.72):
  if bind is not None:self.bind=bind
  self.part=part;self.surface=(slot/16,rough)
 def bone(self,name,pos,par=None,length=.05):
  self.bones[name]=(tuple(pos),par,length)
 def add(self,m,v,f,color=None,smooth=False,uv=None):
  k=len(self.v);self.parts[self.part].extend(range(k,k+len(v)))
  if isinstance(color,list):col=[mul(m,c) if isinstance(c,(float,int)) else rgb(c) for c in color]
  else:col=mul(m,self.tone if color is None else color)
  super().add('Cast',v,f,col,smooth)
  self.finishValues.extend([self.surface]*len(v))
  if callable(self.bind):self.weights.extend([self.bind(*p) for p in self.v[k:]])
  elif isinstance(self.bind,list):self.weights.extend(self.bind)
  else:self.weights.extend([self.bind]*len(v))
 def loft(self,m,rows,n=18,power=1,fold=None,seal=True):
  """Rows progress bottom to top. z,x,y,lateral radius,depth radius,optional edge tint."""
  v=[];f=[];c=[]
  for j,row in enumerate(rows):
   z,x,y,w,d=row[:5]
   for i in range(n):
    a=tau*i/n;u=pwr(sin(a),power);t=-pwr(cos(a),power)
    pos=(x+w*u,y+d*t,z)
    col=row[5] if len(row)>5 else 1.
    if fold:
     pos,shade=fold(pos,a,u,t,j);col*=shade
    v.append(pos);c.append(float(col))
   if j:f.extend([tuple(i+(j-1)*n for i in q) for q in shell(n)])
  self.add(m,v,f,c,True)
  if seal:
   for j in [0,len(rows)-1]:
    self.add(m,v[j*n:j*n+n],[tuple(range(n))[::(-1 if j==0 else 1)]],c[j*n:j*n+n])
 def patch(self,m,fun,nx,ny,shade=None,reverse=False):
  v=[];f=[];c=[]
  for j in range(ny+1):
   for i in range(nx+1):
    t=i/nx;u=j/ny
    v.append(fun(t,u));c.append(float(shade(t,u) if shade else 1))
    if i and j:
     k=len(v)-1;q=(k-nx-2,k-nx-1,k,k-1)
     f.append(q[::-1] if reverse else q)
  self.add(m,v,f,c,True)
 def stitch(self,m,fn,r=.0013,count=14,n=5,aspect=1):
  self.sweep(m,[fn(i/count) for i in range(count+1)],r,n=n,aspect=aspect)
 def ribbon(self,m,p,width=.015,depth=.002):
  pts=path(p,3)
  self.patch(m,lambda u,v:tuple(pts[round(v*(len(pts)-1))]+Vector(((u-.5)*width,-depth*(1-(2*u-1)**2),0))),4,len(pts)-1,lambda u,v:1-.35*abs(2*u-1),False)
 def text(self,m,label,fn):
  v,f=lettering(label)
  self.add(m,[fn(x,z) for x,z in v],f)
 def build_mesh(self,group):
  ob=self.finish(self.tag+'_Near',group,uv=False)
  mesh=ob.data
  attr=mesh.uv_layers.new(name='Finish')
  vals=np.array(self.finishValues,dtype='f')
  idx=np.empty(len(mesh.loops),dtype=np.int32)
  mesh.loops.foreach_get('vertex_index',idx)
  attr.data.foreach_set('uv',vals[idx].reshape(-1))
  for key,ids in self.parts.items():
   ob.vertex_groups.new(name='Wardrobe • '+key).add(ids,1,'REPLACE')
  return ob
 def rig(self,offset=0):
  name=self.tag
  group=name+' • Tailoring'
  ob=self.build_mesh(group)
  data=B.data.armatures.new(name+'_Rig')
  arm=B.data.objects.new(name+'_Rig',data);coll(group).objects.link(arm)
  B.context.view_layer.objects.active=arm;arm.select_set(True)
  B.ops.object.mode_set(mode='EDIT')
  edit={}
  for key,(pos,par,length) in self.bones.items():
   b=edit[key]=data.edit_bones.new(name+'_'+key)
   b.head=pos;b.tail=Vector(pos)+Vector((0,0,length))
   if par:b.parent=edit[par]
  B.ops.object.mode_set(mode='OBJECT');arm.select_set(False)
  data.display_type='STICK';arm.show_in_front=False
  sets=defaultdict(lambda:defaultdict(list));assert len(self.weights)==len(self.v)
  for i,w in enumerate(self.weights):
   if isinstance(w,str):sets[w][1].append(i)
   else:
    for key,val in w.items():sets[key][round(val,3)].append(i)
  for key,groups in sets.items():
   assert key in self.bones,key
   vg=ob.vertex_groups.new(name=name+'_'+key)
   for val,ids in groups.items():
    if val>0:vg.add(ids,val,'REPLACE')
  for lod,amount in [('Middle',.176),('Far',.048)]:
   other=ob.copy();other.data=ob.data.copy()
   other.name=name+'_'+lod;other.data.name=other.name
   coll(group).objects.link(other)
   mod=other.modifiers.new('Distance silhouette','DECIMATE');mod.ratio=amount;mod.use_collapse_triangulate=True
   B.context.view_layer.objects.active=other
   B.ops.object.modifier_apply(modifier=mod.name)
   other.data.validate(clean_customdata=False);other.data.update()
   other.parent=arm
   mod=other.modifiers.new('Costume binding','ARMATURE');mod.object=arm
   other.hide_set(True)
  ob.parent=arm
  mod=ob.modifiers.new('Costume binding','ARMATURE');mod.object=arm
  arm.location.x=offset
  return arm

@lru_cache(None)
def lettering(s):
 # Contour meshes for stitched volunteer patches are bent onto each coat individually.
 fontpath='/System/Library/Fonts/STHeiti Medium.ttc'
 if not os.path.isfile(fontpath):fontpath=os.environ['CAST_HAN_FONT']
 data=B.data.curves.new('Embroidery','FONT')
 data.body=s;data.font=B.data.fonts.get('CastHan') or B.data.fonts.load(fontpath)
 data.font.name='CastHan';data.resolution_u=2;data.fill_mode='FRONT'
 obj=B.data.objects.new('Embroidery',data);B.context.scene.collection.objects.link(obj)
 B.context.view_layer.update()
 a=obj.evaluated_get(B.context.evaluated_depsgraph_get())
 mesh=a.to_mesh()
 pts=np.array([v.co[:] for v in mesh.vertices])
 pts=(pts[:,:2]-pts[:,:2].min(0))/np.maximum(np.ptp(pts[:,:2],axis=0),1.e-6)
 f=[tuple(p.vertices) for p in mesh.polygons if p.normal.z>0]
 a.to_mesh_clear();B.data.objects.remove(obj,do_unlink=True);B.data.curves.remove(data)
 return pts,f
