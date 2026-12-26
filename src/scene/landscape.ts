import * as T from 'three'
import {clockTime,sheet,texture,wetness,world} from './engine'
import {bake,box,rod} from './props'
import {land,xiangan} from './xiangan'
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
  // Blue fringe distinguishes pale stone banks from the inland grass.
  c.lineWidth=3.6
  c.strokeStyle='#0000aa'
  for(const {points} of xiangan.waters){
   c.beginPath()
   for(const [x,z] of points)c.lineTo(x,z)
   c.closePath()
   c.stroke()
  }
  for(const layer of ['edge','paving','paint']){
   for(const {points,width} of xiangan.roads){
    if(layer==='paint'&&width<8)continue
    c.beginPath()
    for(const [x,z] of points)c.lineTo(x,z)
    c.lineWidth=layer==='edge'?width+1.4:layer==='paving'?width:.19
    c.strokeStyle=layer==='edge'?'#0000ff':layer==='paving'?'#ff0000':'#ffff00'
    if(layer==='paint')c.setLineDash([3,5])
    c.stroke()
   }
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
  s.uniforms.paving={value:asphalt}
  s.uniforms.planView={value:mask}
  s.uniforms.rain=wetness
  s.vertexShader='varying vec2 ground;varying float altitude;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    ground=position.xz; altitude=position.y;
  `)
  s.fragmentShader='uniform sampler2D paving,planView;uniform float rain;varying vec2 ground;varying float altitude;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
    #include <map_fragment>
    vec3 path=texture2D(planView,(ground+vec2(1024.,2240.))/2304.).rgb;
    vec3 mottling=texture2D(map,ground*.009).rgb;
    float patches=texture2D(map,ground*.0037+vec2(.41,.0)).g;
    float ridge=smoothstep(10.,39.,altitude+14.*(patches-.25));
    vec3 lowland=mix(vec3(.29,.57,.22),vec3(.70,.87,.34),smoothstep(.12,.44,mottling.g));
    vec3 woods=mix(vec3(.17,.39,.23),vec3(.31,.54,.29),smoothstep(.1,.42,patches));
    vec3 turf=diffuseColor.rgb*mix(lowland,woods,ridge)*(.71+1.4*patches);
    vec3 tar=texture2D(paving,ground/5.95).rgb*vec3(.76,.79,.82);
    vec3 shoulder=mix(turf,vec3(.31,.29,.25),path.b);
    diffuseColor.rgb=mix(shoulder,tar,path.r)+path.g*vec3(.76,.57,.27);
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
 for(const {points,level,name} of land.waters){
  const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
  const surface=new T.Mesh(new T.ShapeGeometry(shape).rotateX(-Math.PI/2),water)
  surface.position.y=level
  surface.name=name
  surface.receiveShadow=true
  world.add(surface)
 }
}
// The deck and tyres use the same grade. Underneath, the terrain follows
// the channel. Keep the end slabs embedded in the bank at both approaches.
function addBridges(material:T.Material){
 const rails=new T.Group()
 for(const b of land.bridges){
  const n=Math.ceil(b.length/2.6),w=b.half
  const points:number[]=[],uv:number[]=[],indices:number[]=[]
  for(let i=0;i<=n;i++){
   const t=b.length*i/n
   for(const [r,h] of [[-w,-.38],[-w,0],[w,0],[w,-.38]]){
    const p=b.point(t,r,h+.003)
    points.push(...p)
    uv.push(p[0],-p[2])
   }
   if(i)for(let j=0;j<3;j++){
    const k=(i-1)*4+j
    indices.push(k,k+1,k+4,k+1,k+5,k+4)
   }
   for(const r of [-w,w]){
    const [x,y,z]=b.point(t,r)
    const post=box(rails,0xb5b4a6,x,y+.43,z,.23,1.24,.23)
    post.rotation.y=-Math.atan2(b.dz,b.dx)
    if(!i)continue
    for(const h of [.12,.49,.97])
     rod(rails,h===.12?0xa1a194:0x56615b,h===.12?.14:.048,
      b.point(t-b.length/n,r,h),b.point(t,r,h))
   }
   if(t>6&&b.length-t>6&&i%6===0)for(const r of [-w*.62,w*.62]){
    const [x,y,z]=b.point(t,r)
    box(rails,0x8e8c80,x,y-3.35,z,.68,6,.68)
   }
  }
  // End caps and soffit close the shell for views from below the span.
  const last=n*4
  indices.push(0,2,1,0,3,2,last,last+1,last+2,last,last+2,last+3)
  for(let i=0;i<n;i++){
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
  const deck=new T.Mesh(slab,material)
  deck.name=b.name+'桥'
  deck.receiveShadow=deck.castShadow=true
  world.add(deck)
 }
 bake(rails)
}
let terrain:ReturnType<typeof createTerrainMesh>
export function updateTerrain(x:number,z:number){
 terrain.update(x,z)
}
export function mountLandscape(){
 const material=landscapeMaterial()
 terrain=createTerrainMesh(terrainFloor,material)
 addBridges(material)
 world.add(terrain.root)
 setTerrainSampler(terrain.sample)
 addWater()
}
