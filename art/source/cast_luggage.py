"""Four-wheel ribbed hard-shell suitcase. A recessed, movable double rail clears the carry strap."""
from cast_base import *
def luggage():
 group='Spinner • Luggage'
 g=Tailor('Spinner')
 navy='305370';deep='233c56';metal='a0aab5';black='242930'
 g.use('Moulded shells',slot=7,rough=.43)
 # The two mouldings have a filleted front edge, crowned faces and a rubber gasket.
 def face(x,z,side=1,extra=0):
  return x,side*(.138-.004*(x/.202)**2-.004*((z-.347)/.282)**2+extra),z
 def outline(t,w,h,r):
  # Four equal quarter circles joined with straight runs.
  part=int(t)%4
  p=(t-int(t))*pi*.5
  x=1 if part in [0,3] else -1
  z=1 if part<2 else -1
  a=p+part*pi*.5
  return x*(w-r)+r*cos(a),.349+z*(h-r)+r*sin(a)
 def ring(w,h,r,n=6):
  return [outline(j+i/(n+1),w,h,r) for j in range(4) for i in range(n+1)]
 def shell_piece(side):
  vertices=[];colors=[];faces=[]
  for j,(w,h,r,d,tone) in enumerate([(.213,.28,.05,.007,.55),(.216,.282,.05,.013,.92),(.214,.28,.05,.025,.84),(.213,.279,.05,.097,1),(.21,.276,.047,.114,.98),(.201,.267,.046,.128,.95),(.19,.256,.044,.13,1),(.155,.22,.039,.134,1.02),(.089,.163,.032,.136,1.01),(.004,.018,.003,.138,1)]):
   q=ring(w,h,r);n=len(q)
   vertices.extend([(x,side*d,z) for x,z in q]);colors.extend([tone]*n)
   if j:
    for f in shell(n):
     faces.append(tuple(i+(j-1)*n for i in f[::(-side)]))
  faces.append(tuple(range(len(vertices)-n,len(vertices)))[::(-side)])
  g.add(navy,vertices,faces,colors,True)
 for s in [-1,1]:
  shell_piece(s)
  # Raised flutes taper at the shoulder and foot. A shallow valley catches oblique sunlight.
  for i in range(-3,4):
   if s<0 and abs(i)==2:continue
   h=.217-.012*abs(i)
   def flute(u,v):
    a=pi*u
    x=i*.046-.012*cos(a)*(.7+.3*sin(pi*v)**.16)
    z=.349+h*(2*v-1)-.006*cos(pi*v)*sin(a)
    return face(x,z,s,-.006+.011*sin(a)*sin(pi*v)**.28)
   g.patch(navy,flute,5,9,lambda u,v:.83+.22*sin(pi*u),reverse=s>0)
  for k in [-1,1]:
   g.use('Corner boots',slot=7,rough=.58)
   g.patch(deep,lambda u,v:(k*(.17+.046*sin(u*pi*.47)),s*(.078+.054*cos(u*pi*.47)),.113+.094*v),6,4,lambda u,v:.68+.37*v,reverse=k*s>0)
   g.use('Screws',rough=.27)
   g.sphere(metal,k*.187,s*.135,.169,.004,.003,.004,8,4)
 g.use('Gasket',rough=.68)
 g.sweep(black,[(x,0,z) for x,z in ring(.207,.273,.041)],.013,8,closed=True)
 for s in [-1,1]:
  g.sweep('697b8a',[(x,.007*s,z) for x,z in ring(.217,.282,.053)],.0026,5,closed=True)
 g.use('Swivel forks',rough=.50)
 for s in [-1,1]:
  for k in [-1,1]:
   x=s*.163;y=.092*k
   g.lathe(black,x,y,[(.032,.014),(.049,.016),(.057,.023),(.067,.024),(.076,.031),(.082,.029)],12)
   for i in [-1,1]:
    x0=x+i*.019
    g.tube('171a20',(x0-.008,y,.028),(x0+.008,y,.028),.028,n=13)
    g.tube('414953',(x0+.008*i,y,.028),(x0+.01*i,y,.028),.020,n=12)
    g.tube('a5aeb0',(x0+.01*i,y,.028),(x0+.011*i,y,.028),.009,n=10)
 g.use('Handle recesses',rough=.45)
 for s in [-1,1]:
  g.lathe('242a35',s*.079,-.093,[(.604,.025),(.632,.023),(.636,.019)],12)
  g.lathe(metal,s*.079,-.093,[(.633,.014),(.638,.014)],12)
  g.box('1e2630',s*.069,.045,.628,.034,.029,.014)
 g.sweep(black,[(x,.045,z) for x,z in [(-.066,.628),(-.057,.64),(-.043,.644),(.043,.644),(.057,.64),(.066,.628)]],.011,8)
 g.sweep(black,[(.21,.051,.278),(.228,.051,.298),(.229,.051,.398),(.21,.051,.416)],.011,8)
 g.use('Combination lock',rough=.39)
 g.box('1f242a',-.214,0,.411,.009,.041,.127)
 for i in range(3):
  g.tube('8b969f',(-.219,-.007,.37+i*.012),(-.219,.007,.37+i*.012),.0046,n=8)
 for s in [-1,1]:
  g.sweep('b8b8b8',[(-.219,.009*s,.452),(-.225,.009*s,.45),(-.224,.01*s,.424)],.0032,5)
 g.use('Monogram plate',rough=.35)
 g.box('bcab8a',0,.142,.534,.117,.011,.031)
 g.box('1e2f3f',0,.149,.534,.109,.005,.024)
 g.text('eddfbe','HAI YU',lambda x,v:(.039-.078*x,.153,.528+.012*v))
 g.use('Boarding tag',rough=.83)
 g.sweep('e5d5ad',[(.061,.042,.651),(.116,.071,.648),(.129,.132,.604),(.126,.15,.571)],.0026,5)
 g.box('d98b4b',.133,.15,.525,.064,.007,.112,(0,-.143,0))
 g.box('f3e7ca',.133,.154,.526,.055,.002,.079,(0,-.143,0))
 for i in range(11):
  x=.112+.004*i
  g.box('27333d',x,.156,.51+(x-.133)*.14,.002 if i%3==0 else .001,.002,.023,(0,-.143,0))
 g.text('1e3f58','XMN',lambda x,v:(.114+.039*x,.156,.536+.012*v+x*.005))
 body=g.build_mesh(group);body.name='SpinnerBody';body.data.name=body.name
 h=Tailor('Slide')
 h.use('Telescoping grip',rough=.34)
 for s in [-1,1]:
  x=.079*s
  h.lathe(metal,x,-.093,[(.324,.009),(.76,.010),(.80,.009),(.93,.0094)],9)
  h.lathe('586471',x,-.093,[(.769,.011),(.781,.011)],10)
  h.lathe('202328',x,-.093,[(.92,.012),(.944,.012)],10)
 h.sweep('191f28',[(-.079,-.093,.938),(-.077,-.093,.95),(-.068,-.093,.956),(-.043,-.093,.956),(.043,-.093,.956),(.068,-.093,.956),(.077,-.093,.95),(.079,-.093,.938)],[.012,.012,.013,.014,.014,.013,.012,.012],10)
 h.box('667383',0,-.093,.969,.055,.013,.004)
 slide=h.build_mesh(group);slide.name='SpinnerHandle';slide.data.name=slide.name
 return [body,slide]
