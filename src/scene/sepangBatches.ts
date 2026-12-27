import * as T from 'three'
import { floor, palms } from './sepangSite'
import { malaysiaLand as land } from './malaysiaTerrain'
import { pathDistance } from './sepangPaths'

// Keep the original two-metre mesh. Compute normals before cutting tiles so
// adjacent draws share the very same vertices, normals and material seams.
export function groundTiles(material: T.Material) {
  const cells = 600,
    stride = cells + 1,
    span = 60
  const grid = new T.PlaneGeometry(1200, 1200, cells, cells)
  grid.rotateX(-Math.PI / 2)
  grid.translate(300, 0, 50)
  const position = grid.attributes.position
  const edges = new Float32Array(position.count * 2)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i)
    position.setY(i, land.height(x, z))
    edges[2 * i] = Math.min(5, land.roadDistance(x, z))
    edges[2 * i + 1] = pathDistance(x, z)
  }
  grid.computeVertexNormals()
  const edge = new T.BufferAttribute(edges, 2)
  const root = new T.Group()
  const point = new T.Vector3()
  for (let y = 0; y < cells; y += span)
    for (let x = 0; x < cells; x += span) {
      const tile = new T.BufferGeometry()
      const box = new T.Box3()
      const indices = new Uint32Array(6 * span * span)
      for (let j = 0; j <= span; j++) {
        const offset = ((y + j) * cells + x) * 6
        if (j < span) indices.set(grid.index!.array.subarray(offset, offset + span * 6), j * span * 6)
        for (let i = 0; i <= span; i++)
          box.expandByPoint(point.fromBufferAttribute(position, (y + j) * stride + x + i))
      }
      tile.setIndex(new T.BufferAttribute(indices, 1))
      tile.setAttribute('position', position)
      tile.setAttribute('normal', grid.attributes.normal)
      tile.setAttribute('edges', edge)
      tile.boundingBox = box
      tile.boundingSphere = box.getBoundingSphere(new T.Sphere())
      const mesh = new T.Mesh(tile, material)
      mesh.receiveShadow = true
      root.add(mesh)
    }
  return root
}

// Match xmu_kit.py's bent trunk at the foot, six intermediate rings and
// crown. The original twenty curved, alpha-tested fronds stay in both LODs.
function distantStem() {
  const profile = [0, 0.04, 0.18, 0.34, 0.5, 0.66, 0.82, 1].map(
    (t) =>
      new T.Vector2(t === 0 ? 0.26 : t === 1 ? 0.113 : t === 0.04 ? 0.211 : 0.193 - 0.073 * t, 8.3 * t),
  )
  const g = new T.LatheGeometry(profile, 8)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 8.3
    p.setX(i, p.getX(i) + 0.54 * Math.sin(Math.PI * t * 0.89))
    p.setZ(i, p.getZ(i) + 0.18 * t)
  }
  g.computeVertexNormals()
  return g
}

type Batch = { mesh: T.Mesh; matrices: T.Matrix4[]; stems: T.Matrix4[] }
export function sepangBatches(models: T.Object3D[], dress: (m: T.MeshStandardMaterial) => void) {
  const batches = new Map<string, Batch>()
  const identity = new T.Matrix4()
  function queue(o: T.Object3D, frame: T.Matrix4, key: string) {
    if (!(o instanceof T.Mesh)) return
    const m = o.material as T.MeshStandardMaterial
    const id = key + ':' + o.geometry.uuid + ':' + m.uuid
    const set: Batch = batches.get(id) ?? { mesh: o, matrices: [], stems: [] }
    // Meshopt's dequantization scale belongs to the GLB node. Only the
    // independently generated distant trunk uses the unscaled frame.
    set.matrices.push(frame.clone().multiply(o.matrixWorld))
    if (m.name === 'KitPalm') set.stems.push(frame)
    batches.set(id, set)
  }
  for (const [i, scene] of models.entries()) {
    scene.updateMatrixWorld(true)
    if (i < 3) {
      // The A-wing and LY prototype instances straddle both shores. Batching
      // across the water used to pull the entire row into the shadow pass.
      scene.traverse((o) => queue(o, identity, i + (o.matrixWorld.elements[14] < 0 ? ':west' : ':east')))
    } else {
      const palm = scene.children.find((o) => o.name === 'Kit_Tree_Palm')!
      for (const [x, z] of palms) {
        const placement = new T.Matrix4()
          .makeRotationY(x * 0.63 + z * 0.41)
          .setPosition(x, floor(x, z) - 0.045, z)
        const key = 'trees:' + Math.floor(x / 64) + ':' + Math.floor(z / 64)
        palm.traverse((o) => queue(o, placement, key))
      }
    }
  }
  const root = new T.Group()
  const stem = distantStem()
  const treated = new Set<T.MeshStandardMaterial>()
  const ranges: { close: T.InstancedMesh; far?: T.InstancedMesh; limit: number }[] = []
  function add(g: T.BufferGeometry, m: T.MeshStandardMaterial, frames: T.Matrix4[]) {
    const instance = new T.InstancedMesh(g, m, frames.length)
    frames.forEach((matrix, i) => instance.setMatrixAt(i, matrix))
    instance.receiveShadow = instance.castShadow = true
    instance.computeBoundingSphere()
    root.add(instance)
    return instance
  }
  for (const { mesh, matrices, stems } of batches.values()) {
    const m = mesh.material as T.MeshStandardMaterial
    if (!treated.has(m)) {
      dress(m)
      treated.add(m)
    }
    const close = add(mesh.geometry, m, matrices)
    if (stems.length) {
      ranges.push({ close, far: add(stem, m, stems), limit: 82 })
    } else if (
      (m.name === 'CampusAlu' || m.name === 'SepangTeak') &&
      /_(Arcade|Pale|Crown|Brick)\d+_\d+_\d+_[01]_0_\d+$/.test(mesh.name)
    ) {
      // Storey window bars and end slats are 4–10 cm thick. Exclude shops,
      // gallery roofs, stair rails, island decking and structural metalwork.
      ranges.push({ close, limit: 210 })
    }
  }
  function update(camera: T.Vector3) {
    for (const { close, far, limit } of ranges) {
      const distance = close.boundingSphere!.distanceToPoint(camera)
      close.visible = distance < limit + (close.visible ? 12 : 0)
      if (far) far.visible = !close.visible
    }
  }
  return { root, update }
}
