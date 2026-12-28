// Zero-dependency Node.js 22 HTTP + RFC-6455 WebSocket relay server for XMU GTA multiplayer.
// Runs on 127.0.0.1:3001 behind Nginx (/ws and /api/). Enforces unique nicknames atomically.
import http from 'node:http'
import crypto from 'node:crypto'
import { URL } from 'node:url'

const WS_MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const MAX_PAYLOAD = 8192
const MAX_CLIENTS = 120
const CONTROL_RE = /[\u0000-\u001f\u007f<>]/

/** Validate and normalize a player nickname (2..16 chars, no control chars or angle brackets). */
export function validateNickname(raw) {
  if (typeof raw !== 'string') {
    return { ok: false, reason: 'invalid', message: '昵称格式无效' }
  }
  const name = raw.trim().replace(/\s+/g, ' ')
  const chars = [...name].length
  if (chars < 2) {
    return { ok: false, reason: 'short', message: '昵称至少需要 2 个字符' }
  }
  if (chars > 16) {
    return { ok: false, reason: 'long', message: '昵称最多 16 个字符' }
  }
  if (CONTROL_RE.test(name)) {
    return { ok: false, reason: 'chars', message: '昵称不能包含特殊控制字符或 < >' }
  }
  return { ok: true, name, normalized: name.toLowerCase() }
}

function encodeWsFrame(opcode, payloadBuf) {
  const len = payloadBuf.length
  let header
  if (len < 126) {
    header = Buffer.alloc(2)
    header[0] = 0x80 | opcode
    header[1] = len
  } else if (len < 65536) {
    header = Buffer.alloc(4)
    header[0] = 0x80 | opcode
    header[1] = 126
    header.writeUInt16BE(len, 2)
  } else {
    header = Buffer.alloc(10)
    header[0] = 0x80 | opcode
    header[1] = 127
    header.writeBigUInt64BE(BigInt(len), 2)
  }
  return Buffer.concat([header, payloadBuf])
}

function clampNum(v, lo, hi, fallback = 0) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback
}

function sanitizeState(msg) {
  return {
    x: clampNum(msg.x, -4000, 4000, 0),
    y: clampNum(msg.y, -100, 500, 0),
    z: clampNum(msg.z, -4000, 4000, 0),
    yaw: clampNum(msg.yaw, -1000, 1000, 0),
    speed: clampNum(msg.speed, -10, 30, 0),
    ride: Boolean(msg.ride),
    busId: typeof msg.busId === 'string' && msg.busId.length <= 24 ? msg.busId : null,
    mode: clampNum(msg.mode, 0, 2, 0) | 0,
  }
}

export function createMultiplayerServer() {
  /** @type {Map<string, any>} */
  const clients = new Map()
  /** @type {Map<string, string>} normalizedName -> clientId */
  const usedNames = new Map()

  function sendJson(client, obj) {
    if (client.closed || client.socket.destroyed) return
    try {
      client.socket.write(encodeWsFrame(0x1, Buffer.from(JSON.stringify(obj))))
    } catch {
      dropClient(client)
    }
  }

  function broadcast(obj, exceptId = null) {
    const frame = encodeWsFrame(0x1, Buffer.from(JSON.stringify(obj)))
    for (const c of clients.values()) {
      if (c.id === exceptId || c.closed || c.socket.destroyed || !c.name) continue
      try {
        c.socket.write(frame)
      } catch {
        dropClient(c)
      }
    }
  }

  function dropClient(client) {
    if (client.closed) return
    client.closed = true
    clients.delete(client.id)
    if (client.normalizedName && usedNames.get(client.normalizedName) === client.id) {
      usedNames.delete(client.normalizedName)
    }
    try {
      client.socket.destroy()
    } catch {}
    if (client.name) {
      broadcast({ type: 'leave', id: client.id, name: client.name, online: onlineList().length })
    }
  }

  function onlineList() {
    const list = []
    for (const c of clients.values()) {
      if (c.name) list.push({ id: c.id, name: c.name, ...c.state })
    }
    return list
  }

  function handleMessage(client, rawText) {
    let msg
    try {
      msg = JSON.parse(rawText)
    } catch {
      return
    }
    if (!msg || typeof msg !== 'object') return

    if (msg.type === 'join') {
      if (client.name) {
        sendJson(client, { type: 'welcome', id: client.id, name: client.name, players: onlineList().filter((p) => p.id !== client.id), online: onlineList().length })
        return
      }
      if (onlineList().length >= MAX_CLIENTS) {
        sendJson(client, { type: 'join_error', reason: 'full', message: '当前在线人数已满，请稍后再试' })
        return
      }
      const check = validateNickname(msg.name)
      if (!check.ok) {
        sendJson(client, { type: 'join_error', reason: check.reason, message: check.message })
        return
      }
      if (usedNames.has(check.normalized)) {
        sendJson(client, { type: 'join_error', reason: 'taken', message: '该昵称已被使用，请换一个不同的昵称' })
        return
      }
      client.name = check.name
      client.normalizedName = check.normalized
      client.state = sanitizeState(msg)
      client.seatSeed = crypto.randomInt(0, 72)
      usedNames.set(check.normalized, client.id)
      const others = onlineList().filter((p) => p.id !== client.id)
      sendJson(client, {
        type: 'welcome',
        id: client.id,
        name: client.name,
        seatSeed: client.seatSeed,
        online: others.length + 1,
        players: others,
      })
      broadcast({
        type: 'join',
        online: others.length + 1,
        player: { id: client.id, name: client.name, seatSeed: client.seatSeed, ...client.state },
      }, client.id)
      return
    }

    if (msg.type === 'state' && client.name) {
      const now = Date.now()
      if (now - client.lastStateAt < 32) return
      client.lastStateAt = now
      client.state = sanitizeState(msg)
      broadcast({ type: 'state', id: client.id, ...client.state }, client.id)
    }
  }

  function jsonRes(res, status, data) {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(data))
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    if (url.pathname === '/api/health') {
      const list = onlineList()
      return jsonRes(res, 200, { ok: true, online: list.length })
    }
    if (url.pathname === '/api/online') {
      const list = onlineList()
      return jsonRes(res, 200, { ok: true, online: list.length, names: list.map((p) => p.name) })
    }
    if (url.pathname === '/api/check-name') {
      const check = validateNickname(url.searchParams.get('name') || '')
      if (!check.ok) {
        return jsonRes(res, 200, { ok: false, available: false, reason: check.reason, message: check.message })
      }
      if (usedNames.has(check.normalized)) {
        return jsonRes(res, 200, { ok: true, available: false, reason: 'taken', message: '该昵称已被使用，请换一个不同的昵称', normalized: check.normalized })
      }
      return jsonRes(res, 200, { ok: true, available: true, name: check.name, normalized: check.normalized })
    }
    jsonRes(res, 404, { ok: false, message: 'Not Found' })
  })

  server.on('upgrade', (req, socket) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    if (url.pathname !== '/ws') {
      socket.destroy()
      return
    }
    const key = req.headers['sec-websocket-key']
    if (typeof key !== 'string' || !key.length) {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n')
      socket.destroy()
      return
    }
    const accept = crypto.createHash('sha1').update(key + WS_MAGIC).digest('base64')
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    )
    socket.setNoDelay(true)

    const client = {
      id: crypto.randomUUID().slice(0, 12),
      socket,
      name: '',
      normalizedName: '',
      seatSeed: 0,
      state: sanitizeState({}),
      lastStateAt: 0,
      alive: true,
      closed: false,
      buffer: Buffer.alloc(0),
    }
    clients.set(client.id, client)

    socket.on('data', (chunk) => {
      client.alive = true
      client.buffer = Buffer.concat([client.buffer, chunk])
      while (client.buffer.length >= 2 && !client.closed) {
        const b0 = client.buffer[0]
        const b1 = client.buffer[1]
        const opcode = b0 & 0x0f
        const masked = (b1 & 0x80) !== 0
        let len = b1 & 0x7f
        let offset = 2
        if (!masked) {
          dropClient(client)
          return
        }
        if (len === 126) {
          if (client.buffer.length < 4) return
          len = client.buffer.readUInt16BE(2)
          offset = 4
        } else if (len === 127) {
          if (client.buffer.length < 10) return
          const bigLen = client.buffer.readBigUInt64BE(2)
          if (bigLen > BigInt(MAX_PAYLOAD)) {
            dropClient(client)
            return
          }
          len = Number(bigLen)
          offset = 10
        }
        if (len > MAX_PAYLOAD) {
          dropClient(client)
          return
        }
        if (client.buffer.length < offset + 4 + len) return
        const mask = client.buffer.subarray(offset, offset + 4)
        const data = Buffer.from(client.buffer.subarray(offset + 4, offset + 4 + len))
        client.buffer = client.buffer.subarray(offset + 4 + len)
        for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3]

        if (opcode === 0x8) {
          try { socket.write(encodeWsFrame(0x8, Buffer.alloc(0))) } catch {}
          dropClient(client)
          return
        }
        if (opcode === 0x9) {
          try { socket.write(encodeWsFrame(0xa, data)) } catch {}
          continue
        }
        if (opcode === 0xa) {
          client.alive = true
          continue
        }
        if (opcode === 0x1) {
          handleMessage(client, data.toString('utf8'))
        }
      }
    })

    socket.on('close', () => dropClient(client))
    socket.on('error', () => dropClient(client))
    socket.on('end', () => dropClient(client))
  })

  const pingTimer = setInterval(() => {
    for (const c of [...clients.values()]) {
      if (!c.alive) {
        dropClient(c)
        continue
      }
      c.alive = false
      try {
        c.socket.write(encodeWsFrame(0x9, Buffer.alloc(0)))
      } catch {
        dropClient(c)
      }
    }
  }, 25000)
  pingTimer.unref()

  server.on('close', () => clearInterval(pingTimer))
  return { server, clients, usedNames, onlineList }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 3001)
  const host = process.env.HOST || '127.0.0.1'
  const { server } = createMultiplayerServer()
  server.listen(port, host, () => {
    console.log(`[xmu-gta-mp] listening on http://${host}:${port} (ws: /ws)`)
  })
}
