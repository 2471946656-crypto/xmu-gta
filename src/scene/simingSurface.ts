import { haiyunPaths } from './haiyunSite'
import {shangxianField} from './shangxianFinish'
import {coastPaths} from './simingCoastSite'
import {qunxianCourt} from './qunxianFinish'
import {corePaths} from './simingCoreSite'
import {academicPaths} from './simingAcademicSite'
import { cuts } from './furongHills'
import { plantLakeBank } from './simingShore'
import * as T from 'three'
import { xs, zs, roads, field, lakes, sea, walkLine, contains, type Terrain, type XY } from './simingTerrain'

const { smoothstep } = T.MathUtils
const tx0 = -1312,
  tz0 = -704,
  txSize = 2304,
  tzSize = 3840

// A 15.625 cm local texel around the gate and Qunxian. Keep the original
// campus atlas and all world-space road centrelines, including dash phase.
const gate = { x: -156, z: -64, depth: 240, width: 320 }
function atlas(canvas: HTMLCanvasElement) {
  const map = new T.CanvasTexture(canvas)
  map.flipY = false
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// Paint the network onto the terrain itself. The colour and contact surfaces
// are then identical at intersections, at the coast and at any view distance.
function paintGround(detail = false) {
  const canvas = document.createElement('canvas')
  canvas.width = detail ? 2048 : 4096
  canvas.height = detail ? 1536 : 2560
  const c = canvas.getContext('2d')!
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.scale(canvas.width / (detail ? gate.width : tzSize), canvas.height / (detail ? gate.depth : txSize))
  c.translate(detail ? -gate.z : -tz0, detail ? -gate.x : -tx0)
  c.lineJoin = c.lineCap = 'round'
  function line(points: XY[], width: number, colour: string) {
    c.beginPath()
    for (const [x, z] of points) c.lineTo(z, x)
    c.lineWidth = width
    c.strokeStyle = colour
    c.stroke()
  }
  if (detail) {
    corePaths(c)
    academicPaths(c)
    // Paint each band over the whole network before the next one, so
    // neither kerbs nor gutters run across intersecting carriageways.
    for (const r of roads) line(r.points, r.width + 3.2, '#908875')
    for (const r of roads) line(r.points, r.width + 3, '#d3cbbc')
    for (const r of roads) line(r.points, r.width + 0.94, '#807c73')
    for (const r of roads) line(r.points, r.width + 0.78, '#e0d8c5')
    for (const r of roads) line(r.points, r.width + 0.38, '#504e49')
    // Let a through road cover incoming dashes at each T junction.
    for (const r of [...roads].sort((a,b) => a.width - b.width)) {
      c.setLineDash([])
      line(r.points, r.width, r.width >= 9 ? '#656361' : '#807e7a')
      if (r.width < 8) continue
      c.setLineDash([4, 6])
      line(r.points, 0.23, '#f8dc88')
    }
    return atlas(canvas)
  }
  haiyunPaths(c)
  coastPaths(c)
  corePaths(c)
  academicPaths(c)
  for (const r of roads) line(r.points, r.width + 3, '#d9d3bd')
  for (const r of roads) line(r.points, r.width, r.width >= 9 ? '#656361' : '#8c8881')
  c.setLineDash([4, 6])
  for (const r of roads) if (r.width >= 8) line(r.points, 0.66, '#eee2aa')
  c.setLineDash([])
  c.save()
  const [x, z] = field.center
  c.translate(z, x)
  c.rotate(Math.atan2(field.axis[0], field.axis[1]))
  // The track is a surface finish on the field pad. The actual bleachers,
  // buildings and their colliders belong to the adjacent architectural parcel.
  c.fillStyle = '#aa563c'
  c.beginPath()
  c.roundRect(-85, -38, 170, 76, 38)
  c.fill()
  c.strokeStyle = '#ead5af'
  c.lineWidth = 0.33
  for (let i = 0; i <= 6; i++) {
    const r = 37 - i * 1.17
    c.beginPath()
    c.roundRect(-47 - r, -r, 94 + 2 * r, 2 * r, r)
    c.stroke()
  }
  c.fillStyle = '#7da556'
  c.beginPath()
  c.roundRect(-77, -30, 154, 60, 30)
  c.fill()
  c.strokeStyle = '#fffce7'
  c.strokeRect(-49, -28, 98, 56)
  c.strokeRect(-49, -15, 12, 30)
  c.strokeRect(37, -15, 12, 30)
  c.beginPath()
  c.arc(0, 0, 8, 0, Math.PI * 2)
  c.stroke()
  c.beginPath()
  c.moveTo(0, -28)
  c.lineTo(0, 28)
  c.stroke()
  c.restore()
  return atlas(canvas)
}

function waterGeometry(heights: Float32Array, level: number, shore?: XY[]) {
  if (!shore) return new T.PlaneGeometry(12500, 12500).rotateX(-Math.PI / 2).translate(0, level, 0)
  // A cell intersects the water if its lowest vertex lies in the basin.
  // The water sheet extends under the bank, not into adjoining lower valleys.
  const points: number[] = [],
    indices: number[] = []
  const xx = shore.map((p) => p[0]),
    zz = shore.map((p) => p[1])
  const lowX = Math.min(...xx),
    highX = Math.max(...xx),
    lowZ = Math.min(...zz),
    highZ = Math.max(...zz)
  for (let j = 0; j < zs.length - 1; j++)
    for (let i = 0; i < xs.length - 1; i++) {
      const x = xs[i],
        z = zs[j],
        a = j * xs.length + i,
        b = a + xs.length
      if (x < lowX - 8 || x > highX + 8 || z < lowZ - 8 || z > highZ + 8) continue
      if (Math.min(heights[a], heights[a + 1], heights[b], heights[b + 1]) >= level) continue
      if (
        ![
          [x, z],
          [xs[i + 1], z],
          [x, zs[j + 1]],
          [xs[i + 1], zs[j + 1]],
        ].some(([u, v]) => contains(shore, u, v))
      )
        continue
      const k = points.length / 3
      points.push(x, level, z, xs[i + 1], level, z, x, level, zs[j + 1], xs[i + 1], level, zs[j + 1])
      indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function surface(scene: T.Scene, terrain: Terrain) {
  const { heights } = terrain
  const n = heights.length
  const xyz = new Float32Array(n * 3),
    colours = new Float32Array(n * 3),
    uv = new Float32Array(n * 2)
  const triangles = new Uint32Array((xs.length - 1) * (zs.length - 1) * 6)
  const grass = new T.Color('#9eb569'),
    forest = new T.Color('#426943'),
    sand = new T.Color('#f0d6a8')
  const rock = new T.Color('#7e8470'),
    temp = new T.Color()
  let t = 0
  for (let j = 0; j < zs.length; j++)
    for (let i = 0; i < xs.length; i++) {
      const a = j * xs.length + i,
        b = a + xs.length
      const x = xs[i],
        z = zs[j],
        y = heights[a],
        h = y - sea
      xyz.set([x, y, z], 3 * a)
      uv.set([(z - tz0) / tzSize, (x - tx0) / txSize], 2 * a)
      if (i < xs.length - 1 && j < zs.length - 1) (triangles.set([a, b, a + 1, a + 1, b, b + 1], t), (t += 6))
      const slope = Math.abs(y - heights[i ? a - 1 : a]) / (xs[i] - (xs[i - 1] ?? x - 1))
      const tint = 0.94 + 0.055 * Math.sin(0.027 * x + 0.034 * z) + 0.045 * Math.sin(0.12 * x - 0.08 * z)
      temp
        .copy(grass)
        .lerp(forest, smoothstep(h, 12, 115))
        .lerp(rock, smoothstep(slope, 0.29, 0.75))
        .lerp(sand, (1 - smoothstep(h, 2, 5)) * smoothstep(-x, 170, 400))
        .multiplyScalar(tint)
      temp.toArray(colours, 3 * a)
    }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.BufferAttribute(xyz, 3))
  mesh.setAttribute('color', new T.BufferAttribute(colours, 3))
  mesh.setAttribute('uv', new T.BufferAttribute(uv, 2))
  mesh.setIndex(new T.BufferAttribute(triangles, 1))
  mesh.computeVertexNormals()
  const ground = new T.MeshLambertMaterial({
    vertexColors: true,
    map: paintGround(),
  })
  const entrance = paintGround(true)
  // Stable world-space mottling for the grass and wet sand, shared by
  // the main and reflected views. No per-frame texture uploads.
  const samples = new Uint8Array(256 * 256)
  let seed = 751
  for (let i = 0; i < samples.length; i++) samples[i] = (seed = (seed * 16807) % 2147483647) % 256
  const grain = new T.DataTexture(samples, 256, 256, T.RedFormat)
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.magFilter = T.LinearFilter
  grain.minFilter = T.LinearMipmapLinearFilter
  grain.generateMipmaps = grain.needsUpdate = true
  ground.onBeforeCompile = (s) => {
    s.uniforms.gatePlan = { value: entrance }
    s.uniforms.groundGrain = { value: grain }
    s.vertexShader =
      'varying vec3 terrainPos;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nterrainPos=position;')
    s.fragmentShader =
      'uniform sampler2D gatePlan, groundGrain; varying vec3 terrainPos;\n' +
      s.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `
      #include <clipping_planes_fragment>
      vec2 axis=normalize(vec2(69.4,1004.1));
      vec2 delta=terrainPos.xz-vec2(-191.4,962.8);
      float run=dot(delta,axis);
      float across=dot(delta,vec2(axis.y,-axis.x));
      float h=terrainPos.y-26.175+.0063946*run;
      if(run>0. && run<1006.495 && abs(across)<4.01 && h<2.+2.5*sqrt(max(0.,1.-across*across/16.)))discard;
      ${cuts}
    `,
      )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      `
   vec3 paving = diffuseColor.rgb;
   vec2 site = terrainPos.xz;
   vec2 atlasUV = (site.yx-vec2(${gate.z}.,${gate.x}.))/vec2(${gate.width}.,${gate.depth}.);
   vec2 fade = min(atlasUV,1.-atlasUV);
   vec2 dx=dFdx(atlasUV),dy=dFdy(atlasUV);
   float aa=max(.004,.5*length(fwidth(site)));
   if(min(fade.x,fade.y)>0.) {
     vec3 apron = textureGrad(gatePlan,atlasUV,dx,dy).rgb;
     vec2 seam = abs(fract(site*vec2(1.,2.))-.5)*vec2(1.,.5);
     float joint = 1.-smoothstep(.012-aa,.012+aa,min(seam.x,seam.y));
     if(apron.r>.5 && apron.r<.78 && apron.b>.39) apron*=1.-.28*joint*(1.-smoothstep(.03,.18,aa));
     paving=mix(paving,apron,smoothstep(0.,.055,min(fade.x,fade.y)));
   }
   diffuseColor.rgb = paving;
   #include <color_fragment>
   diffuseColor.rgb = mix(paving,diffuseColor.rgb,smoothstep(.82,.99,paving.r));
   float closeGrain = texture2D(groundGrain, site/16.).r-.5;
   float turfNoise = texture2D(groundGrain, site/288.).r-.5;
   diffuseColor.rgb *= 1.+.16*closeGrain+.14*turfNoise*smoothstep(.82,.99,paving.r);
   // Wet rim follows the rendered height, so it stays on the shoreline as
   // the camera orbits. Keep the bird landing and the water mesh intact.
   float bank = terrainPos.y - (${sea + lakes[0].level});
   vec2 gritUV=site/2.45;
   vec2 gritDx=dFdx(gritUV),gritDy=dFdy(gritUV);
   if(site.x> -144. && site.x<30. && site.y>437. && site.y<629. && bank<.75 && paving.r>.9) {
     float grit=textureGrad(groundGrain,gritUV,gritDx,gritDy).r-.5;
     float tide = bank+.065*closeGrain+.09*turfNoise+.035*grit;
     vec3 silt=mix(vec3(.087,.095,.058),vec3(.32,.265,.169),smoothstep(.01,.17,tide));
     diffuseColor.rgb=mix(silt*(1.+.24*closeGrain+.44*grit),diffuseColor.rgb,smoothstep(.14,.38,tide));
   }
  `,
    )
  }
  shangxianField(ground)
  qunxianCourt(ground)
  const land = new T.Mesh(mesh, ground)
  land.receiveShadow = land.castShadow = true
  scene.add(land)
  plantLakeBank(scene, terrain)
  const time = { value: 0 }
  for (const lake of [undefined, ...lakes]) {
    const y = sea + (lake?.level ?? 0)
    const water = new T.MeshPhongMaterial({
      color: lake ? 0x367e77 : 0x307694,
      specular: 0xc5e2ed,
      shininess: 46,
    })
    water.onBeforeCompile = (s) => {
      s.uniforms.rippleTime = time
      s.fragmentShader =
        'uniform float rippleTime;\n' +
        s.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          `
    #include <normal_fragment_begin>
    vec2 p=(vec4(vViewPosition,0.)*viewMatrix).xz-cameraPosition.xz;
    float a=sin(p.x*.16+p.y*.31+rippleTime*1.2)+.6*sin(p.x*.053-p.y*.42+rippleTime*1.8);
    float b=cos(p.x*.21+p.y*.17+rippleTime)+.35*cos(p.y*1.61+rippleTime*2.);
    normal=normalize(normal+mat3(viewMatrix)*vec3(a*.044,0.,b*.031));
    diffuseColor.rgb+=vec3(.06,.14,.16)*pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
   `,
        )
    }
    const pond = new T.Mesh(waterGeometry(heights, y, lake?.points), water)
    pond.name=lake?.name??"海面"
    pond.receiveShadow = true
    scene.add(pond)
  }
  return time
}
