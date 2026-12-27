import * as T from 'three'

// A small, repeating spray of leaf silhouettes. The depth and colour passes
// use the same cutouts; filtered mip levels close the gaps at a distance.
function foliage() {
  const size = 128
  const pixels = new Uint8Array(size * size * 4)
  let seed = 827
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 2890; i++) {
    const a = Math.floor(random() * size), b = Math.floor(random() * size)
    const angle = random() * Math.PI, c = Math.cos(angle), s = Math.sin(angle)
    const span = 2.2 + random() * 2.7, tint = 142 + 112 * random()
    for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) {
      const u = (x*c + y*s)/span, v = (y*c - x*s)/1.55
      if (u*u + v*v > 1) continue
      const k = 4 * (((a + x + size) % size) + size * ((b + y + size) % size))
      pixels[k] = tint * (.95 + .05 * u)
      pixels[k+1] = tint
      pixels[k+2] = tint * .89
      pixels[k+3] = 255
    }
  }
  const map = new T.DataTexture(pixels, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return map
}

// One reusable crown. The uneven whorls leave gaps along the silhouette;
// the darker underside shades the leaf clusters where they meet the trunk.
function crownGeometry() {
  const positions: number[] = [], normals: number[] = [], colours: number[] = [], uv: number[] = []
  const core = new T.IcosahedronGeometry(1, 1)
  const outer = new T.SphereGeometry(1, 8, 4).toNonIndexed()
  const leaf = new T.Vector3()
  function cluster(x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
    const unit = w > .6 ? core : outer
    const {position:p,uv:tex} = unit.attributes
    const yaw = x * 7 + z * 13, c = Math.cos(yaw), s = Math.sin(yaw)
    for (let i = 0; i < p.count; i++) {
      leaf.fromBufferAttribute(p, i)
      leaf.set(leaf.x*c - leaf.z*s, leaf.y, leaf.x*s + leaf.z*c)
      const scale = 1 + .08 * Math.sin(leaf.x*4 + leaf.z*5 + leaf.y*3 + yaw)
      positions.push(x + leaf.x * w * scale, y + leaf.y * h * scale, z + leaf.z * d * scale)
      uv.push(tex.getX(i)*2+x,tex.getY(i)+z)
      const value = tint * (1.28 + 0.38 * leaf.y + 0.31 * y)
      colours.push(value * (1 + y * 0.16), value, value * 0.94)
      leaf.set(leaf.x / w, leaf.y / h, leaf.z / d).normalize()
      normals.push(leaf.x, leaf.y, leaf.z)
    }
  }
  cluster(0, -0.08, 0, 0.79, 0.85, 0.77, 0.85)
  cluster(0.09, 0.51, -0.04, 0.64, 0.52, 0.58, 1.01)
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3 + 0.15 * Math.sin(i * 4.1)
    const lift = (i % 2 ? 0.19 : -0.24) + 0.18 * Math.sin(i * 2.4)
    cluster(0.57 * Math.cos(angle), lift, 0.58 * Math.sin(angle),
      0.51 + 0.08 * Math.cos(i * 1.73), 0.51, 0.54 - 0.08 * Math.sin(i), 0.96 + 0.12 * Math.cos(i))
  }
  core.dispose()
  outer.dispose()
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  return geometry
}

export function plantCrowns(scene: T.Scene, matrices: T.Matrix4[], colours: T.Color[]) {
  // Each tree owns exactly one slot. Swap the last tree into a vacated slot,
  // retaining all original planting positions, yaw, trunk alignment and colour.
  function batch(name: string, geometry: T.BufferGeometry, capacity: number) {
    const mesh = new T.InstancedMesh(
      geometry, new T.MeshLambertMaterial({ vertexColors: !!geometry.attributes.color }), capacity,
    )
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
    scene.add(mesh)
    return mesh
  }
  const far = batch('Siming_Crowns_Far', new T.IcosahedronGeometry(1, 0), matrices.length)
  const near = batch('Siming_Crowns_Near', crownGeometry(), Math.min(matrices.length, 512))
  near.material.map = foliage()
  near.material.alphaTest = .46
  near.count = 0
  near.visible = false
  matrices.forEach((matrix, i) => {
    far.setMatrixAt(i, matrix)
    far.setColorAt(i, colours[i])
  })
  far.computeBoundingSphere()

  function transfer(source: T.InstancedMesh, dest: T.InstancedMesh, eye: T.Vector3) {
    const entering = dest === near
    const before = source.count
    const m = source.instanceMatrix.array
    // Descending traversal ensures the tail has already been classified.
    for (let i = before - 1; i >= 0 && dest.count < dest.instanceMatrix.count; i--) {
      const k = i * 16
      const d2 = (eye.x - m[k + 12]) ** 2 + (eye.y - m[k + 13]) ** 2 + (eye.z - m[k + 14]) ** 2
      if (entering ? d2 >= 215 ** 2 : d2 <= 245 ** 2) continue
      const slot = dest.count++, tail = --source.count
      dest.instanceMatrix.copyAt(slot, source.instanceMatrix, i)
      dest.instanceColor!.copyAt(slot, source.instanceColor!, i)
      if (i !== tail) {
        source.instanceMatrix.copyAt(i, source.instanceMatrix, tail)
        source.instanceColor!.copyAt(i, source.instanceColor!, tail)
      }
      // Update just the affected matrix and tint in the large far batch.
      const changed = entering ? i : slot
      far.instanceMatrix.addUpdateRange(changed * 16, 16)
      far.instanceColor!.addUpdateRange(changed * 3, 3)
    }
    return before - source.count
  }
  const last = new T.Vector3(Infinity, 0, 0)
  return (eye: T.Vector3) => {
    if (last.distanceToSquared(eye) < 64) return false
    last.copy(eye)
    const removed = transfer(near, far, eye)
    const added = transfer(far, near, eye)
    if (!removed && !added) return false
    for (const mesh of [near, far]) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
    near.visible = near.count > 0
    if (near.visible) near.computeBoundingSphere()
    return true
  }
}
