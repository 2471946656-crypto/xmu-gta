"""Bound summer wardrobe. Interpolated pattern pieces share the same seams and deformation."""
from cast_portrait import *

def make_actor(tag,job,female,style,skin,haircolor,jaw,smile,glasses,shirt,pants,shoes):
 g=Tailor(tag)
 g.job=job;g.female=female;g.style=style;g.skin=skin;g.hair=haircolor;g.jaw=jaw;g.smile=smile
 g.glasses=glasses;g.shirt=shirt;g.pants=pants;g.shoes=shoes
 g.bone('Pelvis',(0,0,.932),length=.12)
 g.bone('Chest',(0,0,1.067),'Pelvis',.33)
 g.bone('Head',(0,-.006,1.514),'Chest',.131)
 g.shoulder=.176 if female else .199
 g.wrist=.251 if female else .276
 g.hip=.094 if female else .105
 for s,side in [(1,'L'),(-1,'R')]:
  g.bone('Thigh'+side,(s*g.hip,0,.931),'Pelvis',.06)
  g.bone('Shin'+side,(s*g.hip,-.016,.509),'Thigh'+side,.06)
  g.bone('Foot'+side,(s*g.hip,0,.089),'Shin'+side,.055)
  g.bone('Arm'+side,(s*g.shoulder,0,1.394),'Chest',.068)
  g.bone('Fore'+side,(s*(g.wrist-.021),.025,1.108),'Arm'+side,.059)
  g.bone('Hand'+side,(s*g.wrist,0,.856),'Fore'+side,.028)
 portrait(g)
 for s,side in [(1,'L'),(-1,'R')]:
  hands(g,s,side,g.wrist)
  sleeve(g,s,side)
  trainer(g,s,side)
  trouser(g,s,side)
 g.use('Neck',lambda x,y,z:dual('Chest','Head',smooth((z-1.477)/.06)),1,.61)
 g.loft(skin,[(1.415,0,.007,.125,.078,.79),(1.45,0,.003,.083,.064,.91),(1.47,0,0,.057,.055,.93),(1.499,0,-.006,.052,.056,.78),(1.527,0,-.010,.051,.053,.62),(1.548,0,-.011,.043,.048,.58)],20)
 torso(g)
 return g

def sleeve(g,s,side):
 fore='Fore'+side;upper='Arm'+side;w=g.wrist;guard=g.job=='guard'
 a=s*w;b=s*(w-.021);c=s*g.shoulder
 q=.92 if g.female else 1.10
 def skin(x,y,z):
  if z<.944:return dual('Hand'+side,fore,smooth((z-.847)/.065))
  return dual(fore,upper,smooth((z-1.065)/.092))
 g.use('Forearm',skin,1,.59)
 g.loft(g.skin,[(.864,a,0,.017*q,.022*q,.91),(.895,a,.003,.021*q,.026*q,.94),(.934,a,.007,.026*q,.030*q),(1.006,frac(a,b,.54),.010,.036*q,.039*q),
  (1.061,frac(a,b,.81),.017,.040*q,.044*q),(1.094,b,.020,.036*q,.040*q,.94),(1.113,b,.021,.032*q,.037*q,.91),
  (1.135,b,.022,.036*q,.040*q,.97),(1.179,frac(b,c,.21),.014,.042*q,.053*q,.95),
  (1.225,frac(b,c,.32),.008,.046*q,.055*q,.86),(1.328,frac(b,c,.64),0,.049*q,.051*q,.70)],16,.96)
 if s==1 and (guard or g.job=='volunteer' or (g.job=='student' and g.style%3==0)):
  g.use('Watch',fore,0,.47)
  g.loft('20242b',[(.893,a,.004,.0236*q,.030*q),(.915,a,.004,.026*q,.031*q)],18,.93)
  g.tube('505054',(a+.022*q,.003,.904),(a+.032*q,.003,.904),.019,n=16)
  g.tube('10161c',(a+.032*q,.003,.904),(a+.033*q,.003,.904),.016,n=16)
  g.bar('ccd7d7',(a+.033*q,.006,.894),(a+.033*q,-.003,.908),.0017,.002)
 edge=1.208 if g.job!='student' else 1.171
 def weights(x,y,z):
  return dual('Chest',upper,smooth((abs(x)-g.shoulder+.049)/.073+.80*(1-smooth((z-1.27)/.09))))
 g.use('Sleeves',weights,3,.78)
 color=g.shirt if g.job!='volunteer' else 'f4f2e9'
 def sleeveFold(pos,h,u,v,j):
  x,y,z=pos;f=sin(6*h+z*5+s)+.53*sin(9*h-13*z)
  return (x+.0015*f*u,y+.0023*f*v,z-.009*u*s),.975+.063*f
 g.loft(color,[(edge,frac(b,c,.27),.009,.062*q,.078*q,.78),(edge+.005,frac(b,c,.26),.009,.064*q,.079*q),
   (edge+.023,frac(b,c,.26),.008,.063*q,.078*q,.89),(1.276,frac(b,c,.46),.006,.065*q,.081*q),
   (1.332,frac(b,c,.65),.004,.068*q,.083*q),(1.379,c,.003,.067*q,.082*q),
   (1.406,c-.008*s,.003,.061*q,.069*q),(1.434,c-.015*s,.006,.039*q,.049*q),(1.449,c-.028*s,.007,.018*q,.024*q)],19,.92,sleeveFold)
 if guard or g.job=='staff':
  g.loft('212c40' if guard else '21486d',[(edge,frac(b,c,.27),.009,.063*q,.079*q),(edge+.004,frac(b,c,.26),.009,.066*q,.080*q),(edge+.015,frac(b,c,.26),.009,.065*q,.080*q)],19,.92,sleeveFold)
 if guard:
  g.use('Shield',upper,0,.54)
  x=s*(g.shoulder+.083)
  g.sphere('24334f',x,.003,1.29,.005,.038,.046,12,7)
  g.sphere('dcb978',x+.004*s,.003,1.29,.004,.029,.034,12,7)
  g.sphere('26355b',x+.006*s,.003,1.29,.003,.023,.027,12,7)

def trainer(g,s,side):
 x=s*g.hip;foot='Foot'+side;guard=g.job=='guard';base=g.shoes
 g.use('Socks','Shin'+side,0,.82)
 g.loft('1a1e23' if guard else 'ddd9cb',[(.052,x,.001,.032,.040,.53),(.098,x,0,.034,.043),(.211,x,-.003,.040,.046,.82)],13)
 g.use('Soles',foot,0,.67)
 # Asymmetrical last. The toe box flares on the medial edge, heel narrower.
 def last(pos,a,u,v,j):
  X,y,z=pos
  X=x+(X-x)*(.89-.12*v+.12*exp(-((v+.46)/.45)**2))-.006*s*max(0,-v)
  return (X,y,z+.014*max(0,-v-.64)**2*5+.004*max(0,v-.57)),.84+.14*cos(4*a)**2
 g.loft('242528' if guard else '675a51',[(.001,x,-.063,.051,.137,.66),(.005,x,-.063,.056,.141),(.013,x,-.063,.057,.142)],24,.78,last)
 g.loft('1c1f24' if guard else 'e7e4de',[(.01,x,-.063,.057,.142,.79),(.016,x,-.063,.058,.143),(.033,x,-.063,.058,.143),(.037,x,-.063,.056,.141,.91)],24,.74,last)
 g.use('Uppers',foot,6,.62 if not guard else .37)
 def vamp(pos,a,u,v,j):
  (X,y,z),shade=last(pos,a,u,v,j)
  return (X,y,z-.021*max(0,-v)*sin(pi*j/5)),shade
 g.loft(base,[(.033,x,-.063,.056,.140),(.058,x,-.061,.055,.136),(.078,x,-.051,.050,.112),(.098,x,-.029,.044,.084),(.117,x,-.006,.040,.059),(.123,x,0,.036,.047,.68)],21,.86,vamp)
 trim='303137' if guard else ('d4cbb9' if g.female else '485969')
 g.use('Heel tabs',foot,0,.64)
 g.sweep(trim,[(x-.028,.047,.037),(x-.015,.068,.05),(x,.074,.06),(x+.015,.068,.05),(x+.028,.047,.037)],.008,6)
 g.sweep(trim,[(x,.054,.096),(x,.054,.129),(x,.043,.134),(x,.039,.118)],.005,6)
 for k in [-1,1]:
  g.sweep(trim,[(x+k*.044,-.123,.044),(x+k*.052,-.084,.046),(x+k*.046,-.039,.064),(x+k*.043,-.009,.074)],.004,5)
 g.use('Laces',foot,0,.81)
 for i in range(5):
  z=.057+i*.013;y=-.148+i*.021
  g.sweep('252a30' if guard else 'fffaf0',[(x-.026,y,z),(x,y+.004,z+.005),(x+.026,y+.011,z+.006)],.0027,5)

def trouser(g,s,side):
 ankle=.172 if g.female and g.job!='staff' else .112
 cargo=g.job=='student' and not g.female
 q=(.93 if g.female else 1.033)*(1.09 if cargo else 1)
 hip=s*g.hip
 def bind(x,y,z):
  if z>.804:return dual('Thigh'+side,'Pelvis',smooth((z-.818)/.124))
  return dual('Shin'+side,'Thigh'+side,smooth((z-.43)/.154))
 g.use('Trousers',bind,4,.84)
 def fold(pos,a,u,v,j):
  X,y,z=pos
  amount=(.52+.64*exp(-((z-.516)/.095)**2)+.62*exp(-((z-ankle)/.055)**2))
  w=(sin(3*a+z*13+s)+.66*sin(6*a-4*z)+.38*sin(11*a+5*z))*amount
  h=.0025*sin(a*5-2*z)+.006*u*s
  t=smooth((z-.793)/.116)
  waist=(.177 if g.female else .19)*(1-.069*smooth((z-.933)/.097))
  # Each leg becomes half the seat above the saddle. The two centre seams meet at X=0.
  X=frac(X+.00295*u*w,s*max(0,s*u)*waist,t)
  y=frac(y+.0030*v*w,.004+v*(.128-.009*smooth((z-.925)/.11)),t)
  h*=1-t
  return (X,y,z+h),(.96+.075*w*(1-.85*t))*(1-.26*max(0,-u*s)*smooth((z-.44)/.45))
 rows=[]
 for z,dx,y,w,d,tone in [(ankle,0,0,.054,.064,.77),(ankle+.007,0,0,.056,.065,1),(ankle+.028,0,0,.056,.066,.89),
   (ankle+.05,0,0,.053,.063,.76),(ankle+.078,.001,-.002,.058,.068,1),(.312,.002,-.001,.064,.072,1),
   (.392,.003,-.002,.071,.082,.96),(.441,.003,-.011,.068,.081,.94),(.482,.003,-.017,.067,.081,.84),(.495,.003,-.022,.070,.079,1),
   (.511,.002,-.018,.073,.081,1),(.526,.002,-.023,.070,.082,.86),(.548,.002,-.016,.073,.084,.97),(.621,0,-.015,.075,.089,1),
   (.712,-.003,-.012,.087,.101,1),(.788,-.004,-.003,.093,.109,.98),(.847,-.006,.006,.098,.118,.89),(.918,-.012,.008,.095,.119,.85),(.953,-.016,.004,.080,.103,.90),(1.05,-.032,.004,.07,.109,.7)]:
  rows.append((z,hip+s*dx,y,w*q,d*q,tone))
 g.loft(g.pants,rows,20,.91,fold)
 seam=[(X+s*(w+.0013),y,z+.004*s) for z,X,y,w,d,tone in rows[:-4]]
 g.sweep(mul(g.pants,.66),seam,.0015,5)
 if cargo:
  g.use('Cargo pockets','Thigh'+side,4,.81)
  x=hip+s*.088
  g.loft(g.pants,[(.61,x,-.011,.011,.061,.64),(.62,x,-.013,.02,.07,.9),(.706,x,-.011,.018,.07),(.722,x,-.01,.016,.068,.72)],13,.46)
  g.loft(mul(g.pants,.91),[(.693,x+.003*s,-.011,.021,.075,.68),(.698,x+.004*s,-.011,.021,.074),(.727,x+.001*s,-.011,.018,.071)],13,.50)
  g.sphere('413f37',x+.023*s,-.011,.705,.003,.006,.006,8,4)

def torso(g):
 volunteer=g.job=='volunteer';guard=g.job=='guard';staff=g.job=='staff';student=g.job=='student'
 female=g.female
 under=g.shirt
 width=.945 if female else 1.065
 q=.935 if female else 1.025
 def bind(x,y,z):return dual('Pelvis','Chest',smooth((z-.978)/.26))
 g.use('Tee',bind,3,.82)
 # Pattern coordinates measure half circumferences at each horizontal cut.
 bottom=.938 if student else (.998 if guard else .969)
 shape=np.array([
  (bottom,.008,.187,.149,.71),(bottom+.008,.008,.191,.152,.94),(bottom+.024,.007,.191,.15,.89),
  (1.042,.004,.183,.146,1),(1.073,.006,.178,.142,.92),(1.089,.004,.176,.139,.78),
  (1.103,.003,.180,.143,1.04),(1.136,.004,.173,.14,.94),(1.20,.003,.171,.134,.96),
  (1.264,-.007,.177,.141,1),(1.309,-.012,.184,.146,1.02),(1.354,-.007,.188,.136,.98),
  (1.395,0,.19,.119,.97),(1.419,.001,.18,.107,1),(1.444,.002,.152,.094,.96),
  (1.463,.002,.10,.08,.95),(1.47,.002,.066,.059,.69)])
 if female:
  shape[8:12,3]+=[.003,.008,.008,.003]
  if not student:shape[6:10,2]-=[.006,.012,.012,.004]
 if student:
  shape[1:12,2]+=.008;shape[1:11,3]+=.005
 if guard:
  shape[:5,2]-=.023;shape[:5,3]-=.02
 shape[:,2]*=width;shape[:,3]*=q
 def section(z):
  return [float(np.interp(z,shape[:,0],shape[:,i])) for i in [1,2,3]]
 def drape(x,y,z,a,u,v):
  f=(sin(5*a+5*z+g.style)+.56*sin(9*a+6*z)+.51*sin(13*a-5*z+3))*(.44+.66*smooth((1.39-z)/.24))
  f*=.56+.46*abs(u)
  r=sin(4*a+z*2)*.0022
  return (x+u*.0035*f,y+v*.0036*f,z+r),1+.08*f
 def fold(pos,a,u,v,j):return drape(*pos,a,u,v)
 def fabric(x,z,off=.0,back=False):
  cy,w,d=section(z)
  k=max(-.998,min(.998,x/(w+off)))
  a=math.asin(pwr(k,1/.88));a=pi-a if back else a
  v=-pwr(cos(a),.88)
  return drape(x,cy+(d+off)*v,z,a,k,v)[0]
 g.loft(under,[(z,0,y,w,d,c) for z,y,w,d,c in shape],36,.88,fold)
 g.use('Rib knit','Chest',3,.81)
 g.loft(mul(under,.89),[(1.451,0,-.003,.085,.086,.77),(1.46,0,-.003,.081,.079,.99),(1.47,0,-.002,.073,.070,.96),(1.473,0,-.002,.064,.059,.66)],24,.96)
 if volunteer:
  # Sleeveless vest split at the centre front, bright edging and a dark zipper.
  vest='c81f32';g.use('Red twill',bind,0,.78)
  def corner(t,u,s):
   z=frac(.989,1.461,u)
   y,w,d=section(z);w+=.011;d+=.011
   fr=.019+.60*smooth((z-1.282)/.18)
   a=frac(fr,pi,t)
   X=s*pwr(sin(a),.88);Y=-pwr(cos(a),.88)
   return drape(w*X,y+d*Y,z,a*s,X,Y)[0]
  for s in [-1,1]:
   g.patch(vest,lambda t,u:corner(t,u,s),24,28,lambda t,u:.89+.09*sin(t*42+3*u)+.065*cos(t*27-4*u)-.25*exp(-((u-.16)/.019)**2),s<0)
   g.stitch('82192a',lambda t:corner(0,t,s),.004,32,6)
   g.stitch('edc8bd',lambda t:corner(.01,t,s),.0013,28,5)
   g.stitch('981027',lambda t:corner(t,.009,s),.0036,22)
   g.patch('b61c2d',lambda t,u:fabric(s*(.042+.108*t),1.026+.118*u,.018),8,7,lambda t,u:.74+.31*u,s<0)
   g.stitch('741725',lambda t:fabric(s*(.042+.108*t),1.144,.021),.003,8)
   g.stitch('ef5260',lambda t:fabric(s*(.042+.108*t),1.14,.021),.002,8)
   # Folded retroreflective strips wrapping both sides.
   g.patch('e3dfce',lambda t,u:tuple(Vector(corner(t,.393+.031*u,s))+Vector((s*.002*sin(t*pi),-.003*cos(t*pi),0))),24,2,reverse=s<0)
  g.use('Embroidery','Chest',0,.79)
  g.text('fff4de','志愿者',lambda x,v:fabric((.5-x)*.246,1.272+.071*v,.022,True))
  g.text('f4dec8','VOLUNTEER',lambda x,v:fabric((.5-x)*.203,1.239+.021*v,.021,True))
  g.text('fff4df','迎新',lambda x,v:fabric(.074+x*.057,1.302+.024*v,.019))
  for s in [-1,1]:
   # A pair of intersecting arcs form the welcome team insignia.
   g.stitch('fff4de',lambda t:fabric(-.092+s*.024*sin(t*pi),1.301+.034*t+.011*sin(t*pi),.02),.0034,10,6)
  g.sphere('fff2dc',*fabric(-.092,1.35,.018),.006,.004,.006,8,5)
 if volunteer or staff:
  # Fabric lanyard with a two-sided plastic sleeve and printed ID.
  g.use('Lanyard','Chest',0,.73)
  for s in [-1,1]:
   def strap(t,u):
    z=1.202+.26*u
    return fabric(s*(.009+.063*u+.011*t),z,.023 if volunteer else .013)
   g.patch('183562',strap,2,19,lambda t,u:1-.34*abs(2*t-1),s<0)
  cy=-.176 if volunteer else -.165
  g.use('Pass','Chest',0,.45)
  g.bar('bcc5c8',(0,cy,1.18),(0,cy,1.213),.012,.004)
  g.box('f1ede5',0,cy,1.134,.066,.005,.102)
  g.box('1d3c64',0,cy-.003,1.176,.065,.001,.018)
  g.box('cb3944',0,cy-.003,1.092,.064,.001,.008)
  g.box('456488',-.013,cy-.003,1.137,.027,.001,.037)
  g.sphere(g.skin,-.013,cy-.004,1.143,.008,.001,.009,8,5)
  for j,w in enumerate([.024,.020,.022,.018]):
   g.box('505762',.015,cy-.003,1.149-.008*j,w,.0016,.003)
 if guard or staff:
  g.use('Collar','Chest',0,.72)
  cloth='1f3655' if guard else '254569'
  for s in [-1,1]:
   g.patch(cloth,lambda t,u:fabric(s*(.027+.048*t+.004*u),1.384+.083*u+.024*t*(1-u),.017),4,7,reverse=s<0)
  if guard:
   guard_kit(g,fabric)
  else:
   g.text('f0f2ed','迎新接待',lambda t,u:fabric(.066+.086*t,1.297+.021*u,.009))
 if student:
  g.use('Shirt print','Chest',0,.77)
  ink='203952' if female else 'e7d9b0'
  g.text(ink,'XIAMEN',lambda x,v:fabric((x-.5)*.172,1.295+.032*v,.007))
  for j in [0,1,2]:
   g.stitch(ink,lambda t:fabric(-.065+t*.13,1.257+.006*j+.007*sin(12*t+j*.33),.006),.0018,23)
  pack(g,fabric)

def pack(g,fabric):
 c='856749' if g.female else '263643'
 g.use('Daypack','Chest',5,.82)
 g.loft(c,[(.986,0,.181,.097,.052,.62),(1.001,0,.187,.132,.079,.91),(1.045,0,.188,.147,.089),(1.309,0,.178,.141,.080),(1.365,0,.164,.118,.074),(1.397,0,.153,.076,.048,.91),(1.406,0,.156,.049,.039,.58)],23,.67)
 g.loft(mul(c,.77),[(1.026,0,.264,.091,.025,.52),(1.047,0,.266,.12,.048),(1.159,0,.265,.116,.044),(1.185,0,.262,.091,.028)],20,.63)
 for s in [-1,1]:
  g.stitch('1a222e',lambda t:(s*.14*cos(t*pi*.56),.219,1.072+.318*sin(t*pi*.56)),.0038,15,5)
  g.patch(mul(c,.88),lambda t,u:fabric(s*(.102+.039*t+.019*cos(u*4)),1.114+.328*u,.019),5,23,lambda t,u:1-.45*(2*t-1)**2,s<0)
  g.sweep(c,[(s*.11,-.08,1.419),(s*.114,-.036,1.461),(s*.114,.022,1.467),(s*.12,.101,1.412),(s*.111,.141,1.353)],.019,8,aspect=.52)
 g.sweep('202126',[(-.05,.163,1.375),(-.038,.163,1.433),(.038,.163,1.433),(.05,.163,1.375)],.008,6)
 g.use('Pack zips','Chest',0,.43)
 g.sweep('19232a',[(-.104,.292,1.139),(0,.311,1.142),(.104,.292,1.139)],.004,6)
 g.box('bd955b',.076,.301,1.131,.009,.009,.027)
 g.box('a0805c',0,.255,1.293,.064,.006,.03)

def guard_kit(g,fabric):
 g.use('Utility belt','Pelvis',0,.53)
 g.loft('20232a',[(.994,0,.006,.186,.144),(1.003,0,.006,.187,.145),(1.046,0,.006,.187,.145),(1.052,0,.006,.186,.144)],26,.80)
 g.box('bcb295',0,-.144,1.022,.072,.009,.043)
 for s in [-1,1]:
  g.box('242a32',s*.158,-.080,1.016,.073,.057,.105,(0,0,.55*s))
  g.box('1d2025',s*.167,-.090,1.036,.079,.055,.05,(0,0,.55*s))
  g.use('Chest pockets','Chest',3,.72)
  g.patch(mul(g.shirt,.87),lambda t,u:fabric(s*(.046+.097*t),1.189+.109*u,.006),9,8,reverse=s<0)
  g.patch(mul(g.shirt,.72),lambda t,u:fabric(s*(.044+.101*t),1.277+.031*u,.01),8,2,reverse=s<0)
  g.sphere('c8c4b2',*fabric(s*.092,1.287,.016),.006,.003,.006,9,4)
  g.bar('2d3854',(s*.094,0,1.459),(s*.2,0,1.43),.060,.019)
 g.use('Uniform pins','Chest',0,.47)
 for i in range(6):
  g.sphere('45576a',*fabric(0,1.099+.05*i,.008),.006,.004,.006,8,4)
 g.text('273449','保安',lambda t,u:fabric(.065+.057*t,1.321+.026*u,.012))
 g.use('Service hat','Head',0,.59)
 g.loft('1c2d45',[(1.659,0,-.014,.089,.109,.8),(1.666,0,-.014,.091,.111),(1.701,0,-.014,.092,.112),(1.721,0,-.026,.101,.127),(1.748,0,-.023,.111,.124),(1.767,0,-.02,.104,.117),(1.785,0,-.025,.061,.062,.88)],31,.94)
 g.loft('d0a859',[(1.672,0,-.014,.093,.114),(1.679,0,-.014,.093,.114)],31,.94)
 def visor(t,u):
  a=1.16*(t*2-1)
  return (.094*sin(a),-.015-(.089+.079*u)*cos(a),1.669-.024*u*cos(a))
 g.patch('151e2d',visor,21,4,reverse=True)
 g.patch('171d26',lambda t,u:tuple(Vector(visor(t,u))-Vector((0,0,.004))),21,4)
 g.stitch('232b38',lambda t:visor(t,1),.003,22)
 g.sphere('cfac65',0,-.14,1.715,.021,.009,.022,13,7)
 g.sphere('344866',0,-.149,1.715,.014,.003,.014,12,6)
