import * as T from 'three'
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js'
import {cam,loader} from './engine'
import {expression} from './expression'
import {fitCollars} from './castFit'
import {footPlant} from './footPlant'
import {bodyMotion, fitFoot, type MotionInput as BodyInput} from './bodyMotion'
import {handoffPose} from '../character/handoffPose'
import {sampleFallPose} from '../character/fallRecovery'
import type {SharedGrip} from './handoff'

export type MotionInput = BodyInput & { handoff?: SharedGrip }


export type Role='volunteer'|'student'|'guard'|'staff'
const roles:Record<Role,string[]>={
 volunteer:['WelcomeA','WelcomeB'], student:['CampusA','CampusB'], guard:['Watch'], staff:['Reception']
}
const TAU=Math.PI*2
const {sin,cos,sqrt,min,max}=Math
const clamp=(x:number,a=0,b=1)=>min(b,max(a,x))
const mix=(x:number,y:number,k:number)=>x+(y-x)*k
function ease(v:number){const t=clamp(v);return t*t*(3-2*t)}
const hash=(i:number)=>((Math.sin(i*112.207+31.953)*37651.627)%1+1)%1
const palette=(from:number,to:number)=>{
 const a=new T.Color(from),b=new T.Color(to)
 return b.setRGB(b.r/a.r,b.g/a.g,b.b/a.b)
}
const materials=new Map<string,T.MeshStandardMaterial>()
// Set by the Xiang'an weather cycle. Other scenes retain the neutral response.
export const castWeather = { value: 0 }

// Finish UV.x is a wardrobe slot. UV.y carries the perceptual roughness authored in Blender.
// Keeping a single skinned material per actor avoids independent draw calls for each accessory.
function wardrobe(tag:string,variation:number){
 const key=tag+(variation%12)
 const found=materials.get(key)
 if(found)return found
 const tint=new Array(8).fill(0).map(()=>new T.Color(1,1,1))
 const shade=(variation%7-3)*.028
 tint[1].setRGB(1+shade,1+1.3*shade,1+1.41*shade)
 tint[2].setScalar(.84+(variation%4)*.24)
 if(/^(Campus|Day|Quad)/.test(tag)){
  const f=tag.endsWith('A')
  tint[3]=palette(f?0xe4dbc8:0x364f59,(f?
   [0xe4dbc8,0x9fb6b3,0xbd907e,0xd2cddc,0xcabe91,0xbfc3c8]:
   [0x364f59,0x743638,0x4a556a,0x364635,0x683c2b,0x2c3036])[variation%6])
  tint[4]=palette(f?0x465564:0xa49676,(f?
   [0x465564,0x393b40,0x697888,0x273341]:
   [0xa49676,0x555b58,0x404552,0x78735d])[variation%4])
  tint[5]=palette(f?0x856749:0x263643,[0x574638,0x303646,0x4f5e50,0x662f26][variation%4])
 }else if(tag.startsWith('Track')){
  tint[3]=palette(tag==='TrackA'?0x137b81:0xce4332,
   [0x137b81,0xce4332,0x244e95,0x8c3462,0x148865,0xcb771c][variation%6])
  tint[4]=palette(0x203653,[0x1a2845,0x31343e,0x243b3b][variation%3])
 }else if(tag==='Spinner'){
  tint[7]=palette(0x305370,[0x305370,0x9a573e,0xbcb6a5,0x446e68,0x43424d,0xbb935d][variation%6])
 }
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.75})
 m.name=key
 m.onBeforeCompile=shader=>{
  shader.uniforms.castTint={value:tint}
  shader.uniforms.castWeather=castWeather
  shader.vertexShader='uniform vec3 castTint[8];\nvarying vec4 vCast;\n'+
   shader.vertexShader.replace('#include <color_vertex>',`
    #include <color_vertex>
    vColor.rgb *= castTint[clamp(int(uv.x*16.0+0.5),0,7)];
    vCast = vec4(position,1.-uv.y);
   `)
  shader.fragmentShader='uniform float castWeather; varying vec4 vCast;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(vCast.w,.24,.94);
   // Object-space fabric flecks remain attached to the skinned surface in motion.
   vec2 q=vec2(vCast.x+vCast.z*.61,vCast.y)*790.;
   float weave=sin(q.x)*sin(q.y*.83)*.062+sin(q.x*.33+q.y*.43)*.017;
   diffuseColor.rgb*=1.+weave*smoothstep(.58,.79,vCast.w)*(1.-smoothstep(.7,4.,length(fwidth(q))));
   // Rain darkens exposed fabric. Keep eyes, skin and polished hardware dry.
   if(castWeather==1.){
     float cloth=smoothstep(.63,.79,vCast.w);
     roughnessFactor-=.18*cloth;
     diffuseColor.rgb*=1.-.085*cloth;
   }
  `).replace('#include <lights_fragment_end>',`
   #include <lights_fragment_end>
   if(castWeather==2.){
     // Cool hemispherical fill in close views. Evaluate the final normal
     // after skinning and let occlusion attenuate the indirect term.
     float up=dot(normal,viewMatrix[1].xyz);
     float nearField=1.-smoothstep(7.,17.,length(vViewPosition));
     reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.078,.089,.12)*
       (.73+.27*up)*nearField;
   }
  `)
 }
 m.customProgramCacheKey=()=> 'EastGateCast2'
 materials.set(key,m)
 return m
}

let troupe:T.Group
let ready:Promise<void>|undefined
export async function loadCast(){
 if(!ready)ready=loader.loadAsync('/Cast.glb').then(({scene})=>{
  for(const name of [...Object.values(roles).flat().map(tag=>tag+'_Rig'),'SpinnerBody','SpinnerHandle'])
   if(!scene.getObjectByName(name))throw new Error('Cast.glb missing '+name)
  fitCollars(scene)
  troupe=scene
 }).catch(error=>{ready=undefined;throw error})
 return ready
}
function template(name:string){
 const source=troupe?.getObjectByName(name)
 if(!source)throw new Error('Call await loadCast() before casting '+name)
 return source
}

/** The rail is fully extended at 0, fully recessed at 1. Grip follows every position. */
export function bag(index=0){
 const root=new T.Group(),grip=new T.Object3D()
 const body=template('SpinnerBody').clone() as T.Mesh
 const handle=template('SpinnerHandle').clone() as T.Mesh
 const home=handle.position.y
 root.name='Spinner '+index
 for(const mesh of [body,handle]){
  mesh.castShadow=mesh.receiveShadow=true
  mesh.material=wardrobe('Spinner',Math.abs(index|0))
 }
 grip.name='RailGrip'
 root.add(body,handle,grip)
 function retract(amount=1){
  const d=.298*clamp(amount)
  handle.position.y=home-d
  grip.position.set(0,.956-d,.093)
 }
 retract(0)
 return {root,grip,retract}
}

const V=T.Vector3,Q=T.Quaternion
const euler=new T.Euler()
function rotation(out:T.Quaternion,x:number,y:number,z:number){
 return out.setFromEuler(euler.set(x,y,z,'YXZ'))
}
function local(out:T.Quaternion,parent:T.Quaternion,world:T.Quaternion){
 return out.copy(parent).invert().multiply(world)
}
type Joint=T.Bone
/** Analytic two-link IK in rig space. The outward pole resolves knees and elbows. */
function chain(a:Joint,b:Joint,c:Joint){
 const aim=new V(),pole=new V(),first=new V(),second=new V()
 const upper=b.position.clone().normalize(),lower=c.position.clone().normalize()
 const l1=b.position.length(),l2=c.position.length()
 const top=new Q(),bottom=new Q(),twist=new Q()
 function solve(parent:T.Quaternion,from:T.Vector3,to:T.Vector3,end:T.Quaternion,px:number,py:number,pz:number,roll=0){
  aim.subVectors(to,from)
  const d=clamp(aim.length(),Math.abs(l1-l2)+.001,l1+l2-.0002)
  aim.normalize()
  pole.set(px,py,pz)
  pole.addScaledVector(aim,-pole.dot(aim)).normalize()
  const along=(d*d+l1*l1-l2*l2)/(2*d)
  first.copy(aim).multiplyScalar(along).addScaledVector(pole,sqrt(max(0,l1*l1-along*along)))
  second.copy(aim).multiplyScalar(d).sub(first)
  top.setFromUnitVectors(upper,first.normalize())
  bottom.setFromUnitVectors(lower,second.normalize())
  if(roll>0){
   // Extract the palm twist around the forearm, sharing pronation with
   // the radius. The twist leaves the wrist and the target grip fixed.
   local(twist,bottom,end)
   const axial=lower.x*twist.x+lower.y*twist.y+lower.z*twist.z
   const angle=2*Math.atan2(axial*(twist.w<0?-1:1),Math.abs(twist.w))
   bottom.multiply(twist.setFromAxisAngle(lower,clamp(angle*.62,-1.14,1.14)*roll))
  }
  local(a.quaternion,parent,top)
  local(b.quaternion,top,bottom)
  local(c.quaternion,bottom,end)
 }
 return solve
}
function sideRig(b:Record<string,Joint>,s:number){
 const k=s===1?'L':'R'
 const thigh=b['Thigh'+k],shin=b['Shin'+k],foot=b['Foot'+k]
 const arm=b['Arm'+k],fore=b['Fore'+k],hand=b['Hand'+k]
 return {
  s,thigh,arm,hand,armLength:fore.position.length()+hand.position.length(),curl:b['Curl'+k],fold:b['Fold'+k],thumb:b['Thumb'+k],
  ankle:new V(),footRotation:new Q(),hip:new V(),shoulder:new V(),wrist:new V(),handRotation:new Q(),
  grasp:0,overRail:false,heldWrist:new V(),heldRotation:new Q(),upper:fore.position.length(),lower:hand.position.length(),
  leg:chain(thigh,shin,foot),reach:chain(arm,fore,hand)
 }
}

/** Outfit, gaze and contacts for the independent student rigs. */
export type StudentPose=MotionInput & {
 grips?:readonly T.Vector3[]
 rests?:readonly T.Vector3[]
 seat?:T.Vector3
 uprightSeat?:boolean
 carry?:'phone'|'book'|'umbrella'
 ball?:number
 paired?:boolean
 speaking?:number
 listening?:number
 reply?:number
 corner?:number
 pedal?:number
}
export function classmate(index:number,source:T.Group,sports=false){
 const family=sports?'Track':hash(index+113)<.48?'Quad':'Day'
 const tag=family+(index%2?'B':'A')
 const rig=source.getObjectByName(tag+'_Rig')
 if(!rig)throw Error('Students.glb missing '+tag)
 return actor(index,tag,rig,2,'student',false,true)
}

/** Returns an unmounted +Z-facing rig, origin at ground level. Speed is in metres per second. */
export function human(index:number,role:Role='student',arrival?:T.Object3D){
 const id=Math.abs(index|0),choices=roles[role],tag=choices[id%choices.length]
 return actor(id,tag,arrival??template(tag+'_Rig'),choices.length,role,!!arrival,false)
}
function actor(id:number,tag:string,source:T.Object3D,count:number,role:Role,arrival:boolean,student:boolean){
 const variation=Math.floor(id/count)%12
 const root=new T.Group(),rig=cloneSkinned(source),b:Record<string,Joint>={}
 root.name=tag+' '+id
 const seed=hash(id+tag.charCodeAt(1)),offset=TAU*seed
 const female=tag==='Reception'||tag.endsWith('A')
 const athlete=tag.startsWith('Track')
 const style=student?hash(id+84)-.5:0
 const scale=(female?.948:1.016)+.043*(hash(id+47)-.5)
 const waist=scale*(1+.095*(hash(id+9)-.5))
 rig.scale.set(waist,scale,scale)
 root.add(rig)
 const wardrobeMaterial=wardrobe(tag,variation)
 const lod:T.SkinnedMesh[][]=[[],[],[]]
 rig.traverse(o=>{
  if(o instanceof T.Bone)b[o.name.slice(tag.length+1)]=o
  if(o instanceof T.SkinnedMesh){
   o.material=wardrobeMaterial
   o.castShadow=o.receiveShadow=true
   o.boundingSphere=new T.Sphere(new V(0,.91,0),1.28)
   const tier=o.name.endsWith('_Middle')?1:o.name.endsWith('_Far')?2:0
   lod[tier].push(o)
  }
 })
 const sides=[sideRig(b,1),sideRig(b,-1)]
 const grip=new T.Object3D()
 grip.name='PalmGrip'
 // Centre of the wrapped crossbar in the local hand frame (metres).
 grip.position.set(female?-.035:-.036,female?-.086:-.089,.007)
 sides[0].hand.add(grip)
 const pelvis=b.Pelvis,chest=b.Chest,head=b.Head
 const chestBasis=new Q(),chestPivot=new V(),headBasis=new Q(),lifted=new Q()
 const pullingQ=new Q().setFromAxisAngle(new V(1,0,0),.74).multiply(new Q().setFromAxisAngle(new V(0,1,0),Math.PI/2))
 const railQ=new Q()
 const exchangePose=handoffPose(role==='volunteer')
 const respond=bodyMotion(),pole=new V(),emote=expression(b)
 const blinkHome=b.Lids.position.clone()
 const scratch=new V(),target=new V()
 // char_arrival lowers the original Cast soles by 1 mm to meet the origin.
 const soleOffset=arrival?.001:0
 const feet=footPlant(waist,scale)
 let step=seed,previous=Number.NaN,didWave=0,didPull=0,level=-1,lastSolve=0,v=0,lowGrip=0
 function pose(t:number,speed:number,wave:boolean,pulling:boolean,crank?:number,rail?:T.Vector3,motion?:StudentPose){
  const npc=student?motion:undefined
  const mounted=npc?.seat
  const riding=!!mounted||crank!==undefined
  const first=motion?.reset||!Number.isFinite(previous)||t<previous||t-previous>.45
  const dt=first?0:t-previous
  previous=t
  const distance=cam.position.distanceToSquared(root.getWorldPosition(scratch))
  const next=!lod[1].length||distance<42?0:!lod[2].length||distance<289?1:2
  const switched=next!==level
  if(switched)lod.forEach((meshes,i)=>meshes.forEach(mesh=>{mesh.visible=i===next}))
  level=next
  // The shadow cutoff lies inside Far, so it can change without a LOD switch.
  for(const mesh of lod[next])mesh.castShadow=distance<900
  // Ordinary acceleration is 10 m/s². Keep pace with it, but allow the
  // limbs to settle if a wall or a crossing abruptly stops the root.
  const pace=riding?0:min(Math.abs(speed)/scale,6.5)
  v=first||riding?pace:clamp(pace,v-14*dt,v+14*dt)
  const travel=ease(v/1.1)
  const run=athlete?ease((v-1.4)/1.1):ease((v-1.72)/1.8)
  if(first)step=seed
  const {bank,thrust,gaze,flight,ascent,lead,landing}=respond(riding?undefined:motion,dt,v,step,first)
  // Keep the gait clock advancing between distant poses. Contact and hand-off
  // remain frame-rate even when the camera has moved away from the luggage.
  const hz=min(1.93,.74+.266*v+.12*style)
  const falling=(motion?.fall??0)>0
  const hipYaw=feet.advance(root.matrixWorld,dt,!!first||riding||flight>0||level!==0||falling,pace,travel)
  const cadence=feet.rate(hz*ease(v/.23)*(1-flight))
  step=((first?seed+t*hz:step+dt*cadence)%1+1)%1
  // In full tuck both feet are independent of the gait. Prepare the leading
  // heel for contact so a jump cannot end midway through a running flight.
  if(flight===1)step=lead>0?.90:.40
  didWave=first?Number(wave):clamp(didWave+dt*(wave?2.5:-2.2))
  didPull=mix(didPull,Number(pulling),first?1:1-Math.exp(-10*dt))
  // When the trailing wheels roll downhill, lower the carrying shoulder
  // and flex the knees before asking the wrist to make up the difference.
  const drop=motion&&motion.air<.003&&rail&&pulling&&!riding&&Math.abs(rail.x)<.65?
   Math.sign(rail.x)*clamp(.917-rail.y,0,.12):0
  lowGrip=mix(lowGrip,drop,first?1:1-Math.exp(-14*dt))
  const greet=ease(didWave),pull=ease(didPull)
  const acting=exchangePose(riding?undefined:motion?.handoff,dt,first||riding)
  const {forward,balance,watch,weight}=acting
  const fp=!riding&&motion?.fall&&motion.fall>0?sampleFallPose(motion.fall):undefined
  const fw=fp?fp.weight:0
  const allowPull=pulling&&fw<.15
  if(!student&&!motion?.handoff&&!fp&&!first&&!switched&&!riding&&!allowPull&&!wave&&!flight&&!landing&&didPull<.001&&didWave<.001&&
     t-lastSolve<(next===0?0:next===1?1/30:distance<1600?1/15:1/8)-1e-6)return
  lastSolve=t
  const a=step*TAU,cycle=mix(cos(a+.36*run)*travel,.79*lead,flight),sway=sin(a+.36*run)*travel*(1-flight)
  const speak=npc?.speaking??0,listen=npc?.listening??0,reply=npc?.reply??0
  const slow=t*(1.48+.31*style)+offset,idle=(1-travel)*sin(t*(.86+.19*style)+offset)
  const shift=student&&!riding?(1-travel)*(.036*sin(offset+.48*t)+.024*style):0
  const toss=npc?.ball===undefined?0:clamp((.92-npc.ball)/.8)
  const pocket=npc?.carry==='phone'?(1-reply)*(.85+.15*sin(slow)):0
  const corner=npc?.corner??0,pedal=npc?.pedal??0
  const inhale=sin(t*2.21+offset)
  const height=mix(.903-.024*cos(2*a-.2),.863+.035*cos(2*a+1.28),run)
  const lean=bank*(1-.60*pull),drive=thrust*(1-.65*pull)
  pelvis.position.set(.023*sway+.015*idle+.034*lean+.17*lowGrip,
   mix(mix(.929,height,travel),.91,flight)+.0017*inhale-.103*landing-.018*Math.abs(lean)-.56*Math.abs(lowGrip),
   .022*drive-.22*Math.abs(lowGrip))
  // Shift over the right leg to free the left, then settle into the load.
  pelvis.position.x+=shift+.052*balance-.033*acting.lift
  pelvis.position.y-=.076*toss+.009*listen+.025*forward+.014*weight
  pelvis.position.z+=.044*forward
  rotation(pelvis.quaternion,.003+.064*landing,hipYaw-cycle*.091-.045*lean-.095*forward,
   .019*sway+.018*idle-.053*lean+.035*balance)
  if(fp&&fw>0){
   pelvis.position.set(mix(pelvis.position.x,0,fw),mix(pelvis.position.y,fp.pelvisY/scale,fw),mix(pelvis.position.z,fp.pelvisZ/scale,fw))
   rotation(lifted,fp.pelvisPitch,0,fp.pelvisRoll)
   pelvis.quaternion.slerp(lifted,fw)
  }
  if(riding){
   pelvis.position.set(0,1.065/scale,-.155/scale)
   if(mounted)pelvis.position.set(.006*pedal,(mounted.y+(mounted.y > .9 ? .098 : .116))/scale,mounted.z/scale)
   if(npc?.uprightSeat)rotation(pelvis.quaternion,.02,0,0)
   else rotation(pelvis.quaternion,.11,.018*pedal,.023*pedal)
  }
  // In stance the foot travels at -v relative to the hips. Shorten stance
  // into a flight phase at running speed instead of speeding up a short walk.
  const support=min(.554,(.776-.066*run)*hz/max(.01,v))
  const span=v*support/hz
  // Resolve both foot contacts before solving the pelvis. Limiting hip height avoids
  // skating at heel-strike without shortening either femur or shin.
  for(const side of sides){
   const {s,hip,ankle,footRotation,thigh}=side
   if(riding){
    // Match people.cycle's crank and offset the ankle from the pedal surface.
    hip.copy(thigh.position).applyQuaternion(pelvis.quaternion)
    // The pedal box rotates with the crank in people.cycle. Its upper
    // edge rises another 22.5 mm when the crank is horizontal.
    if(npc?.rests){
     const foot=npc.rests[s>0?1:0]
     ankle.set(foot.x/waist,foot.y/scale+.088,(foot.z-.052)/scale)
    }else if(crank!==undefined){
     const top=.34+s*.16*cos(crank)+.0175*Math.abs(cos(crank))+.04*Math.abs(sin(crank))
     ankle.set(s*.167/waist,top/scale+.088+soleOffset,(s*.16*sin(crank)-.066)/scale)
    }
    footRotation.identity()
    continue
   }
   const p=(step+(s<0?.5:0))%1
   const q=clamp((p-support)/(1-support))
   const front=s===lead
   const z=mix(p<=support?span*(.5-p/support):
    span*(ease(q)-.5-(1-support)/support*q*(1-q)*(1-2*q)),front?.14:-.18,flight)
   const stance=p/support,heel=-.18+.09*run,toe=.36+.23*run
   const pitch=mix(travel*(p<=support?heel*(1-ease(stance/.23))+toe*ease((stance-.65)/.35):
    mix(toe,heel,ease(q)) + (.16+.17*run)*sin(TAU*q)),(front?.10:.51)+.14*ascent,flight)
   // The trainer's sole curves up at both ends (cast_costume.trainer).
   // Roll about the heel or toe while keeping the loaded part planted.
   const c=cos(pitch),h=sin(pitch)
   const sole=soleOffset*c+max(.088*c-.0168*h,.0863*c-.074*h,.088*c+.143*h,
    .087*c+.1676*h,.0835*c+.1855*h,.0803*c+.1964*h,.079*c+.200*h)
   const roll=(.088+soleOffset)*h+(pitch>=0?.182:-.073)*(1-c)
   const lift=mix((.092+run*(.145+.067*cos(Math.PI*q)))*sin(Math.PI*q)*max(travel,feet.pivotWeight*.6),
    (front?.222:.132)+.048*ascent,flight)
   hip.copy(thigh.position).applyQuaternion(pelvis.quaternion)
   const stagger=student?(1-travel)*s*(.09*style+.05*sin(offset)):0
   const plant=feet.solve(s,thigh.position.x+s*(.016-.038*travel),z+stagger,lift<.0023,q,pitch)
   ankle.set(plant.x+sin(plant.yaw)*roll,sole+max(lift,plant.lift),plant.z+cos(plant.yaw)*roll)
   if(s>0){
    ankle.x+=.034*acting.plant
    ankle.z+=.137*acting.plant
    ankle.y+=.041*acting.lift
   }
   const ground=motion?.ground
   const fit=ground&&flight===0&&fw<.05&&distance<289
   rotation(footRotation,pitch,fit?0:plant.yaw,-s*.02*sin(Math.PI*q)*travel*(1-flight))
   if(fit)fitFoot(ground,ankle,footRotation,waist,scale,plant.yaw,sole)
   if(fp&&fw>0){
    const fa=s>0?fp.leftAnkle:fp.rightAnkle
    ankle.set(mix(ankle.x,fa[0]/waist,fw),mix(ankle.y,fa[1]/scale,fw),mix(ankle.z,fa[2]/scale,fw))
    rotation(lifted,s>0?fp.leftFootPitch:fp.rightFootPitch,0,0)
    footRotation.slerp(lifted,fw)
   }
   // Move the centre of mass toward an overextended support before
   // flexing the knees. Keep the correction bounded during reversals.
   if(Math.abs(hipYaw)>.001){
    const x=ankle.x-hip.x-pelvis.position.x,z=ankle.z-hip.z-pelvis.position.z
    const length=Math.hypot(x,z)
    if(length>.435){
     const weight=min(.096,length-.435)*ease(Math.abs(hipYaw)*4)/length
     pelvis.position.x+=x*weight
     pelvis.position.z+=z*weight
    }
   }
  }
  if(!riding)for(const {hip,ankle} of sides){
   const x=ankle.x-hip.x-pelvis.position.x
   pelvis.position.y=min(pelvis.position.y,ankle.y+sqrt(max(.1,.8408**2-x*x-(ankle.z-hip.z-pelvis.position.z)**2))-hip.y)
  }
  rotation(chestBasis,.005+.032*travel+.09*run+.006*inhale+.122*drive+.155*landing+.082*flight+.114*forward,
   .109*cycle+.03*sin(slow)-.067*pull-.091*lean+.19*gaze*(1-.7*pull)+.101*forward,-.021*sway-.02*idle+.015*greet-.144*lean-1.6*lowGrip-.124*balance-.036*weight)
  if(npc){
   // Counter-rotate under load. The head and free arm settle after the hips.
   rotation(chestBasis,.022+.043*travel+.114*run+.036*pocket+.146*toss+.044*speak+.006*inhale+.085*drive,
    (.105+.08*run+.046*style)*cycle+.048*sin(slow)+.23*gaze-.058*speak-.091*lean,
    -.032*sway-.025*idle+.74*shift-.14*lean-.065*toss)
  }
  if(riding){
   if(npc?.uprightSeat)rotation(chestBasis,.04+.008*inhale,.06*gaze,.01*idle)
   else rotation(chestBasis,(mounted ? .352 : .39)+.006*inhale,.025*pedal+.04*corner,.018*pedal-.072*corner)
  }
  if(fp&&fw>0){
   rotation(lifted,fp.chestPitch,fp.chestYaw,0)
   chestBasis.slerp(lifted,fw)
  }
  chestPivot.copy(chest.position).applyQuaternion(pelvis.quaternion).add(pelvis.position)
  local(chest.quaternion,pelvis.quaternion,chestBasis)
  const glance=(.145*sin(slow*.54)+.058*cos(slow*1.38))*(1-.9*greet)+.045*cycle+.14*bank
  const headYaw=gaze+glance*(1-ease(Math.abs(gaze)/.62))*(student ? .56 : 1)+.11*pocket+.19*corner
  rotation(headBasis,.026+.017*sin(slow*1.7)+.016*cos(a*2)*travel*(1-flight)+.029*greet*sin(t*5)+.059*landing+.37*watch,
   headYaw+.15*watch,.022*idle-.052*greet-.047*lean)
  if(npc){
   const nod=.074*listen*sin(t*7+offset)+.039*speak*sin(t*5.1+offset)+.095*reply*sin(t*5.8)
   rotation(headBasis,.027+.398*pocket+.16*toss+.013*inhale+.014*cos(2*a)*travel+nod,
     headYaw,.026*idle-.035*listen-.037*lean+.023*speak)
  }
  if(fp&&fw>0){
   rotation(lifted,fp.headPitch,fp.headYaw,0)
   headBasis.slerp(lifted,fw)
  }
  local(head.quaternion,chestBasis,headBasis)
  emote?.(student?t+offset:t,dt,headYaw,max(greet,reply,.52*speak,.24*listen),max(run,flight,landing),motion,first,watch)
  if(b.Jaw){
   // Unvoiced conversation. Two overlapping beats drive a small jaw opening,
   // with a rest between phrases and no lip motion for the listener.
   const syllable=.53+.27*sin(t*19+offset)+.20*sin(t*29.1+offset)
   b.Jaw.rotation.x=.095*syllable*max(speak,reply)
  }
  const blink=clamp(1-Math.abs((t+seed*4.2)%(3.47+seed*1.6)-.12)/.103)
  b.Lids.position.copy(blinkHome).addScaledVector(scratch.set(0,-.0112,.0017),ease(blink))
  if(b.Pass)b.Pass.rotation.set(-.035-.05*travel*(1+sin(2*a-.9))-.035*watch,.038*cycle,.068*sway+.009*idle)
  if(b.Tail)b.Tail.rotation.set(.054*inhale+.133*travel*sin(2*a-.4),.082*cycle,.054*sin(slow*.8)+.12*sway)
  for(const side of sides){
   const {s,hip,ankle,footRotation,leg,arm,shoulder,wrist,handRotation,reach}=side
   hip.add(pelvis.position)
   leg(pelvis.quaternion,hip,ankle,footRotation,sin(hipYaw+s*.077),0,cos(hipYaw+s*.077))
   shoulder.copy(arm.position).applyQuaternion(chestBasis).add(chestPivot)
   const swing=-s*cycle,dx=.078+.004*inhale+.022*travel+.066*flight+.04*landing
   const dz=.043+.228*swing+.016*sin(slow)+.103*run+(.11-.071*run)*flight-.053*drive
   const length=.531-.019*max(0,swing)-.102*run-.112*flight*(1-run)
   wrist.set(s*dx,-sqrt(max(.025,length*length-dx*dx-dz*dz)),dz).add(shoulder)
   if(s<0){
    wrist.x-=.102*forward+.046*acting.lift
    wrist.y+=.087*balance+.032*acting.lift
    wrist.z-=.078*forward
   }
   const up=s<0&&!riding&&fw<.15?greet:0
   rotation(handRotation,(-.096-.38*swing-.51*run-.46*flight*(1-run))*(1-up),mix(s*.145,Math.PI/2,up),mix(-s*.075,-Math.PI,up))
   pole.set(s*.24,-.14,-1)
   if(fp&&fw>0){
    const fwTarget=s>0?fp.leftWrist:fp.rightWrist
    wrist.set(mix(wrist.x,fwTarget[0]/waist,fw),mix(wrist.y,fwTarget[1]/scale,fw),mix(wrist.z,fwTarget[2]/scale,fw))
    // Roll about forward +Z so palms turn flat down onto the pavement (not inward).
    rotation(lifted,s>0?fp.leftPalmPitch:fp.rightPalmPitch,0,0)
    lifted.premultiply(railQ.setFromAxisAngle(scratch.set(0,0,1),s*1.35))
    handRotation.slerp(lifted,fw)
    pole.lerp(scratch.set(s*.52,.22,-.82),fw)
   }
   let reachable=false
   if(npc&&!riding&&fw<.05){
    const pump=-s*cos(a+.16+.21*run+.14*style)*travel
    const bend=.029+.029*style+.022*idle*s
    const armZ=.045+(.186+.038*style)*pump+.021*sin(slow+s)+bend
    wrist.set(s*(.065+.026*travel+.009*sin(slow+s)),
     -sqrt(max(.02,(.527-bend*.45)**2-armZ**2-.006)),armZ).add(shoulder)
    // Keep elbows behind the wrist. A bent arm swings through the
    // shoulder, with the relaxed hand crossing slightly toward the chest.
    if(run){
     wrist.lerp(target.set(s*(.039-.083*pump),-.184+.144*pump+.04*style,
       .209+.132*pump+.015*style).add(shoulder),run)
     pole.set(s*.32,-.68,-1)
    }
    rotation(handRotation,-.24-.28*pump-run*(1.04+.27*pump),s*(.13+.35*run),-s*.11)
    if(s<0){
     const explain=max(speak,reply*.97)
     const beat=sin(5.3*t+offset)
     wrist.lerp(target.set(-.265-.051*beat,1.192+.06*beat,.33+.044*cos(t*4.4+offset)),explain)
     handRotation.slerp(rotation(lifted,-1.72-.14*beat,.19,.58),explain)
     pole.x-=.32*explain
     if(npc.ball!==undefined)wrist.lerp(target.set(-.33,1.127,.26+.045*toss),.85)
    }
   }
   if(riding){
    // Rotate the palm over the bar and solve from the grip, not the wrist.
    handRotation.setFromEuler(euler.set(-.85,-s*Math.PI/2,0,'XYZ'))
    wrist.set(s*.293/waist,1.09/scale,.267/scale)
    if(npc?.grips){
     const bar=npc.grips[s>0?1:0]
     wrist.set(bar.x/waist,bar.y/scale,bar.z/scale)
    }
    wrist.sub(scratch.set(s*grip.position.x,grip.position.y,grip.position.z).applyQuaternion(handRotation))
   }
   if(up>0){
    // Lift the elbow and sweep the forearm outwards on its full radius.
    // Interpolate the signed palm angle above to avoid a 180° arc flip.
    const rock=.32*sin(t*8.45+offset),arc=up*Math.PI,blend=ease(up/.42)
    scratch.set(-.21-.59*up,-.96+.48*up,-.16+.49*up).normalize()
    pole.lerp(scratch,blend)
    target.copy(shoulder).addScaledVector(scratch,side.upper)
    scratch.set(-.06-.84*sin(arc)-.55*rock*up,-cos(arc),.31+.25*sin(arc)-.12*up).setLength(side.lower)
    wrist.lerp(target.add(scratch),blend)
    lifted.setFromAxisAngle(scratch.set(0,0,1),rock*up)
    handRotation.premultiply(lifted)
   }
   const angle=motion?.railYaw??0
   if(!riding&&allowPull&&up<.01&&Math.abs(angle)<.64&&(rail?s*rail.x>.08:s>0)){
    // An obstacle can move the rail to either side. Mirror the palm offset,
    // and let go if this wrist would require more than the full arm span.
    const aim=rail ? railQ : pullingQ
    if(rail){
     target.set(rail.x/waist,rail.y/scale,rail.z/scale)
     const tilt=Math.atan2(shoulder.z-target.z,shoulder.y-target.y)+.32
     // Keep the outside fingers clear of the downturned rail at a long reach.
     const sharing=motion?.handoff && motion.handoff.phase!=='walk'
     aim.setFromEuler(euler.set(clamp(tilt,sharing ? .44 : -.6,1),s*Math.PI/2,0,'XYZ'))
     // Follow the actual bar while it swivels. Release before twisting
     // through a transverse grip, then catch it from the closer side.
     aim.premultiply(lifted.setFromAxisAngle(scratch.set(0,1,0),angle))
    }else target.set(.414/waist,.917/scale,-.227/scale)
    target.sub(scratch.set(s*grip.position.x,grip.position.y,grip.position.z).applyQuaternion(aim))
    reachable=target.distanceTo(shoulder)<=side.armLength-.0002
    if(reachable){
     side.heldWrist.copy(target)
     side.heldRotation.copy(aim)
    }
   }
   // Each hand closes only once the target is in reach. When the suitcase
   // changes owner or side, release from the last reachable wrist pose.
   // Keep an interrupted reach on its way back above the rail.
   if(first||riding||side.grasp===0||(side.grasp===1&&reachable))side.overRail=false
   if(s>0&&motion?.handoff)side.overRail=true
   const reaching=side.overRail
   const rate=reaching?(reachable?3.6:-5.4):(reachable?5.5:-7)
   side.grasp=riding?0:first?Number(reachable):clamp(side.grasp+dt*rate)
   let hold=ease(side.grasp)
   if(s>0){
    grip.userData.gripStrength=hold
    grip.userData.grasped=reachable&&side.grasp>=1
   }
   if(hold>0){
    if(reaching){
     // Clear the corner with open fingers before lowering the palm onto the bar.
     const u=side.grasp, extend=ease((u-.27)/.34), lower=ease((u-.55)/.45)
     scratch.set(0,.157*(1-lower),0).applyQuaternion(side.heldRotation)
     scratch.x-=min(.05,.085*(1-lower))
     const y=wrist.y
     wrist.lerp(side.heldWrist,extend).addScaledVector(scratch,extend)
     wrist.x-=.046*ease(u/.18)*(1-extend)
     wrist.y=mix(y,side.heldWrist.y+scratch.y,ease(u/.38))
     handRotation.slerp(side.heldRotation,ease((u-.12)/.37))
    }else{
     wrist.lerp(side.heldWrist,hold)
     handRotation.slerp(side.heldRotation,hold)
    }
   }
   const carrying=s>0&&fw<.05&&npc?.carry
   if(s>0&&npc?.ball!==undefined){
    wrist.set(.34/waist,max(.933,(npc.ball+.153)/scale),.172/scale)
    handRotation.setFromEuler(euler.set(-Math.PI/2,-Math.PI/2,0,'XYZ'))
   }else if(carrying){
    const bob=.014*inhale+.012*cos(2*a)*travel
    if(carrying==='phone'){
     wrist.set(.125,1.27+bob,.30)
     rotation(handRotation,-2.04,-.18,.08)
    }else if(carrying==='book'){
     wrist.set(.082,1.072+bob,.237)
     rotation(handRotation,-1.52,-.91,.03)
    }else{
     wrist.set(.234,1.198+bob,.253)
     rotation(handRotation,-Math.PI/2-(npc?.paired ? .32 : 0),0,0)
    }
    hold=carrying==='umbrella'?1:carrying==='phone' ? .70 : .46
   }
   reach(chestBasis,shoulder,wrist,handRotation,pole.x,pole.y,pole.z,riding?1:hold)
   // The unloaded hand relaxes into a loose fist on a run. Leave the
   // greeting, grip, and bike poses independent of the gait.
   const flex=((student ? .14 : 0)+.106*travel+.48*run+.24*flight*(1-run))*(1-up)*(1-hold)
   const looseFist=npc && !riding && !carrying ? .75*run : 0
   const wrap=carrying==='umbrella'?1:0
   // Keep the knuckles above the bar and curl at the second joint.
   // The thumbs oppose the fingers instead of pointing into each other.
   const open=reaching?ease(side.grasp/.4)*(1-ease((side.grasp-.8)/.2)):0
   // Ease the outer fingers open to clear the curved ends when sharing the bar.
   const relax=s>0?ease(acting.loosen):0
   const knuckle=mix(.27+.03*run,female?.14:.165,relax)
   const tip=mix(.83+.17*run,female?.17:.32,relax)
   side.curl.rotation.z=-s*(riding?.30:mix(.096-.412*up+(knuckle-.096)*hold+flex+.32*looseFist+.34*wrap,-.28,open))
   side.fold.rotation.z=-s*(riding?1:mix(.067-.229*up+(tip-.067)*hold+.89*flex+.41*looseFist+.23*wrap,.01,open))
   side.thumb.rotation.y=s*(riding?-.72:mix(.061-.781*hold-.21*up+.39*flex-.63*looseFist,-.20,open))
  }
 }
 pose(0,0,false,false)
 previous=Number.NaN
 return {root,grip,pose,head,rig}
}
