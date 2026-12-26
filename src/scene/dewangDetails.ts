import * as T from 'three'
import plan from './centralAxis.json'

// Read the same blue paving mask as landscape.ts. The dark inlay is
// centred on each stair rather than carried across the ceremonial walk.
export const dewangPaving=`
 {
  vec2 apron=ground+vec2(275.1,848.);
  vec2 spacing=vec2(.81,1.14);
  vec2 cell=apron/spacing;
  vec2 width=max(fwidth(cell),vec2(.001));
  if(abs(apron.y)<30.1&&apron.x<15.2&&apron.x> -10.&&path.b>.02){
   vec2 edge=abs(fract(cell+.5)-.5);
   float grout=max(1.-smoothstep(.009-.5*width.x,.009+.5*width.x,edge.x),
                   1.-smoothstep(.007-.5*width.y,.007+.5*width.y,edge.y));
   vec2 seed=floor(cell);
   float stone=fract(52.982*fract(dot(seed,vec2(.06711,.005837))));
   vec3 slabs=mix(vec3(.322,.303,.272),vec3(.439,.429,.406),stone);
   slabs*=1.-.43*grout+.036*sin(ground.x*88.+sin(ground.y*13.));
   float border=abs(abs(apron.y)-18.8);
   float inlay=min(abs(border-3.61),abs(apron.x+1.62));
   float fillet=min(abs(border-3.88),abs(apron.x+1.89));
   float band=min(inlay-.135,fillet-.035),aa=length(width)*.37;
   slabs=mix(vec3(.105,.099,.088),slabs,smoothstep(-aa,aa,band));
   slabs*=mix(.59,1.,smoothstep(.0,1.4,abs(apron.x-(border<3.45?0.:9.76))));
   shoulder=mix(shoulder,slabs,path.b);
  }
 }`

export function dewangTrim(root:T.Group){
 const glass=new Set<T.MeshStandardMaterial>()
 root.traverse(o=>{
  if(o instanceof T.Mesh && o.material.name==='CampusGlass')glass.add(o.material)
 })
 for(const mat of glass){
  const original=mat.onBeforeCompile.bind(mat)
  mat.customProgramCacheKey=()=>'Dewang-reading-rooms'
  mat.onBeforeCompile=(shader,renderer)=>{
   original(shader,renderer)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    {
     float room=fract(seed*63.33);
     float drop=.08+.7*room;
     float shade=smoothstep(1.-drop-.008,1.-drop+.008,paneUV.y);
     float line=.5+.5*cos(135.*paneUV.y);
     vec3 linen=mix(vec3(.34,.39,.42),vec3(.54,.46,.33),room);
     float horizon=1.-smoothstep(.68,.92,paneUV.y);
     vec3 roomLight=linen*(.38+.21*line*filterFade);
     outgoingLight=mix(outgoingLight,roomLight,shade*.57*(1.-.8*nightRoom));
     outgoingLight+=vec3(.026,.042,.056)*horizon*(1.-nightRoom);
    }
    #include <opaque_fragment>
   `)
  }
 }
 const details:{matrix:T.Matrix4,color:T.Color}[]=[]
 function strip(x:number,z:number,h:number,dx:number,dz:number,dy:number,c:number,slope=0){
  const matrix=new T.Matrix4().makeRotationZ(slope).scale(new T.Vector3(dx,dy,dz))
  matrix.setPosition(x,h+plan.grade.Library,z-848)
  details.push({matrix,color:new T.Color(c)})
 }
 const bronze=0x704b32,brass=0xc89b56,stone=0xdccfbb
 for(const side of [-1,1]){
  const u=side*18.8
  // The brass strip returns down the vertical face. It stops below the
  // tread surface so that the surveyed walking height remains exact.
  for(let i=0;i<30;i++){
   const x=-275.1+i*.325,y=.144*(i+1)
   strip(x-.007,u,y-.039,.017,6.68,.032,i%10===0?brass:0x938775)
   for(const j of [-1,1])strip(x-.012,u+j*3.12,y-.044,.026,.29,.062,0xd5a455)
  }
  for(const sign of [-1,1]){
   const z=u+3.43*sign
   for(const h of [.51,.72])
    strip(-270.235,z,h+2.16,10.72,.031,.029,bronze,Math.atan2(4.32,9.81))
   for(let i=0;i<6;i++)strip(-275.01+i*1.926,z,1.03+i*.84,.11,.11,.105,brass)
  }
  for(const z of [2.76,8.3,11.61]){
   strip(-263.94,side*z,12.22,1.88,1.88,.13,0xb8ab94)
   strip(-263.94,side*z,12.28,1.93,1.93,.065,stone)
   for(let i=0;i<15;i++){
    const a=i*Math.PI/14
    // Shallow flutes of dressed stone facing the forecourt.
    strip(-263.94-.66*Math.sin(a),side*z+.66*Math.cos(a),8.35,.069,.069,6.62,0xcbbfa8)
   }
  }
  for(const z of [3.14,6.85,10.54]){
   strip(-265.29,z*side,3.5,.15,3.38,.13,0xc8b494)
   strip(-265.26,z*side,.52,.14,3.38,.12,0xb0a391)
  }
  strip(-265.592,8.67*side,13.92,.07,.084,1.92,brass)
  for(const h of [13.03,14.81])strip(-265.59,4.34*side,h,.058,8.66,.055,brass)
 }
 for(let i=-23;i<=23;i++)strip(-265.49,i*.548,15.23,.25,.228,.215,stone)
 for(const x of [-265.38,-264.86,-263.08,-261.89,-260.69])
  strip(x,0,12.495,.096,25.56,.124,0xa68f71)
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.55}),details.length)
 mesh.name='Dewang_Trim'
 details.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
 mesh.receiveShadow=true
 root.add(mesh)
}
