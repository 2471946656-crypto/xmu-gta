import * as T from 'three'
import { darkness, wetness } from './engine'
import { sepangSurface } from './sepangFinish'
import { faceStage, shoreGarden } from './sepangWaterfront'
import { bridge, ramp } from './MY_Furong.json'

// Timber across the bridge, parallel to the chord on the performance apron.
// Keep the board joints below a pixel at distance and darken them in rain.
const boards = `
  vec2 plank = onBridge ? stagePoint.zx : stagePoint.xz;
  float band=floor(plank.y/.177);
  vec2 uv=plank/vec2(3.4,.177);
  uv.x+=fract(band*.431);
  vec2 w=max(fwidth(uv),vec2(.0001));
  vec2 seam=abs(fract(uv+.5)-.5);
  vec2 line=1.-smoothstep(vec2(.001,.009)-.5*w,vec2(.001,.009)+.5*w,seam);
  line*=1.-smoothstep(.08,.55,w);
  float variation=fract(sin(dot(floor(uv),vec2(4.7,12.81)))*176.18);
  float fibre=sin(uv.y*34.+sin(uv.x*11.)+variation*15.);
  diffuseColor.rgb*=.84+.34*variation+.064*fibre*(1.-smoothstep(.01,.13,w.y));
  diffuseColor.rgb*=1.-.57*max(line.x,line.y);
  diffuseColor.rgb*=1.-.23*stageRain;
  roughnessFactor=mix(.64,.31,stageRain);
`

// The old audience platform is a circular granite plinth. Saw cuts,
// radial joints and the two existing 5 m lanterns share the same centre.
const paving = `
  vec2 court=stagePoint.xz-vec2(417.,-99.);
  float radius=length(court);
  float aa=clamp(fwidth(radius),.001,.17);
  vec2 uv=court/vec2(1.18,.81);
  uv.x+=.5*mod(floor(uv.y),2.);
  vec2 seams=abs(fract(uv+.5)-.5);
  vec2 edgeWidth=max(fwidth(court)/vec2(1.18,.81),vec2(.001));
  vec2 grout=(1.-smoothstep(vec2(.007)-.5*edgeWidth,vec2(.007)+.5*edgeWidth,seams));
  float ring=1.-smoothstep(.13-aa,.13+aa,abs(abs(radius-7.79)-.32));
  float joint=abs(fract(atan(court.y,court.x)*7.6394+.5)-.5);
  float cut=1.-smoothstep(.006-aa,.006+aa,joint);
  float variation=fract(sin(dot(floor(uv),vec2(14.3,4.3)))*928.41);
  vec3 tone=mix(vec3(.70,.78,.81)*(.86+.19*variation),vec3(.36,.31,.25),ring);
  float gap=mix(max(grout.x,grout.y),cut,smoothstep(7.22,7.38,radius));
  diffuseColor.rgb*=tone*(1.-.38*gap*(1.-smoothstep(.04,.13,aa)));
  diffuseColor.rgb*=1.-.22*stageRain;
  roughnessFactor=mix(.81,.35,stageRain);
`

const finish: Record<string, string> = {
  FurongApron: `
    vec2 beam=vec2(abs(court.x)-6.,court.y-4.);
    float lamp=exp(-.066*dot(beam,beam));
    float stageWash=exp(-.04*court.x*court.x-.09*(court.y-8.)*(court.y-8.));
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.48,.85,.39)*(.103+1.25*lamp+.65*stageWash);
  `,
  FurongSteps: `
    float side=abs(abs(delta.x)-1.47);
    float edgeGlow=exp(-3.2*side*side);
    totalEmissiveRadiance+=vec3(1.18,.62,.25)*diffuseColor.rgb*(.18+.46*edgeGlow);
  `,
  FurongBoards: `
    if (onBridge) {
      float pool=exp(-.56*lampDist*lampDist-.52*edge*edge);
      totalEmissiveRadiance+=vec3(1.,.49,.16)*(.28+1.88*pool)*diffuseColor.rgb;
    } else {
      float apron=exp(-.016*delta.x*delta.x-.043*(delta.y+1.)*(delta.y+1.));
      totalEmissiveRadiance+=vec3(1.,.63,.34)*(.29+1.52*apron)*diffuseColor.rgb;
    }
  `,
  FurongRail: `
    float atLamp=stagePoint.y-2.16-2.59*(1.-pow(abs(stagePoint.x-423.)/31.,2.));
    float light=exp(-1.6*lampDist*lampDist-2.7*atLamp*atLamp);
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.51)*(.38+1.24*light);`,
  FurongSteel: `
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.73,.37)*(.64+.96*exp(-.32*stagePoint.y));`,
  FurongLining: `
    float drop=abs(stagePoint.y-9.7);
    float bow=1.-smoothstep(.02,.65,abs(fract(.21*delta.x+.5)-.5));
    totalEmissiveRadiance+=vec3(.93,.54,.24)*(.39+.61*bow*exp(-.31*drop));
  `,
  FurongTrim: `
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(.38,.22,.1);`,
  CampusPale: `
    float u=abs(delta.x);
    float foot=abs(min(abs(u-4.),abs(u-8.)));
    float h=max(0.,stagePoint.y-1.54);
    float wash=exp(-foot*foot/(.18+.18*h*h)-.46*h);
    float atDoor=length(vec2(u-11.055,(h-2.46)*.74));
    float rim=exp(-.55*lampDist*lampDist);
    float power=.11+1.98*wash+.67*exp(-1.55*atDoor)+.14*rim;
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.27,.72,.29)*power;
  `,
}

// Separate this material before instance batching. Other campus plinths
// still share their original CampusCut material.
export function musicApron(halls: T.Object3D) {
  const island = faceStage(halls)
  island.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material.name !== 'CampusCut') return
    const stone = o.material.clone() as T.MeshStandardMaterial
    stone.name = 'FurongApron'
    sepangSurface(stone, 'cut', 1.68, 1.68, .26)
    stone.color.multiplyScalar(1.78)
    o.material = stone
  })
  return island
}

// The new asset has its own material instances. Keep the original stone
// normal/roughness decoder and the shared weather uniforms intact.
export function finishFurong(root: T.Object3D) {
  const seen = new Set<T.Material>()
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return
    const m = o.material
    const wash = finish[m.name]
    if (!wash || seen.has(m)) return
    seen.add(m)
    if (m.name === 'FurongSteps') {
      sepangSurface(m, 'cut', 1.48, 1.48, .28)
      m.color.multiplyScalar(1.76)
    }
    const original = m.onBeforeCompile
    const key = m.customProgramCacheKey()
    m.customProgramCacheKey = () => key + ':furong:' + m.name
    m.onBeforeCompile = (s, renderer) => {
      original.call(m, s, renderer)
      s.uniforms.stageNight = darkness
      s.uniforms.stageRain = wetness
      s.vertexShader = 'varying vec3 stagePoint;\n' + s.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        vec4 deckPoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          deckPoint=instanceMatrix*deckPoint;
        #endif
        stagePoint=(modelMatrix*deckPoint).xyz;
      `)
      s.fragmentShader = 'varying vec3 stagePoint; uniform float stageNight,stageRain;\n' +
        s.fragmentShader.replace('#include <lights_physical_fragment>', `
          vec2 delta=stagePoint.xz-vec2(${ramp.x}.,-81.);
          bool onBridge=stagePoint.z>0.;
          float edge=abs(abs(stagePoint.z-${bridge.z}.)-${bridge.rail});
          float lampDist=abs(fract((stagePoint.x-392.)/6.2+.5)-.5)*6.2;
          ${m.name === 'FurongBoards' ? boards : m.name === 'FurongApron' ? paving : ''}
          if(stageNight>.5){
            ${wash}
          }
          #include <lights_physical_fragment>
        `)
    }
  })
}

// The shore path follows the signed distance attribute of the original
// two-metre terrain. One byte per square metre stores the bollard pools.
export function lightShore(lawn: T.MeshStandardMaterial) {
  const w = 256, h = 416
  const data = new Uint8Array(w*h)
  for (const { name, x, z } of shoreGarden) {
    if (name !== 'Lamp_Lawn') continue
    const cx = x-240.5, cy = z+159.5
    for (let i = Math.ceil(cx-5); i <= cx+5; i++)
      for (let j = Math.ceil(cy-5); j <= cy+5; j++) {
        const strength = Math.max(0, 1-((cx-i)**2 + (cy-j)**2)/25)
        data[j*w+i] = Math.max(data[j*w+i], Math.round(255*strength**3))
      }
  }
  const pools = new T.DataTexture(data, w, h, T.RedFormat)
  pools.magFilter = pools.minFilter = T.LinearFilter
  pools.needsUpdate = true
  const original = lawn.onBeforeCompile
  const key = lawn.customProgramCacheKey()
  lawn.customProgramCacheKey = () => key + ':shore'
  lawn.onBeforeCompile = (s, renderer) => {
    original.call(lawn, s, renderer)
    s.uniforms.shoreLamp = { value: pools }
    s.uniforms.shoreNight = darkness
    s.fragmentShader = 'uniform sampler2D shoreLamp; uniform float shoreNight;\n' +
      s.fragmentShader.replace('#include <roughnessmap_fragment>', `
        float bankAA=clamp(fwidth(shore),.009,.33);
        if (p.x>=240. && p.x<=496. && p.y>=-160. && p.y<=256.) {
          // Curve between the three planted beds at the original lake stop.
          float beds=1.-smoothstep(282.,289.,p.x);
          float south=1.-smoothstep(1.2,8.5,abs(p.y-90.));
          float north=1.-smoothstep(9.7,16.,abs(p.y-117.));
          float border=abs(shore-3.08+beds*(1.54*south-1.65*north));
          float path=1.-smoothstep(1.12-bankAA,1.12+bankAA,border);
          float kerbLine=1.-smoothstep(.092-bankAA,.092+bankAA,abs(border-.98));
          vec3 brick=setts*mix(vec3(1.69,.84,.55),vec3(2.08,1.97,1.68),kerbLine);
          float platform=length(p-vec2(417.,-99.));
          float court=1.-smoothstep(13.5,13.82,platform);
          float access=(1.-smoothstep(1.55,1.66,abs(p.x-417.)))*walk;
          access*=smoothstep(-150.,-149.8,p.y)*(1.-smoothstep(-117.,-116.,p.y));
          brick=mix(brick,setts*vec3(1.6,1.47,1.23),court);
          float landing=1.-smoothstep(.0,.18,max(abs(p.x-423.)-33.,abs(p.y-28.)-2.19));
          float pathMask=max(path,max(landing,court)*smoothstep(.3,1.45,shore));
          diffuseColor.rgb=mix(diffuseColor.rgb,brick*(1.-.2*rain),max(access,pathMask*(1.-walk)));
          if (shoreNight>.5) {
            float strength=texture2D(shoreLamp,(p-vec2(240.,-160.))/vec2(256.,416.)).r;
            float stageSpill=exp(-.020*pow(abs(platform-10.),2.))*court;
            stageSpill+=exp(-.18*dot(p-vec2(417.,-117.),p-vec2(417.,-117.)));
            totalEmissiveRadiance+=vec3(1.48,.826,.355)*diffuseColor.rgb*(strength+.042*(pathMask+access)+.18*stageSpill);
          }
        }
        #include <roughnessmap_fragment>
      `)
  }
}

// Small folded leaves at the water line. Empty stretches keep the
// abutments, apron and front of the auditorium clear.
export function bankRushes(water: typeof import('./malaysiaTerrain').malaysiaLand.waters[number]) {
  const positions: number[] = [], colours: number[] = [], indices: number[] = []
  for (let i = 0; i < 21; i++) {
    const a = i*2.4, w = .033+.017*Math.cos(5*i), h = .42+.34*(i%5)/5
    const u = Math.cos(a), v = Math.sin(a), reach = .48+.18*Math.sin(i*1.7)
    const base = positions.length/3
    for (const [f, s] of [[0, -1], [0, 1], [.68, 1], [.68, -1], [1, 0]]) {
      const r = (.57+.43*f*f)*reach
      positions.push(u*r-s*v*w, h*f-.09, v*r+s*u*w)
      colours.push(.038+.135*f, .107+.235*f, .014+.017*f)
    }
    for (const k of [0, 1, 2, 2, 3, 0, 3, 2, 4]) indices.push(base+k)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .86 })
  const plants = new T.InstancedMesh(g, material, 2*Math.ceil(water.points.length/2))
  const matrix = new T.Matrix4()
  let count = 0
  for (let i = 0; i < water.points.length; i+=2) {
    const [a, b] = water.points[i], [c, d] = water.points[(i+1)%water.points.length]
    if (Math.abs(a-ramp.x)<23 && b< -66 || Math.abs(b-bridge.z)<5) continue
    const length = Math.hypot(c-a, d-b)
    if (length < 2) continue
    for (const f of [.34, .54]) {
      const x = a+(c-a)*f-(d-b)*.2/length, z = b+(d-b)*f+(c-a)*.2/length
      const size = 1.05+.51*Math.sin(1.1*x)
      matrix.makeRotationY(x+z).scale(new T.Vector3(size, size, size))
      plants.setMatrixAt(count++, matrix.setPosition(x, water.level, z))
    }
  }
  plants.count = count
  plants.receiveShadow = plants.castShadow = true
  plants.name = 'Furong rushes'
  return plants
}
