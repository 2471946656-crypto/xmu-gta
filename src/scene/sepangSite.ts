import { malaysiaLand as land } from './malaysiaTerrain'
import axis from './MY_CentralAxis.json'
import halls from './MY_LifeDorms.json'
import sport from './MY_AcademicSports.json'

export const plans = [axis, halls, sport]
const walls = plans.flatMap((p) => p.walls)
const stairs = plans.flatMap((p) => p.stairs)
export const palms: number[][] = []
export function obstruction(x: number, z: number, r = 0.36) {
  const obstacle = land.blocked(x, z, r)
  if (obstacle) return obstacle
  if (walls.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + r && Math.abs(z - b) < d / 2 + r)) return '建筑'
  if (palms.some(([a, b]) => Math.hypot(x - a, z - b) < r + 0.29)) return '树池'
  return ''
}
for (let x = 24; x <= 150; x += 12)
  for (const side of [-1, 1]) {
    const z = -0.137 * x + side * 17
    if (!obstruction(x, z, 2) && land.roadDistance(x, z) > 2) palms.push([x, z])
  }
for (let x = 44; x < 590; x += 14)
  for (let z = -242; z < 384; z += 14) {
    const d = land.waters[0].distance(x, z, 20)
    if (!((d > 4 && d < 18) || (x > 381 && x < 590 && (z === 122 || z === 206 || z === 304)))) continue
    if (!obstruction(x, z, 3.2) && land.roadDistance(x, z) > 2) palms.push([x, z])
  }
export function floor(x: number, z: number) {
  for (const [a, b, sign, n, y] of stairs) {
    const run = (x - a) * sign
    if (Math.abs(z - b) <= 10 && run >= 0 && run < 0.4 * n)
      return y + 0.15 * (n - Math.floor(run / 0.4)) + 0.01
    if (Math.abs(z - b) < (b === -22 ? 24 : 32) && run < 0 && run >= -2.9) return y + 0.15 * n + 0.04
  }
  if (Math.hypot(x - 417, z + 99) < 9.4) return 1.28
  return land.height(x, z)
}
export const stops: [string, number, number, number, number][] = [
  ['正门', -10, 0, 0, 0.13],
  ['德旺主楼', 128, -22, 0, 0.22],
  ['临湖台阶', 171, -18, 0, 0.125],
  ['湖畔', 281, 79, 1.97, 0.03],
  ['教学连廊', 279, -162, Math.PI / 2, 0.05],
  ['体育馆', 195, 302, 0, 0.11],
  ['运动场', 36, 307, 0, 0],
  ['泳池', 206, 358, 0, 0],
  ['音乐广场', 417, -99, Math.PI / 2, 0.08],
  ['学生公寓', 375, 328, 0, 0.2],
  ['餐厅', 494, 265, 0, 0.09],
  ['LY 公寓', 464, 7, 0, 0.11],
]
