import assert from 'node:assert/strict'
import test from 'node:test'
import { createMultiplayerServer, validateNickname } from '../server/index.mjs'

function openWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url)
    const queue = []
    const waiters = []
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data))
      if (waiters.length) waiters.shift()(msg)
      else queue.push(msg)
    })
    const next = (type) => new Promise((res, rej) => {
      const pull = () => {
        if (queue.length) {
          const item = queue.shift()
          if (!type || item.type === type) return res(item)
        }
        const timer = setTimeout(() => rej(new Error(`timeout waiting for ${type}`)), 2500)
        waiters.push((item) => {
          clearTimeout(timer)
          if (!type || item.type === type) res(item)
          else pull()
        })
      }
      pull()
    })
    ws.addEventListener('open', () => resolve({ ws, next, send: (o) => ws.send(JSON.stringify(o)) }), { once: true })
    ws.addEventListener('error', (e) => reject(e), { once: true })
  })
}

test('validateNickname enforces length and safe characters', () => {
  assert.equal(validateNickname('').ok, false)
  assert.equal(validateNickname('a').ok, false)
  assert.equal(validateNickname('a'.repeat(17)).ok, false)
  assert.equal(validateNickname('<script>').ok, false)
  assert.equal(validateNickname('  嘉庚晚风  ').name, '嘉庚晚风')
})

test('multiplayer relay enforces unique nicknames, relays state, and frees names on leave', async () => {
  const { server } = createMultiplayerServer()
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const { port } = server.address()
  const base = `http://127.0.0.1:${port}`
  const wsUrl = `ws://127.0.0.1:${port}/ws`

  try {
    const a = await openWs(wsUrl)
    a.send({ type: 'join', name: '嘉庚晚风', x: 0, y: 0, z: -20, yaw: 0, speed: 0, ride: false, busId: null, mode: 0 })
    const wa = await a.next('welcome')
    assert.equal(wa.name, '嘉庚晚风')
    assert.equal(wa.online, 1)

    // HTTP pre-check rejects duplicate (case-insensitive)
    const chk = await fetch(`${base}/api/check-name?name=${encodeURIComponent('嘉庚晚风')}`).then((r) => r.json())
    assert.equal(chk.available, false)
    assert.equal(chk.reason, 'taken')

    // Second socket tries duplicate name -> rejected
    const b = await openWs(wsUrl)
    b.send({ type: 'join', name: '嘉庚晚风', x: 1, y: 0, z: -20, yaw: 0, speed: 0, ride: false, busId: null, mode: 0 })
    const err = await b.next('join_error')
    assert.equal(err.reason, 'taken')

    // Unique name succeeds and both see each other
    b.send({ type: 'join', name: '敬贤车神', x: 2, y: 0, z: -22, yaw: 0.5, speed: 3, ride: true, busId: null, mode: 0 })
    const wb = await b.next('welcome')
    assert.equal(wb.online, 2)
    assert.equal(wb.players.length, 1)
    assert.equal(wb.players[0].name, '嘉庚晚风')
    const joinEv = await a.next('join')
    assert.equal(joinEv.player.name, '敬贤车神')

    // State relay reaches peer
    b.send({ type: 'state', x: 5, y: 0, z: -40, yaw: 1.2, speed: 4.5, ride: true, busId: null, mode: 0 })
    const st = await a.next('state')
    assert.equal(st.x, 5)
    assert.equal(st.z, -40)
    assert.equal(st.ride, true)

    // Disconnect frees nickname so a third client can claim it
    a.ws.close()
    const lv = await b.next('leave')
    assert.equal(lv.name, '嘉庚晚风')
    const chkFree = await fetch(`${base}/api/check-name?name=${encodeURIComponent('嘉庚晚风')}`).then((r) => r.json())
    assert.equal(chkFree.available, true)
    b.ws.close()
  } finally {
    await new Promise((r) => server.close(r))
  }
})
