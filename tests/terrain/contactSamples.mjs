// Sample *deformed* vertices from every visible rig part. A split shoe or hand
// may be distributed across several primitives and four weights per vertex.
import assert from 'node:assert/strict'
import { Group, Vector3 } from 'three'

// Scene indices select conversations. Cast IDs select costumes. The first
// conversation has two rigs with identical joint names, so check the visible
// skin and keep a separate player, helper and suitcase for every pairing.
export async function handoffPairs(load) {
  const { loader } = await load('engine')
  const { loadCast, bag } = await load('cast')
  const { loadPlayer } = await load('player')
  const { arrivalCast, welcomeActor } = await load('arrival')
  await loadCast()
  const { scene } = await loader.loadAsync('/char/Welcome.glb')
  const cast = welcome => arrivalCast(new Group(), () => {}, () => 0, welcome).helpers
  const helpers = cast(welcomeActor(scene))
  const [fallback] = cast()
  assert.equal(helpers.length, 3)
  assert.notEqual(helpers[0].root, fallback.root)
  const pairs = []
  for (const [index, rig, helper] of [
    [0,'Zhi',helpers[0]], [1,'WelcomeB',helpers[1]], [2,'WelcomeA',helpers[2]], [0,'WelcomeA',fallback],
  ]) {
    const { root } = helper
    const near = root.getObjectByName(rig+'_Near')
    assert.ok(near?.isSkinnedMesh && near.visible, rig+' missing visible near skin')
    assert.ok(near.skeleton.bones.includes(root.getObjectByName('PalmGrip').parent), rig+' palm on wrong skin')
    if (rig === 'Zhi') {
      for (const lod of ['Middle','Far']) {
        const mesh = root.getObjectByName('Zhi_'+lod)
        assert.ok(mesh?.isSkinnedMesh && !mesh.visible, 'Zhi '+lod+' missing or overlapping near skin')
      }
      const { skinIndex, skinWeight } = near.geometry.attributes
      const weighted = new Set()
      for (let i=0; i<skinIndex.count; i++) for (let j=0; j<skinIndex.itemSize; j++) {
        if (skinWeight.getComponent(i,j)>0) weighted.add(near.skeleton.bones[skinIndex.getComponent(i,j)].name)
      }
      for (const joint of ['EyeL','EyeR','BrowL','BrowR','SmileL','SmileR','Pass'])
        assert.ok(weighted.has('WelcomeA_'+joint), 'unbound Zhi '+joint)
    }
    const player = await loadPlayer()
    assert.ok(player.root.getObjectByName('Arrival_Near'), 'exercise the published student')
    const { root:box, grip, retract } = bag()
    retract(.039/.298)
    pairs.push({ index, rig, player, helper, box, grip })
  }
  return pairs
}

function matches(bone, region, side) {
  const area = bone.userData.contactRegion
  if (area) return area === region + side
  if (!bone.name.endsWith(side)) return false
  const key = bone.name.slice(bone.name.lastIndexOf('_') + 1, -1)
  return region === 'hand'
    ? /^(Hand|Curl|Fold|Thumb|Index|Middle|Ring|Pinky|Little|Palm)\d*$/.test(key)
    : /^(Foot|Toe|Toes|Ball|Forefoot|Heel)\d*$/.test(key)
}

export function contactParts(root, region, side) {
  const parts = []
  root.traverseVisible(mesh => {
    if (!mesh.isSkinnedMesh) return
    const { skinIndex, skinWeight } = mesh.geometry.attributes
    const relevant = mesh.skeleton.bones.map(bone => matches(bone, region, side))
    if (!relevant.includes(true)) return
    const indices = []
    for (let i = 0; i < skinIndex.count; i++) {
      let total = 0
      for (let j = 0; j < skinIndex.itemSize; j++) {
        if (relevant[skinIndex.getComponent(i,j)]) total += skinWeight.getComponent(i,j)
      }
      if (total >= .5) indices.push(i)
    }
    if (indices.length) parts.push({ mesh, indices })
  })
  assert.ok(parts.length, 'missing skinned ' + region + ' ' + side + ' on ' + root.name)
  return parts
}

// Capture the resting outsole once, then follow those exact vertices even
// when the body turns, rolls over the toe or leaves the ground.
export function soleSamples(root, side) {
  root.updateMatrixWorld(true)
  const sole = [], point = new Vector3()
  for (const { mesh, indices } of contactParts(root, 'sole', side)) {
    for (const i of indices) {
      mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld)
      if (point.y - root.matrixWorld.elements[13] < .02) sole.push({ mesh, i })
    }
  }
  assert.ok(sole.length >= 24, 'too few outsole samples on ' + root.name + ' ' + side)
  const vertex = ({ mesh, i }) => mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld)
  return { sole, vertex }
}
