"""Extract just cranial and hand topology from CC0 MakeHuman data for our custom rig.
Obtain https://codeload.github.com/makehumancommunity/mpfb2/zip/30c159e4632ce72a6c0c6ec9650987cf432608cc
as refs/cast/mpfb.zip then run via Python/NumPy from repository root.
No importer/add-on code is used.
"""
import zipfile,json,gzip,sys,io
import numpy as np
np.set_printoptions(suppress=True,precision=3)
archive=zipfile.ZipFile('refs/cast/mpfb.zip')
prefix=archive.namelist()[0]+'src/mpfb/data/'
def read(k):return archive.read(prefix+k)
groups=json.loads(read('mesh_metadata/basemesh_vertex_groups.json'))
def ids(k):return np.array([i for a,b in groups[k] for i in range(a,b+1)])
v=[];f=[]
g=''
for s in read('3dobjs/base.obj').decode().splitlines():
 if s.startswith('v '):v.append(list(map(float,s.split()[1:4])))
 if s.startswith('g '):g=s.split()[1]
 if s.startswith('f ') and g=='body': f.append([int(x.split('/')[0])-1 for x in s.split()[1:]])
base=np.array(v)
faces=np.array(f)
def target(k):
 t=np.zeros_like(base)
 a=np.loadtxt(io.BytesIO(gzip.decompress(read('targets/'+k+'.target.gz'))))
 t[a[:,0].astype(int)]=a[:,1:]
 return t
def subject(gender):
 return base+target('macrodetails/asian-'+gender+'-young')
def compact(indices):
 f=faces[np.isin(faces,indices).all(axis=1)]
 i=np.unique(f)
 return i,np.searchsorted(i,f).astype(np.uint16)
def unit(a):return a/np.linalg.norm(a)
def extract(gender):
 p=subject(gender)
 j=lambda key:p[ids('joint-'+key)].mean(0)
 adult=gender=='male'
 scale=.103 if adult else .112
 eye=j('l-eye')
 h=j('head')
 delta=lambda x:x[:,[0,2,1]]*[scale,-scale,scale]
 head=lambda x:delta(x-[0,eye[1],h[2]])+np.array([0,-.011,1.629])
 norm=head(p)
 # Mask out below the jaw and retain a short neck flange. Body geometry is excluded.
 i,face=compact(np.flatnonzero(norm[:,2]>1.49))
 exp=lambda k:target('expression/units/asian/'+k)
 eyelid=delta(exp('eye-left-closure')+exp('eye-right-closure'))
 smile=delta(exp('mouth-corner-puller'))
 brow=delta(exp('eyebrows-right-up')+exp('eyebrows-left-up'))
 openeye=delta(exp('eye-left-opened-up')+exp('eye-right-opened-up'))
 # At the far side of the mouth cavity the low painted value keeps the smile natural.
 x,y,z=norm[i].T
 mouth=norm[474]
 lip=np.exp(-((abs(x)/.025)**5+((z-mouth[2]-.001)/.0109)**4))*(y<-.084)
 seam=np.exp(-((abs(x)/.028)**6+((z-mouth[2]+.001)/.0048)**2))*(y<-.084)
 nose=norm[294]
 # Left hand. +X faces out, -Y thumb edge, fingers down.
 l=j('l-hand')
 finger=lambda i,k:j('l-finger-%d-%d'%(i,k))
 down=unit(finger(3,1)-l)
 front=unit(finger(2,1)-finger(5,1))
 right=unit(np.cross(-down,front))
 front=unit(np.cross(right,-down))
 hand=lambda a:(a-l)@np.stack((right,-front,-down)).T*(.095 if adult else .108)
 hands=hand(p)
 x,y,z=hands.T
 k,hface=compact(np.flatnonzero((z<.042)&(z>-.23)&(abs(x)<.083)&(abs(y)<.095)))
 fi=hand(np.array([[finger(n,m) for m in range(1,5)] for n in range(1,6)]))
 result=dict(v=norm[i],f=face,blink=eyelid[i],smile=smile[i],brow=brow[i],
   wide=openeye[i],lip=lip,seam=seam,mouth=mouth,nose=nose,eye=head(eye[None])[0],
   lashes=norm[ids('helper-l-eyelashes-2')[:13]],hand=hands[k],hf=hface,fingers=fi)
 for key,val in result.items():
  if val.dtype.kind=='f':result[key]=val.astype('f')
 np.savez_compressed('refs/cast/'+gender+'.npz',**result)
 print(gender,len(i),len(k),mouth,nose,result['eye'],hands[k].min(0),hands[k].max(0))
if __name__=='__main__':
 for gender in ('male','female'):extract(gender)
