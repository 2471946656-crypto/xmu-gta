import { ly3 } from './MY_LifeDorms.json'

// Invert the Blender placement once per query. U runs along the front
// beam, V away from the lake. The hall and all its piers share this frame.
const c = Math.cos(ly3.yaw), s = Math.sin(ly3.yaw)
const w = ly3.width / 2, d = ly3.depth / 2
const north = d * c + w * s, east = w * c + d * s

export const diningStop: [string, number, number, number, number] =
  ['LY3 食堂', ly3.x - (d + 26) * c, ly3.z + (d + 26) * s, -ly3.yaw, .12]

export function diningFloor(x: number, z: number) {
  const a = x - ly3.x, b = z - ly3.z
  if (Math.abs(a) > north || Math.abs(b) > east) return
  if (Math.abs(a * s + b * c) <= w && Math.abs(a * c - b * s) <= d) return ly3.deck
}

export function diningBlocked(x: number, z: number, radius: number, clearance: number) {
  const a = x - ly3.x, b = z - ly3.z
  if (Math.abs(a) > north + radius || Math.abs(b) > east + radius) return false
  const u = a * s + b * c, v = a * c - b * s
  if (Math.abs(u) > w + radius || Math.abs(v) > d + radius) return false
  // When looking down, keep the camera below the lamps and the deeper
  // perimeter beams. Only the front beam drops as low as the entrance sign.
  const top = clearance + radius
  if (top >= ly3.soffit - .19) return true
  if (top >= 3.26 && v <= -d + .7 + radius) return true
  if (top >= 3.95 && (Math.abs(u) >= w - .7 - radius || v >= d - .7 - radius)) return true
  for (const [i, j, width, depth] of ly3.walls)
    if (Math.abs(u - i) < width / 2 + radius && Math.abs(v - j) < depth / 2 + radius) return true
  return false
}

export function diningPath(x: number, z: number) {
  const a = x - ly3.x, b = z - ly3.z
  if (a < -80 || a > north + 8 || Math.abs(b) > east + 8) return 5
  const u = Math.abs(a * s + b * c), v = a * c - b * s
  const apron = Math.max(u - w - 2.6, Math.abs(v + 2.5) - d - 5.1)
  const approach = Math.max(u - 5.4, -v - 74, v + d)
  return Math.min(apron, approach)
}
