import assert from 'node:assert/strict'

export async function checkGuide(server, stops) {
  const { destinations, compass, mapView, callouts, campusPlan } = await server.ssrLoadModule('/src/scene/sepangMap.ts')
  const { malaysia } = await server.ssrLoadModule('/src/scene/malaysiaTerrain.ts')
  const rose = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
  for (let i = -32; i <= 32; i++) assert.equal(compass(i * Math.PI / 4), rose[(i + 32) % 8])

  const [gate] = stops
  const fromGate = destinations(gate[1], gate[2])
  assert.equal(fromGate.length, stops.length)
  assert.equal(fromGate.find(p => p.name === '芙蓉桥').metres, 407)
  assert.equal(fromGate.find(p => p.name === '教学连廊').direction, '西北')
  assert.equal(fromGate.find(p => p.name === '学生公寓').direction, '东北')
  assert.equal(callouts.length, stops.length)
  for (const [id, [name, x, z]] of stops.entries()) {
    const list = destinations(x, z)
    assert.deepEqual([list[0].name, list[0].metres], [name, 0])
    assert(list.every((p, i) => !i || p.metres >= list[i - 1].metres))
    assert(list.every(p => stops[p.id][0] === p.name), 'sorting must preserve the original teleport index')
    const a = callouts[id]
    assert.deepEqual([a.id, a.name, a.x, a.y], [id, name, z, -x])
    for (const b of callouts.slice(id + 1)) {
      const d = Math.hypot(a.x + a.dx - b.x - b.dx, a.y + a.dy - b.y - b.dy)
      assert(d >= 72, 'touch targets overlap at ' + name + ' and ' + b.name)
    }
  }
  // The meadow extends much farther west than the presets. Include every
  // reachable corner and still keep the whole set of destinations in view.
  for (const [x, z] of [...malaysia.boundary, [-32, 0], [320, -716], [693, 130]]) {
    const [left, top, width, height] = mapView(x, z)
    const inside = (u, v, r) => u >= left+r && v >= top+r && u <= left+width-r && v <= top+height-r
    assert(inside(z, -x, 46))
    for (const a of callouts) assert(inside(a.x + a.dx, a.y + a.dy, 27))
  }
  const plan = campusPlan()
  assert(!/undefined|NaN|Infinity/.test(plan))
  for (const [x, z] of malaysia.waters[0].points) assert(plan.includes(z + ',' + -x))
}
