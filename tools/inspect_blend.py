"""Blender-only inspector. Does not save or edit source assets, load external scripts or simulate."""
import bpy,sys,json,time,hashlib,collections,os
from pathlib import Path
import numpy as np
def signature(mesh):
 v=np.empty(len(mesh.vertices)*3,dtype=np.float32)
 mesh.vertices.foreach_get('co',v)
 if not np.isfinite(v).all():raise ValueError('non-finite vertex')
 faces=np.empty(len(mesh.loops),dtype=np.int32)
 mesh.loops.foreach_get('vertex_index',faces)
 loops=np.empty(len(mesh.polygons),dtype=np.int32);mesh.polygons.foreach_get('loop_total',loops)
 if len(faces) and (faces.min()<0 or faces.max()>=len(v)//3):raise ValueError('invalid polygon index')
 h=hashlib.sha256()
 for data in (v,faces,loops):
  h.update(memoryview(data))
 return h.hexdigest()[:20]
def inspect(path):
 tic=time.perf_counter()
 bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
 scene=bpy.context.scene;obs=list(scene.objects);used=set();counts=collections.Counter()
 out={'objects':len(obs),'open_ms':round(1000*(time.perf_counter()-tic),2),'materials':len(bpy.data.materials),'actions':len(bpy.data.actions),'meshes':0,'linked_uses':0,'collection_instances':0,'textures':[],'duplicates':[],'unused':[],'expensive':[],'uncached':[],'errors':[],'warnings':[],'faces':0,'triangles':0,'unique_triangles':0,'modified_triangles_estimate':0}
 ids=collections.defaultdict(list);data={}
 for o in obs:
  if not np.isfinite(np.asarray(o.matrix_world)).all():out['errors'].append(f'{o.name} 位姿非有限数')
  if o.instance_collection and o.instance_type=='COLLECTION':out['collection_instances']+=1
  scale=1
  for mod in o.modifiers:
   k=mod.type
   if k in ('SUBSURF','MULTIRES'):
    levels=max(mod.levels,mod.render_levels)
    scale*=4**min(8,levels)
    if levels>=3:out['expensive'].append([o.name,k,levels])
   elif k=='ARRAY':
    scale*=mod.count
    if mod.count>128:out['expensive'].append([o.name,k,mod.count])
   elif k=='MIRROR':scale*=2**sum(mod.use_axis)
   elif k=='BEVEL' and mod.segments>4:out['expensive'].append([o.name,k,mod.segments])
   elif k=='NODES':
    tree=mod.node_group
    if not tree:out['errors'].append(f'{o.name} 缺几何节点组')
    elif any(n.type=='SIMULATION_OUTPUT' for n in tree.nodes):
     if not getattr(mod,'bake_directory','') or not Path(bpy.path.abspath(mod.bake_directory)).is_dir():out['uncached'].append([o.name,k])
    elif any(n.type in ('DISTRIBUTE_POINTS_ON_FACES','REALIZE_INSTANCES','VOLUME_TO_MESH') for n in tree.nodes):out['expensive'].append([o.name,k,'需实测'])
   elif k in ('CLOTH','SOFT_BODY','FLUID','DYNAMIC_PAINT','PARTICLE_SYSTEM'):
    src=mod.particle_system if k=='PARTICLE_SYSTEM' else mod
    cache=getattr(src,'point_cache',None)
    if not getattr(cache,'is_baked',False):out['uncached'].append([o.name,k])
    if k=='PARTICLE_SYSTEM':
     p=src.settings
     out['expensive'].append([o.name,p.type,p.count*max(1,p.rendered_child_count if p.child_type!='NONE' else 1)])
   elif k=='ARMATURE' and mod.object is None:out['errors'].append(f'{o.name} 缺绑定骨架')
   elif k in ('REMESH','BOOLEAN','VOLUME_TO_MESH'):out['expensive'].append([o.name,k])
  if o.type!='MESH':continue
  m=o.data
  if m in used:out['linked_uses']+=1
  else:
   used.add(m);out['meshes']+=1
   if not len(m.vertices):out['warnings'].append(f'{o.name} 无顶点')
   try:ids[signature(m)].append(m.name)
   except ValueError as e:out['errors'].append(f'{o.name}: {e}')
   data[m]=max(0,len(m.loops)-2*len(m.polygons))
   out['unique_triangles']+=data[m]
   if any(not slot.material for slot in o.material_slots):out['warnings'].append(f'{o.name} 空材质槽')
  out['faces']+=len(m.polygons);out['triangles']+=data[m];out['modified_triangles_estimate']+=data[m]*scale
 for k,v in ids.items():
  if len(v)>1:out['duplicates'].append(v)
 world=scene.rigidbody_world
 if world and not world.point_cache.is_baked:out['uncached'].append(['scene','RIGID_BODY'])
 for lib in bpy.data.libraries:
  if not lib.packed_file and not os.path.isfile(bpy.path.abspath(lib.filepath)):out['errors'].append('缺链接库 '+lib.name)
 for im in bpy.data.images:
  if im.type in ('RENDER_RESULT','COMPOSITING') or im.source=='VIEWER':continue
  exists=im.packed_file or im.source in ('GENERATED','TILED') or os.path.isfile(bpy.path.abspath(im.filepath,library=im.library))
  if not exists and im.users:out['errors'].append('缺贴图 '+im.name)
  out['textures'].append([im.name,*im.size,int(bool(im.packed_file))])
  if max(im.size)>4096:out['warnings'].append('大图 '+im.name)
 for db in (bpy.data.meshes,bpy.data.materials,bpy.data.images,bpy.data.actions):
  for item in db:
   if not item.users and not item.use_fake_user:out['unused'].append(item.name)
 if not obs:out['errors'].append('场景为空')
 return out
args=sys.argv[sys.argv.index('--')+1:]
for f in args[1:]:
 p=Path(f);report=inspect(p)
 Path(args[0],p.stem+'.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
 print('AUDIT',p.name,report['objects'],report['triangles'],report['linked_uses'],report['errors'])
