import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
// Extract a single proof scene for Cycles. Only WebGL resources are stubbed.
// Vertices, LOD indices, bridge instances and water levels come from the game.
const out = '.work/terrain-proof/'
mkdirSync(out, { recursive: true })
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  plugins: [
    {
      name: 'terrain-sample',
      load(id) {
        if (id.endsWith('/src/scene/engine.ts'))
          return `
 import * as T from 'three'
 export const {clamp,lerp}=T.MathUtils,ramp=x=>clamp(x,0,1)
 export const V=T.Vector3,wetness={},clockTime={},world=new T.Scene()
 export const sheet=()=>new T.Texture(),texture=()=>new T.Texture()
 `
      },
    },
  ],
})
try {
  const load = (s) => server.ssrLoadModule('/src/scene/' + s + '.ts')
  const { world } = await load('engine'),
    { mountLandscape, updateTerrain } = await load('landscape'),
    { land } = await load('xiangan')
  mountLandscape()
  updateTerrain(335, -587)
  world.updateMatrixWorld(true)
  const parts = {}
  function append(o, m) {
    const g = o.geometry
    const center = new T.Vector3().applyMatrix4(m)
    if (o.isInstancedMesh && (Math.abs(center.x - 335) > 90 || Math.abs(center.z + 587) > 100)) return
    if (o.name.startsWith('Terrain ')) {
      const b = g.boundingBox
      if (b.max.x < 0 || b.min.x > 810 || b.min.z > -200 || b.max.z < -1000) return
    } else if (!o.isInstancedMesh && o.name !== '群贤北路桥' && o.name !== 'Shoreline' && !land.waters.some((w) => w.name === o.name))
      return
    const name = o.isInstancedMesh || o.name === 'Shoreline'
      ? 'rail_' + o.material.color.getHexString()
      : o.name.startsWith('Terrain ')
        ? 'terrain'
        : o.name.endsWith('桥')
          ? 'deck'
          : 'water'
    const p = (parts[name] ??= { verts: [], faces: [], colors: [] }),
      k = p.verts.length / 3
    const v = new T.Vector3(),
      a = g.attributes.position
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(m)
      p.verts.push(v.x, -v.z, v.y)
      if (name === 'terrain' || name === 'deck') {
        const dist = name === 'deck' ? -1 : land.roadDistance(v.x, v.z)
        const t = T.MathUtils.clamp((v.y - 6) / 30, 0, 1)
        p.colors.push(
          ...(dist < 0
            ? [0.095, 0.102, 0.115]
            : dist < 0.69
              ? [0.34, 0.33, 0.29]
              : [0.145 - 0.106 * t, 0.29 - 0.17 * t, 0.079 - 0.026 * t]),
        )
      }
    }
    for (let i = 0; i < Math.min(g.drawRange.count, g.index?.count ?? a.count); i++)
      p.faces.push((g.index?.array[i] ?? i) + k)
  }
  world.traverse((o) => {
    if (!o.isMesh) return
    if (o.isInstancedMesh)
      for (let i = 0; i < o.count; i++) {
        const m = new T.Matrix4()
        o.getMatrixAt(i, m)
        append(o, m.premultiply(o.matrixWorld))
      }
    else append(o, o.matrixWorld)
  })
  for (let [n, p] of Object.entries(parts)) {
    console.log(n, p.verts.length / 3, p.faces.length / 3)
    for (const [name, arr] of Object.entries(p))
      writeFileSync(out + n + '.' + name, new (name === 'faces' ? Int32Array : Float32Array)(arr))
  }
} finally {
  await server.close()
}
