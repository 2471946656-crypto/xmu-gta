import * as T from 'three'
import {world,cam,renderer,light,sun,loader,gate,actor} from '../../src/scene/engine'
import * as transport from '../../src/scene/transport'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'

const rolling = {distance:0,steer:0,crank:0,brake:false,night:false,signal:0,mounted:false}
const options = new URL(location.href).searchParams
const actors:{g:T.Group,update:(s:transport.VehicleState)=>void}[]=[]
const control=new OrbitControls(cam,renderer.domElement)
const ground=new T.Mesh(new T.PlaneGeometry(300,300),new T.MeshStandardMaterial({color:0x85817e,roughness:.83}))
ground.rotation.x=-Math.PI/2;ground.position.y=-.002;ground.receiveShadow=true;world.add(ground)
Object.assign(sun.shadow.camera,{left:-6,right:6,bottom:-6,top:6})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.normalBias=.003
sun.shadow.bias=-.000005
const views:Record<string,number[]>={
  cycle:[1.48,1.58,-1.46,0,.60,0,47],
  chain:[1.83,.572,-.05,0,.55,.024,46],
  basket:[-.955,1.157,1.213,0,.752,.36,45],
  saddle:[.594,.76,-.916,0,.62,-.365,46],
  badge:[.449,.38,-.295,.08,.37,-.282,36],
  commuter:[1.851,1.49,1.71,0,.625,.004,44],
  axle:[2.25,.732,-.16,0,.61,-.013,42],
  dash:[0,1.53,-.252,0,.972,.378,61],
  traffic:[-1.582,1.366,-1.98,0,.58,-.134,46],
  mini:[1.407,1.278,1.329,0,.545,0,47],
  utility:[-1.70,.89,-.221,0,.505,0,44],
  miniRear:[.867,.941,-1.423,0,.497,-.101,47],
  parking:[-2.527,1.56,-2.176,.52,.693,.026,56],
  row:[-1.447,1.346,-1.633,-.237,.61,-.101,56],
  plates:[.192,.678,-1.415,0,.526,-.787,48],
  ride:[0,1.55,-.315,0,1.06,.681,68],
}
function view(name:string){
  const [x,y,z,tx,ty,tz,fov]=views[name]||views.cycle
  cam.position.set(x,y,z);control.target.set(tx,ty,tz)
  cam.fov=fov;cam.updateProjectionMatrix();control.update()
}
const u=window as any
const keys=new Set<string>()
addEventListener('keydown',e=>{
  keys.add(e.key)
  if(e.key==='n')rolling.night=!rolling.night
  if(e.key==='t')rolling.signal=(rolling.signal+2)%4-1
  if(e.key===' ')rolling.mounted=!rolling.mounted
})
addEventListener('keyup',e=>keys.delete(e.key))
function render() {
  actors.forEach(r=>r.update(rolling))
  control.update()
  light(rolling.night?2:0,performance.now()/1000)
  renderer.render(world,cam)
}
u.shot=(name:string,state:Partial<typeof rolling>={})=>{
  Object.assign(rolling,state)
  view(name)
  render()
  const stats=renderer.info.render
  return {calls:stats.calls,triangles:stats.triangles}
}
await Promise.all([transport.loadTransport(),gate,actor()])
const bike=transport.cycle()
const checks=()=>{
  const point=(n:T.Object3D)=>n.getWorldPosition(new T.Vector3()).toArray().map(v=>+v.toFixed(4))
  const sorted=(nodes:T.Object3D[])=>nodes.map(n=>point(n))
  const results=[]
  for(const a of [0,.5,1.2,2.1,4.8]){
    bike.update({...rolling,distance:a*2,crank:a,steer:a*.12})
    const level=bike.pedals[0].getWorldQuaternion(new T.Quaternion())
    if(Math.abs(level.x)>1e-5)throw Error('Pedal platform is not level')
    const front=bike.g.getObjectByName('CycleWheelF')!
    const [x,y,z]=point(front)
    if(Math.abs(y-.338)>.001)throw Error('Steering disturbed wheel contact')
    results.push({crank:a,grips:sorted(bike.grips),pedals:sorted(bike.pedals),seat:point(bike.seat),rack:point(bike.rack),front:[x,y,z]})
  }
  return results
}
u.checks=checks()
const choice=options.get('model')??'cycle'
if(choice==='parking'){
  world.add(transport.parkScooters(Array.from({length:12},(_,i)=>({x:(i-2)*1.01,y:.001,z:.12*Math.cos(i*.57),yaw:.08+.15*Math.cos(i*1.76)}))))
}else if(['mini','commuter','case'].includes(choice)){
  const moped=transport.scooter(choice==='mini'?4:choice==='case'?0:3)
  actors.push(moped)
  rolling.mounted=true
}else actors.push(bike)
actors.forEach(r=>world.add(r.g))
view(options.get('view')??choice)
let time=performance.now()
function frame() {
  const dt=Math.min(.08,(performance.now()-time)/1000)
  time=performance.now()
  if(keys.has('w')){rolling.distance+=dt*3;rolling.crank+=dt*5;rolling.mounted=true}
  if(keys.has('s')){rolling.distance-=dt;rolling.crank-=dt*2;rolling.mounted=true}
  if(keys.has('a')||keys.has('d'))rolling.steer=T.MathUtils.clamp(rolling.steer+(keys.has('a')?1:-1)*dt,-.55,.55)
  if(keys.has('r'))rolling.steer=0
  if(keys.has('b'))rolling.brake=true
  render()
  requestAnimationFrame(frame)
}
frame()
u.ready=true
