"""Diagnostic section through the hand. Units are millimetres in bind space."""
import numpy as np
def smooth(x):
 t=np.clip(x,0.,1.);return t*t*(3-2*t)
def R(p,c,a):
 sn,cs=np.sin(a),np.cos(a)
 return (p-c)@np.array([[cs,sn],[-sn,cs]])+c
def hand(gender,curl=1.071,fold=1.051,thumb=.445):
 data=np.load('refs/cast/'+gender+'.npz')
 x,y,z=data['hand'].T
 wt=smooth((-x-.018)/.012)*smooth((-y-.024)/.014)*smooth((z+.101)/.018)
 wc=smooth((-z-.069)/.024);wf=smooth((-z-.107)/.024)
 p=np.array([x,z,-y]).T*1e3
 flip=np.array(p[:,[0,2]])
 q=R(flip,[-12,32],-thumb)
 lt=np.where(wt>.023,wt,0)[:,None]
 p[:,[0,2]]=flip+(q-flip)*lt
 unbent=p[:,:2].copy()
 bend=R(unbent,[-4,-85],-curl)
 tips=R(R(unbent,[-13,-114],-fold),[-4,-85],-curl)
 blend=bend+(tips-bend)*wf[:,None]
 p[:,:2]=unbent+(blend-unbent)*wc[:,None]*(lt<.023)
 return p
def view(p,c=(-32,-89),r=14):
 g=np.zeros((44,40),int)
 for x,y,z in p:
  if abs(z)>65:continue
  u=round((x+90)/3);v=round((-y-27)/3)
  if 0<=v<len(g) and 0<=u<g.shape[1]:g[v,u]+=1
 for j,row in enumerate(g):
  print('%4d'%(-j*3-27),''.join(('+' if abs(((-90+i*3-c[0])**2+(-27-j*3-c[1])**2)**.5-r)<1.6 else ' ') if n==0 else '.:*#' [min(n-1,3)] for i,n in enumerate(row)))
if __name__=='__main__':
 view(hand('female'))
