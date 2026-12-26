"""Bake seamless game material channels from CC0 material samples in art/library.
Outputs in metres. Never use a campus reference photo as a source texture."""
from pathlib import Path
import numpy as np, cv2 as cv,json
from PIL import Image
base=Path(__file__).resolve().parents[2]
out=base/'public/materials'
lib=base/'art/library'
out.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(123)
def load(key,typ='Diffuse'):
 return cv.imread(str(next(lib.glob(f'{key}_{typ}.*'))),cv.IMREAD_COLOR)[:,:,::-1].astype('f')
def save(name,x,q=87):
 im=Image.fromarray(np.clip(x,0,255).astype('uint8'))
 im.save(out/(name+'.webp'),quality=q,method=5)
def periodic(a,s):
 k=int(s*3)*2+1
 p=np.pad(a,((k,k),(k,k)),mode='wrap')
 return cv.GaussianBlur(p,(k,k),s)[k:-k,k:-k]
def pbr(name,source,m,r=1.0,n=.75,tint=0.16,pow=1.,grout=0):
 d=load(source);v=d.mean(axis=2)
 ctr=(d-v[:,:,None])*tint
 # Value-neutral diffuse textures. Surface variation on dressed granite is separate from stone hue.
 diffuse=(v/max(v.mean(),1))**pow*m
 nor=load(source,'nor_gl')
 arm=load(source,'arm')
 if grout:
  g=periodic(v,1.8);diffuse-=grout*np.maximum(periodic(v,8)-g,0)
 diffuse=diffuse[:,:,None]+ctr
 save(name,diffuse,88)
 nor=(nor-127.5)/127.5
 nor[:,:,:2]*=n
 nor/=np.maximum(.002,np.linalg.norm(nor,axis=2,keepdims=True))
 # Green = tangent Y. Pack roughness in B to reconstruct normal.z per pixel.
 nor[:,:,2]=np.clip(arm[:,:,1]*r/127.5-1,-1,1)
 save(name+'-n',nor*127.5+127.5,90)
def rowcrop(name,source,w,h,ox,oy):
 x=load(source)[oy:oy+h,ox:ox+w]
 return x
def granite():
 # Inset seams follow each block; corner joints are modelled in Blender.
 source=load('granite_tile_03')
 # Use a continuous interior region of one tile only, with high-pass filtering.
 chip=source[24:488,25:306].mean(axis=2)
 chip=np.clip((chip-periodic(chip,6))/chip.std(),-2.5,2.5)
 a=np.zeros((1024,1024),dtype='f')
 for x in range(0,1024,256):
  for y in range(0,1024,128):
   v=int(rng.integers(8,318));u=int(rng.integers(2,21))
   a[y:y+128,x:x+256]=chip[v:v+128,u:u+256]
 chip=a+rng.normal(0,.22,a.shape)
 H,W=chip.shape
 y,x=np.mgrid[0:H,0:W]
 field=rng.normal(0,1,chip.shape)
 noise=lambda a:periodic(field,a)*a
 seed=noise(7)
 diffuse=185+chip*15.3+seed*5+noise(27)*4.1
 for key,joint in [('cut',False),('masonry',True),('clad',2)]:
  d=diffuse.copy()
  bump=chip*.82+seed*.22
  if joint:
   w=512 if joint==1 else 256;h=256 if joint==1 else 128
   xx=(x+(y//h%2)*(w//2 if joint==1 else 0))%w
   yy=y%h
   edge=np.minimum(np.minimum(xx,w-xx),np.minimum(yy,h-yy))
   grime=(np.maximum(0,1-edge/13)**1.8)*(14+noise(4)*9)
   j=np.clip(1-(edge+chip*.4)/(3.2 if joint==1 else 1.9),0,1)
   d=d*.98-j*79-grime+rng.normal(0,3.5,(H//h,W//w))[y//h,((x-xx)//w)%(W//w)]
   bump-=j*7
  xx=cv.Sobel(bump,cv.CV_32F if bump.dtype==np.float32 else cv.CV_64F,1,0)*.023
  yy=cv.Sobel(bump,cv.CV_32F if bump.dtype==np.float32 else cv.CV_64F,0,1)*.023
  save(key,np.stack([d,d-.8,d-2.2],2),86)
  save(key+'-n',np.stack([127.5-xx*127.5,127.5+yy*127.5,168+chip*20],2),86)
def skies():
 skydata={}
 for name,hdr,expo in [('day','kloofendal_48d_partly_cloudy_puresky',.59),('rain','kloofendal_overcast_puresky',.68),('night','qwantani_night_puresky',.26)]:
  env=cv.imread(str(lib/(hdr+'.hdr')),cv.IMREAD_UNCHANGED)[:,:,::-1]
  av=env.mean(axis=2); sy,sx=np.unravel_index(av.argmax(),av.shape); H,W=av.shape
  upper=env[:H//2]
  # Equirectangular sky with neutral ground for lighting probes, luminance bounded for mobile GPUs.
  e=env*(expo/np.percentile(upper,60))
  e[H//2:]=np.repeat(e[H//2-2:H//2-1],H//2,axis=0)*np.maximum(.11,1-np.linspace(0,6,H//2)[:,None,None])
  t=e/(e+.61)
  save('sky-'+name,255.*np.where(t<.0031308,t*12.92,1.055*t**(1/2.4)-.055),94)
  skydata[name]=[float(sx/W),float(sy/H)]
 print(skydata);(out/'sky.json').write_text(json.dumps(skydata))
if __name__=='__main__':
 skies();granite()
 pbr('tarmac','asphalt_02',127,.98,.74,.55,.8)
 pbr('sidewalk','concrete_pavement',166,1,.92,.43,1.3,.9)
 pbr('setts','granite_tile_04',148,1,.95,.33,.96,.36)
 pbr('bark','japanese_camphor_bark',135,1,1.18,.51,1.2)
 pbr('palm','palm_bark',157,1,.91,.6,1.1)
 pbr('grass','grass_ground',130,1,1.1,.59,1.45)
