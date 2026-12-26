"""Run from project root: blender --background -t 3 --python-exit-code 1 --python art/source/cast.py
Then node_modules/.bin/gltf-transform meshopt art/exports/Cast.glb public/Cast.glb --quantize-position 16
Set CAST_DRAFT=1 to generate a single volunteer for development in tests/cast.
"""
import os,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from cast_costume import *
from cast_luggage import luggage
clean()
register(dict(Cast=('ffffff',.68)))
subjects=[
 # tag, duty, cut, hair variant, skin, hair, jaw offset, smile, glasses, shirt, trousers, shoe
 ('WelcomeA','volunteer',True,1,'dfaa8a','251c1b',-.02,.53,False,'f7f3eb','415975','faf7ec'),
 ('WelcomeB','volunteer',False,2,'ce9472','201e1e',.02,.5,True,'f4f2ed','30383f','e7e9e5'),
 ('Reception','staff',True,3,'e3b496','382320',.063,.33,True,'628ca6','29384c','523d38'),
 ('Watch','guard',False,4,'bc7d60','19191e',.076,.18,False,'9bbacf','263544','22252b'),
 ('CampusA','student',True,5,'dda584','3a2420',-.055,.36,False,'e4dbc8','465564','f8f4e9'),
 ('CampusB','student',False,6,'d59c7a','221f24',-.046,.34,False,'364f59','a49676','dddace'),
]
draft=bool(os.getenv('CAST_DRAFT'))
arms=[]
for i,params in enumerate(subjects):
 if draft and params[0] not in os.getenv('CAST_DRAFT','').split(','):continue
 actor=make_actor(*params)
 print('STUDIO',actor.tag,len(actor.v),'vertices')
 arms.append(actor.rig(1.4*i))
bags=luggage()
if draft:
 for arm in arms:arm.location.x=0
 B.ops.export_scene.gltf(filepath=str(ROOT/'tests/cast/draft.glb'),export_format='GLB',export_apply=True,export_animations=False,export_yup=True,export_extras=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
else:
 for piece in bags:piece.location.x=-1.3
 save('Cast')
 for piece in bags:piece.location.x=0
 for arm in arms:arm.location.x=0
 export('Cast')
