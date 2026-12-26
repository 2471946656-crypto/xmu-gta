import { Vector2, type MeshStandardMaterial } from 'three'

// Single arm in xmu_kit.py. This installation points along +X.
export const lampPosts = [-30, -42, -59, -66].map((z) => ({
  name: 'Kit_Lamp_Single', x: -8.15, z, heading: 0,
}))
const heads = lampPosts.map(({ x, z }) => new Vector2(x + 1.55, z))
export const streetUsers = { value: 0 }

// Evaluate the light on the same triangles as the slabs and kerbs. No
// floating alpha planes above the crossing or lights projected onto actors.
export function receiveLampLight(m: MeshStandardMaterial, night: { value: number }, furniture = false) {
  const compile = m.onBeforeCompile
  const key = m.customProgramCacheKey()
  m.customProgramCacheKey = () => key + '-lamp-v2-' + heads.length + (furniture ? '-kit' : '')
  m.onBeforeCompile = (s, renderer) => {
    compile.call(m, s, renderer)
    s.uniforms.lampHeads = { value: heads }
    s.uniforms.lampNight = night
    s.uniforms.streetUsers = streetUsers
    s.vertexShader = 'varying vec2 pavingXZ;\n' + s.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
       #ifdef USE_INSTANCING
         pavingXZ = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xz;
       #else
         pavingXZ = (modelMatrix * vec4(transformed,1.)).xz;
       #endif`,
    )
    s.fragmentShader = `
      varying vec2 pavingXZ;
      uniform vec2 lampHeads[${heads.length}];
      uniform float lampNight, streetUsers;
    ` + s.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      if (lampNight > 0.0 && streetUsers > 0.0) {
        float illumination = 0.0;
        for (int i = 0; i < ${heads.length}; ++i) {
          vec2 offset = pavingXZ - lampHeads[i];
          vec2 delta = offset / vec2(6.2, 7.6);
          float r2 = dot(delta, delta);
          // Broad spill from the diffuser, with a narrower amber core.
          float cone = max(0., 1. - r2);
          float lux = cone * cone * (.82 + .68 * exp(-7.5 * r2));
          ${furniture ? '' : `
          // The 1.55 m arm puts the shaft between the lamp and sidewalk.
          // The penumbra widens beyond the foot of each column.
          float reach = -offset.x - 1.55;
          float shaft = smoothstep(-.12, .08, reach) *
            (1. - smoothstep(.05, .17 + max(0.,reach) * .19, abs(offset.y)));
          lux *= 1. - .76 * shaft;`}
          illumination += lux;
        }
        totalEmissiveRadiance += lampNight * illumination * vec3(.56,.39,.225)
          * ${furniture ? '(diffuseColor.rgb + vec3(.012)) * .74' : 'diffuseColor.rgb'};
      }
    `)
  }
  return m
}
