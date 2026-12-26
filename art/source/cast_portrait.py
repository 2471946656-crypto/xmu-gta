"""Facial shading, hand weighting, hairdressing and eyewear for the cast."""
from cast_base import *
from mathutils.bvhtree import BVHTree

def portrait(g):
 raw=np.load(ROOT/'refs/cast'/('female.npz' if g.female else 'male.npz'))
 g.shape=raw
 g.bone('Lids',(0,-.087,1.63),'Head',.014)
 g.use('Face','Head',1,.53)
 v=raw['v']+g.smile*raw['smile']+(.12 if g.female else .045)*raw['brow']+(.22 if g.female else .13)*raw['wide']
 x,y,z=v.T
 # A little variation in malar width and jawline between cast members.
 v[:,0]*=1+g.jaw*np.clip((1.63-z)/.091,0,1)**1.6
 col=np.repeat([rgb(g.skin)],len(v),axis=0)
 def tint(c,t):
  f=np.clip(t,0,1)[:,None];col[:]=col*(1-f)+np.array(rgb(c))*f
 def soften(a,b,w,h):
  return np.exp(-((abs(x)-a)/w)**2-((z-b)/h)**2)*(y<-.06)
 tint('aa4d3e',soften(.041,1.602,.027,.017)*(.39 if g.female else .25))
 tint('b95842',soften(0,1.59,.017,.016)*.22)
 tint('ab6043',soften(.03,1.630,.023,.012)*.5)
 tint('894532',soften(.030,1.636,.021,.005)*.47)
 tint('db7a5d',np.maximum((abs(x)-.065)/.023,0))
 tint('8b422a',np.clip((1.548-z)/.054,0,1)*.55)
 tint('ae4e46' if g.female else 'b66055',raw['lip']*.73)
 tint('611e1c',raw['seam']*.62)
 tint('69251d',soften(.009,1.583,.005,.003)*.76)
 col*=1-(np.clip((z-1.658)/.038,0,.53)+np.clip((y-.004)/.10,0,.38))[:,None]
 lid=np.clip(-raw['blink'][:,2]/.011,0,1)
 g.bind=[dual('Head','Lids',t) if z0>1.624 else dual('Chest','Head',smooth((z0-1.488)/.049)) for z0,t in zip(z,lid)]
 g.add('ffffff',v.tolist(),raw['f'].tolist(),col.tolist(),True)
 bvh=BVHTree.FromPolygons(v.tolist(),raw['f'].tolist())
 def project(x,z):
  q=bvh.ray_cast((x,-.30,z),(0,1,0))[0]
  return q.y if q else -.090
 eye=raw['eye'].copy()
 for s in [-1,1]:
  # Curved eyelids, limbal ring, iris and pupil with two asymmetric catchlights.
  g.use('Eyes','Head',0,.30)
  ex=s*eye[0];ey=eye[1]+.0001;ez=eye[2]-.0004
  rr=.01535 if g.female else .0159
  profiles=[(0,'15100f'),(.003,'130e0e'),(.0035,'41251b'),(.0055,'553123'),(.0061,'241819'),(.0064,'372824'),(.0067,'f4eae3'),(.010,'ded4cb'),(.013,'d0beb1'),(.015,'b9978c')]
  pts=[];faces=[];colors=[];n=22
  for j,(r,c) in enumerate(profiles):
   for i in range(n):
    a=tau*i/n
    pts.append((ex+cos(a)*r,ey-sqrt(rr*rr-r*r),ez+sin(a)*r))
    colors.append(mul(c,1-.22*sin(a)))
   if j:faces.extend([tuple(i+(j-1)*n for i in f[::-1]) for f in shell(n)])
  g.add('ffffff',pts,faces,colors,True)
  for dx,dz,r in [(-.0021,.0014,.00094),(.0018,-.0012,.00043)]:
   g.sphere('fff9f2',ex+dx,ey-sqrt(rr*rr-dx*dx-dz*dz),ez+dz,r,r*.42,r,7,4)
  lashes=sorted(raw['lashes'],key=lambda a:a[0])
  g.use('Lashes',lambda x,y,z:dual('Head','Lids',1-((abs(x)-.030)/.014)**2),0,.62)
  g.sweep('311917',[(s*x,y-.0018,z+.00036) for x,y,z in lashes],[.00022+.00062*sin(pi*i/(len(lashes)-1)) for i in range(len(lashes))],5)
  g.use('Brows','Head',0,.72)
  points=[];widths=[]
  for j in range(12):
   t=j/11;bx=s*(.014+.036*t);bz=1.642+(.006 if g.female else .005)*sin(t*2.95)-.001*t
   by=project(bx,bz)
   points.append((bx,by-.00065,bz));widths.append((.00183 if g.female else .0023)*(.59+.55*sin(t*3.8))*(1-.86*t**5))
  g.patch('362522' if g.female else '241d19',lambda u,v:(points[round(u*11)][0],points[round(u*11)][1]-.0004*sin(pi*v),points[round(u*11)][2]+(2*v-1)*widths[round(u*11)]),11,2,lambda u,v:.72+v*.5,reverse=s<0)
  # Small stud on the ear lobe.
  if g.female:
   g.use('Studs','Head',0,.23)
   g.sphere('f4d19e',s*.074,-.006,1.582,.0031,.0031,.0034,9,5)
 if g.glasses:
  g.use('Frames','Head',0,.32)
  for s in [-1,1]:
   thin=g.female;r=.00125 if thin else .00175
   frame='856341' if thin else '272326'
   def rim(t):
    u=pwr(cos(t),.91 if thin else .65);v=pwr(sin(t),.91 if thin else .67)
    return (s*(.032+.025*u),-.113+.005*u,1.628+.018*v+.0018*u)
   g.sweep(frame,[rim(tau*i/24) for i in range(24)],r,7,closed=True)
   g.sweep(frame,[(s*.055,-.108,1.638),(s*.061,-.106,1.638),(s*.070,-.038,1.631),(s*.073,-.008,1.631),(s*.074,.007,1.614)],r,7)
   g.box('cfa977',s*.058,-.108,1.638,.002,.0025,.003)
  g.sweep(frame,[(-.009,-.117,1.632),(0,-.12,1.634),(.009,-.117,1.632)],r,6)
 hair(g)

def hair(g):
 rng=random.Random(104+g.style)
 base=g.hair
 guard=g.job=='guard'
 short=not g.female
 # Broad scalp whorls and high-frequency filaments. Radius is fitted separately
 # at temple, frontal hairline and nape to keep the ears uncovered.
 def hairline(a):
  a=abs((a+pi)%tau-pi)
  return float(np.interp(a,[0,.34,.66,.96,1.07,1.14,1.22,1.35,1.6,1.78,2.06,2.45,pi],
     [1.69,1.685,1.678,1.658,1.631,1.601,1.613,1.638,1.639,1.629,1.581,1.559,1.552]))+.00076*sin(11*a+g.style)
 def cap(a,t,bump=0):
  h=hairline(a)
  H=.122 if guard else (.133 if short else .128)
  k=(1-t)*acos((h-1.628)/H)
  sinK=sin(k)**.81
  r=(.089 if short else .087)+bump+.0014*sin(23*a+4*t)+.0012*cos(9*a-2*t)
  return (r*sin(a)*sinK+.011*t*t*(.5 if short else -1),-.012-(r+.026)*cos(a)*sinK,1.628+H*cos(k)+bump*t)
 g.use('Silhouette','Head',2,.65)
 g.patch(base,lambda u,v:cap(u*tau,v),62,10,lambda u,v:(.82+.35*v)+.13*sin(18*tau*u+3*v))
 g.patch(base,lambda u,v:cap(u*tau,0,-.018*(1-v)),62,1,lambda u,v:.32+.5*v)
 if not guard:
  for i in range(35):
   a=tau*(i+.13*rng.random())/35
   curve=rng.uniform(-.44,.1) if short else rng.uniform(.04,.25)*(1 if i<18 else -1)
   c=mul(base,rng.uniform(1.22,2.2));w=rng.uniform(.0004,.0011)
   def fly(u,v):return cap(a+(u-.5)*w*21+curve*(v**1.16),v*.9+.04,.0013+.0009*sin(pi*v))
   g.patch(c,fly,1,7,lambda u,v:.44+.81*sin(pi*v))
 # Locks are elliptical swept hair ribbons with tapered tips and anisotropic highlights.
 def lock(p,width,aspect=.51,shade=1,steps=3):
  q=path(p,steps);n=len(q)
  radii=[width*(.08+.9*(1-(j/(n-1))**2.2)**.85) for j in range(n)]
  g.sweep(mul(base,shade),q,radii,6,aspect=aspect)
 if short and not guard:
  side=(-1 if g.style%2 else 1)
  for j in range(13):
   t=(j-5.5)/6.5
   k=.005*rng.random();low=1.655+(.007 if g.job=='volunteer' else .001)+k
   lock([(side*.013,-.044,1.742),(side*(-.023+.033*t),-.080,1.723+.006*sin(j)),
     (side*(-.029+.048*t),-.098+.025*t*t,1.689+.008*t),
     (side*(-.018+.049*t),-.104+.029*t*t,low+.012*t*t)],.011+rng.random()*.006,.68,.84+rng.random()*.78)
  for j in range(7):
   t=j/6
   lock([(side*.004,-.043,1.737),(side*(.038+.013*t),-.069,1.716),
     (side*(.048+.023*t),-.085+.022*t,1.685),(side*(.036+.041*t),-.089+.036*t,1.657-.022*t)],.011,.73,1+rng.random()*.62)
 if g.female:
  loose=g.job=='student'
  for s in [-1,1]:
   for j in range(5):
    u=j/5
    lock([(-.016,-.042,1.74),(s*(.035+.01*u),-.082,1.711+.007*u),
     (s*(.052+.017*u),-.084+.01*u,1.676-.01*u),
     (s*(.069+.005*u),-.054+.015*u,1.636),(s*.067,-.052+.024*u,1.57+.029*u if not loose else 1.482+.049*u)],
     .008 if loose else .0055,.48,.82+rng.random()*.86)
  for j in range(9):
   u=j/8
   lock([(-.024,-.083,1.72),(-.017,-.102,1.704),(.007+.014*u,-.110,1.688-.005*u),
    (.034+.006*u,-.103,1.681-.009*u),(.052+.008*u,-.09,1.672-.008*u)],.0043,.53,.89+rng.random()*.66)
  if loose:
   for j in range(25):
    a=1.32+(tau-2.64)*j/24;x=.083*sin(a);y=-.004-.096*cos(a)
    lock([(x*.74,y*.76,1.692),(x,y,1.645),(x*1.05,y+.006,1.561),
      (x*1.21,y+.033,1.481),(x*1.12,y+.024,1.405+.069*rng.random())],.026,.68,.68+rng.random()*.93)
  elif g.job=='staff':
   g.sphere(base,0,.094,1.622,.052,.043,.048,20,10)
   for j in range(11):
    a=tau*j/11
    lock([(.033*sin(a),.093,1.622+.041*cos(a)),(.042*sin(a+.26),.124,1.622+.034*cos(a+.26)),(.01*sin(a),.137,1.62+.015*cos(a))],.011,.61,.83+rng.random())
  else:
   g.bone('Tail',(0,.089,1.678),'Head',.03)
   g.use('Ponytail','Tail',2,.58)
   for i in range(12):
    a=tau*i/12;w=.018*rng.random()
    lock([(.004,.069,1.666),(.022*sin(a),.109,1.70+.02*cos(a)),(.033*sin(a),.141,1.648+.028*cos(a)),
      (.026*sin(a),.142+.019*cos(a),1.533),(.025*sin(a),.116+.023*cos(a),1.444+w),(.05*sin(a),.148+.024*cos(a),1.372+3*w)],.021,.76,.88+rng.random()*.9)
   g.use('Hair tie','Head',0,.49)
   g.tube('9b1623',(0,.093,1.68),(0,.10,1.686),.040,.039,18)

def hands(g,s,side,wrist):
 raw=g.shape
 hand=raw['hand'].copy()
 hand[:,0]*=s
 hand+=[s*wrist,0,.856]
 name='Hand'+side;f='Curl'+side;tip='Fold'+side;thumb='Thumb'+side
 g.bone(f,(s*-.004+s*wrist,0,.771),name,.024)
 g.bone(tip,(s*-.013+s*wrist,0,.742),f,.012)
 g.bone(thumb,(s*-.012+s*wrist,-.032,.812),name,.03)
 g.use('Hands',name,1,.60)
 weights=[];colors=[]
 for x,y,z in raw['hand']:
  isthumb=smooth((-x-.018)/.012)*smooth((-y-.024)/.014)*smooth((z+.101)/.018)
  curl=smooth((-z-.069)/.024);finger=smooth((-z-.107)/.024)
  if isthumb>.023:weights.append(dual(name,thumb,isthumb))
  elif z>0:weights.append(dual(name,'Fore'+side,smooth(z/.039)))
  elif finger>0:weights.append(dual(f,tip,finger))
  else:weights.append(dual(name,f,curl))
  colors.append(mix(g.skin,'bf5949',.22*smooth((-z-.06)/.077)+.18*(x<-.02)))
 g.bind=weights
 g.add('ffffff',hand.tolist(),raw['hf'][:,::s].tolist(),colors,True)
