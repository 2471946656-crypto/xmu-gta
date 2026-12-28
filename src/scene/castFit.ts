import { Matrix4, SkinnedMesh, Vector3, MathUtils, type Group } from 'three'

// The original head scan ends just above the collar. Tuck the flared cut
// edge inside the closed neck before sharing the mesh across the crowd.
// Decode the bind pose: meshopt normalises each mesh into a different box.
export function fitCollars(scene: Group) {
  scene.updateMatrixWorld(true)
  const p = new Vector3()
  scene.traverse(mesh => {
    if (!(mesh instanceof SkinnedMesh)) return
    const { skeleton, geometry } = mesh
    const head = skeleton.bones.findIndex(b => b.name.endsWith('_Head'))
    if (head < 0) return
    const bind = new Matrix4().multiplyMatrices(skeleton.bones[head].matrixWorld, skeleton.boneInverses[head])
    const inv = bind.clone().invert()
    const { position: pos, uv } = geometry.attributes
    for (let i = 0; i < pos.count; i++) {
      // Finish stores the skin palette slot and the face roughness.
      if (Math.abs(uv.getX(i) - 1 / 16) > .001 || Math.abs(1 - uv.getY(i) - .53) > .005) continue
      p.fromBufferAttribute(pos, i).applyMatrix4(bind)
      if (p.y >= 1.543 || p.y < 1.485) continue
      const t = 1 - MathUtils.smoothstep(p.y, 1.498, 1.543)
      const r = Math.hypot(p.x / .052, (p.z - .006) / .055)
      const factor = 1 - t * Math.max(0, 1 - (.92 - .18 * t) / Math.max(.001, r))
      p.x *= factor
      p.z = (p.z - .006) * factor + .006
      p.applyMatrix4(inv)
      pos.setXYZ(i, p.x, p.y, p.z)
    }
    pos.needsUpdate = true
  })
}
