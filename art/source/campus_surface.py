"""Tile studies for the East Gate campus. Run via .venv/bin/python.
All colours, granite seams, fired ceramic section profiles and weathering are generated here.
Two maps per surface: sRGB diffuse and packed normal XY + roughness.
"""
from pathlib import Path
import numpy as np
from PIL import Image
import cv2
target=Path(__file__).resolve().parents[2]/'public/materials'
rng=np.random.default_rng(70232)
N=1024
Y,X=(np.indices((N,N),dtype='float32')+.5)/N
def noise(x,y=None):
 return cv2.remap(rng.normal(0,1,(y or x,x)).astype('float32'),X*x-.5,Y*(y or x)-.5,cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)
def out(name,grey,z,roughness,stretch=(1,1,1)):
 c=np.asarray(stretch)[None,None,:]*grey[:,:,None]
 slope=[(np.roll(z,1,axis)-np.roll(z,-1,axis))*.5 for axis in (1,0)]
 scale=np.sqrt(1+slope[0]**2+slope[1]**2)
 for suffix,pixels in [('',c),('-n',np.stack([128+127*slope[0]/scale,128+127*slope[1]/scale,255*roughness],2))]:
  Image.fromarray(np.clip(pixels,0,255).astype('uint8')).save(target/('campus-'+name+suffix+'.webp'),quality=91,method=5)
def smooth(x):
 x=np.clip(x,0,1)
 return x*x*(3-2*x)
def granite():
 # Four-by-six G623 panels. Mortar is slightly darkened in the damp recess.
 a=X*4; b=Y*6
 vein=noise(24,12)*.8+noise(128,42)*.5
 speck=noise(470)+.4*noise(N)
 seam=np.minimum(abs(a-np.round(a))*N/4,abs(b-np.round(b))*N/6)+speck*.1
 pores=np.maximum(0,speck-1.42)
 stone=rng.normal(0,4,(6,4))[b.astype(int),a.astype(int)]
 stain=(1-smooth(seam/5))*3
 rain=np.maximum(0,noise(110,7)-.92)
 grey=185+stone+speck*11-36*pores+vein*3-stain-5*rain
 grey*=.38+.62*smooth((seam-.68)/1.07)
 z=2.3*smooth((seam-.5)/1.9)+speck*.11+vein*.055
 out('granite',grey,z,.79-.44*pores+.09*vein,(1.02,1.0,.987))
def brick():
 # Warm red stretcher bond, narrow pointing inside the spandrel panels
 b=Y*21;a=X*8+(b//1%2)*.5
 grain=noise(N)
 soot=noise(61,9)
 d=np.minimum(abs(a-np.round(a))*N/8,abs(b-np.round(b))*N/21)+grain*.24
 clay=rng.normal(0,9,(21,8))[b.astype(int),a.astype(int)%8]
 joint=smooth((d-1.2)/1.31)
 c=(182+grain*4+clay+6*soot)*(.78+.22*joint)
 out('brick',c,noise(75)*.13+grain*.08+joint*1.9,.76+grain*.09,(1.08,.99,.96))
def pan():
 # Red pan-and-cover tiles run down the slope. Glazed lip shadow at each overlap
 a=X*12;b=Y*7
 patina=noise(14,24)
 granular=noise(240)
 tile=rng.normal(0,7,(7,12))[b.astype(int),((a+.50).astype(int))%12]
 pan=np.cos(2*np.pi*a)
 cap=np.maximum(0,pan)**.65
 step=b%1
 profile=cap*14+pan*2+step*3
 wear=np.maximum(0,noise(122,22))*2
 grey=160+granular*4+patina*3+cap*26+tile+step*18-65*np.exp(-step*29)-wear
 grey-=np.exp(-abs(pan)*5)*19
 out('roof',grey,profile+granular*.21,.62+.08*granular+.10*patina,(1.11,.98,.89))
if __name__=='__main__':
 granite();brick();pan()

def canopy():
 # Low-frequency parallax proxy for a reflected avenue. The blue channel is
 # a matt sky mask, green is leaf luminance and red is reserved for stems.
 import math,random
 r=random.Random(726)
 H,W=512,1536
 im=np.zeros((H,W,3),np.uint8)
 def knot(x,z,radius,shade):
  a=round(radius)
  for i in (-W,0,W):
   p=(round(x+i),round(z))
   cv2.ellipse(im,p,(max(1,a),max(1,round(.7*a))),r.randrange(180),0,360,(17,round(shade),255),-1,cv2.LINE_AA)
 def segment(p0,p1,width,shade):
  for j in (-W,0,W):
   p,q=[(round(a+j),round(b)) for a,b in (p0,p1)]
   cv2.line(im,p,q,(shade,12,255),max(1,round(width)),cv2.LINE_AA)
 def crown(x,z,size,base):
  def branch(x,z,radius,angle,n):
   x1=x+radius*math.sin(angle)
   z1=z+radius*math.cos(angle)
   segment((x,z),(x1,z1),radius*.062,26)
   if n>0:
    for q in [-1,1]:branch(x1,z1,radius*r.uniform(.55,.77),angle+q*r.uniform(.29,.87),n-1)
   else:
    for i in range(25):
     a=r.random()*math.tau
     sx=x1+size*r.gauss(0,.088)
     sz=z1+size*r.gauss(0,.064)
     knot(sx,sz,r.uniform(1.3,7),base+r.uniform(-15,20))
  segment((x,3),(x,z),size*.063,33)
  for a in [-.95,-.51,0,.51,.96]:branch(x,z,size*.445,a,4)
 def palm(x,z,radius):
  segment((x-10,0),(x,z),9,62)
  segment((x,z-22),(x,z+1),14,45)
  for j in range(18):
   a=j/18*math.tau
   lift=r.uniform(.5,1)
   length=r.uniform(.74,1.02)
   off=r.uniform(-.27,.41)
   prev=(x,z)
   for k in range(1,22):
    t=k/22
    x0=x+math.cos(a)*length*radius*t
    z0=z+radius*(off*t+lift*t*(1-t)*1.79-.56*t*t)
    segment(prev,(x0,z0),2,36)
    span=radius*(.03+.11*math.sin(t*math.pi)**.78)
    knot(x0+r.gauss(0,2),z0-r.random()*span,span*.5,59+r.uniform(-11,31))
    prev=(x0,z0)
 for i in range(8):crown(i*W/8+35*r.random(),r.uniform(43,70),r.uniform(57,122),79)
 for i in range(6):palm(i*W/6+25*r.random(),r.uniform(201,328),r.uniform(71,107))
 for i in (1,6,10):crown(i*W/13,r.uniform(69,126),r.uniform(124,186),69)
 Image.fromarray(im).save(target/'campus-canopy.webp',quality=93,method=6)
if __name__=='__main__':canopy()
