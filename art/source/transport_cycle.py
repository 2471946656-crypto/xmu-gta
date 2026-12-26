"""Phoenix-inspired 26 inch campus roadster. No imported bicycle meshes."""
from transport_tools import *
from glob import glob
L='26 inch • campus bicycle'
F=(0,.338,.55);R=(0,.338,-.55);S=(0,.757,.416);C=(0,.317,-.055)
X=(1,0,0);Y=(0,1,0);Z=(0,0,1)
def spin_wheel(center,node,front):
 b=Build(center)
 # Tyre, cream sidewall, polished rim, nipples and crossed wire spokes.
 b.spindle('Tire',center,X,[(-.013,.290),(-.021,.299),(-.023,.312),(-.019,.326),(-.013,.334),(0,.338),(.013,.334),(.019,.326),(.023,.312),(.021,.299),(.013,.29)],72)
 for s in (-1,1):
  b.spindle('CreamRubber',center,X,[(s*.0221,.301),(s*.0233,.307),(s*.0236,.312),(s*.0207,.312),(s*.0212,.301)][::s],60)
  b.torus('Tread',move(center,x=s*.009),X,.3352,.0011,56,4)
 b.spindle('Chrome',center,X,[(-.015,.285),(-.016,.297),(-.011,.299),(.011,.299),(.016,.297),(.015,.285),(.008,.279),(-.008,.279)],72)
 b.tube('Anodized',move(center,x=-.054),move(center,x=.054),.014,n=16)
 for s in (-1,1):
  b.tube('Chrome',move(center,x=s*.025),move(center,x=s*.032),.025,n=20)
  b.tube('Steel',move(center,x=s*.031),move(center,x=s*.044),.015,.012,n=12)
  b.tube('Steel',move(center,x=s*.063),move(center,x=s*.079),.011,n=6,smooth=False)
 for i,a in enumerate(around(36)):
  s=-1 if i%2 else 1
  c=a+(.47 if (i//2)%2 else -.47)
  p=move(center,s*.03,.022*cos(c),.022*sin(c));q=move(center,0,.281*cos(a),.281*sin(a))
  b.tube('Steel',p,q,.00125,n=4,caps=False)
  b.tube('Chrome',addpoint(p,q,.954),q,.0019,.0026,n=5,caps=False)
  if i in (4,22):
   ref=move(center,0,.216*cos(a),.216*sin(a))
   b.rounded('Amber',ref,(.009,.021,.071),.004,1,(a,0,0))
 b.tube('Anodized',move(center,0,.277,.009),move(center,0,.253,.009),.0036,n=7)
 b.tube('Black',move(center,0,.26,.009),move(center,0,.25,.009),.0042,n=7)
 if not front:
  b.rim('CastMetal',move(center,x=.054),X,.044,.027,.013,32)
 b.finishpart('Cycle_FrontHub' if front else 'Cycle_RearHub',L,node)

def mudguard(b,p,front):
 # Stainless-edged enamel fender. Section follows the shoulder of the tyre.
 start,end=(-1.96,1.08) if front else (-1.76,1.63)
 rows=[]
 for i in range(43):
  t=start+(end-start)*i/42
  rows.append([move(p,x,r*cos(t),r*sin(t)) for x,r in [(-.032,.347),(-.029,.355),(-.021,.36),(0,.363),(.021,.36),(.029,.355),(.032,.347),(.028,.343),(.019,.356),(0,.359),(-.019,.356),(-.028,.343)]])
 # profile advances from left to right, then underside. Flip path to make outer normals radial.
 b.loft('Claret',rows[::-1])
 for s in (-1,1):
  b.sweep('Steel',[row[0 if s<0 else 6] for row in rows],.0025,n=5)
  for t in ([-1.52] if front else [-1.42,-.41]):
   q=move(p,s*.031,.352*cos(t),.352*sin(t));b.tube('Steel',move(p,x=s*.054),q,.0033,n=6)
   b.sphere('Chrome',*q,.005,.005,.005,n=8,k=4)
 b.sweep('Pinstripe',[move(p,0,.3635*cos(t),.3635*sin(t)) for t in [start+(end-start)*i/42 for i in range(43)]],.0014,n=5)
 # Flexible flaps follow the guard tangent and wrap around the lower edge.
 for a in [start]:
  base=move(p,0,.354*cos(a),.354*sin(a))
  b.bar('Tire',move(base,0,-.012*sin(a),.012*cos(a)),move(base,0,.065*sin(a),-.065*cos(a)),.064,.006)
  for i in [-1,1]:b.sphere('Steel',*move(base,.016*i,.006*cos(a),.006*sin(a)),.0025,.0025,.0025,7,4)
 if not front:b.rounded('Reflect',(0,.467,-.892),(.05,.034,.016),.006,1,(-.32,0,0))

def frame_and_tubing(owner):
 b=Build()
 A=(0,.807,-.179);D=(0,.713,.432);H=(0,.893,.377)
 # Steel head lugs, seat tube and twin curved main rails.
 b.tube('Claret',C,A,.019,n=18)
 b.tube('Claret',D,H,.024,.021,n=20)
 for h in [D,H,A]:
  d=-1 if h!=D else 1
  b.tube('Chrome',h,move(h,0,d*.015,d*-.0043),.025,n=16)
 for a,c,u,v,r in [
   (C,(0,.299,.177),(0,.533,.27),(0,.749,.42),.022),
   ((0,.499,-.102),(0,.422,.139),(0,.682,.256),(0,.837,.393),.015)]:
  b.curve('Ruby',a,c,u,v,r,steps=28,n=14)
  for s in [-1,1]:b.curve('Pinstripe',move(a,x=s*r),move(c,x=s*r),move(u,x=s*r),move(v,x=s*r),.00125,steps=26,n=4)
 for side in [-1,1]:
  l=move(R,x=.055*side)
  b.box('Claret',*l,.011,.044,.053,(0,0,0))
  b.tube('Claret',l,move(C,.038*side),.011,.013,n=10)
  b.tube('Ruby',l,move(A,.021*side,-.04),.009,.012,n=12)
  b.tube('Steel',l,move(l,0,.066,.056),.007,n=7)
 for i in [-.02,.04]:
  p=move(H,0,-.075+i,.025-i*.305)
  b.tube('Badge',p,move(p,0,.005,-.00154),.0245,n=20)
 b.sphere('Pinstripe',0,.811,.426,.0154,.0235,.004,14,8,(-.24,0,0))
 b.sphere('Claret',0,.811,.429,.012,.019,.003,12,6,(-.24,0,0))
 b.tube('Chrome',A,(0,.915,-.199),.014,n=16)
 b.tube('Anodized',move(C,x=-.059),move(C,x=.059),.037,n=18)
 for s in [-1,1]:b.rim('Steel',move(C,x=s*.054),X,.038,.021,.012,20)
 # enclosed chain guard and lower tension run
 b.rim('Anodized',move(C,x=.064),X,.111,.016,.031,48)
 b.rim('Chrome',move(C,x=.079),X,.109,.002,.003,48)
 b.tube('Claret',move(C,x=.069),move(C,x=.074),.102,n=44)
 b.tube('Claret',move(R,x=.055),move(R,x=.081),.049,n=30)
 b.rim('Steel',move(R,x=.077),X,.05,.004,.008,30)
 b.box('Claret',.064,.364,-.307,.027,.072,.494,(-.063,0,0))
 b.box('Chrome',.078,.392,-.319,.0025,.0035,.373,(-.064,0,0))
 b.rim('Steel',move(R,x=.082),X,.021,.011,.006,20)
 b.tube('Steel',move(R,x=.081),move(R,x=.093),.011,n=6,smooth=False)
 b.tube('Anodized',move(R,x=.09),move(R,x=.095),.006,n=12)
 b.box('Claret',.067,.26,-.304,.018,.039,.49,(.161,0,0))
 b.box('Anodized',.055,.251,-.295,.007,.01,.47,(.16,0,0))
 # Lower chain run just visible below the guard on the off side.
 b.tube('Anodized',(.055,.295,-.55),(.055,.215,-.055),.004,n=6)
 for i in range(35):
  pt=addpoint((.055,.295,-.55),(.055,.215,-.055),i/35)
  b.tube('CastMetal',move(pt,x=-.005),move(pt,x=.005),.003,n=6)
 mudguard(b,R,False)
 # Rear brake, bridge and a continuous outer casing retained by two ferrules.
 b.curve('Cable',(-.032,.828,.422),(-.033,.674,.237),(-.037,.469,.14),(-.025,.496,-.105),.0027,n=6)
 b.curve('Cable',(-.025,.496,-.105),(-.028,.519,-.24),(-.052,.689,-.328),(-.036,.649,-.338),.0026,n=6)
 for side in [-1,1]:
  b.tube('Anodized',(.036*side,.649,-.338),(.026*side,.574,-.369),.006,.004,n=7)
  b.box('Tire',.021*side,.574,-.369,.012,.015,.035,(-.67,0,0))
  b.tube('Steel',(.032*side,.633,-.335),(.032*side,.603,-.342),.005,n=7)
 b.tube('Steel',(-.036,.649,-.338),(.036,.649,-.338),.004,n=7)
 b.tube('Chrome',(-.043,.633,-.336),(.043,.633,-.336),.0045,n=7)
 # Rear load rail, hinged spring clip, and reflector bracket.
 for s in [-1,1]:
  p=move(R,x=.069*s)
  for z in [-.739,-.417]:
   q=(s*.087,.724,z)
   b.tube('Chrome',p,q,.0055,n=7)
   b.sphere('Steel',*q,.007,.006,.007,10,6)
  b.curve('Steel',(s*.087,.724,-.767),(s*.087,.727,-.64),(s*.087,.727,-.45),(s*.087,.724,-.35),.006,steps=10,n=7)
  b.tube('Aluminium',(s*.087,.724,-.35),(s*.014,.754,-.195),.005,n=6)
  b.tube('Steel',(s*.048,.724,-.767),(s*.048,.724,-.35),.005,n=7)
  b.tube('Anodized',(s*.036,.732,-.413),(s*.036,.732,-.713),.004,n=6)
  b.sweep('Steel',[(s*(.031+i*.00085),.73+.008*sin(a),-.412+.008*cos(a)) for i,a in enumerate(around(24,8*pi))],.0019,n=5)
  b.tube('Steel',(s*.045,.721,-.754),(s*.045,.723,-.797),.008,n=6)
 b.tube('Anodized',(-.036,.732,-.713),(.036,.732,-.713),.004,n=6)
 for z in [-.767,-.663,-.54,-.413,-.35]:b.tube('Aluminium',(-.087,.724,z),(.087,.724,z),.005,n=7)
 b.rounded('RearLight',(0,.705,-.8),(.105,.044,.046),.011,2)
 b.rounded('Chrome',(0,.729,-.791),(.115,.013,.04),.005,1)
 for i in [-2,-1,0,1,2]:
  b.tube('Reflect',(i*.013,.693,-.823),(i*.013,.717,-.823),.0011,n=5,caps=False)
 # Saddle rails and paired spiral seat springs.
 for s in [-1,1]:
  p=(.052*s,.839,-.244);q=(.025*s,.891,-.103)
  b.tube('Anodized',p,q,.006,n=7)
  b.sweep('Chrome',[move(p,.018*cos(t),.048*i/42,.018*sin(t)) for i,t in enumerate(around(43,pi*8))],.0035,n=5)
  b.tube('Chrome',(.052*s,.885,-.244),(.052*s,.896,-.244),.02,n=12)
 rows=[]
 for z,w,h,t in [(-.308,.024,.913,.015),(-.291,.073,.907,.027),(-.266,.091,.904,.031),(-.218,.092,.902,.031),(-.17,.076,.9,.029),(-.12,.039,.902,.027),(-.08,.029,.906,.022),(-.055,.017,.907,.018),(-.048,.002,.909,.004)]:
  rows.append([(w*cos(a),h+t*sin(a),z) for a in around(18)])
 b.loft('Leather',rows)
 for s in [0,9]:
  b.sweep('Stitch',[row[s] for row in rows],.00125,n=5)
  for i in range(1,6):b.sphere('Bronze',*rows[i][s],.002,.003,.003,n=8,k=4)
 b.tube('Cordovan',(0,.9,-.307),(0,.91,-.298),.023,n=12)
 b.finishpart('Cycle_BrazedFrame',L,owner)
 # Raised script on the two chaincase panels; a small bilingual legend on the top rail.
 fonts=glob('/System/Library/AssetsV2/com_apple_MobileAsset_Font*/*/AssetData/Kai.ttf')
 if fonts:label('PhoenixWordmark',L,owner,'凤 凰',(.0785,.360,-.354),(0,-.065,-1),(0,1,-.065),.049,'Letter',fonts[0])
 label('RoadsterName',L,owner,'P H O E N I X',(.0785,.368,-.226),(0,-.065,-1),(0,1,-.065),.016,'Pinstripe')
 for s in [-1,1]:
  # red top-rail nameplate
  label('SeatBadge'+str(s),L,owner,'PHOENIX',(.0196*s,.633,-.135),(0,.97*s,-.244*s),(0,.244,.97),.015,'Pinstripe')
 # kickstand moves independently
 anchor=(-.029,.307,-.124);stand=rig('CycleStand',L,anchor,owner);b=Build(anchor)
 b.tube('Anodized',anchor,(-.146,.016,-.226),.01,.007,n=9)
 b.rounded('Black',(-.146,.014,-.226),(.036,.023,.057),.009,1)
 b.sweep('Chrome',[move(anchor,-.022*i/24+.006*cos(a),-.076*i/24,-.033*i/24+.006*sin(a)) for i,a in enumerate(around(25,9*pi))],.0015,n=4)
 b.finishpart('Cycle_Leg',L,stand)

def front_group(owner):
 b=Build(S)
 for s in [-1,1]:
  b.curve('Ruby',move(F,s*.053),(.053*s,.392,.493),(.051*s,.589,.476),(.032*s,.714,.431),[.009+.007*k/16 for k in range(17)],steps=16,n=12)
  b.tube('Chrome',(.032*s,.685,.438),(.032*s,.72,.429),.017,n=12)
  b.tube('Steel',(.033*s,.678,.424),(.018*s,.645,.461),.005,n=6)
  b.box('Black',.024*s,.635,.46,.012,.018,.031,(.31,0,0))
 b.tube('Chrome',(-.043,.721,.429),(.043,.721,.429),.019,n=16)
 b.tube('Chrome',(0,.887,.378),(0,1.041,.332),.014,.012,n=18)
 b.rim('Chrome',(0,.905,.375),(0,1,-.306),.022,.011,.011,18)
 b.tube('Chrome',(0,1.039,.332),(0,1.072,.428),.013,n=14)
 b.tube('Anodized',(-.028,1.073,.424),(.028,1.073,.424),.019,n=13)
 b.tube('Chrome',(-.099,1.073,.424),(.099,1.073,.424),.013,n=16)
 for s in [-1,1]:
  b.curve('Chrome',(.089*s,1.073,.424),(.177*s,1.077,.423),(.229*s,1.121,.372),(.282*s,1.119,.31),.0125,n=12)
  p=(s*.278,1.119,.313);q=(s*.398,1.105,.20)
  b.tube('Cordovan',p,q,.019,.021,n=16)
  for i in range(10):
   c=addpoint(p,q,i/10)
   b.tube('Leather',c,addpoint(p,q,(i+.61)/10),.0205+i*.00018,n=12)
  b.tube('Badge',p,addpoint(p,q,.07),.023,n=13)
  b.tube('Chrome',addpoint(p,q,.96),move(q,.002*s,0,-.002),.023,n=13)
  b.rounded('Anodized',(.278*s,1.123,.334),(.043,.03,.043),.009,1)
  b.curve('Chrome',(.28*s,1.117,.346),(.337*s,1.10,.343),(.388*s,1.104,.283),(.422*s,1.101,.268),.005,n=7,steps=12)
  b.sphere('Chrome',.422*s,1.101,.268,.009,.009,.009,n=8,k=4)
  b.curve('Cable',(s*.275,1.119,.329),(s*.193,1.125,.49),(s*.068,1.006,.476),(s*.032,.828,.422),.0033,n=5)
  b.curve('Cable',(s*.032,.828,.422),(s*.028,.774,.422),(s*.041,.732,.478),(s*.043,.678,.431),.0028,n=5)
 # Thumb bell and leaf spring
 b.tube('Anodized',(.223,1.104,.368),(.223,1.13,.368),.015,n=9)
 b.sphere('Badge',.223,1.141,.368,.029,.017,.029,18,8)
 b.tube('Chrome',(.223,1.156,.368),(.223,1.161,.368),.004,n=7)
 b.tube('Black',(.221,1.132,.368),(.228,1.13,.317),.004,n=5)
 b.box('Anodized',.228,1.13,.317,.02,.007,.015)
 mudguard(b,F,True)
 # The woven basket rims taper towards the floor and round the corners.
 def basket(t,a):
  u=cos(a);v=sin(a)
  return ((.147+.043*t)*math.copysign(abs(u)**.51,u),.769+t*.206,.604+(.105+.024*t)*math.copysign(abs(v)**.51,v))
 import math
 for i in range(16):
  t=i/15
  b.sweep('BasketRail' if i in [0,1,14,15] else ['Willow','BasketRail','Willow'][i%3],[basket(t,a) for a in around(32)],.0058 if i in [0,15] else .0037,n=5,closed=True,aspect=1.63)
 for i,a in enumerate(around(32)):
  b.tube('Basket',basket(0,a),basket(1,a),.0046,n=5,caps=False)
 b.panel('Basket',[basket(0,a) for a in around(32)])
 b.panel('Basket',[basket(0,a) for a in around(32)][::-1])
 for s in [-1,1]:
  b.tube('Chrome',move(F,.061*s),(.071*s,.767,.673),.0044,n=7)
  b.tube('Steel',(.071*s,.767,.673),(.012*s,.745,.438),.005,n=6)
 b.rim('Badge',(0,.875,.727),Z,.033,.014,.004,n=24)
 b.tube('Claret',(0,.875,.727),(0,.875,.731),.028,n=20)
 b.spindle('Chrome',(0,.754,.749),Z,[(-.061,.004),(-.049,.024),(-.025,.04),(.01,.045),(.044,.044),(.044,.032)],n=28)
 b.rim('Steel',(0,.754,.791),Z,.045,.009,.016,n=24)
 b.sphere('MainLight',0,.754,.799,.038,.038,.009,n=24,k=10)
 for i in range(-3,4):
  a=i*.008
  b.curve('Lens',(a,.731,.8045),(a,.739,.8088),(a,.769,.8088),(a,.777,.8045),.00065,n=4,steps=7)
 b.tube('Anodized',(0,.735,.729),(0,.767,.691),.012,n=8)
 b.finishpart('Cycle_SteeringAssembly',L,owner)
 fonts=glob('/System/Library/AssetsV2/com_apple_MobileAsset_Font*/*/AssetData/Kai.ttf')
 if fonts:label('BasketBadge',L,owner,'凤',(0,.875-S[1],.732-S[2]),X,Y,.039,'Letter',fonts[0])

def crank(owner):
 b=Build(C)
 for s in [-1,1]:
  pivot=move(C,x=.093*s);p=move(pivot,y=.16*s)
  b.tube('Chrome',pivot,p,.014,.009,n=10)
  b.tube('Chrome',move(pivot,x=-.047*s),move(pivot,x=.008*s),.019,n=14)
  b.tube('Steel',p,move(p,x=.098*s),.009,n=9)
  P=move(C,x=.17*s,y=.16*s);pedal=rig('CyclePedal'+('P' if s>0 else 'N'),L,(P[0]-C[0],P[1]-C[1],0),owner)
  q=Build(P);q.rounded('Anodized',P,(.122,.017,.083),.006,1)
  for j in [-1,1]:
   for k in range(5):q.box('Tire',P[0]+(k-2)*.022,P[1],.024*j+P[2],.015,.029,.021)
   q.box('Amber',P[0],P[1],P[2]+.042*j,.091,.012,.004)
  q.finishpart('Cycle_PedalTread'+str(s),L,pedal)
  b.tube('Anodized',move(pivot,x=.01*s),move(pivot,x=.017*s),.008,n=6,smooth=False)
 b.rim('Steel',move(C,x=.084),X,.076,.005,.004,n=42)
 for a in around(5):
  p=move(C,.085,.075*cos(a),.075*sin(a))
  b.tube('Chrome',move(C,x=.085),p,.005,n=8)
  b.tube('Bronze',p,move(p,x=.006),.005,n=6)
 b.finishpart('Cycle_Crankshaft',L,owner)

def create():
 root=rig('Phoenix',L)
 frame_and_tubing(root)
 steer=rig('CycleSteering',L,S,root)
 front_group(steer)
 wr=rig('CycleWheelR',L,R,root)
 wf=rig('CycleWheelF',L,(0,F[1]-S[1],F[2]-S[2]),steer)
 spin_wheel(F,wf,True);spin_wheel(R,wr,False)
 arm=rig('CycleCrank',L,C,root)
 crank(arm)
 return root
if __name__=='__main__':
 clean_studio();create();validate();save('TransportCycle');export('TransportCycle')
