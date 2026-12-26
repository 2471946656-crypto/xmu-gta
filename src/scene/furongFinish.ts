import * as T from 'three'
import { surface } from './engine'
import { length, vx, vz } from './furongRoute'

// Reuse the metre projections in the source. Mural shapes, sign colours and
// regulatory markings have separate materials and keep their original inks.
const masonry: Record<string, [string, number, number, number]> = {
  CampusPearl: ['campus-granite', 4.16, 3.57, 0.47],
  CampusCut: ['cut', 1.63, 1.63, 0.38],
  CampusRed: ['campus-brick', 1.91, 1.49, 0.44],
  CampusPiers: ['masonry', 3.5, 3.5, 0.39],
  CampusTiles: ['campus-roof', 2.16, 2.33, 0.68],
}
function bore(m: T.MeshStandardMaterial) {
  const previous = m.onBeforeCompile
  const key = m.customProgramCacheKey()
  m.customProgramCacheKey = () => key + '-furong-ribs'
  m.onBeforeCompile = (s, renderer) => {
    previous.call(m, s, renderer)
    s.vertexShader =
      'varying vec3 passage;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 pos=(modelMatrix*vec4(transformed,1.)).xyz;
      vec2 dir=vec2(${vx},${vz});
      vec2 delta=pos.xz-vec2(-191.4,962.8);
      float run=dot(dir,delta);
      passage=vec3(dot(dir.yx*vec2(1.,-1.),delta),pos.y-26.175+.0063946*run,run);
    `,
      )
    s.fragmentShader =
      'varying vec3 passage;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      // Two diffusers per section. Centre the warm pool at the fixture and
      // keep the gutters and wall foot in shade. No lights per segment.
      float span=${length / 128};
      float dx=abs(passage.x);
      float along=passage.z;
      float phase=mod(along-2.+.5*span,span)-.5*span;
      float pool=exp(-.095*phase*phase-.064*dx*dx);
      float edge=smoothstep(3.35,4.,dx);
      float runAA=clamp(fwidth(along),.005,.8);
      float xAA=clamp(fwidth(dx),.003,.35);
      bool inside=along>0. && along<${length} && dx<4.05 && passage.y<4.55;
      if(inside && passage.y<.006) {
        float joint=abs(mod(along+span*.25,span*.5)-span*.25);
        float seam=1.-smoothstep(.006,.006+runAA,joint);
        float strip=1.-smoothstep(.085,.085+xAA,abs(dx-3.85));
        float ribs=step(.5,fract(along*10.))*(1.-smoothstep(.012,.08,runAA));
        float wheels=exp(-2.1*pow(abs(dx-1.72),2.));
        diffuseColor.rgb*= (.78-.22*edge+.09*wheels)
          *(1.-.48*seam*min(1.,.018/runAA))*(1.-strip*(.42+.38*ribs));
      }
      `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
       #include <emissivemap_fragment>
       if (inside) totalEmissiveRadiance+=diffuseColor.rgb*vec3(.32,.246,.154)*pool;
      `,
        )
  }
}

export function furongFinish(root: T.Object3D) {
  const done = new Set<T.Material>()
  root.traverse((node) => {
    if (!(node instanceof T.Mesh)) return
    const m = node.material
    if (!(m instanceof T.MeshStandardMaterial) || done.has(m)) return
    done.add(m)
    const spec = masonry[m.name]
    if (!spec) return
    surface(m, ...spec, true)
    m.color.multiplyScalar(m.name === 'CampusRed' ? 1.67 : 1.94)
    if (m.name === 'CampusCut' || m.name === 'CampusPearl') bore(m)
  })
}

// BoxGeometry uses unit UVs. Project the horizontal landing in world metres
// after its grade has been applied. Vertical sides get their own planar axes.
export function landing(geometry: T.BoxGeometry) {
  const p = geometry.attributes.position,
    n = geometry.attributes.normal,
    uv = geometry.attributes.uv
  for (let i = 0; i < p.count; i++) {
    const wall = Math.abs(n.getY(i)) < 0.5
    uv.setXY(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i), wall ? p.getY(i) : p.getZ(i))
  }
  return surface(
    new T.MeshStandardMaterial({ color: 0xe5ddca, roughness: 0.86 }),
    'sidewalk',
    3.66,
    3.66,
    0.62,
  )
}
