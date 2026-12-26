import { FacadeDetails } from './facadeDetails'
import * as T from 'three'
import { texture, glow } from './engine'
import { bounds, addWalkSurface } from './site'
import type { District } from './stream'
import { buildingPads } from './xiangan'
import { nanguangActive, nanguangWalls, inResidenceWall } from './nanguangSite'
import plan from './nanguang.json'

const heights=new Map(buildingPads.map(p=>[p.id,p.height]))

function height(key:string){
 const y=heights.get('Nanguang_'+key)
 if(y===undefined)throw Error('Missing Nanguang pad '+key)
 return y
}

function reserve(){
 const remove=nanguangWalls.map(([l,h,a,b,y])=>bounds(l,h,a,b,y,'南光生活区'))
 return ()=>remove.forEach(fn=>fn())
}

const stairs=plan.stairs.map(([id,x,w])=>({x:Number(x),z:-Number(w),base:height(String(id))}))
export const nanguangDistrict:District={
 id:'nanguang-life',url:'/NanguangLife.glb',
 bounds:buildingPads.filter(p=>p.id.startsWith('Nanguang_')).map(p=>[...p.bounds]),
 loadRadius:142,unloadRadius:188,reserve,
 canRetry:(x,z)=>!inResidenceWall(x,z,.94),
 collisions(){
  const remove=reserve()
  const detach=addWalkSurface((x,z)=>{
   if(x<304||x>383||z< -184||z>0)return
   for(const step of stairs){
    const d=step.x-x
    if(d>=0&&d<=2.4&&Math.abs(step.z-z)<=2.45)
     return step.base+.14*(d>2?1:d>1.6?2:3)
   }
  })
  nanguangActive.value++
  return ()=>{nanguangActive.value--;detach();remove()}
 }
}

let atlas:T.Texture|undefined
function signs(){
 if(atlas)return atlas
 const boards=['生活超市','南光茶咖','自助图文','校园书店','邮政服务','自助银行']
 const colors=['#216853','#913120','#246186','#a24a1e','#18745c','#962334']
 atlas=texture(1024,1024,c=>{
  c.textAlign='center'
  c.textBaseline='middle'
  for(let i=0;i<16;i++){
   c.save()
   c.translate(i%2*512+256,Math.floor(i/2)*128+64)
   c.fillStyle=i<8?'#174564':colors[i-8]??'#923f2c'
   c.fillRect(-256,-64,512,128)
   c.strokeStyle='#ffd880'
   c.lineWidth=3
   c.strokeRect(-243,-54,486,108)
   c.font='bold 72px "PingFang SC","Noto Sans CJK SC",sans-serif'
   c.fillStyle='#fff2ca'
   if(i===15){
    for(const [j,letter] of Array.from('競豐餐廳').entries()){
     c.save()
     c.translate((1.5-j)*111,0)
     c.rotate(Math.PI/2)
     c.fillText(letter,0,0)
     c.restore()
    }
   }else c.fillText(i<8?'南光 '+(i+1)+' 号楼':boards[i-8]??'一期综合楼',0,0)
   c.restore()
  }
 })
 atlas.flipY=false
 return atlas
}

// Linked storeys, entrance walls and bicycle racks share geometry. The
// original meshes are removed only after world matrices have been captured.
export function prepareNanguang(scene:T.Group,glazing:(m:T.MeshStandardMaterial)=>void){
 for(const child of scene.children)child.position.y+=height(child.name.split('_')[0])
 scene.updateMatrixWorld(true)
 const seen=new Set<T.Material>()
 const batches=new Map<T.BufferGeometry,Map<T.Material,T.Mesh[]>>()
 scene.traverse(o=>{
  if(!(o instanceof T.Mesh)||Array.isArray(o.material))return
  const m=o.material as T.MeshStandardMaterial
  if(['CampusGlass','CampusLamp','NanguangSign'].includes(m.name))o.castShadow=false
  if(!seen.has(m)){
   if(m.name==='CampusGlass'){
    glazing(m)
    // Keep the shops and the ground-floor dining windows open after
    // sundown. Upper-floor rooms retain the default randomised blinds.
    const apply=m.onBeforeCompile.bind(m)
    m.customProgramCacheKey=()=>'nanguang-storefront'
    m.onBeforeCompile=(shader,renderer)=>{
     apply(shader,renderer)
     shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if(nightRoom>0. && (
          (abs(surfaceAt.x-294.)<.05 && surfaceAt.y<7. && surfaceAt.z< -257.) ||
          (abs(surfaceAt.x-323.)<.05 && surfaceAt.y<9. && surfaceAt.z< -201.))){
       totalEmissiveRadiance+=vec3(1.,.61,.29)*(.19+.69*indirect);
      }
     `)
    }
   }
   if(m.name==='CampusLamp')glow(m,0xffcb85,2.6)
   if(m.name==='NanguangSign'){
    m.map=m.emissiveMap=signs()
    glow(m,0xffdfa1,1.62)
   }
   seen.add(m)
  }
  let group=batches.get(o.geometry)
  if(!group)batches.set(o.geometry,group=new Map())
  let meshes=group.get(m)
  if(!meshes)group.set(m,meshes=[])
  meshes.push(o)
 })
 for(const group of batches.values())for(const meshes of group.values()){
  if(meshes.length<2)continue
  const base=meshes[0]
  const batch=new T.InstancedMesh(base.geometry,base.material,meshes.length)
  batch.name='Nanguang_'+base.name
  batch.castShadow=base.castShadow
  batch.receiveShadow=base.receiveShadow
  meshes.forEach((node,i)=>{
   batch.setMatrixAt(i,node.matrixWorld)
   node.removeFromParent()
  })
  batch.computeBoundingSphere()
  scene.add(batch)
 }
 shopfronts(scene)
}

// Lit display cases are shallow relief against the existing glazing. Keep
// the covered walkway and the paired door leaves clear along the row.
function shopfronts(scene:T.Group){
 const trim=new FacadeDetails(70),box=trim.box.bind(trim)
 trim.section(290,height('Market'),-279.6)
 const finishes=[0x216853,0x913120,0x246186,0xa24a1e,0x18745c,0x962334]
 const labels=[0xa44f39,0x84774c,0x3e5d5c,0xd6b66e,0x723e30,0xb99159]
 for(const [i,paint] of finishes.entries()){
  const x=(i-2.5)*7.2
  // Small shaded brass pendants hanging from the striped valance.
  for(let j=-2;j<=2;j++){
   const u=x+j*1.04
   box(u,3.49,1.08,.027,.42,.027,0x493124)
   box(u,3.29,1.08,.19,.11,.19,0xb87c40)
   box(u,3.205,1.08,.27,.11,.27,0xffdea2)
   box(u,3.156,1.08,.18,.07,.18,0xfff4cc)
  }
  box(x,3.45,1.3,6.76,.036,.047,0xf5af57)
  box(x,2.45,-3.904,6.38,.067,.067,paint)
  for(const s of [-1,1]){
   const u=x+s*2.14
   box(x+s*.54,.94,-3.911,1,.065,.022,paint)
   box(x+s*.54,.873,-3.911,1,.023,.022,0xffeab3)
   box(u,.34,-3.835,2.06,.57,.21,paint)
   box(u,.656,-3.823,2.09,.064,.24,0x633d2c)
   box(u,.574,-3.717,1.96,.036,.035,0xffde99)
   if(i===3||i===0){
    // Spines in the bookshop and jars in the grocery display.
    for(let j=0;j<3;j++){
     const y=.72+j*.395
     box(u,y,-3.84,2.03,.047,.21,0x593b29)
     for(let k=0;k<10;k++){
      const a=(7*k+3*j+i)%11,h=.207+a*.012
      const v=u+(k-4.5)*.192
      box(v,y+.024+h/2,-3.846,i?.166:.142,h,.163,labels[a%6])
      box(v,y+(i?.097:h+.018),-3.836,.152,.037,.172,0xe0bd80)
     }
    }
   }else{
    // Individual lightboxes for the service counters and ATM screens.
    box(u,1.49,-3.86,1.49,1.49,.147,0x48332a)
    box(u,1.47,-3.778,1.37,1.28,.032,paint)
    box(u,1.631,-3.752,1.105,.611,.033,i===5?0x90c8c8:0xffdeb2)
    for(let k=-1;k<=1;k++)box(u+k*.414,1.07,-3.734,.30,.125,.08,0xeecea2)
    if(i===5)box(u,1.215,-3.685,1.13,.072,.302,0x382e2a)
    else for(let k=0;k<4;k++)box(u-.07*(k%2),1.8-k*.118,-3.724,.84-.14*(k%2),.042,.03,paint)
   }
  }
 }
 trim.finish(scene,'Market display cases and pendants',true)
}
