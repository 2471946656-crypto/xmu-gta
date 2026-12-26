"""Small-vehicle modelling kit, metre units. Each editable mesh is built in local +Z forward axes."""
from pathlib import Path
from math import sin,cos,pi,hypot,atan2,sqrt, radians
from mathutils import Matrix,Vector,Euler
import bpy as B, re, os
from fabricate import clean,register,parent,coll,Batch,ROOT,save,export
AXES=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
def world(x,y,z): return (x,-z,y)
def clean_studio():
 clean()
 register({
  'Claret':('91201E',.255,.33),'Ruby':('BC3327',.25,.31),
  'Pinstripe':('F8D792',.31,.41),'Badge':('E9A138',.25,.54),
  'Anodized':('454448',.39,.52),'Steel':('A2A8AF',.34,.62),
  'Chrome':('DFE4EA',.188,.785),'CastMetal':('777679',.56,.42),
  'Tire':('24252A',.82,0),'Tread':('1B1A1D',.9,0),'Cable':('1E1E1C',.49,.08),
  'Black':('18191A',.33,.06),'CreamRubber':('BCAC8A',.7,0),
  'Leather':('87482F',.56,.06),'Cordovan':('65341E',.46,.0),'Stitch':('E2BA82',.69,0),
  'Mesh':('3A3333',.54,.28),'Amber':('E47E14',.31,.14),'Reflect':('D44232',.26,.13),
  'Apron':('F1E7CF',.355,.24),'Enamel':('274951',.23,.44),'Aluminium':('C9C5BB',.4,.59),
  'Lens':('E7F0E9',.176,.25),'TurnLeft':('FF9C25',.19,.22),'TurnRight':('FF9C25',.19,.22),
  'MainLight':('F5F6DA',.125,.18),'Running':('FFF5DF',.126,.12),'RearLight':('AC151A',.221,.142),
  'Body':('85A0AD',.26,.25),'Roof':('6D8393',.26,.28),'Basket':('6D4122',.56,.01),
  'BasketRail':('BF8B4F',.47,.017),'Willow':('CB9A62',.47,.028),
  'Letter':('F2D88F',.34,.21),'OpaqueGlass':('273C50',.105,.36),
  'TintGlass':('55718B',.119,.12),'Cabin':('383B3C',.63,0),'Ivory':('C9B8A3',.575,.019),
  'Mirror':('B3D2E5',.06,.75),'Ice':('9BCCF4',.14,.54),
  'PlateGreen':('52B976',.42,0),'PlateYellow':('D6AE5B',.41,0),'PlateBlue':('30518D',.57,.05),
  'Ink':('181D28',.5,.04),'White':('ECE9DF',.44,.03),'Canvas':('465364',.72,0),
  'Patina':('553C2B',.52,.31),'Bronze':('C5904B',.27,.435),
 })
def rig(name,layer,loc=(0,0,0),ancestor=None):
 o=parent(name,layer,world(*loc));o.parent=ancestor
 return o

def around(steps,theta=2*pi,offset=0):
 return [offset+i*theta/steps for i in range(steps)]
def ellipse(pos,u,v,steps=36,theta=2*pi,offset=0):
 return [tuple(Vector(pos)+Vector(u)*cos(a)+Vector(v)*sin(a)) for a in around(steps,theta,offset)]
def bez(a,b,c,d,n=14):
 return [tuple((1-t)**3*Vector(a)+3*t*(1-t)**2*Vector(b)+3*t*t*(1-t)*Vector(c)+t**3*Vector(d)) for i in range(n+1) for t in [i/n]]
def move(p,x=0,y=0,z=0): return (p[0]+x,p[1]+y,p[2]+z)
def addpoint(p,q,s): return tuple(Vector(p).lerp(Vector(q),s))
def basis(direction):
 d=Vector(direction).normalized()
 a=(Vector((0,1,0)) if abs(d.y)<.9 else Vector((0,0,1))).cross(d).normalized()
 return (a,d.cross(a),d)

class Build(Batch):
 def __init__(self,origin=(0,0,0)):
  super().__init__()
  self.tr=AXES@Matrix.Translation(-Vector(origin))
 def finishpart(self,name,layer,parent,bevel=0,segments=2):
  return self.finish(name,layer,bevel,segments,parent,False)
 def curve(self,m,p0,p1,p2,p3,r=.002,steps=15,n=6,**kw):
  self.sweep(m,bez(p0,p1,p2,p3,steps),r,n=n,**kw)
 def spindle(self,m,center,axis,profile,n=24,closed=True,smooth=True,color=None):
  # Profile travels from the negative to the positive end of an axle along the exterior.
  u,v,w=basis(axis);c=Vector(center);pts=[];faces=[]
  for depth,r in profile:pts.extend([tuple(c+w*depth+u*(r*cos(a))+v*(r*sin(a))) for a in around(n)])
  size=len(pts)
  for i in range(len(profile) if closed else len(profile)-1):
   for j in range(n):
    a=i*n+j;b=i*n+(j+1)%n;faces.append((a,b,(b+n)%size,(a+n)%size))
  self.add(m,pts,faces,color=color,smooth=smooth)
 def rim(self,m,center,axis,r,w,depth,n=32,smooth=False):
  h=depth/2;self.spindle(m,center,axis,[(-h,r),(h,r),(h,r-w),(-h,r-w)],n,smooth=smooth)
 def torus(self,m,center,axis,r,t,n=36,k=6):
  self.spindle(m,center,axis,[(sin(a)*t,r+cos(a)*t) for a in around(k)],n=n)
 def rounded(self,m,center,dims,r,res=3,e=None,color=None):
  # Rounded cuboid as six joined offset patches. Smoothed patch normals for lacquered shells.
  half=[x*.5 for x in dims]
  r=min(r,min(half)*.97)
  c=Vector(center)
  mat=Euler(e).to_matrix() if e is not None else Matrix.Identity(3)
  dirs=([0,1,2],[1,2,0],[2,0,1]);verts=[];faces=[];keys={}
  def coords(h):
   p=[h-r+r*i/res for i in range(res+1)]
   return [-v for v in reversed(p)]+p
  for i,j,k in dirs:
   P=coords(half[i]);Q=coords(half[j])
   for sign in [-1,1]:
    ids=[]
    for a in P:
     for b in Q:
      p=[0,0,0];p[i]=a;p[j]=b;p[k]=sign*half[k]
      key=tuple(round(x,7) for x in p)
      if key not in keys:
       core=Vector([max(r-l,min(l-r,u)) for u,l in zip(p,half)])
       v=core+(Vector(p)-core).normalized()*r
       keys[key]=len(verts);verts.append(tuple(c+mat@v))
      ids.append(keys[key])
    N=len(Q)
    for a in range(len(P)-1):
     for b in range(N-1):
      q=a*N+b;faces.append(tuple(ids[t] for t in (q,q+N,q+N+1,q+1))[::sign])
  self.add(m,verts,faces,color,True)
 def loft(self,m,rows,axis='Y',closed=True,color=None,smooth=True):
  # Each row has a consistent sample count. Keep winding explicit from the first row.
  L=len(rows);N=len(rows[0]);faces=[]
  for j in range(L-1):
   for i in range(N if closed else N-1):
    a=j*N+i;b=j*N+(i+1)%N
    faces.append((a,b,b+N,a+N))
  self.add(m,[p for row in rows for p in row],faces,color,smooth)
 def cable(self,m,p,q,r=.002,n=6):self.tube(m,p,q,r,n=n,caps=False)
def label(name,layer,owner,text,center,right,up,size,material='Letter',font=None,depth=.0001):
 # Store letterforms directly in the GLB. No font or texture fetches during play.
 f=B.data.curves.new(name,'FONT');f.body=text;f.size=size;f.align_x='CENTER';f.align_y='CENTER'
 f.resolution_u=2;f.extrude=depth;f.bevel_depth=0;f.materials.append(B.data.materials[material])
 if font:f.font=B.data.fonts.load(str(font),check_existing=True)
 obj=B.data.objects.new(name,f);coll(layer).objects.link(obj)
 rt,ut=Vector(world(*right)).normalized(),Vector(world(*up)).normalized()
 obj.rotation_euler=Matrix([rt,ut,rt.cross(ut)]).transposed().to_euler()
 obj.location=world(*center);obj.parent=owner
 B.context.view_layer.objects.active=obj;obj.select_set(True);B.ops.object.convert(target='MESH');obj.select_set(False)
 return obj

def validate():
 for obj in B.data.objects:
  if obj.type=='MESH':
   if obj.data.validate(verbose=False):print('Validated edited mesh',obj.name)
   if not len(obj.data.vertices):raise ValueError('Empty mesh '+obj.name)

X=(1,0,0);Y=(0,1,0);Z=(0,0,1)

def signed_power(x,n):
 return abs(x)**n*(1 if x>0 else -1)
def shell_row(axis,pos,width,height,power=.64,n=16,rotation=0):
 # Positive winding viewed looking down the extrusion axis toward the origin.
 out=[]
 for t in around(n,offset=rotation):
  u=width*signed_power(cos(t),power);v=height*signed_power(sin(t),power)
  p=(u,v,0) if axis=='Z' else (u,0,-v) if axis=='Y' else (0,u,v)
  out.append(tuple(Vector(pos)+Vector(p)))
 return out

def shell(b,m,sections,axis='Z',power=.64,n=16,caps=True,color=None):
 # Sections are (centre, half-width, half-height, optional superellipse exponent).
 rows=[shell_row(axis,center,w,h,misc[0] if misc else power,n) for center,w,h,*misc in sections]
 b.loft(m,rows,color=color)
 if caps:
  b.panel(m,rows[0][::-1],color=color);b.panel(m,rows[-1],color=color)
 return rows

def body_z(b,m,x,profiles,n=18,power=.6):
 # profiles = list (z, height centre, width radius, thickness radius[, exponent])
 return shell(b,m,[((x,y,z),w,h,*p) for z,y,w,h,*p in profiles],'Z',power,n)
def body_y(b,m,x,profiles,n=18,power=.6):
 return shell(b,m,[((x,y,z),w,d,*p) for y,z,w,d,*p in profiles],'Y',power,n)

def tag(layer,parent,center,size,face,material='PlateGreen',slant=0):
 # Actual plate with rolled holder, fasteners and a labelled UV surface.
 w,h=size
 right=Vector((float(face),0,0));up=Vector((0,cos(slant),sin(slant)))
 normal=right.cross(up).normalized();c=Vector(center)
 b=Build()
 b.rounded('Black',center,(w+.014,h+.014,.018),.006,1,(slant,0,0))
 facepoint=c+normal*.0095
 pts=[facepoint+right*(w*x)+up*(h*y) for x,y in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]]
 b.panel(material,pts,uv=[(0,0),(1,0),(1,1),(0,1)])
 for side in [-1,1]:
  p=facepoint+right*(w*side*.428)+up*h*.38
  b.tube('Aluminium',p,p+normal*.002,.004,n=6)
 b.finish('Plate_'+parent.name+str(face),layer,parent=parent,uv=True)
