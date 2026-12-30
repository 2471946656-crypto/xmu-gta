import * as T from 'three'
import { floor, palms } from './sepangSite'
import { shoreGarden } from './sepangWaterfront'

// Use the loaded roof, wall, stage and window triangles for the reflected
// skyline. Fine mouldings and rails smaller than a ripple do not need their
// own draw calls, materials, shadow maps or fragment lighting.
const colours: Record<string, [number, number]> = {
  CampusPale: [0xece1cc, 0], CampusPearl: [0xd8c8b3, 0], CampusRed: [0xb3644f, 0],
  CampusPiers: [0xa89273, 0], CampusCut: [0xc2b5a5, 0], CampusTiles: [0xc75234, 0],
  CampusGlass: [0x384961, 1], CampusLamp: [0xffdf9a, 2],
  FurongBoards: [0x754635, 0], FurongLining: [0xf8e9cf, 3], FurongGlass: [0x334657, 0],
  FurongSteel: [0xbf2529, 3], FurongRail: [0xbb372b, 3], FurongTrim: [0xfdebdc, 0],
}

// The reflection is only a few pixels wide for a palm. Use the trunk
// height and frond lengths from xmu_kit.py, without re-drawing alpha cards.
function reflectedTrees(level: number, points: number[], shades: number[]) {
  function tree(x: number, z: number, scale: number, palm: boolean) {
    const y = 2*level-floor(x, z)
    const crown = palm ? 8.3 : 4.85
    const colour = palm ? [12, 39, 12] : [15, 45, 11]
    for (let i = 0; i < 4; i++) {
      const a = i*Math.PI/2, b = a+Math.PI/2
      for (const [angle, h] of [[a, 0], [b, 0], [a, crown], [b, 0], [b, crown], [a, crown]]) {
        const r = (h ? .15 : .25)*scale
        points.push(x+r*Math.cos(angle), y-h*scale, z+r*Math.sin(angle))
        shades.push(43, 32, 21, 0)
      }
    }
    for (let i = 0; i < 9; i++) {
      const a = i*2.4+x+z, dx = Math.cos(a)*scale, dz = Math.sin(a)*scale
      const tip = palm ? (i-4)*.4 : 1.8
      const reach = palm ? .53 : 2.05
      const high = palm ? 1 : 2.1
      const low = palm ? 0 : -1.6
      for (const [u, v, h] of [[0, 0, high], [1.86, reach, low], [3, 0, tip],
                                 [0, 0, high], [3, 0, tip], [1.86, -reach, low]]) {
        points.push(x+dx*u-dz*v, y-(crown+h)*scale, z+dz*u+dx*v)
        shades.push(colour[0], colour[1], colour[2], 0)
      }
    }
  }
  for (const [x, z] of palms)
    if (x >= 240 && x <= 476 && z < 240) tree(x, z, 1, true)
  for (const { name, x, z, scale } of shoreGarden)
    if (name === 'Tree_Camphor') tree(x, z, scale, false)
}

function reflectedMesh(roots: T.Object3D[], level: number) {
  const points: number[] = [], shades: number[] = []
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
  const ab = new T.Vector3(), ac = new T.Vector3()
  const colour = new T.Color()
  for (const root of roots) {
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const name = o.material.name
      const shade = colours[name]
      if (!shade) return
      const g = o.geometry as T.BufferGeometry
      const pos = g.attributes.position, index = g.index
      if (!g.boundingBox) g.computeBoundingBox()
      const { min, max } = g.boundingBox!.clone().applyMatrix4(o.matrixWorld)
      if (max.y < level || max.x < 160 || min.x > 571 || max.z < -187 || min.z > 295) return
      // Thresholds are twice the world area in square metres.
      const threshold = shade[1] === 2 ? .28 : name.startsWith('Furong') ? .16 : 4.5
      // Match the bay identifier used by dressBay in the forward pass.
      const tag = shade[1] === 1 ? 32 + Math.floor(o.matrixWorld.elements[13] * 2) : shade[1]
      colour.setHex(shade[0])
      const count = index ? index.count : pos.count
      for (let i = 0; i < count; i += 3) {
        a.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(o.matrixWorld)
        b.fromBufferAttribute(pos, index ? index.getX(i+1) : i+1).applyMatrix4(o.matrixWorld)
        c.fromBufferAttribute(pos, index ? index.getX(i+2) : i+2).applyMatrix4(o.matrixWorld)
        ab.subVectors(b, a).cross(ac.subVectors(c, a))
        if (ab.lengthSq() < threshold * threshold || Math.max(a.y, b.y, c.y) <= level) continue
        // Glass boxes have two large parallel faces. Discard a face
        // only when its entire front half-space lies beyond the lake.
        if (shade[1] === 1) {
          const x = ab.x > 0 ? 457 : 263, z = ab.z > 0 ? 217 : -96
          if (ab.x*(x-a.x)+ab.y*(level-a.y)+ab.z*(z-a.z) <= 0) continue
        }
        const brightness = .78 + .21 * ab.normalize().y
        const red = Math.round(255 * colour.r * brightness)
        const green = Math.round(255 * colour.g * brightness)
        const blue = Math.round(255 * colour.b * brightness)
        points.push(a.x, 2*level-a.y, a.z, b.x, 2*level-b.y, b.z, c.x, 2*level-c.y, c.z)
        for (let v = 0; v < 3; v++) shades.push(red, green, blue, tag)
      }
    })
  }
  reflectedTrees(level, points, shades)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('shade', new T.Uint8BufferAttribute(shades, 4))
  g.computeBoundingSphere()
  return g
}

export function lakeReflection(level: number, night: { value: number }, rain: { value: number }) {
  const target = new T.WebGLRenderTarget(640, 360, { depthBuffer: true, stencilBuffer: false })
  const mirror = new T.Scene()
  const bounds = new T.Box3(new T.Vector3(263, level, -96), new T.Vector3(457, level, 217))
  const frustum = new T.Frustum()
  const view = new T.Matrix4(), last = new T.Matrix4()
  const clear = new T.Color()
  const strength = { value: 0 }
  let weather = -1
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { night, rain, level: { value: level } },
    vertexShader: `
      attribute vec4 shade;
      varying vec4 tint;
      varying vec3 site;
      uniform float level;
      void main() {
        tint=vec4(shade.rgb/255.,shade.a);
        site=vec3(position.x,2.*level-position.y,position.z);
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec4 tint;
      varying vec3 site;
      uniform float night,rain,level;
      void main() {
        if(site.y<level) discard;
        vec3 colour=tint.rgb*(1.-.33*rain);
        if(night>.5){
          colour*=.065;
          if(tint.a>5.){
            vec2 room=vec2(floor(site.z*.5),floor(tint.a+.5)-32.);
            float lit=step(.44,fract(sin(dot(room,vec2(14.37,3.1)))*153.04));
            colour+=vec3(.32,.168,.064)*lit;
          }else if(tint.a>2.5) colour=tint.rgb*vec3(.65,.34,.16);
          else if(tint.a>1.5) colour=vec3(1.22,.74,.27);
        }
        gl_FragColor=vec4(sqrt(max(colour,vec3(0.))*.4),1.);
      }`,
  })
  return {
    texture: target.texture, strength,
    prepare(roots: T.Object3D[]) {
      mirror.add(new T.Mesh(reflectedMesh(roots, level), material))
    },
    update(camera: T.PerspectiveCamera, renderer: T.WebGLRenderer) {
      // Fade into the sky tint as the lake falls below the horizon.
      // At this grazing angle the whole strip fits in < 12 target rows.
      const rise = camera.position.y - level
      const slope = rise / Math.max(.01, bounds.distanceToPoint(camera.position))
      strength.value = T.MathUtils.smoothstep(slope, .032, .068)
      if (!strength.value) return
      camera.updateMatrixWorld()
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      const mode = night.value * 2 + rain.value
      if (last.equals(view) && mode === weather) return
      frustum.setFromProjectionMatrix(view)
      if (!frustum.intersectsBox(bounds)) return
      const previous = renderer.getRenderTarget()
      renderer.getClearColor(clear)
      const alpha = renderer.getClearAlpha()
      try {
        renderer.setRenderTarget(target)
        renderer.setClearColor(0, 0)
        renderer.render(mirror, camera)
        last.copy(view)
        weather = mode
      } finally {
        renderer.setRenderTarget(previous)
        renderer.setClearColor(clear, alpha)
      }
    },
  }
}
