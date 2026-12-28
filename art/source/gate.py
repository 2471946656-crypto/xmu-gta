"""Reconstruction from two surveyed *views*, not from drawings. Main datum: line through gate jambs."""
from fabricate import *
from glob import glob

def make_gate():
 register(dict(
  RoseAshlar="b99c91",PearlGranite="dad4ca",SmokedTrim="b7ae9f",
  SeaBasalt="555e5e",KeyStone="485054",ChiselStone="9a9182",
  SillStone="b9af9e",Cement="766f62",Joints="72695f",Recess="5e554c",
  Brass=('ffcf65',.29,.63),SpotMetal=('37434a',.32,.74),SpotGlass=('fff7c9',.24,.1),
  WindowFrame=('59616a',.38,.57),CoastalGlass=('374351',.24,.31),
  DarkPanel="494742",RedBoard="a3231a",SteelTrim=('b0b8b6',.3,.78)))
 group="01 • East portal"
 shell=Batch();facings=Batch();cap=Batch();column=Batch();base=Batch();seam=Batch();pin=Batch()
 # Round arches with individual radial voussoirs and tapered dropped keystones
 for x,r,half,h,top in [(0,4.54,8.9,6.09,12.83),(-10.84,1.69,4.09,5.85,9.93),(10.84,1.69,4.09,5.85,9.93)]:
  R=r+(.49 if x==0 else .355)
  if x==0:l=-8.6;u=8.6
  elif x<0:l=-14.98;u=-8.6
  else:l=8.6;u=14.98
  for a,b in [(l,x-R),(x+R,u)]:
   shell.box("RoseAshlar",(a+b)*.5,0,top*.5,b-a,2.16,top)
  for s in [-1,1]:
   for i in range(7):
    facings.box('SeaBasalt',x+s*(r+R)/2,0,h*(i+.5)/7,R-r,2.246,h/7-.006,color=.78+random.random()*.2)
  n=40 if x==0 else 24
  # continuous spandrel keeps stone joints running horizontally to the edges.
  pts=[(x+R*cos(pi*i/n),h+R*sin(pi*i/n)) for i in range(n+1)]
  shell.prism('RoseAshlar',pts+[(x-R,top),(x+R,top)],0,2.16)
  for j in range(n):
   facings.arch("SeaBasalt",x,h,r,R,0,2.25,n=1,start=pi*j/n,arc=pi/n,gap=0,color=.78+random.random()*.19)
  u=.42 if not x else .238
  facings.prism("KeyStone",[(x-u*.78,h+r-u),(x+u*.78,h+r-u),(x+u*1.14,h+R+.21),(x-u*1.14,h+R+.21)],0,2.46)
  for side in [-1,1]:
   for a in [-.93,.93]:
    pin.tube("SpotGlass",[x+a*r*.45,side*.76,h+r*.897],[x+a*r*.45,side*.76,h+r*.936],.094,n=14)
 # Inverted bell capitals, tapered column drums, rough split-face plinths, flush mortar joints
 for sign in [-1,1]:
  for X,H in [(6.01,12.83),(8.26,12.83),(13.98,9.93)]:
   x=sign*X
   for s in [-1,1]:
    y=s*1.427
    for z,d,w,m,h in [(0,2.21,2.28,'SillStone',.21),(.205,2.07,2.138,'Cement',1.61),(1.77,2.127,2.205,'ChiselStone',.183),(1.95,2.25,2.242,'SillStone',.205),(2.155,2.12,2.082,'SillStone',.148)]:
     base.box(m,x,y,z+h/2,w,d,h)
    for j in range(3):
     if j%2==0:
      for i in [-1,1]:
       base.box('ChiselStone',x+.54*i,y+s*1.063,.48+j*.52,1.067,.127,.505,color=.76+random.random()*.23)
     else:base.box('ChiselStone',x,y+s*1.063,.48+j*.52,2.15,.127,.505,color=.83)
     for i in [-1,1]:
      base.box('ChiselStone',x+i*1.049,y,.48+j*.52,.114,2.06,.506,color=.86)
    column.lathe('PearlGranite',x,y,[(2.30,.87),(2.35,.884),(2.42,.864),(2.46,.78),(2.51,.746),(2.534,.742),(2.55,.77),(2.612,.77),(2.64,.727)],48)
    a=2.64;b=H-1.13
    for j in range(8):
     r0=.719-j*.016;r1=r0-.016
     Z=a+(b-a)*j/8;D=(b-a)/8
     column.lathe('PearlGranite',x,y,[(Z,r0),(Z+D,r1)],48,color=.936+random.random()*.058)
     if j>0:column.lathe('SmokedTrim',x,y,[(Z-.005,r0+.0014),(Z+.005,r0+.0014)],48)
    column.lathe('PearlGranite',x,y,[(b,.586),(b+.05,.628),(b+.11,.627),(b+.146,.60),(b+.343,.612),(b+.407,.668),(b+.42,.714),(b+.48,.739),(b+.527,.746),(b+.57,.79),(b+.7,.867),(b+.72,.877)],48)
    for z,w,a,m in [(H-.41,1.79,.11,'SmokedTrim'),(H-.295,1.848,.199,'PearlGranite'),(H-.096,1.96,.1,'SmokedTrim')]:
     cap.box(m,x,y,z+a/2,w,w,a)
  shell.box("RoseAshlar",9.234*sign,0,10.818,1.306,2.154,1.784)
  shell.box("RoseAshlar",8.966*sign,0,12.263,.787,2.144,1.145)
  for s in [-1,1]:
   for X in [6.01,8.26,13.98]:
    pin.box("SpotMetal",sign*X,s*2.33,2.27,.25,.15,.105)
    pin.box("SpotGlass",sign*X,s*2.34,2.33,.219,.11,.024)
 # Cornices: projection changes across each fascia. Shadow reveal beneath the cap.
 for x,t,w in [(0,12.83,19.18),(-12.155,9.93,6.24),(12.155,9.93,6.24)]:
  for z,d,W,h,m in [(0,4.86,w-.19,.156,'SmokedTrim'),(.156,5.1,w,.498,'PearlGranite'),(.654,4.68,w-.34,.165,'SmokedTrim'),(.819,2.68,w-.81,.51,'RoseAshlar'),(1.329,2.84,w-.59,.17,'PearlGranite'),(1.499,3.08,w-.47,.093,'SmokedTrim'),(1.592,3.22,w-.37,.253,'PearlGranite')]:
   cap.box(m,x,0,t+z+h/2,W,d,h)
  for j in range(1,int(w/2)+1):
   u=x-w/2+w*j/(int(w/2)+1)
   for side in [-1,1]:seam.box("Joints",u,side*2.553,t+.4,.008,.01,.43)
 # Stepped southern Fujian pediment: offset contours, one mitred band per line.
 def pediment(inset):
  pts=[(-7.12+inset,14.08),(-7.12+inset,17.51-inset),(-5.41+inset,17.51-inset),(-5.41+inset,18.83-inset),(-3.795+inset,18.83-inset),(-3.795+inset,20.12-.69*inset),(0,21.57-1.073*inset)]
  return pts+[(-a,z) for a,z in pts[-2::-1]]
 shell.prism("RoseAshlar",pediment(0),0,2.41)
 for k,(a,b,d,m) in enumerate([(0,.17,3.225,'PearlGranite'),(.17,.49,2.96,'SmokedTrim'),(.49,.618,3.11,'PearlGranite'),(.618,.843,2.86,'SmokedTrim'),(.843,.922,2.525,'Recess')]):
  p,q=pediment(a),pediment(b)
  for i in range(len(p)-1):
   facings.prism(m,[p[i],p[i+1],q[i+1],q[i]],0,d)
 for side in [-1,1]:
  for x in [-2.975,-.985,.985,2.975]:
   pin.box('SpotMetal',x,1.58*side,14.78,.367,.297,.135,(-side*.456,0,0))
   pin.box('SpotGlass',x,1.527*side,14.855,.313,.21,.04,(-side*.456,0,0))
  # The gold lettering is editable type until the final mesh conversion. No photo pixels.
  # Use Traditional-capable Kaiti fallback chain ("廈門大學" matches refs/front.png & refs/2021.png left-to-right).
  font_patterns=(
   '/System/Library/AssetsV2/com_apple_MobileAsset_Font*/*/AssetData/BiauKai.ttc',
   '/System/Library/AssetsV2/com_apple_MobileAsset_Font*/*/AssetData/Kaiti.ttc',
   '/System/Library/AssetsV2/com_apple_MobileAsset_Font*/*/AssetData/WeibeiTC-Bold.otf',
   '/System/Library/Fonts/STHeiti Medium.ttc',
  )
  font_path=next((h for pat in font_patterns for h in sorted(glob(pat))),None)
  font=B.data.fonts.load(font_path,check_existing=True) if font_path else None
  if not font:raise RuntimeError('Install a Traditional Chinese Kaiti font for the gate.')
  for i,ch in enumerate("廈門大學"):
   txt=B.data.curves.new('Name • '+ch,'FONT');txt.body=ch;txt.font=font
   txt.align_x='CENTER';txt.align_y='CENTER'
   txt.size=1.43;txt.extrude=.04;txt.bevel_depth=.009;txt.bevel_resolution=1;txt.resolution_u=4
   obj=B.data.objects.new('Inscription_'+str(side)+'_'+str(i),txt)
   obj.location=((-side)*(i-1.5)*2.01,side*1.279,16.00)
   obj.rotation_euler=(pi/2,0,0 if side<0 else pi)
   txt.materials.append(B.data.materials['Brass']);coll(group).objects.link(obj)
   B.context.view_layer.objects.active=obj;obj.select_set(True);B.ops.object.convert(target='MESH');obj.select_set(False)
   if not len(obj.data.vertices):raise RuntimeError(f'Empty glyph mesh for {ch} from {font_path}')
 shell.finish('Gate_Ashlar',group)
 facings.finish('Gate_Voussoirs',group,.009,2)
 cap.finish('Gate_Cornice',group,.021,2)
 base.finish('Gate_Plinths',group,.022,2)
 column.finish('Gate_Columns',group)
 seam.finish('Gate_Seams',group)
 pin.finish('Gate_Spotlights',group,.006)
 # Offices flanking the accessible outside passage. Inner edge at X=18.97.
 for sign in [-1,1]:
  room=Batch();detail=Batch()
  X=24.18*sign
  room.box("RoseAshlar",X,0,2.38,10.4,8.35,4.8)
  for z,w,h,m in [(.42,10.59,.842,'ChiselStone'),(.96,10.7,.231,'SillStone'),(4.37,10.55,.23,'SmokedTrim'),(4.63,10.71,.32,'SillStone'),(4.89,10.94,.18,'PearlGranite')]:
   room.box(m,X,0,z,w,w-2,h)
  for s in [-1,1]:
   for i in [-1,0,1]:
    x=X+i*3.22;z=2.298
    room.box('Recess',x,s*4.188,z,1.76,.07,2.27)
    detail.box('CoastalGlass',x,s*4.227,z,1.592,.022,2.16)
    for u in [x-.834,x+.834,x-.03]:detail.box('WindowFrame',u,s*4.25,z,.067,.08,2.204)
    for h in [1.194,2.814,3.36]:detail.box('WindowFrame',x,s*4.25,h,1.735,.081,.055)
    room.box('SillStone',x,s*4.3,1.101,1.95,.34,.14)
    for j in range(9):
     if (j>4)==(i>0):detail.box('DarkPanel',x-.684+j*.17,s*4.245,2.06,.137,.048,1.58,(0,0,-.51))
  for j in [-1,1]:
   detail.box('Recess',18.971*sign,j*1.68,1.71,.06,1.847,3.434)
   detail.box('CoastalGlass',18.924*sign,j*1.68,1.65,.044,1.774,3.28)
   for a in [-1,0,1]:detail.box('WindowFrame',18.88*sign,j*1.68+a*.857,1.68,.086,.049,3.356)
   detail.box('SteelTrim',18.817*sign,j*1.68,1.341,.059,1.768,.102)
  room.box('RedBoard',sign*19.42,-4.244,1.44,.751,.039,.38)
  room.finish('Gate_Pavilion'+str(sign),group,.015)
  detail.finish('Gate_Fenestration'+str(sign),group)
