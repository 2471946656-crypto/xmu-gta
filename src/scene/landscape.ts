import {drawNorthwestPaths,northwestPaving} from './northwestSite'
import {sportsMounted,sportsCut} from './sportsSite'
import {drawNanguangPaths,nanguangPaving,nanguangActive} from './nanguangSite'
import {drawFurongPaths,stopMarkings} from './furongSite'
import {lab4Apron,labApron} from './labDetails'
import {southLabPaving} from './southLabSite'
import {drawOceanPaths,registerOceanRails} from './oceanSite'
import {drawNortheastPaths} from './northeastSite'
import {dewangPaving} from './dewangDetails'
import {axisPaving} from './axisSite'
import {axisSkyline} from './axisSkyline'
import {drawBaminPaths} from './baminSite'
import {drawMedPaths} from './medSite'
import {drawNorthPaths} from './northCoreSite'
import * as T from 'three'
import {clockTime,darkness,sheet,texture,wetness,world} from './engine'
import {bake,box,rod} from './props'
import {land,xiangan} from './xiangan'
import south from './jingxianSouth.json'
import {setTerrainSampler,terrainFloor} from './site'
import {createTerrainMesh} from './terrainMesh'

// Bake only the plan view. Roads and markings are shaded on the same triangles
// as grass, so neither a new elevation nor a LOD transition can separate them.
function roadMask(){
 const atlas=texture(4096,4096,c=>{
  c.fillStyle='black'
  c.fillRect(0,0,4096,4096)
  c.scale(4096/2304,4096/2304)
  c.translate(1024,2240)
  c.lineJoin=c.lineCap='round'
  // Use the existing shoulder channel so court paths and stone thresholds
  // follow the same height samples, even across the 32 m street boundary.
  c.lineWidth=3.1
  c.strokeStyle='#0000ff'
  function walk(...points:number[][]){
   c.beginPath()
   for(const [x,z] of points)c.lineTo(x,z)
   c.stroke()
  }
  for(const {x,west,length,depth} of Object.values(south.links))
   walk([x,-west-depth/2],[x+length,-west-depth/2])
  walk([-60,-29],[-60,-100],[-82,-100],[-82,-126])
  walk([-82,-46],[-82,-100])
  const {north,south:longWing,foyerWest}=south.lab4
  const court=(north.minX+longWing.maxX)/2
  const backwalk=south.links.E04_Backwalk
  walk([court,-foyerWest],[court,-backwalk.west-backwalk.depth/2])
  c.save()
  c.lineWidth=lab4Apron.width
  c.lineCap='butt'
  walk([lab4Apron.x,lab4Apron.z],[lab4Apron.x,lab4Apron.roadZ])
  c.restore()
  walk([-55,-58.945],[-60,-58.945])
  walk([-55,-116.055],[-59,-116.055])
  walk([-55,-87.5],[-82,-87.5])
  walk([-79,-112.75],[-82,-112.75])
  walk([-36,-177],[-111,-177])
  walk([-36,-215],[-111,-215])
  walk([-88,-262],[-88,-302])
  walk([-125,-199],[-125,-265])
  for(const {x,west,axis} of Object.values(south.landings)){
   const dx=axis==='N'?3:axis==='S'?-3:0
   const dz=axis==='E'?3:axis==='W'?-3:0
   walk([x,-west],[x+dx,-west+dz])
  }
  southLabPaving(c)
  axisPaving(c)
  // Blue fringe distinguishes pale stone banks from the inland grass.
  c.lineWidth=3.6
  c.strokeStyle='#0000aa'
  for(const {points} of xiangan.waters){
   c.beginPath()
   for(const [x,z] of points)c.lineTo(x,z)
   c.closePath()
   c.stroke()
  }
  drawNanguangPaths(c)
  drawFurongPaths(c)
  drawOceanPaths(c)
  drawNortheastPaths(c)
  drawNorthwestPaths(c)
  drawBaminPaths(c)
  drawMedPaths(c)
  drawNorthPaths(c)
  for(const layer of ['edge','paving','paint']){
   // The inspection island has two physical splitter lines. Mask out
   // the underlying dashed line on the gate apron only.
   c.save()
   if(layer==='paint'){
    c.beginPath()
    c.rect(-1024,-2240,2304,2304)
    c.rect(-433.4,-340,28,6)
    c.clip('evenodd')
   }
   for(const {points,width,name} of xiangan.roads){
    if(layer==='paint'&&width<8)continue
    c.beginPath()
    for(const [x,z] of points)c.lineTo(x,z)
    c.lineWidth=layer==='edge'?width+1.4:layer==='paving'?width:.19
    c.strokeStyle=layer==='edge'?'#0000ff':layer==='paving'?'#ff0000':'#ffff00'
    if(name==='芙蓉湖步行')c.strokeStyle='#0000ff'
    if(layer==='paint')c.setLineDash([3,5])
    c.stroke()
   }
   c.restore()
  }
 })
 atlas.flipY=false
 atlas.colorSpace=T.NoColorSpace
 return atlas
}
function landscapeMaterial(){
 const mask=roadMask(),asphalt=sheet('tarmac',5.95),grass=sheet('grass',4.25)
 const material=new T.MeshStandardMaterial({map:grass,roughness:.96})
 material.onBeforeCompile=s=>{
  s.uniforms.sportsReady=sportsMounted
  s.uniforms.paving={value:asphalt}
  s.uniforms.planView={value:mask}
  s.uniforms.nanguangActive=nanguangActive
  s.uniforms.nanguangNight=darkness
  s.fragmentShader='uniform float nanguangActive,nanguangNight;\n'+s.fragmentShader
  s.uniforms.rain=wetness
  s.vertexShader='varying vec2 ground;varying float altitude;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    ground=position.xz; altitude=position.y;
  `)
  s.fragmentShader='uniform float sportsReady;uniform sampler2D paving,planView;uniform float rain;varying vec2 ground;varying float altitude;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
    #include <map_fragment>
    ${sportsCut}
    vec4 planPixel=texture2D(planView,(ground+vec2(1024.,2240.))/2304.);
    vec3 path=planPixel.rgb;
    vec3 mottling=texture2D(map,ground*.009).rgb;
    float patches=texture2D(map,ground*.0037+vec2(.41,.0)).g;
    float ridge=smoothstep(10.,39.,altitude+14.*(patches-.25));
    vec3 lowland=mix(vec3(.29,.57,.22),vec3(.70,.87,.34),smoothstep(.12,.44,mottling.g));
    vec3 woods=mix(vec3(.17,.39,.23),vec3(.31,.54,.29),smoothstep(.1,.42,patches));
    vec3 turf=diffuseColor.rgb*mix(lowland,woods,ridge)*(.71+1.4*patches);
    vec3 tar=texture2D(paving,ground/5.95).rgb*vec3(.76,.79,.82);
    vec3 shoulder=mix(turf,vec3(.31,.29,.25),path.b);
    ${northwestPaving}
    ${nanguangPaving}
    ${labApron}
    ${dewangPaving}
    diffuseColor.rgb=mix(shoulder,tar,path.r)+path.g*vec3(.76,.57,.27);
    ${stopMarkings}
    diffuseColor.rgb*=1.-rain*(.18+.24*path.r);
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor-=rain*(.10+.63*path.r);
   `)
 }
 return material
}
function addWater(){
 const water=new T.MeshStandardMaterial({color:0x346564,roughness:.22,metalness:.26})
 water.onBeforeCompile=s=>{
  s.uniforms.ripple={value:sheet('grass-n',4.25,4.25,false)}
  s.uniforms.time=clockTime
  s.uniforms.rain=wetness
  s.vertexShader='varying vec2 lake;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   lake=position.xz;
  `)
  s.fragmentShader='uniform sampler2D ripple;varying vec2 lake;uniform float time,rain;\n'+s.fragmentShader
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    float amount=(.22+.18*rain)/(1.+length(fwidth(lake)));
    vec2 swell=texture2D(ripple,lake*vec2(.019,.048)+time*vec2(.014,-.008)).rg;
    vec2 chop=texture2D(ripple,lake.yx*vec2(.035,-.012)+time*vec2(.007,.011)).gr;
    vec2 slope=swell+chop-1.;
    normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y)*amount);
   `)
 }
 // An 8 m triangle can cross a narrow dam and interpolate below either
 // shoreline. Keep the full water footprint and join its contour to the
 // submerged bank. One batch covers all basins, including shared dams.
 const banks:number[]=[],faces:number[]=[]
 for(const {points,level,name} of land.waters){
  const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
  const geometry=new T.ShapeGeometry(shape).rotateX(-Math.PI/2).translate(0,level,0)
  const surface=new T.Mesh(geometry,water)
  surface.name=name
  surface.receiveShadow=true
  world.add(surface)
  const start=banks.length/3
  for(const [x,z] of points){
   const a=banks.length/3,b=a===start?start+2*(points.length-1):a-2
   // The lowest sample in a shoreline cell is 4.18 m below its water.
   banks.push(x,level,z,x,level-5,z)
   faces.push(b,b+1,a,a,b+1,a+1)
  }
 }
 if(!faces.length)return
 const wall=new T.BufferGeometry()
 wall.setAttribute('position',new T.Float32BufferAttribute(banks,3))
 wall.setIndex(faces)
 wall.computeVertexNormals()
 const shore=new T.Mesh(wall,new T.MeshStandardMaterial({
  color:0x827b6f,roughness:.96,side:T.DoubleSide
 }))
 shore.name='Shoreline'
 shore.receiveShadow=true
 world.add(shore)
}
function bridgeDeckMaterial(){
 if(typeof document==='undefined')return new T.MeshStandardMaterial({color:0x4e5258,roughness:.92})
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=512
 const c=canvas.getContext('2d')!
 // Fine-aggregate bridge asphalt base (free of terrain grass/dirt patches).
 c.fillStyle='#4a4e54'
 c.fillRect(0,0,512,512)
 for(let i=0;i<2800;i++){
  const x=(i*97)%512,y=(i*193)%512
  c.fillStyle=i%3===0?'rgba(255,255,255,0.035)':'rgba(0,0,0,0.055)'
  c.fillRect(x,y,2,2)
 }
 // Subtle wheel-track wear lanes.
 c.fillStyle='rgba(0,0,0,0.07)'
 c.fillRect(112,0,66,512);c.fillRect(334,0,66,512)
 // Granite gutter edges.
 c.fillStyle='#9b9589'
 c.fillRect(0,0,18,512);c.fillRect(494,0,18,512)
 // Crisp white shoulder lines.
 c.fillStyle='rgba(242,240,234,0.88)'
 c.fillRect(28,0,9,512);c.fillRect(475,0,9,512)
 // Dashed amber-yellow centerline (6 m repeat -> 3 m dash / 3 m gap).
 c.fillStyle='rgba(238,186,62,0.90)'
 c.fillRect(251,32,10,224)
 const map=new T.CanvasTexture(canvas)
 map.wrapS=T.ClampToEdgeWrapping
 map.wrapT=T.RepeatWrapping
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 return new T.MeshStandardMaterial({map,roughness:.9,metalness:.02})
}
// The deck and tyres use the same grade. Underneath, the terrain follows
// the channel. Keep the end slabs embedded in the bank at both approaches.
function addBridges(_material:T.Material){
 const all=new T.Group(),coarse=new T.Group()
 const deckMat=bridgeDeckMaterial()
 for(const b of land.bridges){
  const rails=b.x> -360&&b.x< -150&&b.z< -490&&b.z> -530?coarse:all
  const yaw=-Math.atan2(b.dz,b.dx)
  const lastSection=b.sections.length-1,w=b.half
  const points:number[]=[],uv:number[]=[],indices:number[]=[]
  for(let i=0;i<=lastSection;i++){
   const {t,left,right,depth}=b.sections[i]
   const vCoord=t/6
   for(const [j,[x,y,z]] of [left,left,right,right].entries()){
    points.push(x,j===0||j===3?y-depth:y,z)
    uv.push(j<2?0:1,vCoord)
   }
   if(i)for(let j=0;j<3;j++){
    const k=(i-1)*4+j
    indices.push(k,k+1,k+4,k+1,k+5,k+4)
   }
   // Railings, curbs and foundations sit strictly outside [-w, w] at surveyed ends.
   if(i===0||i===lastSection)continue
   const prevT=b.sections[i-1].t
   const midT=(prevT+t)*.5
   const segL=Math.max(.1,t-prevT)
   const isEndPost=i===1||i===lastSection-1
   const isMajorPier=t>8&&b.length-t>8&&(i-1)%8===0
   for(const side of [-1,1]){
    const curbR=side*(w+.19)
    const railR=side*(w+.22)
    if(i>1){
     const [cx,cy,cz]=b.point(midT,curbR)
     // Raised granite walkway curb plinth + lower concrete side girder fascia.
     box(rails,0xc6bfb2,cx,cy+.10,cz,segL+.04,.24,.40).rotation.y=yaw
     box(rails,0xb8b1a3,cx,cy-.36,cz,segL+.04,.64,.26).rotation.y=yaw
     // Lower balustrade plinth & sculpted pearl-granite top coping rail.
     rod(rails,0xd2cbbd,.11,b.point(prevT,railR,.28),b.point(t,railR,.28))
     rod(rails,0xe6e1d7,.12,b.point(prevT,railR,1.08),b.point(t,railR,1.08))
     // Vertical stone balusters spaced cleanly along the span.
     const steps=Math.max(1,Math.round(segL/1.05))
     for(let s=1;s<steps;s++){
      const bt=prevT+(t-prevT)*s/steps
      const [bx,by,bz]=b.point(bt,railR)
      box(rails,0xd8d1c4,bx,by+.66,bz,.11,.74,.11).rotation.y=yaw
     }
    }
    const [x,y,z]=b.point(t,railR)
    if(isEndPost||isMajorPier){
     const pw=isEndPost?.60:.48,ph=isEndPost?1.52:1.36
     box(rails,0xd9d2c5,x,y+ph*.5-.08,z,pw,ph,pw).rotation.y=yaw
     box(rails,0xebe6dc,x,y+ph-.02,z,pw+.12,.13,pw+.12).rotation.y=yaw
     box(rails,0x993a2f,x,y+ph*.56,z,pw-.16,.44,pw+.03).rotation.y=yaw
     // Classic campus bridge lamp post on major piers of long bridges.
     if(b.length>30&&isMajorPier){
      box(rails,0x2c3439,x,y+ph+1.22,z,.09,2.40,.09)
      box(rails,0xfff0c8,x,y+ph+2.46,z,.24,.28,.24)
      box(rails,0x2c3439,x,y+ph+2.64,z,.30,.08,.30)
     }
    }else if(i%2===0){
     box(rails,0xd4cdc0,x,y+.66,z,.20,1.04,.20).rotation.y=yaw
    }
   }
   // Twin reinforced concrete piers + cross-beam cap descending into the lakebed.
   if(isMajorPier){
    const [px,py,pz]=b.point(t,0)
    box(rails,0xaba598,px,py-.92,pz,1.05,.52,w*2+.46).rotation.y=yaw
    for(const r of [-w*.58,w*.58]){
     const [x,y,z]=b.point(t,r)
     box(rails,0x9b9589,x,y-3.65,z,.94,5.4,.76).rotation.y=yaw
     box(rails,0xbab4a7,x,y-1.85,z,1.22,.36,.98).rotation.y=yaw
    }
   }
  }
  // End caps and soffit close the shell for views from below the span.
  const last=lastSection*4
  indices.push(0,2,1,0,3,2,last,last+1,last+2,last,last+2,last+3)
  for(let i=0;i<lastSection;i++){
   const k=i*4
   indices.push(k,k+4,k+3,k+3,k+4,k+7)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  // The slab edge is a hard crease. Averaging its side normals into the
  // deck produces bright bands across the asphalt.
  const slab=geometry.toNonIndexed()
  slab.computeVertexNormals()
  geometry.dispose()
  const deck=new T.Mesh(slab,deckMat)
  deck.name=b.name+'桥'
  deck.receiveShadow=deck.castShadow=true
  world.add(deck)
 }
 bake(all)
 const fallback=new T.Group()
 fallback.name='Dongyuan fallback'
 bake(coarse,fallback)
 world.add(fallback)
 registerOceanRails(fallback)
}
let terrain:ReturnType<typeof createTerrainMesh>
export function updateTerrain(x:number,z:number){
 terrain.update(x,z)
}
export function mountLandscape(){
 world.add(axisSkyline())
 const material=landscapeMaterial()
 terrain=createTerrainMesh(terrainFloor,material)
 addBridges(material)
 world.add(terrain.root)
 setTerrainSampler(terrain.sample)
 addWater()
}
