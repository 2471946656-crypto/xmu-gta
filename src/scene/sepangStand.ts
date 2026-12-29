import stand from './MY_TrackStand.json'

// Share the sideline frame and section with art/source/sepang_stand.py.
// u runs along the rows, positive v points from the track to the rear.
const angle = Math.atan(stand.slope)
const c = Math.cos(angle), s = Math.sin(angle)
const half = stand.podium + stand.bays * stand.bay
const deck = stand.front + stand.rows * stand.tread
const top = stand.base + stand.rows * stand.rise
const post = 1.6

export function standFloor(x: number, z: number) {
  const dx = x - stand.x, dz = z - stand.z
  if (Math.abs(dx) > 34 || Math.abs(dz) > 12) return
  const u = Math.abs(c * dx + s * dz), v = c * dz - s * dx
  if (u > half || v < stand.front || v > stand.rear) return
  if (v >= deck || u < stand.podium) return top
  // Two shorter steps per seating row in each of the six aisles.
  const stair = (u - stand.podium) % stand.bay < stand.aisle
  const n = stair ? 2 : 1
  const step = 1 + Math.floor((v - stand.front) * n / stand.tread)
  return stand.base + step * stand.rise / n
}

export function standBlocked(x: number, z: number, r: number, clearance = 0) {
  const dx = x - stand.x, dz = z - stand.z
  if (Math.abs(dx) > 43 + r || Math.abs(dz) > 17 + r) return false
  const u = Math.abs(c * dx + s * dz), v = c * dz - s * dx
  if (Math.abs(u - stand.endPost) < .325 + r && Math.abs(v - post) < .34 + r) return true
  if (clearance > 0) {
    // Looking back over a rail must not pin the camera to the player's
    // head. Keep the posts solid and stay below the lowest roof braces.
    const y = (standFloor(x, z) ?? stand.base) + clearance
    if (u < 42 + r && Math.abs(v) < 7.7 + r && y + r >= stand.base + 5.4) return true
    const column = Math.round(u / 8) * 8
    if (column <= 32 && Math.abs(u - column) < .325 + r &&
        Math.abs(v - (stand.rear - .37)) < .34 + r) return true
    if (y > top + 1.28 + r) return false
  }
  if (u > half + r || v < stand.front - .07 - r || v > stand.rear + .12 + r) return false
  if (v > stand.rear - .72 - r || u > half - .15 - r) return true
  // The platform is open to the gallery. Rails guard its other three sides.
  return u < stand.podium + r && (v < stand.front + .14 + r ||
    (v < deck + r && u > stand.podium - .14 - r))
}

// Start on the pitch in line with one of the stairs beside the podium.
const aisle = -stand.podium - stand.aisle / 2
export const standStop: [string, number, number, number, number] = [
  '运动场看台', stand.x + c * aisle + 43 * s, stand.z + s * aisle - 43 * c, angle + Math.PI / 2, .05,
]
