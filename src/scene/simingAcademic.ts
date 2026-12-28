import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

export async function loadSimingAcademic() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  return (await loader.loadAsync('/sm/AcademicNorth.glb')).scene
}

function academicPlaques() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 2048
  const c = canvas.getContext('2d')!
  c.font = 'bold 74px "PingFang SC","Noto Sans CJK SC",sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  // 16 rows indexed 0..15 from bottom of UV space (flipY = false).
  const names = [
    '厦 门 大 学 图 书 馆', // 0
    '经 济 学 院', // 1
    '化 学 化 工 学 院', // 2
    '南强二 · 庄汉水楼', // 3
    '南 强 一', // 4
    '厦 大 访 客 中 心', // 5
    '钟 铭 选 楼', // 6
    '克 立 楼', // 7
    '国 光 第 一', // 8
    '国 光 第 二', // 9
    '国 光 三', // 10
    '建 文 楼', // 11
    '同 安 二', // 12
    '卢 嘉 锡 楼', // 13
    '北 院 教 学 楼', // 14
    '国 光 公 寓', // 15
  ]
  const historic = new Set([6, 8, 9, 10, 12])
  names.forEach((text, row) => {
    const y = (15 - row) * 128
    c.fillStyle = historic.has(row) ? '#732f20' : '#4a3327'
    c.fillRect(0, y, 1024, 128)
    c.strokeStyle = '#d3a764'
    c.lineWidth = 6
    c.strokeRect(10, y + 10, 1004, 108)
    c.fillStyle = '#ffe1a9'
    c.fillText(text, 512, y + 64)
  })
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.flipY = false
  return map
}

function worldStoneDetail(m: T.MeshStandardMaterial) {
  if (m.name === 'CampusTiles' || m.name === 'SimingCeladon') {
    m.customProgramCacheKey = () => 'Academic-Tile'
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec3 acWorld, acNorm;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
            #include <begin_vertex>
            vec4 acV = vec4(transformed, 1.);
            mat3 acM = mat3(modelMatrix);
            #ifdef USE_INSTANCING
              acV = instanceMatrix * acV;
              acM *= mat3(instanceMatrix);
            #endif
            acWorld = (modelMatrix * acV).xyz;
            acNorm = normalize(acM * normal);
          `,
        )
      s.fragmentShader =
        'varying vec3 acWorld, acNorm;\n' +
        s.fragmentShader.replace(
          '#include <alphamap_fragment>',
          `
            #include <alphamap_fragment>
            float acHoriz = abs(acNorm.x) > abs(acNorm.z) ? acWorld.z : acWorld.x;
            float acSlope = abs(acNorm.x) > abs(acNorm.z) ? acWorld.x : acWorld.z;
            float crest = .5 + .5 * cos(acHoriz * 19.5);
            float row = .5 + .5 * sin((acWorld.y + acSlope * .45) * 14.0);
            float far = smoothstep(.07, .32, length(fwidth(acWorld.xz)));
            if (acNorm.y > 0.25) diffuseColor.rgb *= mix(.76 + .18 * crest + .08 * row, .90, far);
          `,
        )
    }
  } else if (m.name === 'CampusPearl' || m.name === 'CampusPale') {
    m.customProgramCacheKey = () => 'Academic-Stone'
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec3 acWorld, acNorm;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
            #include <begin_vertex>
            vec4 acV = vec4(transformed, 1.);
            mat3 acM = mat3(modelMatrix);
            #ifdef USE_INSTANCING
              acV = instanceMatrix * acV;
              acM *= mat3(instanceMatrix);
            #endif
            acWorld = (modelMatrix * acV).xyz;
            acNorm = normalize(acM * normal);
          `,
        )
      s.fragmentShader =
        'varying vec3 acWorld, acNorm;\n' +
        s.fragmentShader.replace(
          '#include <alphamap_fragment>',
          `
            #include <alphamap_fragment>
            float acU = abs(acNorm.x) > abs(acNorm.z) ? acWorld.z : acWorld.x;
            vec2 joint = vec2(acU * 0.95, acWorld.y * 1.9);
            joint.x += .5 * mod(floor(joint.y), 2.);
            vec2 cut = abs(fract(joint) - .5);
            float aa = max(.01, length(fwidth(joint)) * .5);
            float line = 1. - smoothstep(.006 - aa, .016 + aa, min(cut.x, cut.y));
            diffuseColor.rgb *= 1. - .18 * line * (1. - smoothstep(.08, .28, aa));
          `,
        )
    }
  }
}

export function mountSimingAcademic(root: T.Group, skies: T.Texture[]) {
  const sky = { value: skies[0] }
  const night = { value: 0 }
  const rain = { value: 0 }
  const seen = new Set<T.MeshStandardMaterial>()
  const groups = new Map<T.BufferGeometry, T.Mesh[]>()
  root.updateMatrixWorld(true)
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const m = o.material as T.MeshStandardMaterial
    const items = groups.get(o.geometry)
    if (items) items.push(o)
    else groups.set(o.geometry, [o])
    o.receiveShadow = true
    o.castShadow = !['CampusGlass', 'CampusLamp', 'AcademicLettering', 'SimingWater'].includes(m.name)
    if (seen.has(m)) return
    seen.add(m)
    worldStoneDetail(m)
    if (m.name === 'AcademicLettering') m.map = m.emissiveMap = academicPlaques()
    if (m.name === 'SimingWater') {
      m.roughness = 0.08
      m.metalness = 0.25
      m.color.setHex(0x1f4b4e)
    }
    if (m.name === 'CampusGlass') {
      m.roughness = 0.22
      m.metalness = 0.26
      m.customProgramCacheKey = () => 'Academic-Glass'
      m.onBeforeCompile = (s) => {
        s.uniforms.acSky = sky
        s.uniforms.acNight = night
        s.uniforms.acRain = rain
        s.vertexShader =
          'varying vec2 pane; varying vec3 facing, ray; varying float winSeed;\n' +
          s.vertexShader.replace(
            '#include <begin_vertex>',
            `
              #include <begin_vertex>
              mat4 basis = modelMatrix;
              #ifdef USE_INSTANCING
                basis *= instanceMatrix;
              #endif
              pane = uv;
              facing = normalize(mat3(basis) * normal);
              ray = (basis * vec4(position, 1.)).xyz - cameraPosition;
              winSeed = fract(dot((basis * vec4(0., 0., 0., 1.)).xz, vec2(.317, .719)));
            `,
          )
        s.fragmentShader =
          'uniform sampler2D acSky; uniform float acNight, acRain; varying vec2 pane; varying vec3 facing, ray; varying float winSeed;\n' +
          s.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `
              #include <emissivemap_fragment>
              vec3 eye = normalize(ray), mirrorRay = reflect(eye, facing);
              vec2 coord = vec2(atan(mirrorRay.z, mirrorRay.x) * .159155 + .5, asin(clamp(mirrorRay.y, -1., 1.)) * .31831 + .5);
              vec3 bounce = texture2D(acSky, coord).rgb;
              vec3 p = vec3(clamp(pane, .002, .998), .001);
              vec3 dir = vec3(dot(eye, vec3(facing.z, 0., -facing.x)), eye.y, max(.01, -dot(eye, facing)));
              vec3 dist = (step(vec3(0.), dir) - p) / (dir + .000001);
              p += min(dist.x, min(dist.y, dist.z)) * dir;
              float light = 1. - smoothstep(.012, .082, abs(p.x - .48));
              float lamp = light * step(p.y, .008);
              float lit = .65;
              #ifdef USE_COLOR
                lit = step(.56, fract(vColor.r * 38.27 + winSeed * 1.73));
              #endif
              totalEmissiveRadiance += bounce * (.11 + .15 * acRain) * (1. - acNight * .89);
              totalEmissiveRadiance += vec3(1., .63, .29) * acNight * lit * (.22 + .22 * (1. - p.y) + lamp);
            `,
          )
      }
    }
  })
  for (const [geometry, items] of groups) {
    if (items.length < 2) continue
    const inst = new T.InstancedMesh(geometry, items[0].material, items.length)
    inst.name = 'Academic_' + items[0].name
    inst.castShadow = items[0].castShadow
    inst.receiveShadow = true
    items.forEach((o, i) => {
      inst.setMatrixAt(i, o.matrixWorld)
      o.removeFromParent()
    })
    root.add(inst)
  }
  return (mode: number) => {
    sky.value = skies[mode]
    rain.value = mode === 1 ? 1 : 0
    night.value = mode === 2 ? 1 : 0
    for (const m of seen) {
      if (m.name === 'CampusLamp' || m.name === 'AcademicLettering') {
        m.emissive.setHex(0xffd08e)
        m.emissiveIntensity = night.value * (m.name === 'CampusLamp' ? 2.35 : 1.13)
      }
      if (m.name === 'CampusTiles' || m.name === 'SimingCeladon') {
        m.roughness = mode === 1 ? 0.32 : 0.64
      }
      if (m.name === 'SimingWater') {
        m.roughness = mode === 1 ? 0.04 : 0.10
      }
    }
  }
}
