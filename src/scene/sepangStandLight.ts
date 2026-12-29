import * as T from 'three'
import { darkness } from './engine'
import stand from './MY_TrackStand.json'

// Seats, stairs and the raised platform use the same stone as the teaching
// buildings. Keep their textures and normal maps but isolate the lamp spill.
export function standSurfaces(sports: T.Object3D) {
  const copies = new Map<T.Material, T.MeshStandardMaterial>()
  for (const part of sports.children) {
    if (!part.name.startsWith('Stand_') || part.name.endsWith('Canopy')) continue
    part.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const m = o.material as T.MeshStandardMaterial
      if (!['CampusPearl', 'CampusPale', 'CampusCut'].includes(m.name)) return
      if (!copies.has(m)) copies.set(m, m.clone())
      o.material = copies.get(m)!
    })
  }
  return copies.values()
}

export function lightStand(m: T.MeshStandardMaterial) {
  const surface = m.onBeforeCompile
  const key = m.customProgramCacheKey()
  m.customProgramCacheKey = () => key + ':stand'
  m.onBeforeCompile = (shader, renderer) => {
    surface.call(m, shader, renderer)
    shader.uniforms.standNight = darkness
    shader.vertexShader = 'varying vec2 standPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec2 p = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xz - vec2(${stand.x}, ${stand.z});
       vec2 u = normalize(vec2(1., ${stand.slope}));
       standPoint = vec2(dot(p, u), dot(p, vec2(-u.y, u.x)));`,
    )
    // One pool per eight-metre roof rib. Fade towards the front and
    // rear of the stand without adding dynamic lights or shadow passes.
    shader.fragmentShader = 'varying vec2 standPoint; uniform float standNight;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         if (standNight > 0.) {
           vec2 d = vec2(mod(standPoint.x + 4., 8.) - 4., standPoint.y + .45) / vec2(4.8, 6.);
           float pool = max(0., 1. - dot(d, d));
           totalEmissiveRadiance += standNight * vec3(.53,.35,.18) * diffuseColor.rgb * pool * pool;
         }`,
      )
  }
}
