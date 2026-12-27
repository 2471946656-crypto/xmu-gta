import * as T from 'three'
import { egretBank } from './egret'
import { lakes, sea, type Terrain } from './simingTerrain'

// Low plants and gravel along the north shore. Fit the bank after the
// neighbouring courts have been graded, using the actual terrain triangles.
export function plantLakeBank(scene: T.Scene, { ground }: Terrain) {
  const water = sea + lakes[0].level
  const { x: cx, z: cz } = egretBank
  let seed = 469
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const stones: T.Matrix4[] = [], reeds: T.Matrix4[] = []
  for (let i = 0; i < 5100; i++) {
    const x = cx + 24 * random() - 12, z = cz + 32 * random() - 16
    const y = ground(x, z), h = y - water
    if (h < -0.035 || h > 0.34) continue
    // Leave the two landing spots and both hop corridors unobstructed.
    if (x < cx + 0.72 && Math.abs(z - cz) < 1.27) continue
    const dry = h > 0.085
    if (dry && random() < 0.61) continue
    const r = dry ? 0.075 + random() * 0.125 : 0.045 + random() * 0.118
    const matrix = new T.Matrix4().makeRotationY(random() * Math.PI * 2)
    if (dry) {
      reeds.push(matrix.scale(new T.Vector3(r, r, r)).setPosition(x, y - 0.024, z))
    } else {
      const height = r * (0.43 + 0.37 * random())
      if (h + height < 0.01) continue
      stones.push(matrix.scale(new T.Vector3(r, height, r * 0.78)).setPosition(x, y, z))
    }
  }

  const leaves: number[] = []
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, c = Math.cos(a), s = Math.sin(a)
    const bend = 0.36 + 0.55 * random(), rise = 1.45 - bend + random() * 0.55
    const u = c * bend * 0.36, v = s * bend * 0.36
    const l = [u - s * 0.06, rise * 0.61, v + c * 0.06]
    const r = [u + s * 0.06, rise * 0.61, v - c * 0.06]
    leaves.push(c * 0.19, -0.22, s * 0.19, ...l, ...r, ...r, ...l, c * bend, rise, s * bend)
  }
  const tuft = new T.BufferGeometry()
  tuft.setAttribute('position', new T.Float32BufferAttribute(leaves, 3))
  tuft.computeVertexNormals()
  function place(name: string, geometry: T.BufferGeometry, transforms: T.Matrix4[], base: number) {
    const material = new T.MeshLambertMaterial({ side: geometry === tuft ? T.DoubleSide : T.FrontSide })
    const mesh = new T.InstancedMesh(geometry, material, transforms.length)
    mesh.name = name
    mesh.receiveShadow = mesh.castShadow = true
    transforms.forEach((m, i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, new T.Color(base).multiplyScalar(0.63 + 0.77 * random()))
    })
    scene.add(mesh)
  }
  place('Furong_Shore_Pebbles', new T.IcosahedronGeometry(1, 1), stones, 0x978973)
  place('Furong_Shore_Grass', tuft, reeds, 0x71853c)
}
