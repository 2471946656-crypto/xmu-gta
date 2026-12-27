import * as T from 'three'
import { sheet, surface } from './engine'

export function promenade() {
  const m = new T.MeshStandardMaterial({ roughness: 0.94 })
  const grass = sheet('grass'),
    paving = sheet('setts'),
    road = sheet('tarmac')
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { turf: { value: grass }, stone: { value: paving }, tar: { value: road } })
    s.vertexShader =
      'attribute vec2 edges; varying vec4 grounds;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ngrounds=vec4(position.xz,edges);',
      )
    s.fragmentShader =
      'varying vec4 grounds; uniform sampler2D turf,stone,tar;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 p=grounds.xy;
      float verge=grounds.z, pathEdge=grounds.w;
      vec2 aa=clamp(fwidth(grounds.zw),vec2(.018),vec2(.45));
      vec3 lawn=texture2D(turf,p/5.4).rgb * vec3(.43,.96,.34);
      float grainBed=texture2D(turf,(p.yx+1.7)/32.).g;
      lawn*=.77+grainBed*.9;
      vec3 apron=texture2D(stone,p/vec2(5.,3.6)).rgb*vec3(1.76,1.64,1.49);
      float along=min(-pathEdge,abs(verge-.88));
      float band=1.-smoothstep(.05,.05+max(aa.x,aa.y),abs(along-.36));
      apron*=1.-.46*band;
      vec3 asphalt=texture2D(tar,p/5.95).rgb*.68;
      float shoulder=1.-smoothstep(.64-aa.x,.64+aa.x,verge);
      float walk=max(shoulder,1.-smoothstep(-aa.y,aa.y,pathEdge));
      float kerb=(1.-smoothstep(.12-aa.x,.12+aa.x,verge));
      vec3 land=mix(lawn,apron,walk);
      land=mix(land,apron*1.28,kerb);
      diffuseColor.rgb=mix(land,asphalt,1.-smoothstep(-aa.x,aa.x,verge));
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.97,roughnessFactor,max(walk,kerb));
      `,
        )
  }
  return m
}

const finishes: Record<string, [string, number, number, number]> = {
  CampusPearl: ['campus-granite', 4.16, 3.57, 0.48],
  CampusRed: ['campus-brick', 1.91, 1.49, 0.46],
  CampusTiles: ['campus-roof', 2.16, 2.33, 0.73],
  CampusCut: ['cut', 1.63, 1.63, 0.28],
  CampusPale: ['cut', 2.86, 2.86, 0.14],
  CampusPiers: ['masonry', 3.5, 3.5, 0.32],
}
export function dressBay(m: T.MeshStandardMaterial) {
  const spec = finishes[m.name]
  if (spec) {
    surface(m, ...spec, true)
    m.color.multiplyScalar(m.name === 'CampusRed' ? 1.72 : 1.92)
  }
  if (m.name !== 'CampusGlass') return
  // The glass panels in sepang.py are boxes with metre UVs. Compute
  // blind height from the actual bay, floor and orientation. The view
  // vector shifts the interior independently of the fixed aluminium bars.
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 sepangEye; varying vec2 room; varying float bay;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec4 wp=modelMatrix*instanceMatrix*vec4(transformed,1.);
      sepangEye=wp.xyz-cameraPosition;
      room=vec2(wp.z,1.-uv.y);
      bay=instanceMatrix[3].y;
      `,
      )
    s.fragmentShader =
      'varying vec3 sepangEye; varying vec2 room; varying float bay;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 ray=normalize(sepangEye);
      float blindY=room.y-ray.y*.38;
      float id=floor(room.x/2.0);
      float seed=fract(sin(dot(vec2(id,floor(bay*2.)),vec2(14.37,3.1)))*153.04);
      float openness=smoothstep(1.3,1.38,blindY+1.34*seed-.75);
      float shade=smoothstep(1.55,1.63,blindY+seed*.79);
      float slat=1.-smoothstep(.02,.14,fwidth(blindY));
      float tint=.48+.55*seed+.17*openness;
      diffuseColor.rgb=mix(diffuseColor.rgb*tint,vec3(.24,.29,.31)*
         (.68+.15*slat*sin(blindY*68.)),shade*.77);
      `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        totalEmissiveRadiance*=mix(.035,1.1,smoothstep(.41,.46,seed))*(1.-.54*shade);
      `,
        )
  }
}
