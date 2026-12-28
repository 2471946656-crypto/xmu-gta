import * as T from 'three'
import plan from './southLab.json'
import south from './jingxianSouth.json'

const entry=south.landings.E04_East
const backwalk=south.links.E04_Backwalk
export const lab4Apron={x:entry.x,z:-entry.west,width:entry.width+1.4,roadZ:-15}

// Orient the same stone paving along each entrance. Keep it within the
// shoulder mask so road surfaces and lane markings still take priority.
export const labApron=`
 {
  vec2 door=ground-vec2(${lab4Apron.x},${lab4Apron.z});
  bool apron=abs(door.x)<${(lab4Apron.width/2+.4).toFixed(2)}
      && ground.y>${(-backwalk.west).toFixed(1)} && ground.y<${lab4Apron.roadZ.toFixed(1)};
  vec2 metre=apron?vec2(-door.y,door.x):ground+vec2(307.4,93.5);
  vec2 p=metre/vec2(.59,1.17);
  float aa=max(.001,length(fwidth(p))*.41);
  if((apron||(metre.x> -19.&&metre.x<.4&&abs(metre.y)<55.)) && path.b>.01){
   p.y+=.5*mod(floor(p.x),2.);
   vec2 cell=floor(p);
   float tone=fract(52.982*fract(dot(cell,vec2(.06711,.005837))));
   vec3 stone=mix(vec3(.328,.288,.239),vec3(.484,.437,.385),tone);
   vec2 cut=abs(fract(p)-.5);
   float joint=1.-smoothstep(.009-aa,.009+aa,min(cut.x,cut.y));
   stone*=1.-.41*joint*(1.-smoothstep(.065,.29,aa));
   float edge=min(abs(abs(metre.y)-3.5),abs(metre.x+4.4));
   float band=min(edge-.15,abs(edge-.29)-.03);
   stone=mix(vec3(.082,.084,.079),stone,smoothstep(-aa,aa,band));
   if(abs(metre.y)>8.9)stone*=.65+.35*smoothstep(.66,2.32,abs(metre.x+2.22));
   shoulder=mix(shoulder,stone,path.b);
  }
 }`

export function labDetails(root:T.Group){
 const seen=new Set<T.MeshStandardMaterial>()
 root.traverse(o=>{
  if(o instanceof T.Mesh&&o.material.name==='CampusGlass')seen.add(o.material)
 })
 for(const m of seen){
  const earlier=m.onBeforeCompile.bind(m)
  m.customProgramCacheKey=()=>'SouthLab-screen'
  m.onBeforeCompile=(shader,renderer)=>{
   earlier(shader,renderer)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    {
     float room=fract(seed*55.46);
     float y=paneUV.y;
     float screen=1.-smoothstep(.002,.019,abs(y-.31));
     float privacy=.46*(1.-smoothstep(.12,.26,y))+.49*screen;
     float windowTop=smoothstep(.87-room*.37,.88-room*.37,y);
     float ribs=.5+.5*sin(y*171.);
     vec3 lightCanvas=mix(vec3(.169,.195,.194),vec3(.32,.29,.227),room);
     float shade=windowTop*(.53+.17*filterFade*ribs);
     outgoingLight=mix(outgoingLight,lightCanvas,max(privacy,shade)*(1.-.88*nightRoom));
    }
    #include <opaque_fragment>
   `)
  }
 }

 const strips:{m:T.Matrix4,c:T.Color}[]=[]
 const flowers:{m:T.Matrix4,c:T.Color}[]=[]
 for(const wing of plan.wings){
  const [key,...row]=wing
  const [left,right,a,b,n,face]=row as number[]
  if(!face)continue
  const x=face>0?right:left,z=-(a+b)/2
  const grade=key==='TK3'?plan.grade.TK3:plan.grade.Labs,step=(b-a)/n
  function bar(d:number,u:number,h:number,dx:number,l:number,t:number,color:number){
   const m=new T.Matrix4().makeScale(dx,t,l).setPosition(x+face*d,grade+h,z+u)
   strips.push({m,c:new T.Color(color)})
  }
  // Powder-coated shades, paired brackets and a contrasting drip edge.
  // The lobby's balcony and the two stair ventilation bays stay open.
  for(let j=0;j<n;j++){
   const u=(n*.5-j-.5)*step
   if(j===1||j===n-2||j===Math.floor(n/2))continue
   const l=4.33*step/6
   for(let floor=0;floor<4;floor++){
    const h=8.1+3.83*floor
    bar(.49,u,h,.49,l,.112,0xb6ada1)
    bar(.741,u,h-.039,.038,l,.085,0x514239)
    for(const side of [-1,1])bar(.346,u+side*l*.435,h-.108,.68,.086,.132,0x635950)
   }
   if(key==='TK3'||j===0||j===n-1||Math.abs(j-Math.floor(n/2))<=1)continue
   // Buds are embedded in the existing hedge silhouette.
   for(let k=0;k<18;k++){
    const t=k/18
    const m=new T.Matrix4().makeScale(.092,.072,.095)
    m.setPosition(x+face*(2.49+.11*Math.sin(k*71)),grade+.647+.065*Math.cos(j+k*9),z+u+(t-.48)*step*.8)
    flowers.push({m,c:new T.Color([0xcd5e57,0xf0c492,0xb6544d][(j+k)%3])})
   }
  }
  for(const side of [-1,1]){
   bar(3.045,side*2.913,4.43,.058,.062,.93,0xcd995d)
   for(const h of [4.035,4.821])bar(3.052,1.46*side,h,.043,2.92,.039,0xd7aa6c)
   for(const h of [.82,1.24,3.78,3.94])bar(1.96,side*3.06,h,.528,.524,.073,0x84654d)
   for(const k of [-1,1])bar(2.209,side*3.06+k*.103,2.64,.071,.048,1.35,0x6e4c34)
   for(let i=0;i<6;i++)bar(1.96,.48*side*(i+.5),4.038,1.92,.119,.107,0x847059)
  }
 }
 for(const [list,geometry,label] of [
  [strips,new T.BoxGeometry(),'Lab_BriseSoleil'],
  [flowers,new T.OctahedronGeometry(1),'Lab_HedgeFlowers']
 ] as const){
  const batch=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({roughness:.71}),list.length)
  batch.name=label
  batch.receiveShadow=true
  list.forEach(({m,c},i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c)})
  root.add(batch)
 }
}
