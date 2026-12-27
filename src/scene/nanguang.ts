import { FacadeDetails } from './facadeDetails'
import * as T from 'three'
import { texture, glow, darkness } from './engine'
import { bounds, addWalkSurface } from './site'
import type { District } from './stream'
import { buildingPads } from './xiangan'
import { nanguangActive, nanguangWalls, inResidenceWall, marketBays } from './nanguangSite'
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
 const lamps=new FacadeDetails(70)
 const finishes=[0x216853,0x913120,0x246186,0xa24a1e,0x18745c,0x962334]
 for(const [i,paint] of finishes.entries()){
  for(const part of [trim,lamps])part.section(290,height('Market'),marketBays[i])
  // Small shaded brass pendants hanging from the striped valance.
  for(let j=-2;j<=2;j++){
   const u=j*1.04
   box(u,3.49,1.08,.027,.42,.027,0x493124)
   box(u,3.29,1.08,.19,.11,.19,0xb87c40)
   lamps.box(u,3.205,1.08,.27,.11,.27,0xffdea2)
   lamps.box(u,3.156,1.08,.18,.07,.18,0xfff4cc)
  }
  lamps.box(0,3.45,1.3,6.76,.036,.047,0xf5af57)
  box(0,2.45,-3.904,6.38,.067,.067,paint)
  for(const s of [-1,1]){
   const u=s*2.14
   box(s*.54,.94,-3.911,1,.065,.022,paint)
   box(s*.54,.873,-3.911,1,.023,.022,0xffeab3)
   box(u,.34,-3.835,2.06,.57,.21,paint)
   box(u,.656,-3.823,2.09,.064,.24,0x633d2c)
   box(u,.574,-3.717,1.96,.036,.035,0xffde99)
   display(i,s,u,paint,box)
  }
 }
 lamps.finish(scene,'Market pendant lights',true)
 trim.finish(scene,'Market display cases and pendants')
 const surface=trim.children[0] as T.InstancedMesh<T.BoxGeometry,T.MeshStandardMaterial>
 // Preserve daylight shading; the internal case lights follow the street.
 surface.material.onBeforeCompile=shader=>{
  shader.uniforms.caseNight=darkness
  shader.fragmentShader='uniform float caseNight;\n'+shader.fragmentShader.replace(
   '#include <emissivemap_fragment>',
   '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(.92,.72,.54)*caseNight;')
 }
}

// Left and right display cases occupy the existing 2.06 m plinths. The
// original door leaves and the clear arcade in front of them stay free.
function display(i:number,side:number,u:number,paint:number,box:FacadeDetails['box']){
 const gold=0xe8bf74,paper=0xffeed1,steel=0x263942,wood=0x895138
 const inks=[0xad4734,0x4b7684,0x246455,0xe9be60,0x732926,0xc5d6bf]
 const shelf=(y:number)=>box(u,y,-3.82,2.03,.045,.237,wood)
 const colour=(j:number)=>inks[(j+(side<0?0:3))%inks.length]
 switch(i){
 case 0: // A grocer's top shelf of bottles and two rows of labelled tins.
  for(let row=0;row<3;row++){
   const y=.72+row*.43
   shelf(y)
   for(let j=0;j<7;j++){
    const x=u+(j-3)*.271,h=row===2?.33:.26
    box(x,y+.024+h/2,-3.823,.198,h,.166,colour(j+row))
    box(x,y+.146,-3.737,.176,.098,.018,paper)
    box(x,y+.045+h,-3.823,row===2?.09:.19,.045,.148,gold)
   }
  }
  break
 case 1: // Menu and espresso machine on one side, takeaway cups on the other.
  box(u,1.914,-3.86,1.86,.78,.122,wood)
  box(u,1.914,-3.789,1.79,.71,.026,0x173e39)
  for(let j=0;j<4;j++){
   box(u-.28,2.14-j*.152,-3.767,.93-.12*(j%2),.038,.022,paper)
   box(u+.58,2.14-j*.152,-3.767,.26,.045,.022,gold)
  }
  if(side<0){
   box(u,1.04,-3.842,1.6,.7,.162,steel)
   box(u,1.27,-3.748,1.66,.265,.12,gold)
   box(u,.724,-3.8,1.7,.074,.24,steel)
   for(const x of [-.46,0,.46]){
    box(u+x,1.08,-3.728,.19,.14,.051,0x977357)
    box(u+x,.847,-3.735,.21,.18,.153,paper)
   }
  }else for(let j=0;j<6;j++){
   const x=u+(j-2.5)*.29
   box(x,.864,-3.817,.218,.348,.193,paper)
   box(x,.862,-3.813,.229,.158,.205,paint)
   box(x,1.062,-3.817,.249,.051,.218,steel)
  }
  break
 case 2: // Print shop with a split CMYK proof chart and a wide paper tray.
  for(let j=0;j<4;j++){
   const x=u+(j-1.5)*.414
   box(x,1.901,-3.85,.378,.771,.092,paper)
   box(x,1.965,-3.794,.342,.531,.034,[0x039ec1,0xc23269,0xe3b92b,steel][side>0?3-j:j])
  }
  box(u,1.017,-3.824,1.82,.648,.214,0xced4cf)
  box(u,1.081,-3.71,1.49,.186,.023,steel)
  box(u,1.029,-3.68,1.31,.034,.159,paper)
  box(u,.798,-3.71,1.47,.043,.028,0x718485)
  break
 case 3: // Face-out covers on one side, short runs of narrow spines on the other.
  for(let j=0;j<3;j++){
   const y=.722+j*.49
   shelf(y)
   if((side<0)===(j===1)){
    for(let k=0;k<15;k++){
     const x=u+(k-7)*.128,h=.278+((k*7+j)%6)*.027
     box(x,y+.024+h/2,-3.826,.114,h,.174,colour(k+j))
     box(x,y+.103,-3.732,.102,.03,.024,paper)
    }
   }else for(let k=0;k<5;k++){
    const x=u+(k-2)*.392,angle=(k-2)*-.064
    box(x,y+.248,-3.836,.311,.44,.101,colour(k+2*j),0,angle)
    box(x,y+.315,-3.778,.19,.046,.021,paper,0,angle)
    box(x,y+.224,-3.778,.135,.021,.021,gold,0,angle)
   }
  }
  break
 case 4: // Brass pulls and a parcel counter.
  box(u,1.47,-3.858,1.95,1.54,.133,steel)
  if(side<0){
   for(let row=0;row<4;row++)for(let j=0;j<4;j++){
    const x=u+(j-1.5)*.47,y=.908+row*.373
    box(x,y,-3.773,.446,.35,.06,(j+row)%2?paint:0x1d7159)
    box(x+.093,y,-3.735,.139,.064,.026,gold)
   }
  }else{
   box(u,1.366,-3.771,1.82,1.21,.062,0x704632)
   for(let j=0;j<3;j++){
    const x=u+(j-1)*.566,h=j===0?.464:.341
    box(x,.688+h/2,-3.724,.526,h,.146,0xc49059)
    box(x,.688+h/2,-3.646,.087,h,.018,paper)
   }
   box(u,1.267,-3.755,1.82,.063,.248,wood)
   box(u,1.929,-3.737,1.29,.173,.062,paint)
   box(u,1.929,-3.693,1.066,.07,.028,gold)
  }
  break
 case 5: // ATM with recessed screen, keypad and lower cash slot.
  box(u,1.49,-3.86,1.49,1.49,.147,steel)
  box(u,1.47,-3.778,1.37,1.28,.032,paint)
  box(u,1.662,-3.752,1.105,.611,.033,0x90c8c8)
  for(let k=-1;k<=1;k++)box(u+k*.32,1.415,-3.729,.25,.064,.021,steel)
  box(u,1.215,-3.685,1.13,.072,.302,steel)
  box(u,.982,-3.736,.842,.122,.101,steel)
  box(u,.99,-3.68,.77,.022,.024,paper)
 }
}
