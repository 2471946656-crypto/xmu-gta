// Probe the packed mesh in world coordinates. Includes GLB node scale and
// quantization, both of which are absent from the Blender source data.
import assert from 'node:assert/strict'
import * as T from 'three'

export function checkSepangHalls(scene, plan, floor, obstruction, root) {
  const ray = new T.Raycaster()
  const down = new T.Vector3(0, -1, 0)
  const north = new T.Vector3(1, 0, 0)
  function hit(x, y, z, dir = down, far = 60) {
    ray.set(new T.Vector3(x, y, z), dir)
    ray.far = far
    const point = ray.intersectObject(scene, true)[0]
    assert.ok(point, 'missing surface at ' + [x, y, z])
    return point
  }

  const [a3, x, z, y] = plan.labels.find(([name]) => name === 'A3')
  assert.deepEqual([a3, x, z, y], ['A3', 181.94, -22, 8.22])
  assert.deepEqual(plan.stairs, [[182.15, -22, -1, 16, 2.1], [213.85, -22, 1, 16, 2.1]])
  // The player walking straight from the steps stop can reach the lobby.
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 133; i++) {
      const a = 198 + side * (27 - .1*i)
      for (const b of [-4, -1, 0, 1, 4]) {
        assert(!obstruction(a, z+b), 'blocked A3 entrance ' + [a, z+b])
      }
    }
    const halfway = 198 + side * 19.05
    for (const u of [-9.8, -2.67, 2.67, 9.8]) {
      const rail = hit(halfway, 6, z+u, down, 2.4)
      assert.equal(rail.object.material.name, 'CampusAlu')
      assert(obstruction(halfway, z+u), 'visible handrail without collision')
    }
    for (const u of [-3.11, 3.11]) {
      assert(obstruction(198 + side * 13.77, z+u, .1), 'unblocked door jamb')
    }
    const posts = plan.walls.filter(([a, b, w]) =>
      w === 1.04 && Math.abs(a-198-side*15) < 1 && Math.abs(b-z) < 9,
    )
    assert.equal(posts.length, 6)
    for (const [a, b] of posts) {
      assert(obstruction(a, b))
      const h = floor(a, b)
      assert(Math.abs(h-4.54) < .002)
      const cap = hit(a, h+8, b)
      assert(Math.abs(cap.point.y - h - 7.60) < .01)
      const face = hit(a-1, h+1.5, b, north, 1)
      assert.equal(face.object.material.name, 'CampusPale')
      assert(face.distance > .53 && face.distance < .60)
    }
  }
  const front = hit(x-.2, 6.1, z+.86, north, 3.3)
  assert.equal(front.object.material.name, 'CampusGlass')
  assert(Math.abs(front.point.x-184.92) < .015)
  // From the upper steps' follow camera the canopy must not hide the
  // bottom horizontal strokes of 百 and 姓, even from the right-hand bay.
  const eye = new T.Vector3(176.7, 6.11, -18)
  for (const u of [-1.56, -.372]) {
    const dir = new T.Vector3(181.948, 8.952, z+u).sub(eye).normalize()
    const letter = hit(eye.x, eye.y, eye.z, dir, 8.5)
    assert.equal(letter.object.material.name, 'CampusInsignia')
  }
  const skylight = hit(198, 50, z+.7)
  assert.equal(skylight.object.material.name, 'CampusGlass')
  assert(skylight.point.y > 33.5 && skylight.point.y < 34.16)

  // GLTFLoader splits each multi-material mesh into primitive children.
  // Count its transforms once, and check they all share the tiled roof.
  const pavilions = [], petals = []
  scene.traverse((node) => {
    if (!node.isGroup) return
    if (/^A[1245]_Pavilion/.test(node.name)) pavilions.push(node)
    if (/^A[1245]_Petals/.test(node.name)) petals.push(node)
  })
  assert.equal(pavilions.length, 16)
  assert.equal(petals.length, 4)
  function tiles(group) {
    const tile = group.children.find((o) => o.material?.name === 'CampusTiles')
    assert(tile?.geometry, group.name)
    return tile.geometry
  }
  assert.equal(new Set(pavilions.map(tiles)).size, 1)
  assert.equal(new Set(petals.map(tiles)).size, 1)

  // Each large roof is independently visible. Small pavilions are still
  // instanced across buildings, but their enclosing sphere spans empty sky.
  const roofs = root.children.filter((o) => o.geometry === tiles(petals[0]))
  assert.equal(roofs.length, 4)
  assert(roofs.every((o) => o.count === 1))
  const grouped = root.children.filter((o) => o.geometry === tiles(pavilions[0]))
  assert.equal(grouped.length, 2)
  const camera = new T.OrthographicCamera(-.5, .5, .5, -.5, .1, 4)
  const view = (point) => {
    camera.position.copy(point)
    camera.position.z += 2
    camera.updateMatrixWorld()
    return new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
  }
  const matrix = new T.Matrix4()
  for (const mesh of grouped) {
    const gap = view(mesh.boundingSphere.center)
    assert.equal(mesh.count, 8)
    assert(gap.intersectsObject(mesh))
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      const corner = new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, 0)
      assert(mesh.intersectsFrustum(view(corner.applyMatrix4(matrix))))
      assert(!mesh.intersectsFrustum(gap))
      assert.equal(mesh.count, 8)
    }
  }

  for (const [key, a, b, width] of [
    ['A1', 150, -180, 56], ['A2', 175, -111, 52],
    ['A4', 195, 65, 48], ['A5', 182, 137, 52],
  ]) {
    const centre = hit(a, 50, b+.7)
    assert.equal(centre.object.material.name, 'CampusGlass', key)
    assert(Math.abs(centre.point.y - 21.02) < .01)
    for (const du of [-1, 1]) {
      for (const dv of [-1, 1]) {
        const edge = hit(a+dv*7.77, 50, b+du*(width/2-2.48))
        assert(Math.abs(edge.point.y-24.77) < .012, key + ' pavilion')
        for (const [r, h] of [[.48, 1.625], [.69, 3.21], [.91, 5.367]]) {
          const t = (1-r/Math.SQRT2)/2
          const tile = hit(a+dv*19*t, 50, b+du*width*t)
          assert.equal(tile.object.material.name, 'CampusTiles', key + ' roof')
          assert(Math.abs(tile.point.y-20.1-h) < .10, key + ' curved tile height')
        }
      }
    }
  }
  console.log('Verified A3 door, double colonnade, 16 pavilions and 48 fan roof contacts')
}
