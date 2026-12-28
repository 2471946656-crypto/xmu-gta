import * as T from 'three'
import { world } from './engine'
import { classmate, type StudentPose } from './cast'
import { cycle } from './transport'

export type GameSession = {
  mode: 'solo' | 'online'
  nickname: string
  wsUrl?: string
}

type PlayerSnapshot = {
  id: string
  name: string
  seatSeed?: number
  x: number
  y: number
  z: number
  yaw: number
  speed: number
  ride: boolean
  busId: string | null
  mode: number
}

type RemoteActor = {
  id: string
  name: string
  root: T.Group
  actor: ReturnType<typeof classmate>
  bike: T.Group
  pose: StudentPose
  tag: T.Sprite
  tagCanvas: HTMLCanvasElement
  tagTex: T.CanvasTexture
  lastTagKey: string
  targetX: number
  targetY: number
  targetZ: number
  targetYaw: number
  x: number
  y: number
  z: number
  yaw: number
  speed: number
  ride: boolean
  busId: string | null
}

function paintNameTag(canvas: HTMLCanvasElement, name: string, status: '' | 'bike' | 'bus') {
  const c = canvas.getContext('2d')!
  c.clearRect(0, 0, canvas.width, canvas.height)
  const badge = status === 'bike' ? ' · 骑行' : status === 'bus' ? ' · 公交中' : ''
  const label = name + badge
  c.font = 'bold 28px "PingFang SC","Noto Sans CJK SC",system-ui,sans-serif'
  const w = Math.min(canvas.width - 16, Math.max(128, Math.ceil(c.measureText(label).width) + 46))
  const x = (canvas.width - w) / 2
  const y = 10
  const h = 48
  c.fillStyle = status === 'bus' ? 'rgba(11, 102, 128, 0.90)' : 'rgba(14, 24, 34, 0.86)'
  c.beginPath()
  c.roundRect(x, y, w, h, 24)
  c.fill()
  c.strokeStyle = status === 'bus' ? 'rgba(122, 232, 200, 0.8)' : 'rgba(255, 198, 82, 0.78)'
  c.lineWidth = 3
  c.stroke()
  c.fillStyle = status === 'bus' ? '#9bf5dd' : '#ffffff'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(label, canvas.width / 2, y + h / 2 + 1, w - 26)
}

function makeOnlineHud(selfName: string) {
  const box = document.createElement('div')
  box.style.cssText =
    'position:fixed;top:92px;right:3%;z-index:8;pointer-events:auto;font:13px system-ui,-apple-system,sans-serif;color:#fff;text-shadow:none;'
  const pill = document.createElement('button')
  pill.type = 'button'
  pill.style.cssText =
    'display:flex;align-items:center;gap:7px;padding:7px 12px;border-radius:999px;border:1px solid rgba(255,206,103,.42);background:rgba(12,24,34,.82);backdrop-filter:blur(10px);color:#fff;font:600 12.5px system-ui,sans-serif;cursor:pointer;'
  const dot = document.createElement('span')
  dot.style.cssText = 'width:8px;height:8px;border-radius:50%;background:#4be2a8;box-shadow:0 0 8px #4be2a8;'
  const text = document.createElement('span')
  text.textContent = `在线 1 人 · ${selfName}`
  pill.append(dot, text)

  const panel = document.createElement('div')
  panel.style.cssText =
    'display:none;margin-top:6px;padding:10px 12px;min-width:168px;max-height:220px;overflow:auto;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(10,18,28,.9);backdrop-filter:blur(12px);'
  pill.onclick = () => {
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none'
  }
  box.append(pill, panel)
  document.body.append(box)

  return {
    setStatus(online: boolean, names: string[], hidden: boolean) {
      box.style.display = hidden ? 'none' : 'block'
      dot.style.background = online ? '#4be2a8' : '#ff7266'
      dot.style.boxShadow = online ? '0 0 8px #4be2a8' : '0 0 8px #ff7266'
      text.textContent = online ? `在线 ${names.length} 人 · ${selfName}` : '联机已断开'
      panel.replaceChildren()
      for (const n of names) {
        const row = document.createElement('div')
        row.style.cssText = 'padding:3px 0;font-size:12.5px;color:' + (n === selfName ? '#ffcf6b' : '#e8eef2') + ';'
        row.textContent = n === selfName ? `${n}（我）` : n
        panel.append(row)
      }
    },
    destroy() {
      box.remove()
    },
  }
}

export function defaultWsUrl() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${location.host}/ws`
}

export type MultiplayerHandle = {
  connected: () => boolean
  update: (
    t: number,
    dt: number,
    self: { x: number; y: number; z: number; yaw: number; speed: number; ride: boolean; busId: string | null; mode: number },
    hudHidden: boolean,
  ) => string | undefined
  destroy: () => void
}

export function createMultiplayer(
  session: GameSession | undefined,
  studentsTemplate: T.Group | undefined,
): MultiplayerHandle {
  if (!session || session.mode !== 'online' || typeof WebSocket === 'undefined' || typeof document === 'undefined') {
    return {
      connected: () => false,
      update: () => undefined,
      destroy: () => {},
    }
  }

  const wsUrl = session.wsUrl || defaultWsUrl()
  const hud = makeOnlineHud(session.nickname)
  const remotes = new Map<string, RemoteActor>()
  let ws: WebSocket | null = null
  let isConnected = false
  let pendingToast: string | undefined
  let lastSend = 0
  let destroyed = false
  let lastHudHidden = false

  function refreshHud() {
    const names = [session!.nickname, ...[...remotes.values()].map((r) => r.name)]
    hud.setStatus(isConnected, names, lastHudHidden)
  }

  function addRemote(p: PlayerSnapshot) {
    if (!studentsTemplate || remotes.has(p.id)) return
    const root = new T.Group()
    root.name = `RemotePlayer_${p.id}`
    const seed = (p.seatSeed ?? Math.abs([...p.id].reduce((a, ch) => a + ch.charCodeAt(0), 0))) % 72
    const actor = classmate(seed, studentsTemplate, false)
    const bike = cycle().g
    bike.visible = p.ride
    root.add(actor.root, bike)

    const tagCanvas = document.createElement('canvas')
    tagCanvas.width = 448
    tagCanvas.height = 68
    const status: '' | 'bike' | 'bus' = p.busId ? 'bus' : p.ride ? 'bike' : ''
    paintNameTag(tagCanvas, p.name, status)
    const tagTex = new T.CanvasTexture(tagCanvas)
    tagTex.colorSpace = T.SRGBColorSpace
    const tagMat = new T.SpriteMaterial({ map: tagTex, transparent: true, depthTest: false })
    const tag = new T.Sprite(tagMat)
    tag.scale.set(2.45, 0.37, 1)
    tag.position.set(0, 2.18, 0)
    tag.renderOrder = 10
    root.add(tag)

    root.position.set(p.x, p.y, p.z)
    world.add(root)
    remotes.set(p.id, {
      id: p.id,
      name: p.name,
      root,
      actor,
      bike,
      pose: { turn: 0, air: 0, vertical: 0, gaze: 0 },
      tag,
      tagCanvas,
      tagTex,
      lastTagKey: p.name + status,
      targetX: p.x,
      targetY: p.y,
      targetZ: p.z,
      targetYaw: p.yaw,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      speed: p.speed,
      ride: p.ride,
      busId: p.busId,
    })
  }

  function removeRemote(id: string) {
    const r = remotes.get(id)
    if (!r) return
    r.root.removeFromParent()
    r.tagTex.dispose()
    ;(r.tag.material as T.Material).dispose()
    remotes.delete(id)
  }

  const startJoin = (self: { x: number; y: number; z: number; yaw: number; speed: number; ride: boolean; busId: string | null; mode: number }) => {
    try {
      ws = new WebSocket(wsUrl)
    } catch {
      pendingToast = '联机服务器暂不可用，当前为本地漫游'
      refreshHud()
      return
    }
    ws.onopen = () => {
      if (destroyed) return
      ws!.send(JSON.stringify({ type: 'join', name: session.nickname, ...self }))
    }
    ws.onmessage = (ev) => {
      if (destroyed) return
      let msg: any
      try { msg = JSON.parse(String(ev.data)) } catch { return }
      if (msg.type === 'welcome') {
        isConnected = true
        for (const pl of msg.players || []) addRemote(pl)
        pendingToast = `已联机进入校园（在线 ${msg.online} 人）`
        refreshHud()
      } else if (msg.type === 'join_error') {
        pendingToast = msg.message || '昵称已被占用，请刷新重试'
        isConnected = false
        refreshHud()
      } else if (msg.type === 'join' && msg.player) {
        addRemote(msg.player)
        pendingToast = `${msg.player.name} 加入了校园`
        refreshHud()
      } else if (msg.type === 'state' && remotes.has(msg.id)) {
        const r = remotes.get(msg.id)!
        r.targetX = msg.x
        r.targetY = msg.y
        r.targetZ = msg.z
        r.targetYaw = msg.yaw
        r.speed = msg.speed
        r.ride = Boolean(msg.ride)
        r.busId = msg.busId || null
      } else if (msg.type === 'leave') {
        removeRemote(msg.id)
        if (msg.name) pendingToast = `${msg.name} 离开了校园`
        refreshHud()
      }
    }
    ws.onclose = () => {
      if (destroyed) return
      if (isConnected) pendingToast = '联机连接已断开，已切回本地漫游'
      isConnected = false
      refreshHud()
    }
    ws.onerror = () => {
      if (destroyed) return
      isConnected = false
      refreshHud()
    }
  }

  let started = false
  const onUnload = () => {
    try { ws?.close() } catch {}
  }
  window.addEventListener('beforeunload', onUnload)

  return {
    connected: () => isConnected,
    update(t, dt, self, hudHidden) {
      if (hudHidden !== lastHudHidden) {
        lastHudHidden = hudHidden
        refreshHud()
      }
      if (!started) {
        started = true
        startJoin(self)
      }
      if (isConnected && ws && ws.readyState === WebSocket.OPEN && t - lastSend >= 0.055) {
        lastSend = t
        ws.send(JSON.stringify({ type: 'state', ...self }))
      }
      const k = Math.min(1, dt * 12)
      for (const r of remotes.values()) {
        r.x += (r.targetX - r.x) * k
        r.y += (r.targetY - r.y) * k
        r.z += (r.targetZ - r.z) * k
        let dy = r.targetYaw - r.yaw
        while (dy > Math.PI) dy -= Math.PI * 2
        while (dy < -Math.PI) dy += Math.PI * 2
        r.yaw += dy * k

        const inBus = !!r.busId
        r.actor.root.visible = !inBus
        r.bike.visible = !inBus && r.ride
        r.root.position.set(r.x, r.y, r.z)
        r.root.rotation.y = r.yaw
        if (!inBus) {
          r.pose.seat = r.ride ? new T.Vector3(0, 0.84, -0.14) : undefined
          r.pose.uprightSeat = r.ride
          r.actor.pose(t, Math.abs(r.speed), false, false, undefined, undefined, r.pose)
        }
        const status: '' | 'bike' | 'bus' = inBus ? 'bus' : r.ride ? 'bike' : ''
        const tagKey = r.name + status
        if (tagKey !== r.lastTagKey) {
          paintNameTag(r.tagCanvas, r.name, status)
          r.tagTex.needsUpdate = true
          r.lastTagKey = tagKey
        }
        r.tag.position.y = inBus ? 3.55 : r.ride ? 2.45 : 2.18
      }
      const msg = pendingToast
      pendingToast = undefined
      return msg
    },
    destroy() {
      destroyed = true
      window.removeEventListener('beforeunload', onUnload)
      try { ws?.close() } catch {}
      for (const id of [...remotes.keys()]) removeRemote(id)
      hud.destroy()
    },
  }
}
