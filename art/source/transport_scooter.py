"""Two campus e-bike families. See refs/transport for the photographed proportions.

Each suspension, motor, controls, luggage carrier and lamp is in real metres.
The lighter parked versions share panel sections and fit the same parking spots.
"""
from transport_tools import *

class Scooter:
 def __init__(self,mini,lite,x):
  self.mini=mini;self.lite=lite
  self.name=('Mini' if mini else 'Commuter')+('Park' if lite else '')
  self.layer=self.name+' | '+('compact e-bike' if mini else 'city electric scooter')
  self.root=rig(self.name,self.layer,(x,0,0))
  self.r=.187 if mini else .221
  self.b=.528 if mini else .605
  self.front=(0,self.r,self.b);self.rear=(0,self.r,-self.b)
  self.axis=(0,.62,.454) if mini else (0,.69,.491)
  self.steer=rig(self.name+'Fork',self.layer,self.axis,self.root)
  self.n=12 if lite else 24
  self.parts=6 if lite else 12
  self.pipes=5 if lite else 9
 def build(self):
  self.wheel(True);self.wheel(False)
  self.fork();self.controls();self.powertrain()
  if self.mini:
   self.compact();self.basket()
  else:
   self.body();self.legshield();self.stem()
  self.tail()
  self.stand()
 def done(self,b,name,owner=None):
  b.finishpart(self.name+'_'+name,self.layer,owner or self.root)

 def wheel(self,front):
  p=self.front if front else self.rear
  label=self.name+('WheelF' if front else 'WheelR')
  child=rig(label,self.layer,tuple(Vector(p)-Vector(self.axis)) if front else p,self.steer if front else self.root)
  b=Build(p);n=20 if self.lite else 42
  r=self.r;w=.032 if self.mini else .049
  rim=.126 if self.mini else .137
  # Semi-slick tyre shoulders, moulded sidewall, alloy lip and valve.
  b.spindle('Tire',p,X,[(-w*.8,rim),(-w,rim+.025),(-w*.88,r-.02),(-w*.53,r-.006),(0,r),(w*.53,r-.006),(w*.88,r-.02),(w,rim+.025),(w*.8,rim)],n)
  b.spindle('Anodized',p,X,[(-w*.88,rim-.017),(-w*.91,rim+.004),(w*.91,rim+.004),(w*.88,rim-.017)],n)
  if not self.lite:
   for s in [-1,1]:
    b.torus('Tread',move(p,x=s*w*.19),X,r-.002,.00165,36,4)
    b.torus('CastMetal',move(p,x=s*w*.92),X,rim-.002,.0025,38,5)
    b.torus('Tread',move(p,x=s*w),X,rim+.02,.0016,36,4)
    for angle in around(20):
     q=move(p,s*w*.57,(r-.0062)*cos(angle),(r-.0062)*sin(angle))
     t=angle+.1
     b.cable('Tread',q,move(p,s*w*.877,(r-.0197)*cos(t),(r-.0197)*sin(t)),.00145,4)
   b.tube('Anodized',move(p,.011,rim-.012),move(p,.017,rim-.038),.0047,n=6)
  if front:
   # Split alloy spokes. The machined disc rotates with the hub.
   for a in around(6 if self.mini else 5):
    for shift in ([.24] if self.lite else [-.13,.27]):
     s=move(p,0,.021*cos(a),.021*sin(a));q=move(p,0,(rim-.011)*cos(a+shift),(rim-.011)*sin(a+shift))
     b.bar('Steel' if self.mini else 'Anodized',s,q,.022,.014 if self.lite else .011)
   b.tube('CastMetal',move(p,x=-.039),move(p,x=.039),.029,n=self.n)
   if not self.mini:
    if self.lite:b.rim('Steel',move(p,x=.047),X,.091,.021,.005,n=16)
    else:
     b.rim('Steel',move(p,x=.047),X,.091,.021,.005,n=36)
     b.rim('Steel',move(p,x=.047),X,.046,.021,.005,n=24)
     for a in around(6):
      u=move(p,.047,.041*cos(a),.041*sin(a));v=move(p,.047,.078*cos(a+.27),.078*sin(a+.27))
      b.bar('Steel',u,v,.004,.016)
      b.tube('Anodized',move(u,x=.002),move(u,x=.007),.0046,n=6,smooth=False)
     for a in around(18):
      u=move(p,.049,.081*cos(a),.081*sin(a))
      b.tube('Anodized',u,move(u,x=.0012),.0036,n=6,caps=True)
   else:b.tube('Steel',move(p,x=-.028),move(p,x=.032),.071,n=self.n)
  else:
   b.spindle('Black',p,X,[(-.057,.023),(-.051,.086),(-.04,.113),(0,rim-.01),(.04,.113),(.051,.086),(.057,.023)],n)
   for side in [-1,1]:
    b.tube('Anodized',p,move(p,x=side*.063),.039,n=self.n)
    if not self.lite:
     b.torus('CastMetal',move(p,x=.041*side),X,.108,.003,28,4)
     for a in around(8):
      u=move(p,.051*side,.086*cos(a),.086*sin(a))
      b.tube('Steel',u,move(u,x=side*.004),.004,n=6)
  self.done(b,'FrontRim' if front else 'HubMotor',child)

 def fender(self,b,front):
  p=self.front if front else self.rear
  start,end=(-1.83,1.03) if front else (-1.68,1.21)
  r=self.r+(.026 if self.mini else .032);w=.065 if self.mini else .084
  n=10 if self.lite else 22
  rows=[]
  for i in range(n+1):
   t=start+(end-start)*i/n
   pts=[(-1,-.028),(-.87,-.009),(-.62,.002),(0,.008),(.62,.002),(.87,-.009),(1,-.028),(.84,-.026),(.69,-.009),(0,-.003),(-.69,-.009),(-.84,-.026)]
   if self.lite:pts=[(-1,-.022),(-.72,.001),(0,.008),(.72,.001),(1,-.022),(0,-.004)]
   rows.append([move(p,x*w,(r+d)*cos(t),(r+d)*sin(t)) for x,d in pts])
  b.loft('Body' if front or self.mini else 'Tire',rows[::-1])
  b.panel('Body' if front or self.mini else 'Tire',rows[0])
  b.panel('Body' if front or self.mini else 'Tire',rows[-1][::-1])
  if not self.lite:
   for i in [0,-1]:
    b.sweep('Black' if not self.mini else 'Aluminium',rows[i],.0028,n=4,closed=True)
   for i in [0,6]:
    b.sweep('Tire' if not self.mini else 'Aluminium',[row[i] for row in rows],.003,n=5)

 def fork(self):
  b=Build(self.axis)
  self.fender(b,True)
  p=self.front;n=self.parts
  for s in [-1,1]:
   x=.064 if self.mini else .085
   start=move(p,x=x*s)
   top=move(self.axis,x=x*s)
   joint=addpoint(start,top,.51)
   b.tube('Black',move(start,y=-.015),joint,.019,.022,n=n)
   b.tube('Chrome',joint,top,.016,n=n)
   b.tube('Steel',p,move(start,x=.024*s),.013,n=n)
   b.tube('Anodized',move(start,x=.014*s),move(start,x=.027*s),.015,n=6,smooth=False)
   b.rounded('Amber',move(joint,x=.018*s,y=-.062,z=.013),(.013,.064,.021),.005,1,(.19,0,0))
   if not self.lite:
    b.tube('Anodized',joint,addpoint(start,top,.575),.024,n=12)
    b.tube('Chrome',addpoint(start,top,.51),addpoint(start,top,.523),.0245,n=12)
    b.bar('CastMetal',addpoint(start,top,.29),move(p,x=s*.043,y=.21,z=-.014),.013,.017)
    b.curve('Cable',move(start,y=.011),move(start,y=.285,z=-.027),move(top,y=-.067,z=-.05),self.axis,.0032,steps=9,n=5)
  if not self.mini:b.rounded('Reflect',(.055,.273,.549),(.029,.065,.04),.009,1,(-.47,0,0))
  b.tube('Anodized',move(self.axis,x=-.091),move(self.axis,x=.091),.029,n=n)
  self.done(b,'Suspension',self.steer)

 def controls(self):
  mini=self.mini;low=self.lite;n=self.parts
  b=Build(self.axis);y=1.023 if mini else 1.064
  z=.37 if mini else .365
  origin=(0,y-.047,z+.024)
  b.tube('Black',move(self.axis,y=-.004),origin,.033,n=n)
  b.tube('Anodized',move(origin,x=-.099),move(origin,x=.099),.017,n=n)
  for s in [-1,1]:
   across=.317 if mini else .355
   q=(across*s,y,z-.075);p=move(q,x=-.121*s,z=.042)
   b.curve('Anodized',move(origin,x=.079*s),(.138*s,y-.05,z+.018),move(p,x=-.059*s,z=.02),p,.014,steps=4 if low else 11,n=n)
   b.tube('Tire',p,q,.018,.02,n=n)
   b.tube('Chrome',q,move(q,x=.006*s,z=-.002),.02,n=n)
   b.rounded('Cabin',p,(.04,.052,.052),.013,1,(0,.27*s,0))
   b.curve('Black',move(p,z=.021),move(p,x=.012*s,z=.071),move(q,x=-.087*s,z=.067),move(q,z=.064),.006,steps=5 if low else 10,n=self.pipes)
   b.curve('Cable',move(p,z=.019),move(p,y=.023,z=.101),move(origin,x=.063*s,y=-.092,z=.081),move(origin,y=-.18,z=.05),.004,steps=5 if low else 10,n=5)
   if not low:
    for i in range(6):
     b.tube('Black',addpoint(p,q,.23+.124*i),addpoint(p,q,.299+.124*i),.0196+i*.00025,n=9)
    b.sphere('Anodized',*move(q,z=.064),.009,.009,.009,n=8,k=5)
    b.box('Reflect' if s==1 else 'Black',*move(p,y=.024),.023,.009,.022)
    b.box('Black',*move(p,z=-.026),.016,.013,.011)
   if not mini:
    # Mirrors sit just beyond the end of each handgrip.
    a=move(p,x=-.014*s,y=.013,z=.026)
    tip=(s*.329,y+.192,z+.076)
    b.curve('Black',a,move(a,y=.155,z=.047),move(tip,x=-.037*s,y=-.07),tip,.0088,steps=5 if low else 10,n=self.pipes)
    b.tube('Anodized',a,move(a,y=.048,z=.007),.0135,n=n)
    center=move(tip,y=.018)
    b.rounded('Black',center,(.143,.085,.044),.021,1 if low else 2,(-.093,.19*s,.109*s))
    b.rounded('Mirror',move(center,x=-.0043*s,y=-.002,z=-.021),(.126,.068,.005),.002,1,(-.093,.19*s,.109*s))
  # Digital cluster and recessed screen, viewed from the rider.
  panel=move(origin,y=.044,z=-.028)
  b.rounded('Cabin',panel,(.173,.053,.107),.021,1 if low else 2,(-.46,0,0))
  b.rounded('OpaqueGlass',move(panel,y=.025,z=-.014),(.153,.005,.088),.002,1,(-.46,0,0))
  if not low:
   for s in [-1,1]:
    q=move(panel,x=s*.012,y=.028,z=-.014)
    b.rounded('Ice',q,(.017,.003,.032),.001,1,(-.46,0,0))
    b.box('OpaqueGlass',*move(q,y=.0016,z=-.001),.011,.002,.025,(-.46,0,0))
   for i in range(4):b.box('Ice',*move(panel,x=.043+i*.006,y=.028,z=-.014),.004,.003,.011,(-.46,0,0))
  self.done(b,'Controls',self.steer)

 def powertrain(self):
  b=Build();p=self.rear
  mini=self.mini;low=self.lite;n=self.parts
  self.fender(b,False)
  for s in [-1,1]:
   base=move(p,x=s*.086)
   front=(s*.084,.205,-.14)
   b.bar('Black',base,front,.039,.059)
   b.tube('Steel',p,move(base,x=s*.04),.013,n=n)
   b.tube('Anodized',move(base,x=s*.023),move(base,x=s*.042),.018,n=6,smooth=False)
   a=move(base,x=.019*s,z=.036)
   d=move(base,x=.022*s,y=.314 if mini else .361,z=.102 if mini else .126)
   b.tube('Anodized',a,d,.019,n=n)
   b.tube('CastMetal',addpoint(a,d,.17),addpoint(a,d,.72),.013,n=n)
   if not low:
    b.sweep('Black' if mini else 'CastMetal',[move(addpoint(a,d,.16+i/76),.023*cos(t),0,.023*sin(t)) for i,t in enumerate(around(53,pi*18))],.0044,n=5)
    for f in [.14,.86]:b.tube('Steel',addpoint(a,d,f-.015),addpoint(a,d,f+.015),.028,n=14)
    b.tube('Chrome',d,move(d,x=.029*s),.013,n=6,smooth=False)
   else:b.tube('CastMetal',addpoint(a,d,.36),addpoint(a,d,.72),.023,n=n)
   b.bar('Anodized',move(front,x=s*.03),move(base,x=s*.023,y=.044),.024,.033)
   if not mini:
    # asymmetric drive guard and pillion rest
    if s==-1:
     body_z(b,'Cabin',-.124,[(-.698,.23,.028,.061),(-.66,.239,.042,.082),(-.578,.23,.048,.087),(-.411,.195,.042,.067),(-.258,.194,.018,.041)],n=self.n)
     b.tube('Anodized',(-.138,.222,-.605),(-.173,.222,-.605),.056,n=self.n)
     b.rim('CastMetal',(-.174,.222,-.605),X,.039,.005,.006,n=self.n)
    b.bar('Anodized',(.165*s,.378,-.215),(.203*s,.292,-.256),.031,.023)
    b.rounded('Tire',(.209*s,.291,-.266),(.054,.039,.143),.014,1,(0,.064*s,0))
  self.done(b,'Swingarm')

 def floor(self,b):
  mini=self.mini
  w=.154 if mini else .194
  deck=.254 if mini else .279
  body_z(b,'Body',0,[(-.328,.2,.111,.049),(-.28,.193,w*.94,.069),(-.17,.19,w,.071),(.22,.19,w,.071),(.29,.203,w*.985,.075),(.327,.217,w*.91,.076),(.349,.231,w*.75,.064)],self.n,.35)
  b.rounded('Tire',(0,deck,.057),(w*1.89,.034,.516),.016,1)
  for s in [-1,1]:
   b.bar('Anodized',(w*s,.166,-.263),(w*s,.166,.28),.01,.027)
   if not self.lite:
    b.bar('CastMetal',(w*s,.189,-.251),(w*s,.189,.289),.005,.0038)
    for i in range(6):
     x=(.037+i*.021)*s
     b.rounded('Cable',(x,deck+.017,.088),(.008,.005,.367),.002,1)
   else:b.bar('Cabin',(.094*s,deck+.017,-.063),(.094*s,deck+.017,.271),.055,.004)
  if not self.lite:
   for z in [-.016,.178]:
    b.tube('CastMetal',(0,deck+.017,z),(0,deck+.021,z),.005,n=6,smooth=False)

 def body(self):
  b=Build();self.floor(b)
  # The battery tub flows under the seat into two broad sculpted quarters.
  body_y(b,'Roof',0,[(.193,-.174,.152,.147),(.276,-.174,.18,.17),(.369,-.175,.181,.168),(.479,-.213,.192,.183),(.536,-.243,.174,.207)],self.n,.47)
  body_z(b,'Black',0,[(-.743,.648,.112,.049),(-.679,.616,.175,.103),(-.552,.588,.187,.103),(-.314,.553,.2,.107),(-.155,.489,.158,.119),(-.103,.457,.125,.102),(-.075,.452,.072,.09)],self.n,.6)
  rows=body_z(b,'Body',0,[(-.738,.669,.135,.042),(-.681,.637,.183,.102),(-.583,.62,.207,.119),(-.442,.601,.216,.122),(-.272,.553,.213,.136),(-.17,.538,.203,.141),(-.122,.518,.179,.141),(-.098,.509,.148,.126)],self.n,.52)
  b.rounded('Cabin',(0,.54,-.059),(.172,.104,.064),.03,1)
  if not self.lite:
   for y in [.52,.539,.558]:b.rounded('Black',(0,y,-.025),(.107,.008,.011),.003,1)
  for s in [-1,1]:
   # A deep-cut trim line below the saddle and silver pillion grab handles.
   b.curve('Black',(.137*s,.679,-.736),(.226*s,.66,-.62),(.236*s,.563,-.356),(.203*s,.532,-.18),.007,steps=8 if self.lite else 14,n=5)
   b.curve('Anodized',(.158*s,.695,-.448),(.269*s,.793,-.612),(.166*s,.771,-.796),(.146*s,.767,-.838),.014,steps=9,n=self.pipes)
   b.tube('Black',(.149*s,.675,-.45),(.195*s,.719,-.514),.019,n=self.parts)
   b.bar('Black',(.132*s,.69,-.712),(.145*s,.766,-.837),.023,.027)
   if not self.lite:
    b.curve('Aluminium',(.159*s,.683,-.692),(.208*s,.664,-.637),(.217*s,.636,-.574),(.216*s,.621,-.493),.003,steps=10,n=5)
    # service cover, pillion pins and vent slits
    b.tube('Anodized',(.195*s,.532,-.232),(.214*s,.532,-.232),.027,n=16)
    b.tube('CastMetal',(.214*s,.532,-.232),(.216*s,.532,-.232),.018,n=14)
    b.box('Black',.217*s,.532,-.232,.002,.008,.022,(-.31,0,0))
    for j in range(3):
     x=.205 if j<2 else .21
     b.bar('Cabin',(x*s,.562,-.618+j*.024),((x+.007)*s,.597,-.594+j*.024),.009,.007)
   b.tube('CastMetal',(.162*s,.722,-.68),(.16*s,.759,-.761),.011,n=self.parts)
  b.tube('Anodized',(-.147,.767,-.838),(.147,.767,-.838),.014,n=self.parts)
  b.bar('Black',(-.137,.766,-.779),(.137,.766,-.779),.021,.025)
  b.bar('Black',(-.151,.76,-.731),(.151,.76,-.731),.021,.025)
  self.done(b,'QuarterPanels')
  b=Build()
  # Dual height vinyl cushion with piped hem and the pillion strap.
  rows=body_z(b,'Cabin',0,[(-.689,.758,.033,.022),(-.668,.764,.113,.044),(-.629,.763,.149,.054),(-.554,.754,.163,.061),(-.431,.738,.162,.065),(-.345,.715,.161,.062),(-.242,.705,.154,.063),(-.148,.702,.137,.064),(-.086,.7,.117,.06),(-.061,.693,.082,.038),(-.054,.687,.024,.022)],self.n,.68)
  for index in [0,self.n//2]:
   b.sweep('Anodized',[move(row[index],y=-.015) for row in rows],.003,n=4)
  b.rounded('Black',(0,.742,-.45),(.336,.135,.038),.018,1,(.155,0,0))
  self.done(b,'Saddle')

 def legshield(self):
  b=Build();n=self.n
  # Concave side view and a swept shoulder where the full-width light sits.
  body_y(b,'Black',0,[(.207,.296,.161,.051),(.307,.302,.193,.057),(.449,.372,.182,.061),(.565,.416,.165,.092),(.706,.413,.176,.082),(.85,.373,.154,.071),(.93,.351,.113,.058),(.979,.364,.074,.049)],n,.5)
  rows=body_y(b,'Body',0,[(.184,.31,.161,.052),(.24,.325,.194,.06),(.336,.354,.204,.061),(.451,.414,.212,.08),(.527,.509,.222,.121),(.599,.536,.219,.152),(.652,.536,.21,.152),(.691,.517,.189,.144),(.722,.5,.174,.128),(.763,.478,.165,.117),(.813,.469,.139,.11),(.859,.456,.123,.089)],n,.51)
  for s in [-1,1]:
   b.sweep('Black',[row[0 if s==1 else n//2] for row in rows[1:9]],.009,n=5)
   b.curve('Cabin',(.18*s,.323,.304),(.237*s,.497,.373),(.207*s,.63,.439),(.151*s,.792,.397),.012,steps=9,n=self.pipes)
   if not self.lite:
    b.curve('CastMetal',(.169*s,.381,.38),(.203*s,.443,.435),(.212*s,.521,.478),(.223*s,.585,.525),.0038,steps=7,n=5)
    b.rounded('Cabin',(.091*s,.629,.326),(.113,.131,.073),.022,2,(-.078,0,0))
    b.rounded('Black',(.091*s,.689,.326),(.089,.022,.054),.009,1)
    b.rounded('Tire',(.094*s,.699,.326),(.076,.01,.038),.003,1)
  b.rounded('Anodized',(0,.805,.312),(.064,.063,.048),.019,1)
  b.tube('Black',(0,.805,.298),(0,.805,.281),.023,n=self.parts)
  b.bar('Black',(0,.722,.318),(0,.692,.284),.014,.013)
  self.done(b,'LegShield')

 def stem(self):
  b=Build();n=self.n
  body_y(b,'Cabin',0,[(.678,.569,.175,.116),(.758,.549,.166,.12),(.856,.494,.149,.098),(.907,.474,.131,.076),(.943,.458,.095,.056),(.956,.452,.062,.039)],n,.53)
  # Dark flyscreen, its casting shadow and pair of hold-downs.
  body_y(b,'OpaqueGlass',0,[(.797,.601,.137,.036),(.869,.558,.145,.042),(.994,.474,.142,.031),(1.055,.433,.124,.022),(1.075,.416,.091,.016)],n,.53)
  for s in [-1,1]:
   b.bar('Black',(.106*s,.862,.543),(.089*s,1.012,.438),.013,.011)
   if not self.lite:
    for y,z in [(.848,.604),(.918,.558)]:
     b.tube('Aluminium',(.092*s,y,z-.017),(.092*s,y,z),.0053,n=8)
  body_y(b,'Black',0,[(.58,.657,.105,.026),(.61,.666,.162,.039),(.655,.655,.19,.062),(.695,.64,.195,.065),(.711,.638,.192,.061),(.719,.63,.128,.054)],n,.6)
  for s in [-1,1]:
   z=.707
   if not self.lite:
    b.tube('Anodized',(.078*s,.644,.675),(.078*s,.644,z+.012),.039,n=16)
    b.rim('Aluminium',(.078*s,.644,z+.013),Z,.034,.005,.005,n=16)
   b.sphere('MainLight',.078*s,.644,z+.016,.026,.025,.008,n=self.parts,k=6)
   b.curve('Running',(.012*s,.678,.719),(.05*s,.689,.72),(.137*s,.678,.718),(.185*s,.707,.677),.006,steps=7,n=5)
   b.curve('TurnLeft' if s==1 else 'TurnRight',(.168*s,.63,.7),(.181*s,.634,.687),(.192*s,.659,.674),(.193*s,.671,.654),.008,steps=5,n=5)
   b.curve('Anodized',(.035*s,.583,.68),(.113*s,.567,.681),(.155*s,.555,.643),(.196*s,.564,.612),.005,steps=6,n=4)
  b.tube('Chrome',(0,.73,.658),(0,.73,.683),.016,n=self.parts)
  b.tube('Black',(0,.73,.683),(0,.73,.685),.012,n=self.parts)
  self.done(b,'Optics')

 def compact(self):
  b=Build();self.floor(b)
  body_y(b,'Body',0,[(.224,.294,.097,.073),(.296,.314,.11,.078),(.422,.37,.085,.064),(.579,.421,.062,.05),(.727,.436,.053,.054),(.821,.421,.048,.043),(.901,.396,.042,.036)],self.n,.59)
  b.tube('Roof',(0,.294,.25),(0,.715,.413),.029,n=self.parts)
  b.tube('Steel',(0,.887,.394),(0,.9,.393),.045,n=self.parts)
  for s in [-1,1]:
   b.curve('Apron',(.099*s,.277,.288),(.07*s,.513,.361),(.061*s,.56,.419),(.047*s,.733,.445),.0045,steps=8,n=5)
   b.bar('Body',(.082*s,.221,-.238),(.104*s,.478,-.418),.041,.032)
   b.tube('Apron',(.076*s,.258,-.206),(.104*s,.471,-.39),.011,n=6)
   b.tube('Body',(.114*s,.52,-.604),(.099*s,.674,-.671),.017,n=self.parts)
  body_y(b,'Body',0,[(.192,-.191,.12,.08),(.266,-.202,.113,.081),(.353,-.224,.045,.037),(.486,-.245,.042,.037),(.55,-.246,.036,.032),(.584,-.246,.033,.032)],self.n,.47)
  b.tube('Chrome',(0,.573,-.246),(0,.687,-.246),.022,n=self.parts)
  b.tube('Anodized',(0,.571,-.246),(0,.596,-.246),.037,n=self.parts)
  b.tube('Steel',(-.046,.585,-.263),(.046,.585,-.263),.009,n=self.parts)
  b.bar('Anodized',(.046,.585,-.263),(.052,.56,-.211),.011,.009)
  b.rounded('Cabin',(0,.662,-.247),(.121,.032,.137),.012,1)
  b.rounded('Body',(0,.468,-.477),(.237,.076,.383),.032,1,(-.026,0,0))
  b.rounded('CreamRubber',(0,.539,-.479),(.241,.096,.309),.047,1 if self.lite else 3,(-.033,0,0))
  b.rounded('Apron',(0,.675,-.659),(.223,.134,.063),.028,1)
  b.rounded('CreamRubber',(0,.675,-.644),(.212,.128,.072),.03,1 if self.lite else 3)
  rows=body_z(b,'CreamRubber',0,[(-.367,.712,.013,.009),(-.358,.71,.052,.028),(-.342,.71,.102,.045),(-.303,.706,.137,.048),(-.239,.704,.128,.046),(-.177,.703,.106,.044),(-.122,.702,.075,.041),(-.097,.701,.032,.027),(-.092,.701,.01,.009)],self.n,.66)
  for i in [0,self.n//2]:
   b.sweep('Stitch',[move(row[i],y=-.013) for row in rows],.0035,n=5)
  if not self.lite:
   b.tube('Chrome',(-.116,.459,-.331),(.116,.459,-.331),.01,n=9)
   for side in [-1,1]:
    b.tube('Black',(.122*side,.46,-.331),(.145*side,.46,-.331),.014,n=8)
    b.tube('Apron',(.15*side,.202,-.097),(.156*side,.202,-.097),.031,n=16)
    b.tube('Badge',(.156*side,.202,-.097),(.158*side,.202,-.097),.018,n=14)
  self.done(b,'UprightFrame')
  b=Build(self.axis)
  light=(0,.918,.462)
  b.spindle('Body',light,Z,[(-.062,.019),(-.058,.048),(-.026,.074),(.024,.081),(.054,.074),(.06,.06),(.046,.03)],self.n)
  b.rim('Chrome',move(light,z=.058),Z,.068,.009,.009,self.n)
  b.tube('Cabin',light,move(light,z=.059),.058,n=self.n)
  b.rim('Running',move(light,z=.06),Z,.052,.005,.004,self.n)
  b.sphere('MainLight',*move(light,z=.061),.04,.04,.009,self.n,self.parts//2)
  for side in [-1,1]:
   b.tube('Anodized',move(light,x=.065*side),move(light,x=.104*side),.009,n=6)
   b.sphere('TurnLeft' if side==1 else 'TurnRight',*move(light,x=.107*side),.016,.016,.022,9,5)
  self.done(b,'RoundLamp',self.steer)

 def basket(self):
  b=Build()
  body_y(b,'Apron',0,[(.554,.594,.157,.113),(.57,.594,.162,.118)],self.n,.47)
  rows=[shell_row('Y',(0,y,.594),w,d,.49,self.n) for y,w,d in [(.562,.16,.116),(.716,.184,.141)]]
  b.sweep('Body',rows[1],.011,n=6,closed=True)
  for i in range(1 if self.lite else 2):
   b.sweep('Apron',[addpoint(a,q,.33*(i+1)) for a,q in zip(*rows)],.0045,n=5,closed=True)
  for i in range(self.n):
   a=rows[0][i];q=rows[1][i]
   b.tube('Apron',a,q,.006,n=5,caps=False)
   if not self.lite:
    for t in [.333,.667]:
     b.tube('Apron',addpoint(a,rows[0][(i+1)%self.n],t),addpoint(q,rows[1][(i+1)%self.n],t),.003,n=4,caps=False)
  b.rounded('Body',(0,.639,.721),(.109,.054,.013),.006,1,(.16,0,0))
  b.tube('Badge',(0,.641,.72),(0,.641,.734),.018,n=self.parts)
  b.tube('Aluminium',(0,.586,.425),(0,.602,.517),.022,n=self.parts)
  for s in [-1,1]:b.bar('Aluminium',(.029*s,.539,.434),(.077*s,.551,.668),.014,.013)
  self.done(b,'Basket')

 def tail(self):
  b=Build();mini=self.mini
  if mini:
   b.rounded('Cabin',(0,.457,-.682),(.16,.049,.053),.016,1)
   b.rounded('RearLight',(0,.46,-.703),(.126,.033,.026),.012,1)
   for s in [-1,1]:
    b.rounded('TurnLeft' if s==1 else 'TurnRight',(.079*s,.459,-.695),(.026,.022,.019),.006,1)
   position=(0,.339,-.754)
  else:
   b.rounded('Black',(0,.639,-.748),(.29,.104,.073),.033,1 if self.lite else 2)
   half=bez((0,.626,-.788),(.062,.626,-.789),(.122,.654,-.787),(.151,.658,-.732),8)
   b.sweep('RearLight',[(-x,y,z) for x,y,z in half[::-1][:-1]]+half,.014,n=6)
   for side in [-1,1]:
    b.curve('TurnLeft' if side==1 else 'TurnRight',(.139*side,.66,-.754),(.153*side,.668,-.74),(.167*side,.675,-.716),(.169*side,.677,-.706),.011,steps=5,n=6)
    b.bar('Black',(.081*side,.608,-.681),(.062*side,.428,-.845),.027,.035)
   if not self.lite:
    b.rounded('RearLight',(0,.671,-.786),(.171,.009,.009),.004,1)
    b.rounded('Running',(0,.583,-.788),(.053,.016,.016),.006,1)
   position=(0,.418,-.862)
  for side in [-1,1]:
   b.bar('Cabin',(.047*side,.452 if mini else .577,-.643 if mini else -.696),move(position,x=.055*side,z=.021),.018,.024)
  b.rounded('Black',move(position,y=-.071,z=.017),(.148,.116,.016),.007,1,(.26,0,0))
  b.rounded('Reflect',move(position,y=-.087,z=.001),(.091,.026,.013),.006,1,(-.18,0,0))
  self.done(b,'StopLight')
  tag(self.layer,self.root,position,(.158,.088) if mini else (.204,.111),-1,'PlateGreen' if mini else 'PlateYellow',.253)

 def stand(self):
  p=(.108,.148,-.176);b=Build(p)
  child=rig(self.name+'Stand',self.layer,p,self.root)
  foot=(.245,.015,-.249)
  b.tube('Anodized',p,foot,.012,n=self.pipes)
  b.box('Black',*foot,.046,.014,.061)
  if not self.lite:b.tube('CastMetal',move(p,x=.017,y=.014),move(foot,x=-.029,y=.022),.005,n=self.pipes)
  self.done(b,'SideStand',child)

def cargo():
 # Lockable cargo trunk on a removable rail plate, inspired by the front gate photo.
 layer='Accessories | rear trunk'
 owner=rig('CargoTrunk',layer,(-3.5,0,0))
 b=Build()
 b.rounded('Anodized',(0,.797,-.792),(.323,.036,.217),.014,1)
 b.rounded('Cabin',(0,.944,-.805),(.456,.26,.371),.033,2)
 b.rounded('Black',(0,1.049,-.805),(.468,.034,.384),.016,1)
 b.rounded('Cabin',(0,1.092,-.805),(.474,.07,.392),.024,2)
 b.rounded('Black',(0,1.131,-.806),(.223,.017,.089),.008,1)
 b.rounded('CastMetal',(0,1.146,-.806),(.133,.018,.037),.007,1)
 for side in [-1,1]:
  b.rounded('Black',(.175*side,.945,-.994),(.047,.207,.012),.005,1)
  b.rounded('Aluminium',(.174*side,1.038,-1.004),(.044,.076,.016),.006,1)
  b.rounded('Anodized',(.174*side,1.039,-1.013),(.029,.043,.011),.004,1)
  b.tube('Aluminium',(.174*side,1.033,-1.016),(.174*side,1.033,-1.021),.009,n=8)
  b.rounded('Reflect',(.159*side,.868,-.997),(.089,.016,.009),.004,1)
  for z in [-.657,-.947]:
   b.rounded('Anodized',(.229*side,.934,z),(.017,.225,.036),.007,1)
   b.rounded('CastMetal',(.232*side,1.093,z),(.017,.049,.051),.007,1)
  for i in range(3):
   b.box('Amber',.229*side,.935,-.863+i*.05,.006,.077,.023,(.31,0,0))
  b.box('Bronze',.201*side,1.103,-.999,.059,.012,.007)
 # Original mountain silhouette sticker and retro-reflective tape.
 b.rounded('Ink',(0,.94,-.998),(.195,.151,.013),.006,1)
 b.tube('Amber',(-.047,.965,-1.004),(-.047,.965,-1.006),.025,n=16)
 for i,pt in enumerate([(-.079,.899,-1.007),(-.021,.964,-1.007),(.021,.94,-1.007),(.051,.956,-1.007),(.079,.901,-1.007)]):
  if i:b.bar('White',last,pt,.007,.007)
  last=pt
 for i in range(3):b.box('Ice',-.063+i*.058,.892,-1.007,.049,.004,.004)
 b.finishpart('TopCase',layer,owner)

def helmet():
 layer='Accessories | helmet'
 owner=rig('HalfHelmet',layer,(3.5,0,0))
 b=Build()
 body_y(b,'Body',0,[(.777,-.208,.112,.128),(.784,-.208,.124,.139),(.843,-.208,.134,.151),(.907,-.209,.132,.148),(.95,-.211,.118,.132),(.987,-.22,.091,.1),(1.009,-.221,.053,.061),(1.017,-.22,.014,.019)],n=24,power=.94)
 body_y(b,'Tire',0,[(.771,-.206,.109,.122),(.78,-.206,.124,.143),(.79,-.206,.126,.143)],n=22,power=.95)
 for side in [-1,1]:
  b.tube('Black',(.111*side,.892,-.154),(.136*side,.892,-.154),.019,n=12)
  b.tube('Aluminium',(.136*side,.892,-.154),(.138*side,.892,-.154),.011,n=10)
  b.curve('Black',(.08*side,.779,-.232),(.135*side,.752,-.241),(.144*side,.689,-.212),(.164*side,.629,-.191),.0045,steps=8,n=5)
  b.rounded('Black',(.165*side,.631,-.192),(.011,.023,.021),.004,1)
 rows=[]
 for y,r,z in [(.801,.103,-.144),(.843,.123,-.157),(.894,.127,-.164),(.927,.118,-.164)]:
  rows.append([(r*sin(a),y,z+.127*cos(a)) for a in [i*.13 for i in range(-11,12)]])
 b.loft('OpaqueGlass',rows,closed=False)
 for row in [rows[0],rows[-1]]:b.sweep('Aluminium',row,.003,n=5)
 b.rounded('White',(0,.863,-.356),(.064,.025,.009),.004,1)
 b.finishpart('Helmet',layer,owner)

if __name__=='__main__':
 clean_studio()
 for i,(mini,lite) in enumerate([(False,False),(True,False),(False,True),(True,True)]):
  Scooter(mini,lite,(i-1.5)*1.27).build()
 cargo();helmet();validate();save('TransportScooter');export('TransportScooter')
