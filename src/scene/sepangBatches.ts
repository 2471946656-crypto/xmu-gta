import * as T from 'three'
import { beds, forecourt, lakeside } from './sepangGardens'
import { courtHalfDepth, courts, floor, gardenSeatShift, palms } from './sepangSite'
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
  const bank = new Int8Array(position.count)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i)
    position.setY(i, land.height(x, z))
    edges[2 * i] = Math.min(5, land.roadDistance(x, z))
    edges[2 * i + 1] = pathDistance(x, z)
    const d = land.waters[0].distance(x, z, 6)
    bank[i] = Math.round(Math.max(-6, Math.min(6, d)) * 20)
  }
  grid.computeVertexNormals()
  const edge = new T.BufferAttribute(edges, 2)
  const shore = new T.BufferAttribute(bank, 1, true)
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
      tile.setAttribute('bank', shore)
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

// Use the shrub atlas for basal sprays. Three overlapping rings give the
// low border volume up close. Both layers use six cards at a distance.
function leafCards(groundcover = false) {
  const p: number[] = [], uv: number[] = [], indices: number[] = [], color: number[] = []
  function ring(count: number, radius: number, height: number, width: number) {
    for (let i = 0; i < count; i++) {
      const a = i * 2 * Math.PI / count + (groundcover ? radius * 7 : 0)
      const u = Math.sin(a), v = Math.cos(a)
      const j = p.length / 3
      for (const y of [0, 1]) for (const side of [-1, 1]) {
        const r = y ? radius : 0.04
        const h = y * (height + (i % 2) * 0.11) + (groundcover ? -0.01 : 0.015)
        p.push(u * r + v * side * width, h, v * r - u * side * width)
        uv.push((side + 1) / 2, 1 - y)
        // The shared GLB material multiplies vertex and instance colours.
        // Match the kit's variation from shaded stems to sunlit leaf tips.
        const tone = (y ? 178 : 77) + (i % 3) * 23
        color.push(tone, tone, tone)
      }
      indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
    }
  }
  if (groundcover) {
    ring(8, 0.39, 0.38, 0.21)
    ring(5, 0.28, 0.56, 0.23)
    ring(3, 0.14, 0.73, 0.19)
  } else ring(6, 0.32, 0.66, 0.32)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Uint8BufferAttribute(color, 3, true))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

type Batch = { mesh: T.Mesh; matrices: T.Matrix4[]; bases: T.Matrix4[]; colors: T.Color[] }

// Each court keeps its slab, lines, backboards and posts together. Only
// the paint (originally 4–11 cm above the ground) changes elevation.
function sportsGeometry(mesh: T.Mesh, frame: T.Matrix4, court: boolean, paint: boolean) {
  const geometry = mesh.geometry.clone()
  const positions = geometry.getAttribute('position')
  const inverse = frame.clone().invert()
  const point = new T.Vector3()
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
    if (court) {
      const placement = courts.find(({ source }) => Math.abs(point.z - source) < 12)!
      // The only vertices beyond the white lines are the slab corners.
      point.z = placement.z + T.MathUtils.clamp(point.z - placement.source, -courtHalfDepth, courtHalfDepth)
    }
    if (paint && Math.abs(point.y - (court ? -0.79 : -0.99)) < (court ? 0.02 : 0.03)) {
      const top = point.y > (court ? -0.79 : -0.99)
      point.y = floor(point.x, point.z) + (top ? 0.004 : -0.004)
    }
    point.applyMatrix4(inverse)
    positions.setXYZ(i, point.x, point.y, point.z)
  }
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

// A shared roof or storey can span two teaching blocks. A sphere around
// both also covers the gap between them. The campus root is static and all
// instance matrices are in world space. Test each pass without changing the
// instance order, so a building outside the camera can still cast a shadow.
function boundHallBatch(mesh: T.InstancedMesh) {
  const geometry = mesh.geometry
  if (!geometry.boundingBox) geometry.computeBoundingBox()
  const matrix = new T.Matrix4()
  const boxes: T.Box3[] = []
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix)
    boxes.push(geometry.boundingBox!.clone().applyMatrix4(matrix).expandByScalar(0.01))
  }
  mesh.intersectsFrustum = (frustum) => {
    if (!frustum.intersectsObject(mesh)) return false
    for (const box of boxes) if (frustum.intersectsBox(box)) return true
    return false
  }
}

export function sepangBatches(models: T.Object3D[], dress: (m: T.MeshStandardMaterial) => void) {
  const batches = new Map<string, Batch>()
  const identity = new T.Matrix4()
  const seat = new T.Matrix4().makeTranslation(gardenSeatShift.x, gardenSeatShift.y, gardenSeatShift.z)
  // Recenter the packed court node to keep the revised positions inside
  // the normalized 16-bit range of the original Meshopt attributes.
  const courtFrame = new T.Matrix4().makeTranslation(0, 0, courts[1].z - courts[1].source)
  function queue(o: T.Object3D, frame: T.Matrix4, key: string, tint?: [number, number, number]) {
    if (!(o instanceof T.Mesh)) return
    const m = o.material as T.MeshStandardMaterial
    const id = key + ':' + o.geometry.uuid + ':' + m.uuid
    const set: Batch = batches.get(id) ?? { mesh: o, matrices: [], bases: [], colors: [] }
    // Meshopt's dequantization scale belongs to the GLB node. The distant
    // trunks and leaf cards use unscaled world-space metres.
    set.matrices.push(frame.clone().multiply(o.matrixWorld))
    if (m.name === 'KitPalm' || m.name === 'kit-foliage-shrub') set.bases.push(frame)
    if (tint) {
      const color = m.name === 'KitBark' ? new T.Color(0.34, 0.27, 0.22) : new T.Color(...tint)
      set.colors[set.matrices.length - 1] = color
    }
    batches.set(id, set)
  }
  for (const [i, scene] of models.entries()) {
    scene.updateMatrixWorld(true)
    if (i < 3) {
      // The A-wing and LY prototype instances straddle both shores. Batching
      // across the water used to pull the entire row into the shadow pass.
      scene.traverse((o) => {
        const frame = o.parent?.name === 'LakeGardens_Benches' ? seat
          : o.parent?.name === 'Courts_Courts' ? courtFrame : identity
        // Keep the dense louvres and curved tiles together per building.
        // The primitive name can refer to A1 even on A5, so use the GLB node.
        const block = i === 0 && o.parent?.name.match(/^(A[1245])_(?:[EW]_)?(Pale|Petals)/)
        const local = block && o instanceof T.Mesh &&
          o.material.name === (block[2] === 'Pale' ? 'CampusRed' : 'CampusTiles')
        queue(o, frame, local ? block[1] : i + (o.matrixWorld.elements[14] < 0 ? ':west' : ':east'))
      })
    } else {
      const crown = scene.getObjectByName('Kit_Shrub_Crown') as T.Mesh
      const border = new T.Mesh(leafCards(true), crown.material)
      for (const [area, items] of Object.entries({ forecourt, lakeside, beds }))
        for (const { name, x, z, angle, scale = 1, heightScale = 1, tint } of items) {
          const item = name === 'Groundcover' ? border : scene.getObjectByName('Kit_' + name)!
          const frame = new T.Matrix4().makeRotationY(angle)
          frame.scale(new T.Vector3(scale, scale * heightScale, scale)).setPosition(x, floor(x, z), z)
          item.traverse((o) => queue(o, frame, area, tint))
        }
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
  const stem = distantStem(), shrub = leafCards()
  const treated = new Set<T.MeshStandardMaterial>()
  const ranges: { close: T.InstancedMesh; far?: T.InstancedMesh; limit: number }[] = []
  function add(g: T.BufferGeometry, m: T.MeshStandardMaterial, frames: T.Matrix4[], colors: T.Color[]) {
    const instance = new T.InstancedMesh(g, m, frames.length)
    frames.forEach((matrix, i) => instance.setMatrixAt(i, matrix))
    colors.forEach((color, i) => instance.setColorAt(i, color))
    instance.receiveShadow = instance.castShadow = true
    instance.computeBoundingSphere()
    root.add(instance)
    return instance
  }
  for (const { mesh, matrices, bases, colors } of batches.values()) {
    const m = mesh.material as T.MeshStandardMaterial
    if (!treated.has(m)) {
      dress(m)
      treated.add(m)
    }
    const court = mesh.parent?.name === 'Courts_Courts'
    const paint = m.name === 'CampusPale' && (court || mesh.name.startsWith('Athletics_Track_'))
    const geometry = court || paint ? sportsGeometry(mesh, matrices[0], court, paint) : mesh.geometry
    const close = add(geometry, m, matrices, colors)
    if (bases.length) {
      const palm = m.name === 'KitPalm'
      const far = add(palm ? stem : shrub, m, bases, colors)
      far.visible = false
      ranges.push({ close, far, limit: palm ? 82 : 58 })
    } else if (mesh.name === 'Kit_Shrub_Wood') {
      ranges.push({ close, limit: 58 })
    } else if (
      (m.name === 'CampusAlu' || m.name === 'SepangTeak') &&
      /_(Arcade|Pale|Crown|Brick)\d+_\d+_\d+_[01]_0_\d+$/.test(mesh.name)
    ) {
      // Storey window bars and end slats are 4–10 cm thick. Exclude shops,
      // gallery roofs, stair rails, island decking and structural metalwork.
      ranges.push({ close, limit: 210 })
    }
    if (/^A[1-5][EW]?_/.test(mesh.name)) boundHallBatch(close)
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
