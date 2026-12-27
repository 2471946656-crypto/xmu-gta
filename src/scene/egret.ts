import * as T from 'three'
import type { Terrain } from './simingTerrain'

// Two dry landing points on opposite sides of the same viewing axis.
export const egretBank = { x: -23.5, z: 512.55 }
// Orbit about the middle of the hop, rather than the bank, to frame the return.
export const egretView = { x: egretBank.x - .8, z: egretBank.z }
const pair = [
  { pack: 'egret', z: 513.25, offset: 0 },
  { pack: 'egret-cel', z: 511.85, offset: 2180 },
]
const poses = ['stand', 'blink', 'watch', 'lean', 'reach', 'peck',
  'up', 'lift', 'level', 'down', 'swim', 'paddle'] as const
const beat = [6, 7, 8, 9, 8, 7]
const frameMs = 90, strokeMs = 900
const shore = 5400, flight = beat.length * frameMs * 3, swim = strokeMs * 6
const offshore = 1.55, inner = .55, span = 1.08, bow = .16
const draft = .33 // y = 60 on the design grid, measured from the feet at 93
const startSwim = shore + flight, returnFlight = startSwim + swim
const trip = returnFlight + flight
const cycle = [0, 1, 0, 2, 0, 3, 4, 5, 4, 3]
const durations = [940, 90, 530, 1120, 620, 270, 90, 210, 170, 320]
const period = durations.reduce((a, b) => a + b)

function egretFrame(ms: number) {
  let t = ms % period
  for (let i = 0; i < durations.length; i++) {
    if (t < durations[i]) return cycle[i]
    t -= durations[i]
  }
  return 0
}

export async function lakeEgret(scene: T.Scene, { ground }: Terrain, loader: T.TextureLoader, water: number) {
  const [pixel, cel] = await Promise.all(pair.map(async ({ pack, z, offset }) => {
    const maps = await Promise.all(poses.map(async name => {
      const map = await loader.loadAsync('/npc/' + pack + '/' + name + '.webp')
      map.colorSpace = T.SRGBColorSpace
      if (pack === 'egret') map.magFilter = T.NearestFilter
      return map
    }))
    return mount(scene, ground, maps, pack, z, offset, water)
  }))
  return (eye: T.Vector3, ms: number, mode: number) => {
    const changed = pixel(eye, ms, mode)
    return cel(eye, ms, mode) || changed
  }
}

function mount(scene: T.Scene, ground: Terrain['ground'], maps: T.Texture[],
               pack: string, z: number, offset: number, water: number) {
  const { x } = egretBank
  const group = new T.Group()
  const y = ground(x, z)
  group.position.set(x, y, z)
  group.name = pack
  // Coordinates in the 112 × 96 design grid; pivot at the bottom of the feet (44,93), not image centre.
  const geometry = new T.PlaneGeometry(1.12, .96).translate(.12, .45, 0)
  const bird = new T.Mesh(geometry, new T.MeshBasicMaterial({map: maps[0], alphaTest: .45}))
  bird.matrixAutoUpdate = false
  // A soft contact patch follows the bank, independent of the camera-facing card.
  const patch = new T.CircleGeometry(.22, 20).rotateX(-Math.PI / 2)
  const vertices = patch.attributes.position
  const alpha = []
  for (let i = 0; i < vertices.count; i++) {
    vertices.setY(i, ground(x + vertices.getX(i), z + vertices.getZ(i)) - y + .004)
    alpha.push(1, 1, 1, i === 0 ? 1 : 0)
  }
  patch.setAttribute('color', new T.Float32BufferAttribute(alpha, 4))
  const shadow = new T.Mesh(patch, new T.MeshBasicMaterial({
    color: 0x172435, transparent: true, vertexColors: true, depthWrite: false,
  }))
  // Expanding rings stay at lake level, even as the chest bobs on each stroke.
  const rings = [0, 1].map(() => new T.Mesh(
    new T.RingGeometry(.94, 1, 36).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({color: 0xd5f9ee, transparent: true, depthWrite: false}),
  ))
  group.add(bird, shadow, ...rings)
  scene.add(group)
  const home = group.position.clone()
  const lane = Math.sign(z - egretBank.z)
  const entry = egretBank.z + lane * inner
  const exit = entry + lane * span
  let lastMode = -1
  return (eye: T.Vector3, ms: number, mode: number) => {
    group.visible = eye.distanceToSquared(home) < 110 ** 2
    if (!group.visible) return false
    if (mode !== lastMode) {
      bird.material.color.setHex([0xffffff, 0xc5d7e2, 0x758db3][mode])
      shadow.material.opacity = [.56, .35, .28][mode]
      lastMode = mode
    }
    const t = (ms + offset) % trip
    const ashore = t < shore
    const afloat = t >= startSwim && t < returnFlight
    const comingBack = t >= returnFlight
    const pos = group.position
    const moving = !ashore || !pos.equals(home)
    let frame: number
    let vx = 0, vz = -lane
    shadow.visible = ashore
    if (ashore) {
      pos.copy(home)
      frame = egretFrame(t)
    } else if (afloat) {
      const u = (t - startSwim) / swim
      const stroke = Math.sin((t - startSwim) / strokeMs * Math.PI * 2)
      const arc = Math.PI * u
      pos.set(x - offshore - bow * Math.sin(arc), water - draft + .012 * stroke,
        T.MathUtils.lerp(entry, exit, u))
      vx = -bow * Math.PI * Math.cos(arc)
      vz = lane * span
      frame = stroke < -.25 ? 11 : 10
    } else {
      // Three wingbeats in each hop. Smoothstep joins the arc to both endpoints.
      const elapsed = t - (comingBack ? returnFlight : shore)
      const u = elapsed / flight
      const f = T.MathUtils.smoothstep(comingBack ? 1 - u : u, 0, 1)
      const lakeZ = comingBack ? exit : entry
      vx = comingBack ? offshore : -offshore
      vz = comingBack ? z - lakeZ : lakeZ - z
      const lift = Math.sin(Math.PI * u) * (.44 - .035 * Math.cos(6 * Math.PI * u))
      pos.set(x - offshore * f, T.MathUtils.lerp(y, water - draft, f) + lift,
        T.MathUtils.lerp(z, lakeZ, f))
      frame = beat[Math.floor(elapsed / frameMs) % beat.length]
    }
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i]
      ring.visible = afloat
      if (!afloat) continue
      const age = ((t - startSwim) / strokeMs + i * .5) % 1
      const radius = .17 + .36 * age
      ring.position.set(0, water + .005 - pos.y, -lane * .18 * age)
      ring.scale.set(radius * .68, 1, radius)
      ring.material.opacity = (1 - age) * [.57, .42, .26][mode]
    }

    const yaw = Math.atan2(eye.x - pos.x, eye.z - pos.z)
    const c = Math.cos(yaw), s = Math.sin(yaw)
    // Face the projected direction of travel, including when seen from the far bank.
    const sign = ashore ? lane : (vx * c - vz * s >= 0 ? 1 : -1)
    bird.matrix.makeRotationY(yaw)
    bird.matrix.elements[0] *= sign
    bird.matrix.elements[2] *= sign
    if (ashore) {
      const dx = .07 * c, dz = -.07 * s
      bird.matrix.elements[1] = sign * (ground(x + dx, z + dz) - ground(x - dx, z - dz)) / .14
    }
    bird.matrixWorldNeedsUpdate = true
    const changed = bird.material.map !== maps[frame]
    bird.material.map = maps[frame]
    return moving || changed
  }
}
