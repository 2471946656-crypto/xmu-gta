import * as T from 'three'
import {darkness,glow,texture} from './engine'
import {addWalkSurface} from './site'
import type {District} from './stream'
import plan from './lakeStage.json'
import {inStageWall,reserveStage,stageSurface} from './lakeStageSite'

const [x,z]=plan.center

export const stageDistrict:District={
 id:'lake-stage',url:'/XA_LakeStage.glb',
 bounds:[[x-22,x+34,z-26,z+26]],
 loadRadius:243,unloadRadius:300,
 reserve:reserveStage,
 canRetry:(x,z)=>!inStageWall(x,z,.96),
 collisions(){
  const clear=reserveStage(),remove=addWalkSurface(stageSurface)
  return ()=>{remove();clear()}
 }
}

// Original idle graphic for the outdoor screen. No video or external fonts.
function titleCard(){
 const screen=texture(1024,356,c=>{
  const sky=c.createLinearGradient(50,310,944,0)
  sky.addColorStop(0,'#0c203e')
  sky.addColorStop(.53,'#45375d')
  sky.addColorStop(1,'#f48362')
  c.fillStyle=sky
  c.fillRect(0,0,1024,356)
  c.fillStyle='#ffd69a'
  c.beginPath();c.arc(782,154,74,0,Math.PI*2);c.fill()
  for(const [i,color] of ['#a04659','#662f52','#2b294b','#11233c'].entries()){
   const y=181+i*35
   c.fillStyle=color
   c.beginPath()
   c.moveTo(0,356);c.lineTo(0,y+132)
   c.bezierCurveTo(509,y+139,672,y-68+i*43,1024,y-61+i*21)
   c.lineTo(1024,356);c.fill()
  }
  c.fillStyle='#fff2cf'
  c.font='bold 103px "PingFang SC","Microsoft YaHei",sans-serif'
  c.fillText('俊海浩韵',85,184)
  c.font='36px "PingFang SC","Microsoft YaHei",sans-serif'
  c.fillText('翔安校区  ·  学生广场',91,251)
 })
 screen.flipY=false
 return screen
}

// Approximate the stage wash and individual pools of light on the treads
// without adding a point light for every bollard to the whole campus.
function finishFloor(m:T.MeshStandardMaterial){
 const wood=m.name==='Bamboo'
 const previous=m.onBeforeCompile
 const c=Math.cos(plan.angle),s=Math.sin(plan.angle)
 m.customProgramCacheKey=()=>wood?'stage-deck':'stage-stone'
 m.onBeforeCompile=(shader,renderer)=>{
  previous.call(m,shader,renderer)
  shader.uniforms.stageNight=darkness
  shader.vertexShader='varying vec2 floorUV;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vec2 p=(modelMatrix*vec4(transformed,1.)).xz-vec2(${x},${z});
   floorUV=mat2(${c},${s},-${s},${c})*p;
  `)
  shader.fragmentShader='uniform float stageNight; varying vec2 floorUV;\n'+shader.fragmentShader
   .replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    float radius=length(floorUV);
    ${wood?`
     float board=floorUV.y/.21;
     float width=max(.005,fwidth(board));
     float gap=(1.-smoothstep(.0,.018+width,abs(fract(board)-.5)))*.013/width;
     float grain=sin(400.*floorUV.y+sin(3.1*floorUV.x))*exp(-25.*width);
     diffuseColor.rgb*=1.-.43*min(1.,gap)+.045*grain;
     totalEmissiveRadiance+=stageNight*vec3(.46,.22,.09)*(1.-smoothstep(5.,19.,radius));
    `:`
     if(stageNight>.5 && radius>18. && radius<22.1){
      float phase=atan(floorUV.y,floorUV.x)*${plan.lamps.count}.0/6.2831853;
      vec2 d=vec2((fract(phase)-.5)*2.5, radius-${plan.lamps.radius});
      totalEmissiveRadiance+=vec3(.055,.32,1.2)*exp(-4.*dot(d,d));
     }
    `}
   `)
 }
}

export function prepareStage(scene:T.Group){
 const treated=new Set<T.Material>()
 const links=new Map<T.BufferGeometry,T.Mesh[]>()
 scene.updateMatrixWorld(true)
 scene.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  const m=o.material as T.MeshStandardMaterial
  if(!treated.has(m)){
   treated.add(m)
   if(m.name==='Screen'){
    const card=titleCard()
    m.map=m.emissiveMap=card
    m.color.setHex(0xffffff)
    glow(m,0xffffff,1.1)
    m.addEventListener('dispose',()=>card.dispose())
   }
   if(m.name==='CampusPearl'||m.name==='Bamboo')finishFloor(m)
   if(m.name==='Fabric')glow(m,0xffd5bd,.57)
   if(m.name==='Petal')glow(m,0xff2c13,.19)
   if(m.name==='BackGlass')glow(m,0xffcb95,.22)
   if(m.name==='Rib')glow(m,0xff4626,.22)
   if(m.name==='Marker')glow(m,0x64bdff,3.5)
   if(m.name==='Wash')glow(m,0xffdfa3,3.2)
  }
  const group=links.get(o.geometry)
  if(group)group.push(o)
  else links.set(o.geometry,[o])
 })
 // Linked petals, spotlight arrays and the ring of small footlights.
 const near=new T.Group(),far=new T.Group()
 for(const [geometry,group] of links){
  if(group.length<2)continue
  const base=group[0]
  const name=base.parent===scene?base.name:base.parent!.name
  const target=name.startsWith('Distant')?far:/^(Comb|Truss|Spots)/.test(name)?near:scene
  const batch=new T.InstancedMesh(geometry,base.material,group.length)
  batch.name='Stage_'+base.name
  batch.castShadow=base.castShadow
  batch.receiveShadow=base.receiveShadow
  group.forEach((mesh,i)=>{
   batch.setMatrixAt(i,mesh.matrixWorld)
   mesh.removeFromParent()
  })
  target.add(batch)
 }
 // Only the ribs, fins and fixtures switch. The membrane and everything
 // the player can walk on stay at their surveyed positions.
 const lod=new T.LOD()
 lod.name='Stage canopy'
 lod.position.set(x,plan.grade,z)
 for(const group of [near,far])group.position.copy(lod.position).negate()
 lod.addLevel(near,0)
 lod.addLevel(far,112,.12)
 far.visible=false
 scene.add(lod)
}
