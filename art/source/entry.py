"""Turnstiles, staffed checkpoint and temporary autumn matriculation fittings.
Dimensions annotated in metres. Local -Y faces the arrival side, +Y into campus.
"""
from fabricate import *
common=dict(
 Alu=('bcbec0',.34,.76),Post=('454a49',.36,.58),Black=('18191c',.46,.14),
 Powder=('eeeee6',.42,.38),Seal=('37383b',.65,.12),Polarized=('243445',.11,.37),
 FrontGlass=('3b5967',.22,.15),Mirrored=('829ba5',.11,.9),Maroon='842337',Crimson='b62324',Baffle='26323d',
 StationBlue='135596',RoyalCanvas='1860ad',RoofBlue='356783',Clay='735349',
 LampGlass=('fff4d2',.39,0),LEDwhite=('d8f8ff',.22,.44),LEDgreen=('63f0b8',.28,0),LEDred=('df3b39',.31,.16),
 ConcreteBlock='999187',Rubber='242322',SunTape='ffe552',Hazard='d44027',Stud='595859',Soil='392f27',BrassEdge=('f7d474',.39,.45),
 Navy='2e3c56',Ivory='dfdbca',PaintedSteel=('535862',.44,.69),Ink='243543',Paper='eee8d2',
 BluePlastic=('206f9b',.39,0),ClearBottle=('8ab5bb',.26,0),CoolWood='785443',CrateBrown='b98754')
def detail():
 register(common)
 g='02 • Checkpoint'
 body=Batch();grille=Batch();office=Batch()
 x=2.34;y=-3.79
 def cub(m,a,b,z,w,d,h,e=None,color=None):
  body.box(m,x+a,y+b,z,w,d,h,e,color)
 # steel booth with inner shadow gap, footguard tape, awning and sliding windows
 cub('Black',0,0,.113,2.68,4.74,.195)
 cub('Alu',0,0,.214,2.58,4.725,.056)
 cub('Powder',0,.0,.715,2.49,4.54,.958)
 cub('Seal',0,.0,1.102,2.56,4.6,.083)
 cub('Alu',0,0,1.162,2.59,4.65,.069)
 cub('FrontGlass',0,0,1.973,2.416,4.47,1.567)
 cub('Post',0,0,2.74,2.65,4.71,.102)
 cub('Alu',0,0,2.91,2.75,4.87,.264)
 cub('Post',0,0,3.058,2.87,4.98,.037)
 cub('Alu',0,0,3.1,2.857,4.97,.053)
 for a in (-1,1):
  cub('Powder',0,a*2.294,.714,2.3,.056,.724)
  for s in (-1,0,1):
   cub('Alu',a*1.242,s*2.263,1.479,.113,.116,2.52)
   cub('Alu',s*1.197,a*2.26,1.961,.047,.057,1.634)
  for z in (1.25,2.369,2.684):
   cub('Alu',0,a*2.256,z,2.399,.046,.051)
   cub('Alu',a*1.236,0,z,.084,4.52,.054)
  for i in range(-3,4):
   cub('Alu',a*1.226,i*.557,1.959,.065,.034,1.627)
  cub('Alu',a*1.303,-.83,1.154,.22,2.65,.049)
  for j in range(38):
   grille.box('Stud',x+1.256*a,y+.112*j-2.07,.69,.021,.018,.634)
  for j in range(18):
   grille.box('Hazard',x+(j-8.5)*.14,y+2.379*a,.12,.057,.012,.17,(0,-.43,0))
  for j in range(32):
   grille.box('SunTape',x+1.349*a,y+(j-15.5)*.14,.126,.012,.06,.169,(.48,0,0))
 # desk, reader, back wall, peg board, fluorescent tubes
 cub('Clay',0,-.81,1.158,2.35,1.99,.057)
 cub('Baffle',0,.73,1.509,.68,.071,.446)
 cub('Ink',-.12,-.71,1.51,.646,.094,.38)
 cub('Paper',0,2.141,1.811,2.19,.076,1.16)
 for i in range(6):cub('LEDwhite',-.78+.315*i,.0,2.657,.072,1.54,.06)
 # A concertina ledge shelter, scalloped lower border
 for i in range(3):
  a=-1.621+.37*i
  cub('RoofBlue',a,0,2.77,.402,4.61,.046,(0,-.22,0))
 cub("StationBlue",-2.064,0,2.649,1.697,4.722,.05,(0,-.222,0))
 for s in [-1,1]:
  grille.tube('Post',[x-1.28,y+2.17*s,2.16],[x-2.853,y+2.17*s,2.566],.021,n=8)
 for j in range(29):
  yy=y-2.36+(j+.5)*4.72/29
  grille.box("StationBlue",x-2.906,yy,2.537,.025,.161,.113)
  grille.sphere("StationBlue",x-2.905,yy,2.482,.013,.081,.041,10,4)
 # Office signboard and two surveillance cameras
 for side in [-1,1]:
  cub('RoofBlue',0,side*2.447,2.912,2.48,.018,.223)
  for a in [-1,1]:
   office.bar("Alu",[x+a*1.258,y+side*2.189,2.465],[x+a*1.458,y+side*2.189,2.51],.037,.037)
   office.box("Powder",x+a*1.456,y+side*2.205,2.47,.124,.279,.1,(-.28*side,0,-side*a*.29))
   office.sphere('Black',x+a*1.489,y+side*2.341,2.427,.05,.027,.047,10,6)
 body.finish('Booth',g,.008);grille.finish('BoothDetail',g);office.finish('SecurityCameras',g,.008)
 # Each lane uses an infrared-reader pedestal. The route through the two centre pedestals stays clear for luggage.
 hosts=Batch();hardware=Batch()
 for s in (-1,1):
  for i,a in enumerate([9.608,12.087,15.534,17.043,18.523]):
   X=s*a;Y=.13 if i<2 else -.26;Z=.14
   hosts.box('Post',X,Y,Z+.06,.315,1.51,.121)
   hosts.box('Alu',X,Y,Z+.514,.277,1.45,.942)
   hosts.box('Mirrored',X,Y,Z+1.014,.285,1.482,.065)
   for end in [-1,1]:
    hardware.box("Maroon",X,Y+end*.747,Z+.623,.251,.026,.569)
    hardware.box('LEDgreen',X,Y+end*.754,Z+.926,.199,.035,.032)
    hardware.box("Black",X,Y+.458*end,Z+1.06,.208,.349,.017)
    hardware.box('LEDgreen',X,Y+.52*end,Z+1.072,.125,.013,.012)
    for z in [.21,.54,.89]:hardware.box("Seal",X,Y+.733*end,Z+z,.23,.008,.008)
   hardware.tube("Black",(X,Y-.22,Z+1.045),(X,Y-.22,Z+1.527),.028,n=10)
   for z in (1.067,1.113,1.355):
    hardware.tube('Alu',(X,Y-.22,Z+z),(X,Y-.22,Z+z+.028),.047,n=10)
   hosts.box("Black",X,Y-.241,Z+1.451,.226,.071,.347,(-.215,0,0))
   hardware.box("Polarized",X,Y-.284,Z+1.438,.19,.012,.256,(-.215,0,0))
   hardware.sphere("FrontGlass",X,Y-.265,Z+1.575,.021,.02,.021,10,6)
   hardware.box("LEDwhite",X,Y-.313,Z+1.341,.145,.01,.014,(-.215,0,0))
   for j in range(3):hardware.box('Seal',X,Y-.739,Z+.178+j*.048,.153,.025,.01)
   if i<2:
    for j in (-1,1):
     dx=s*(1 if i==0 else -1)
     hardware.box('FrontGlass',X+dx*.209,Y+.246*j,Z+.51,.048,.423,.682)
     hardware.box('Alu',X+dx*.218,Y+.246*j,Z+.872,.058,.428,.043)
 hosts.finish('EntryGates',g,.023,2);hardware.finish('EntryHardware',g)
 # Waiting line: bollards and striped boom in the raised position
 for s in (-1,1):
  loc=Batch()
  for j in range(8):
   y=-4.5-j*1.6
   x=s*(6.92+.64*min(1,j*.23))
   loc.lathe("ConcreteBlock",x,y,[(0,.203),(.17,.201),(.409,.172),(.46,.128),(.487,.108),(.535,.143),(.573,.139),(.59,.112)],18)
   loc.lathe('SunTape',x,y,[(.329,.186),(.401,.183)],18)
  loc.box('Hazard',s*4.36,-6.73,.526,.29,.31,1.08)
  loc.box('Black',s*4.36,-6.73,1.11,.30,.32,.094)
  loc.tube('Alu',(s*4.172,-6.72,1),(s*4.172,-6.72,4.46),.06,n=8)
  for j in range(5):loc.tube('Hazard',(s*4.172,-6.72,1.17+j*.663),(s*4.172,-6.72,1.51+j*.663),.061,n=8)
  loc.finish('Bollards'+str(s),g)
 pots=Batch()
 for j in range(8):
  x=-.637;y=-1.52-1.768*j
  pots.box('Post',x,y,.124,1.196,1.688,.17)
  pots.box('Clay',x,y,.342,1.27,1.746,.452)
  pots.box('Soil',x,y,.558,1.165,1.63,.046)
  for a in [-1,1]:
   pots.box('CoolWood',x+a*.635,y,.569,.046,1.743,.052)
   pots.box('CoolWood',x,y+a*.854,.569,1.257,.043,.053)
   pots.box('Alu',x+a*.64,y,.251,.007,1.728,.01)
 pots.finish('MedianPlanters',g,.012)
 # Two freestanding folding noticeboards
 boards=Batch()
 for x,y in [(6.114,-8.462),(7.162,-8.075),(-0.637,-15.18)]:
  boards.box('StationBlue' if x>0 else 'Crimson',x,y,.932,.848,.038,1.251)
  for s in [-1,1]:
   for s2 in [-1,1]:
    boards.tube('Alu',(x+.448*s,y+s2*.293,.04),(x+.448*s,y,1.61),.023,n=10)
    boards.tube('Black',(x+.448*s,y+s2*.293,0),(x+.448*s,y+s2*.293,.065),.029,n=10)
   boards.tube('Alu',(x-.449,y,.936+s*.635),(x+.449,y,.936+s*.635),.026,n=10)
 boards.finish('VisitorNotices',g)
 # Folding gates, released to sides
 rails=Batch()
 for s in (-1,1):
  for x in (8.611,14.739):
   for t in (0,1):
    c=s*x+(.382*t*s if x>10 else 0);yy=1.957+1.1*t
    for j in range(10):
     a=yy+.079*j
     rails.tube("Black",(c,a,.18),(c,a,2.359),.016,n=8)
    for j in (.237,1.66,2.158,2.345):rails.box("Post",c,yy+.37,j,.061,.818,.062)
    for j in (0,.786):rails.box("Black",c,yy+j,1.317,.093,.068,2.54)
 rails.finish("Railings",g)
 # Radial canopies. Outer lip follows segmented vented awning and its sewn hem.
 can=Batch();pins=Batch();legs=Batch()
 for xc,yc,r,base,z in [(6.55,-5.5,2.44,0,2.568),(6.05,-2.4,2.172,0,2.62),(7.93,-4.08,1.996,.14,2.65),(10.84,.17,1.995,.14,2.876),(17.004,.38,2.311,.14,2.78),(-10.84,.17,1.995,.14,2.864),(-17.004,.38,2.311,.14,2.785)]:
  # Off-centre canopy support for a clear accessible lane.
  leg=xc if abs(xc)<8 else xc+(1.296 if abs(xc)<14 else 0)
  legs.tube('Post',(leg,yc,base),(leg,yc,z+.224),.041,n=12)
  legs.tube('Alu',(leg,yc,base),(leg,yc,base+.138),.084,n=12)
  legs.tube('Post',(leg,yc,z+.215),(xc,yc,z+.675),.037,n=10)
  for i in range(8):
   a=pi/4*(i-.5);b=a+pi/4
   X=lambda t:lerp(cos(a),cos(b),t)*r
   Y=lambda t:lerp(sin(a),sin(b),t)*r
   def point(t,u,alt=0):
    return (xc+X(t)*u,yc+Y(t)*u,z+(1-u)*.82-.078*sin(u*pi)-.052*sin(pi*t)*u+alt)
   for j in range(6):
    u=j/6;v=(j+1)/6
    for lo,hi in [(.025,.15),(.146,.483),(.483,.77),(.77,1)]:
     delta=.134 if lo<.04 else 0
     can.panel('RoyalCanvas',[point(u,lo,delta),point(u,hi,delta),point(v,hi,delta),point(v,lo,delta)],[(u,lo),(u,hi),(v,hi),(v,lo)],color=.92+random.random()*.045)
    for q in range(4):
     p=u+(v-u)*q/4;d=p+(v-u)/4
     A=-.167-.046*sin(pi*q/4);D=-.167-.046*sin(pi*(q+1)/4)
     can.panel('RoyalCanvas',[point(p,1),point(p,1,A),point(d,1,D),point(d,1)])
     can.panel('Powder',[point(p,1.002,A+.012),point(p,1.002,A-.004),point(d,1.002,D-.004),point(d,1.002,D+.012)])
   pins.sweep('Alu',[point(0,u,-.026) for u in [.015,.477,.77,1]],.014,6)
   pins.tube('Alu',(xc,yc,z+.292),point(0,.59,-.05),.012,n=6)
  pins.lathe("Post",xc,yc,[(z+.79,.075),(z+.968,.075),(z+1.003,.029)],10)
 for part,n in [(can,"ParasolPanels"),(pins,"CanopyRibs"),(legs,"CanopySupports")]:part.finish(n,g)
def lerp(x,y,t):return x+t*(y-x)

def station():
 # Pop-up shelters: two 12 ft bays, pitch catenary, rolled and stitched edge,
 # pantographs, pin locks and ballast. Not a permanent installation.
 register(dict(TentRed='ba1525',TentSeam='981827',TentValance='ab0d16',Bright='fdfaf1',
  HotRed='c73a2b',BottleCap='1c679d',BagBlue='204e79',BagTrim='d2c398',
  Lanyard='5dbaae',Envelope='ecd8b9',File='93bfca',Tee='dfd6c7',Pome='dd9c4e',Fabric='833435',Bottle='80afbc'))
 g='03 • Orientation day'
 sheet=Batch(); poles=Batch();trim=Batch();table=Batch();chair=Batch();paper=Batch();drink=Batch()
 for bay in [0,1]:
  X=14.219;Y=37+3.777*bay
  tr=local((X,Y,.14))
  for b in [sheet,poles,trim,table,chair,paper,drink]:b.tr=tr
  r=1.855;h=2.56
  for side in range(4):
   x=cos(side*pi/2);y=sin(side*pi/2)
   def point(t,u,e=0):
    a=(t*2-1)*u*r
    z=h+1.036*(1-u)-.07*sin(pi*u)-.052*sin(pi*t)*u
    z+=.004*sin(24*t+u*4)*u
    return ((x*r*u-y*a),(y*r*u+x*a),z+e)
   for j in range(18):
    t=j/18;T=(j+1)/18
    for i in range(5):
     u=i*.2;v=(i+1)*.2
     sheet.panel('TentRed',[point(t,u),point(t,v),point(T,v),point(T,u)],color=.95+.024*random.random())
    sheet.panel('TentValance',[point(t,1),point(t,1,-.34),point(T,1,-.34),point(T,1)],color=.98+.035*random.random())
    trim.tube('TentSeam',point(t,1.002,-.34),point(T,1.002,-.34),.009,n=6)
   trim.sweep('TentSeam',[point(0,i/6) for i in range(7)],.011,6)
   poles.bar('Alu',point(0,.032,-.11),point(0,.993,-.056),.032,.024)
   poles.bar('Alu',point(0,.386,-.145),point(0,.98,-.424),.021,.022)
   def post(t,z):
    return (*point(t,.946)[:2],z)
   for j in range(5):
    for a in [0,1]:
     poles.bar('Alu',post(j*.2,2.43-.392*a),post(j*.2+.2,2.038+.392*a),.021,.019,.95)
    poles.tube("Alu",post(j*.2+.1,2.195),post(j*.2+.1,2.265),.023,n=6)
   a,b,_=post(0,0)
   poles.box("Alu",a,b,1.45,.046,.05,2.16)
   poles.box("Alu",a,b,.33,.039,.044,.656)
   for z in [.011,.453,2.06,2.457]:
    poles.box("Black",a,b,z,.064,.066,.045)
   poles.lathe("Seal",a,b,[(0,.153),(.05,.154),(.073,.108),(.211,.091),(.228,.078)],12)
   poles.box("Hazard",a+.035*x,b+.035*y,.463,.022,.021,.026)
  poles.tube('Alu',(0,0,2.782),(0,0,3.588),.051,n=10)
  # Folded check-in tables. Keep open centre free for a volunteer.
  for j in [-1,1]:
   T=-1.328;v=.855*j
   table.box("Ink",T,v,.708,.675,1.697,.033)
   table.box("Ivory",T,v,.744,.704,1.706,.046)
   for a in [-1,1]:
    for s in [-1,1]:
     A=(T+.238*a,v+.65*s,.692);B=(T+.246*a,v+.723*s,.026)
     table.tube("Alu",A,B,.017,n=8)
     table.tube("Black",B,(B[0],B[1],0),.022,n=8)
    table.tube("Alu",(T+.236*a,v-.414,.692),(T+.245*a,v-.693,.302),.014,n=8)
   # front cloth folds, rolled hem
   for k in range(26):
    def p(K,z):
     return (T-.354-.012*sin(K*1.68+z*2)-.009*z,v+(K/26-.5)*1.706,z+.023*z*sin(K))
    sheet.panel('Fabric',[p(k,0.12),p(k,.757),p(k+1,.757),p(k+1,.12)])
   # Tents have different uses. Registration and welcome kit collection.
   if bay==0:
    for q in range(4):
     y=v-.622+.312*q
     paper.box('File' if q%2==0 else 'Ink',T,y,.773,.34,.242,.012,(0,0,.042*random.random()))
     for k in range(random.randint(3,9)):
      paper.box('Paper' if k%2 else 'Bright',T+.011*random.random(),y,.784+k*.004,.298,.207,.004,(0,0,random.gauss(0,.033)))
     paper.tube('Ink',(T-.141,y-.137,.781),(T-.079,y-.258,.781),.006,n=6)
    for q in range(6):
     paper.box("Envelope",T+.218,v,.779+.021*q,.124,.231,.02,(0,0,random.gauss(0,.044)))
    paper.box('StationBlue',T+.208,v,.906,.066,.234,.004)
   else:
    for q in range(4):
     y=v-.599+.323*q
     for k in range(random.randint(3,7)):
      paper.box('BagBlue' if k%2 else 'Maroon',T,y,.783+.033*k,.361,.279,.032,(0,0,random.gauss(0,.051)))
      paper.box('BagTrim',T-.179,y,.782+.033*k,.011,.284,.017)
     paper.box("Paper",T,y,.808+.033*k,.319,.23,.014,(0,0,random.gauss(0,.06)))
     trim.sweep('Ivory',[(T+.182+.086*sin(pi*k/8),y+.115*cos(pi*k/8),.825+.046*sin(pi*k/8)) for k in range(9)],.008,6)
  def bottle(x,y,z):
   drink.lathe("Bottle",x,y,[(z,.027),(z+.012,.031),(z+.086,.032),(z+.119,.029),(z+.154,.031),(z+.166,.024),(z+.183,.015)],12)
   drink.lathe("LEDwhite",x,y,[(z+.069,.032),(z+.148,.032)],12)
   drink.lathe("BottleCap",x,y,[(z+.118,.0325),(z+.146,.0325)],12)
   drink.lathe("BottleCap",x,y,[(z+.181,.016),(z+.196,.016)],10)
  bottle(-1.095,-1.508,.767);bottle(-1.12,-1.395,.767)
  for i in range(4):
   for j in range(3):bottle(1.302+.079*i,-.641+.072*j,.295)
  for i,j,n in [(1.061,.618,3),(1.37,-.58,1),(.42,.945,2),(1.261,.06,2)]:
   for k in range(n):
    paper.box("CrateBrown",i,j,.147+k*.294,.578,.427,.293,color=.92+random.random()*.079)
    paper.box("BagTrim",i,j,.148+k*.294,.58,.073,.295)
    paper.box("Paper",i-.291,j+.058,.164+k*.294,.003,.185,.103)
    paper.box('BagTrim',i,j,.271+k*.294,.579,.429,.024)
  # Bent-tube folding chairs, plastic seat and back
  for j in [-1,1]:
   a=-.42;b=j*1.155
   for s in [-1,1]:
    y=b+s*.215
    chair.sweep('Alu',[(a-.231,y,.021),(a+.139,y,.489),(a+.271,y,.806)],.014,8)
    chair.tube('Alu',(a+.244,y,.024),(a-.135,y,.437),.015,n=8)
    for k in [-1,1]:
     chair.tube('Seal',(a+k*.237,y,.004),(a+k*.237,y,.039),.021,n=8)
   chair.box("BluePlastic",a,b,.441,.4,.448,.037)
   chair.box("BluePlastic",a+.238,b,.716,.029,.459,.19,(0,.285,0))
  if bay==0:
   for a in [-1,1]:
    trim.box('Maroon',-1.62,a*1.377,.842,.077,.396,.153,(0,-.205,0))
   # double-sided canvas roadmap at the back 
   sheet.box('StationBlue',1.755,-.02,1.428,.012,2.92,1.122)
  else:
   sheet.box('TentRed',1.755,-.02,1.428,.012,2.92,1.122)
 sheet.finish("Welcome • fabric",g);poles.finish("Welcome • structure",g)
 table.finish("FoldingTable",g,.004)
 chair.finish('FoldingChairs',g,.008,2)
 trim.finish("Welcome • trim",g)
 paper.finish('MapsAndBoxes',g,.002);drink.finish('DrinkingWater',g)
 # Temporary foam-core guide sign angled to be legible from the public side
 a=Batch()
 a.box('Alu',12.406,30.63,1.051,.822,.088,1.787)
 a.box('StationBlue',12.406,30.575,1.051,.787,.035,1.747)
 for s in [-1,1]:
  a.box('Seal',12.406+s*.313,30.63,.166,.076,.613,.051)
 a.finish('Direction',g,.008)
