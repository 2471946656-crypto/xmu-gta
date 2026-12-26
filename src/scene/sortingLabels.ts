import * as T from 'three'

// Four 510 mm bays, left to right as seen from Jingxian Road. Share one strip
// between both shelters. The lower margin is white for the unprinted parts.
export const fractions = [
  ['可回收物', 'RECYCLABLES', '#145b8e'],
  ['厨余垃圾', 'FOOD WASTE', '#176d4d'],
  ['有害垃圾', 'HAZARDOUS', '#ad302a'],
  ['其他垃圾', 'RESIDUAL', '#475462'],
]

export function labelStrip() {
  if (typeof document === 'undefined') return null
  const strip = document.createElement('canvas')
  strip.width = 1024
  strip.height = 128
  const c = strip.getContext('2d')!
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, 1024, 128)
  c.textAlign = 'center'
  for (const [i, [title, subtitle, ink]] of fractions.entries()) {
    const x = i * 256
    c.fillStyle = ink
    c.fillRect(x, 0, 256, 92)
    c.fillStyle = '#fffcef'
    c.font = '700 47px sans-serif'
    c.fillText(title, x + 128, 51, 226)
    c.font = '600 19px sans-serif'
    c.fillText(subtitle, x + 128, 79, 220)
  }
  const map = new T.CanvasTexture(strip)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// A folded header between the frame and canopy. Keep its return edges in
// the same vertex-colour batch as the steel trim. Only the front takes ink.
export function header() {
  const box = new T.BoxGeometry(2.04, .15, .036)
  const g = box.toNonIndexed()
  box.dispose()
  const {normal, uv, position} = g.attributes
  const color = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
  for (let i = 0; i < position.count; i++) {
    if (normal.getZ(i) > .99) {
      color.setXYZ(i, 1, 1, 1)
      uv.setXY(i, (.5 + 1023 * uv.getX(i)) / 1024, 1 - (6 + 81 * (1 - uv.getY(i))) / 128)
    } else {
      color.setXYZ(i, .08, .12, .15)
      uv.setXY(i, .5, .08)
    }
  }
  g.setAttribute('color', color)
  return g.translate(0, 1.131, .237)
}
