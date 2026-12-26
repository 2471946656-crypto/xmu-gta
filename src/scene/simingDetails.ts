import * as T from 'three'
import {
  roads,
  field,
  lakes,
  sea,
  walkLine,
  contains,
  clearsRoads,
  viaduct,
  type Terrain,
} from './simingTerrain'

// Batch by material. The ground and the deck are separate layers, even where
// an elevated carriageway runs directly above a street.
export function details(scene: T.Scene, terrain: Terrain) {
  const { ground } = terrain
  const matrix = new T.Object3D()
  const bridge: T.Matrix4[] = [],
    posts: T.Matrix4[] = [],
    lamps: T.Matrix4[] = [],
    paint: T.Matrix4[] = []
  const canopy: T.Matrix4[] = [],
    timber: T.Matrix4[] = [],
    crowns: T.Color[] = []
  const bulb = new T.MeshBasicMaterial({ color: 0xffe7b4 })
  function place(
    a: T.Matrix4[],
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    pitch = 0,
  ) {
    matrix.position.set(x, y, z)
    matrix.rotation.set(pitch, yaw, 0, 'YXZ')
    matrix.scale.set(w, h, d)
    matrix.updateMatrix()
    a.push(matrix.matrix.clone())
  }
  const blocked = new Set<number>()
  const cell = (x: number, z: number) => Math.floor(x / 6) * 10000 + Math.floor(z / 6)
  function reserve(x: number, z: number) {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) blocked.add(cell(x + 6 * a, z + 6 * b))
  }
  for (const { road, width } of viaduct(terrain)) {
    let next = 16
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1],
        b = road[i]
      const dx = b.x - a.x,
        dz = b.z - a.z,
        dy = b.y - a.y,
        len = Math.hypot(dx, dz)
      const yaw = Math.atan2(dx, dz),
        pitch = -Math.atan2(dy, len)
      const x = (a.x + b.x) / 2,
        z = (a.z + b.z) / 2,
        y = (a.y + b.y) / 2
      const span = Math.hypot(len, dy)
      place(bridge, x, y - 0.68, z, width, 1.36, span + 1.2, yaw, pitch)
      place(paint, x, y + 0.025, z, 0.22, 0.05, span, yaw, pitch)
      for (const side of [-1, 1]) {
        const k = (side * (width - 0.28)) / 2 / len
        place(bridge, x + k * dz, y + 0.38, z - k * dx, 0.29, 0.76, span + 0.65, yaw, pitch)
      }
      if (next < len) {
        const t = next / len,
          X = a.x + t * dx,
          Z = a.z + t * dz,
          Y = a.y + t * dy
        const bottom = ground(X, Z) - 1
        // Enclose the rotated pier footprint (2.1 x 1.65) in a 1.34 m disc.
        if (Y - bottom > 2 && clearsRoads(X, Z, 1.4))
          place(bridge, X, (bottom + Y) / 2 - 0.5, Z, 2.1, Y - bottom - 1, 1.65, yaw)
        place(posts, X + (width * 0.48 * dz) / len, Y + 2.93, Z - (width * 0.48 * dx) / len, 0.15, 5.86, 0.15)
        place(lamps, X + (width * 0.48 * dz) / len, Y + 5.9, Z - (width * 0.48 * dx) / len, 0.66, 0.28, 0.66)
        next += 32
      }
      next -= len
      for (let s = 0; s < len; s += 4) reserve(a.x + (dx * s) / len, a.z + (dz * s) / len)
    }
  }
  for (const { points, width } of roads) {
    for (const { x, z } of walkLine(points, 4)) reserve(x, z)
    for (const { x, z, nx, nz } of walkLine(points, 38)) {
      const X = x + nx * (width / 2 + 0.65),
        Z = z + nz * (width / 2 + 0.65),
        Y = ground(X, Z)
      if (!clearsRoads(X, Z, 0.35)) continue
      place(posts, X, Y + 2.3, Z, 0.14, 4.8, 0.14)
      place(lamps, X, Y + 4.76, Z, 0.62, 0.28, 0.62)
    }
  }
  // Small canopy clusters suggest the tree cover in the DEM. Exclude water,
  // traffic lanes and the Shangxian track. No downloaded vegetation assets.
  let seed = 18121
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 22500; i++) {
    const x = rand() * 2790 - 1050,
      z = rand() * 3260 - 620,
      y = ground(x, z),
      h = y - sea
    if (h < 4 || blocked.has(cell(x, z)) || Math.hypot(x - field.center[0], z - field.center[1]) < 107) continue
    if (lakes.some((l) => Math.abs(y - sea - l.level) < 4 && contains(l.points, x, z))) continue
    const patch = Math.sin(x * 0.046 + 0.2 * Math.cos(z * 0.075)) + Math.cos(z * 0.041 - x * 0.018)
    if (rand() > (h > 38 ? 0.66 : 0.15) + patch * 0.15) continue
    const r = 2.7 + rand() * 3.8,
      height = 3.7 + r * 0.42
    place(timber, x, y + height * 0.4, z, 0.55, height * 1.25, 0.55)
    place(canopy, x, y + height, z, r, r * (0.57 + rand() * 0.55), r * 0.91, rand() * Math.PI)
    crowns.push(new T.Color().setHSL(0.22 + 0.105 * rand(), 0.27 + rand() * 0.19, 0.075 + rand() * 0.11))
  }
  function batch(data: T.Matrix4[], material: T.Material, geometry: T.BufferGeometry = new T.BoxGeometry()) {
    const mesh = new T.InstancedMesh(geometry, material, data.length)
    data.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.castShadow = mesh.receiveShadow = material !== bulb
    scene.add(mesh)
    return mesh
  }
  batch(bridge, new T.MeshLambertMaterial({ color: 0xb4b0a3 }))
  batch(paint, new T.MeshLambertMaterial({ color: 0xffebbb }))
  batch(posts, new T.MeshLambertMaterial({ color: 0x3a494a }))
  batch(lamps, bulb)
  batch(timber, new T.MeshLambertMaterial({ color: 0x65553d }), new T.CylinderGeometry(0.43, 0.57, 1, 5))
  const trees = batch(canopy, new T.MeshLambertMaterial(), new T.IcosahedronGeometry(1, 0))
  crowns.forEach((colour, i) => trees.setColorAt(i, colour))
  return bulb
}
