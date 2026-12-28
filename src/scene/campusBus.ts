import * as T from 'three'
import { loader, darkness, wetness, world } from './engine'
import {
  BUS_WHEEL_RADIUS,
  NANQIANG_ROUTE,
  busDoorWorldPoint,
  createBusFleet,
  estimateEtaSeconds,
  nearestStop,
  ringStopBell,
  stepBusSystem,
  stopWorldPoint,
  type BusPassengerState,
  type BusState,
  type StopRuntime,
  type YieldObstacle,
} from './busRoute'
import { createBusHud } from './busHud'

type BusRig = {
  state: BusState
  root: T.Group
  lod: T.LOD
  near: T.Object3D
  steerFL?: T.Object3D
  steerFR?: T.Object3D
  wheels: T.Object3D[]
  hinges: T.Object3D[]
  headMats: T.MeshStandardMaterial[]
  tailMats: T.MeshStandardMaterial[]
  leftBlinkMats: T.MeshStandardMaterial[]
  rightBlinkMats: T.MeshStandardMaterial[]
  ledCanvas: HTMLCanvasElement
  ledTex: T.CanvasTexture
  lastLed: string
  paxMeshes: T.Group[]
  playerProxy: T.Group
  pitch: number
  roll: number
  lastDoorUpdate: number
}

type WalkerNpc = {
  group: T.Group
  legs: [T.Object3D, T.Object3D]
  mode: 'wait' | 'board' | 'alight'
  busId: string
  stopIndex: number
  progress: number
  startX: number
  startZ: number
  targetX: number
  targetZ: number
  phase: number
}

type StopVisual = {
  stop: StopRuntime
  group: T.Group
  ledCanvas: HTMLCanvasElement
  ledTex: T.CanvasTexture
  lastLed: string
  waiters: T.Group[]
}

const SEAT_LOCAL_POS: [number, number, number][] = [
  // Local glTF coords (nose +X, right curbside +Z, ground Y=0).
  [1.02, 0.90, 0.34],
  [0.05, 0.90, -0.44], [0.05, 0.90, 0.0], [0.05, 0.90, 0.44],
  [-0.92, 0.90, -0.44], [-0.92, 0.90, 0.0], [-0.92, 0.90, 0.44],
  [-1.89, 0.90, -0.44], [-1.89, 0.90, 0.0], [-1.89, 0.90, 0.44],
  [1.02, 0.90, -0.34],
]

const SHIRT_COLORS = [0x24567a, 0xe8dfd0, 0x3b7a62, 0xb8523d, 0x5c8ab5, 0xd8a84a, 0x455365]
const PANT_COLORS = [0x252d36, 0x3f4c59, 0x5a5042, 0x2c3c4f]

function makeStudentFigure(colorSeed: number, seated = false) {
  const g = new T.Group()
  const shirt = new T.MeshStandardMaterial({ color: SHIRT_COLORS[colorSeed % SHIRT_COLORS.length], roughness: 0.76 })
  const pants = new T.MeshStandardMaterial({ color: PANT_COLORS[colorSeed % PANT_COLORS.length], roughness: 0.84 })
  const skin = new T.MeshStandardMaterial({ color: 0xe6be9e, roughness: 0.62 })
  const hair = new T.MeshStandardMaterial({ color: 0x1e1d20, roughness: 0.8 })
  const shoeMat = new T.MeshStandardMaterial({ color: 0xeceae4, roughness: 0.7 })
  const bagMat = new T.MeshStandardMaterial({ color: 0x213a4d, roughness: 0.8 })

  // Continuous torso, shoulders, neck, head, hair cap, and backpack with zero floating gaps.
  const hipY = seated ? 0.08 : 0.82
  const pelvis = new T.Mesh(new T.BoxGeometry(0.28, 0.14, 0.19), pants)
  pelvis.position.y = hipY + 0.04
  pelvis.castShadow = !seated
  g.add(pelvis)

  const torso = new T.Mesh(new T.CapsuleGeometry(0.145, 0.28, 6, 10), shirt)
  torso.scale.set(1.08, 1.0, 0.72)
  torso.position.y = hipY + 0.31
  torso.castShadow = !seated
  g.add(torso)

  const neck = new T.Mesh(new T.CylinderGeometry(0.046, 0.052, 0.1, 8), skin)
  neck.position.y = hipY + 0.56
  g.add(neck)

  const head = new T.Mesh(new T.SphereGeometry(0.112, 12, 10), skin)
  head.position.y = hipY + 0.68
  head.castShadow = !seated
  g.add(head)

  const cap = new T.Mesh(new T.SphereGeometry(0.118, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hair)
  cap.position.y = hipY + 0.695
  g.add(cap)

  const pack = new T.Mesh(new T.BoxGeometry(0.22, 0.3, 0.12), bagMat)
  pack.position.set(0, hipY + 0.32, -0.14)
  g.add(pack)

  // Arms hanging cleanly from shoulders.
  for (const side of [-1, 1]) {
    const arm = new T.Mesh(new T.CapsuleGeometry(0.042, 0.3, 4, 8), shirt)
    arm.position.set(side * 0.19, hipY + (seated ? 0.3 : 0.28), seated ? 0.1 : 0)
    if (seated) arm.rotation.x = -0.9
    else arm.rotation.z = side * 0.08
    arm.castShadow = !seated
    g.add(arm)
    const hand = new T.Mesh(new T.SphereGeometry(0.04, 8, 6), skin)
    hand.position.set(side * 0.20, hipY + (seated ? 0.2 : 0.09), seated ? 0.25 : 0)
    g.add(hand)
  }

  // Legs pivoted cleanly from the hip sockets so walking never detaches calves.
  const hipL = new T.Group()
  const hipR = new T.Group()
  hipL.position.set(-0.08, hipY + 0.02, 0)
  hipR.position.set(0.08, hipY + 0.02, 0)

  const addLeg = (pivot: T.Group) => {
    if (seated) {
      const thigh = new T.Mesh(new T.CapsuleGeometry(0.056, 0.28, 4, 8), pants)
      thigh.rotation.x = Math.PI / 2
      thigh.position.set(0, -0.01, 0.16)
      pivot.add(thigh)
      const calf = new T.Mesh(new T.CapsuleGeometry(0.048, 0.26, 4, 8), pants)
      calf.position.set(0, -0.17, 0.3)
      pivot.add(calf)
      const shoe = new T.Mesh(new T.BoxGeometry(0.09, 0.06, 0.16), shoeMat)
      shoe.position.set(0, -0.32, 0.33)
      pivot.add(shoe)
    } else {
      const leg = new T.Mesh(new T.CapsuleGeometry(0.056, 0.65, 5, 8), pants)
      leg.position.y = -0.38
      leg.castShadow = true
      pivot.add(leg)
      const shoe = new T.Mesh(new T.BoxGeometry(0.095, 0.07, 0.17), shoeMat)
      shoe.position.set(0, -0.78, 0.03)
      shoe.castShadow = true
      pivot.add(shoe)
    }
    g.add(pivot)
  }
  addLeg(hipL)
  addLeg(hipR)
  return { group: g, legs: [hipL, hipR] as [T.Object3D, T.Object3D] }
}

function paintLed(canvas: HTMLCanvasElement, text: string, accent = '#ffc652') {
  const c = canvas.getContext('2d')!
  c.fillStyle = '#0c1922'
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.strokeStyle = 'rgba(255,206,103,0.35)'
  c.lineWidth = 3
  c.strokeRect(3, 3, canvas.width - 6, canvas.height - 6)
  c.fillStyle = accent
  c.font = 'bold 34px "PingFang SC","Noto Sans CJK SC",system-ui,sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(text, canvas.width / 2, canvas.height / 2 + 1, canvas.width - 20)
}

function paintStopLed(canvas: HTMLCanvasElement, name: string, line2: string, color = '#ffc652') {
  const c = canvas.getContext('2d')!
  c.fillStyle = '#0d222e'
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.fillStyle = '#087c80'
  c.fillRect(0, 0, canvas.width, 54)
  c.fillStyle = '#ffffff'
  c.font = 'bold 28px "PingFang SC","Noto Sans CJK SC",system-ui,sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(`南强1线 · ${name}`, canvas.width / 2, 28, canvas.width - 24)
  c.fillStyle = color
  c.font = 'bold 30px "PingFang SC","Noto Sans CJK SC",system-ui,sans-serif'
  c.fillText(line2, canvas.width / 2, 102, canvas.width - 24)
}

function buildShelter(stop: StopRuntime, ground: (x: number, z: number) => number): StopVisual {
  const def = stop.def
  const g = new T.Group()
  g.name = 'BusStop_' + def.id
  const pos = stopWorldPoint(def, def.shelterOffset)
  const baseY = ground(pos.x, pos.z)
  g.position.set(pos.x, baseY, pos.z)
  // Align local +X along forward road tangent, +Z pointing back away from road (curb is -Z).
  g.rotation.y = Math.atan2(-def.fz, def.fx)

  const frameMat = new T.MeshStandardMaterial({ color: 0x124954, roughness: 0.42, metalness: 0.35 })
  const roofMat = new T.MeshStandardMaterial({ color: 0xf2f0e6, roughness: 0.55 })
  const trimMat = new T.MeshStandardMaterial({ color: 0xffc652, roughness: 0.4 })
  const glassMat = new T.MeshStandardMaterial({
    color: 0x7ec2d4, roughness: 0.14, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false,
  })
  const woodMat = new T.MeshStandardMaterial({ color: 0x8f6239, roughness: 0.72 })

  if (!def.hasBuiltShelter) {
    // Grounded curb pad with skirt so sloped verges never expose a floating bottom edge.
    const pad = new T.Mesh(new T.BoxGeometry(5.6, 0.24, 1.48), new T.MeshStandardMaterial({ color: 0xcfc9bd, roughness: 0.88 }))
    pad.position.set(0, -0.04, 0)
    pad.receiveShadow = true
    g.add(pad)
    const curbLine = new T.Mesh(new T.BoxGeometry(5.4, 0.015, 0.1), trimMat)
    curbLine.position.set(0, 0.085, -0.68)
    g.add(curbLine)

    // Two slender teal steel posts supporting a cantilevered awning toward the road (-Z).
    for (const px of [-2.2, 2.2]) {
      const post = new T.Mesh(new T.BoxGeometry(0.11, 2.65, 0.11), frameMat)
      post.position.set(px, 1.325, 0.52)
      post.castShadow = post.receiveShadow = true
      g.add(post)
    }
    const roof = new T.Mesh(new T.BoxGeometry(5.2, 0.12, 1.55), roofMat)
    roof.position.set(0, 2.66, -0.04)
    roof.castShadow = true
    g.add(roof)
    const band = new T.Mesh(new T.BoxGeometry(5.24, 0.11, 0.08), frameMat)
    band.position.set(0, 2.62, -0.80)
    g.add(band)
    const goldEdge = new T.Mesh(new T.BoxGeometry(5.24, 0.04, 0.09), trimMat)
    goldEdge.position.set(0, 2.55, -0.80)
    g.add(goldEdge)

    // Glass windscreen + timber bench.
    const back = new T.Mesh(new T.BoxGeometry(4.3, 1.85, 0.04), glassMat)
    back.position.set(0, 1.25, 0.52)
    g.add(back)
    const bench = new T.Mesh(new T.BoxGeometry(2.8, 0.07, 0.42), woodMat)
    bench.position.set(0, 0.48, 0.18)
    bench.castShadow = true
    g.add(bench)
    for (const bx of [-1.1, 1.1]) {
      const leg = new T.Mesh(new T.BoxGeometry(0.08, 0.46, 0.34), frameMat)
      leg.position.set(bx, 0.23, 0.18)
      g.add(leg)
    }
  }

  // Electronic real-time arrival sign pole placed at the front approach end of the stop.
  const poleX = def.hasBuiltShelter ? 0 : 2.95
  const poleZ = def.hasBuiltShelter ? 0 : -0.15
  const pole = new T.Mesh(new T.CylinderGeometry(0.045, 0.055, 2.8, 10), frameMat)
  pole.position.set(poleX, 1.4, poleZ)
  pole.castShadow = true
  g.add(pole)

  const ledCanvas = document.createElement('canvas')
  ledCanvas.width = 512
  ledCanvas.height = 148
  paintStopLed(ledCanvas, def.name, '正在同步到站…')
  const ledTex = new T.CanvasTexture(ledCanvas)
  ledTex.colorSpace = T.SRGBColorSpace
  const screenMat = new T.MeshStandardMaterial({
    map: ledTex,
    emissive: new T.Color(0xffffff),
    emissiveMap: ledTex,
    emissiveIntensity: 1.05,
    roughness: 0.3,
  })
  const box = new T.Mesh(new T.BoxGeometry(1.16, 0.38, 0.11), frameMat)
  box.position.set(poleX, 2.55, poleZ)
  g.add(box)
  const faceF = new T.Mesh(new T.PlaneGeometry(1.1, 0.32), screenMat)
  faceF.position.set(poleX, 2.55, poleZ + 0.058)
  g.add(faceF)
  const faceB = new T.Mesh(new T.PlaneGeometry(1.1, 0.32), screenMat)
  faceB.position.set(poleX, 2.55, poleZ - 0.058)
  faceB.rotation.y = Math.PI
  g.add(faceB)

  // Up to 4 waiting NPC students standing neatly on the platform edge.
  const waiters: T.Group[] = []
  for (let i = 0; i < 4; i++) {
    const { group } = makeStudentFigure(i + def.name.length, false)
    group.position.set(-1.35 + i * 0.9, 0.08, -0.38 + (i % 2) * 0.14)
    group.rotation.y = Math.PI // Face -Z (the arriving bus lane).
    group.visible = i < stop.waitingNpcs
    g.add(group)
    waiters.push(group)
  }

  world.add(g)
  return { stop, group: g, ledCanvas, ledTex, lastLed: '', waiters }
}

function buildBusRig(template: T.Group, state: BusState, index: number): BusRig {
  const root = new T.Group()
  root.name = 'CampusBus_' + state.code
  const near = template.getObjectByName('Shuttle_Near')!.clone(true)
  const far = template.getObjectByName('Shuttle_Far')!.clone(true)

  const headMats: T.MeshStandardMaterial[] = []
  const tailMats: T.MeshStandardMaterial[] = []
  const seen = new Set<T.Material>()
  for (const node of [near, far]) {
    node.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      o.castShadow = o.receiveShadow = true
      const m = (o.material as T.MeshStandardMaterial).clone()
      o.material = m
      if (m.transparent) {
        o.castShadow = false
        m.depthWrite = false
        m.forceSinglePass = true
      }
      if (!seen.has(m)) {
        seen.add(m)
        if (m.name === 'Shuttle_Head') headMats.push(m)
        if (m.name === 'Shuttle_Tail') tailMats.push(m)
      }
    })
  }

  const lod = new T.LOD()
  lod.addLevel(near, 0)
  lod.addLevel(far, 42, 0.14)
  root.add(lod)

  // Real front-door / curbside LED marquee signs.
  const ledCanvas = document.createElement('canvas')
  ledCanvas.width = 512
  ledCanvas.height = 84
  paintLed(ledCanvas, state.ledText)
  const ledTex = new T.CanvasTexture(ledCanvas)
  ledTex.colorSpace = T.SRGBColorSpace
  const ledMat = new T.MeshStandardMaterial({
    map: ledTex,
    emissive: new T.Color(0xffffff),
    emissiveMap: ledTex,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  })
  const frontSign = new T.Mesh(new T.PlaneGeometry(1.18, 0.2), ledMat)
  frontSign.position.set(2.078, 1.972, 0)
  frontSign.rotation.y = Math.PI / 2
  near.add(frontSign)
  const sideSign = new T.Mesh(new T.PlaneGeometry(1.18, 0.2), ledMat)
  sideSign.position.set(-0.15, 2.095, 0.835)
  near.add(sideSign)

  // Dedicated left/right amber turn & hazard blinkers at all 4 corners.
  const makeBlinkMat = () =>
    new T.MeshStandardMaterial({
      color: 0xffa820, emissive: new T.Color(0xff9b12), emissiveIntensity: 0, roughness: 0.25,
    })
  const leftBlinkMats: T.MeshStandardMaterial[] = []
  const rightBlinkMats: T.MeshStandardMaterial[] = []
  for (const [bx, bz, isRight] of [
    [2.34, 0.65, true], [-2.36, 0.65, true],
    [2.34, -0.65, false], [-2.36, -0.65, false],
  ] as [number, number, boolean][]) {
    const bm = makeBlinkMat()
    const lamp = new T.Mesh(new T.BoxGeometry(0.06, 0.08, 0.14), bm)
    lamp.position.set(bx, 0.68, bz)
    near.add(lamp)
    ;(isRight ? rightBlinkMats : leftBlinkMats).push(bm)
  }

  // Uniformed driver gripping the wheel (local X=+1.2, Z=-0.33).
  const driver = makeStudentFigure(0, true).group
  driver.position.set(1.18, 0.9, -0.33)
  driver.rotation.y = Math.PI / 2
  near.add(driver)

  // Pool of seated passengers inside the cabin visible through Shuttle_Glass.
  const paxMeshes: T.Group[] = SEAT_LOCAL_POS.map(([sx, sy, sz], k) => {
    const fig = makeStudentFigure(k + 1 + index * 2, true).group
    fig.position.set(sx - 0.04, sy, sz)
    fig.rotation.y = Math.PI / 2
    fig.visible = k < state.passengers
    near.add(fig)
    return fig
  })

  // Dedicated player-seated proxy (visible in exterior chase cam while riding).
  const playerProxy = makeStudentFigure(2, true).group
  playerProxy.position.set(SEAT_LOCAL_POS[0][0] - 0.04, SEAT_LOCAL_POS[0][1], SEAT_LOCAL_POS[0][2])
  playerProxy.rotation.y = Math.PI / 2
  playerProxy.visible = false
  near.add(playerProxy)

  const wheels = ['FL', 'FR', 'RL', 'RR']
    .map((id) => near.getObjectByName('Wheel_' + id))
    .filter((o): o is T.Object3D => !!o)
  const hinges = [1, 2, 3, 4]
    .map((i) => near.getObjectByName('Hinge_' + i))
    .filter((o): o is T.Object3D => !!o)

  world.add(root)
  return {
    state,
    root,
    lod,
    near,
    steerFL: near.getObjectByName('Steer_FL'),
    steerFR: near.getObjectByName('Steer_FR'),
    wheels,
    hinges,
    headMats,
    tailMats,
    leftBlinkMats,
    rightBlinkMats,
    ledCanvas,
    ledTex,
    lastLed: state.ledText,
    paxMeshes,
    playerProxy,
    pitch: 0,
    roll: 0,
    lastDoorUpdate: -1,
  }
}

export type CampusBusSystem = {
  buses: BusState[]
  stops: StopRuntime[]
  playerState: BusPassengerState
  camMode: 'exterior' | 'interior'
  toggleCam: () => string
  ridingBus: () => BusState | null
  nearOpenBus: (x: number, z: number) => BusState | null
  nearestStopInfo: (x: number, z: number) => { stop: StopRuntime; bus: BusState | null; eta: number } | null
  interact: (x: number, z: number, ridingBike: boolean) => { action: 'none' | 'board' | 'alight' | 'bell'; message?: string; x?: number; z?: number; yaw?: number }
  update: (t: number, dt: number, mode: number, px: number, pz: number, playerRidingBike: boolean, obstacles: YieldObstacle[], hudHidden: boolean) => {
    riding: boolean
    toast?: string
  }
  applyCamera: (cam: T.PerspectiveCamera, yaw: number, pitch: number, ground: (x: number, z: number) => number) => boolean
  blocked: (x: number, z: number, r: number) => boolean
}

export async function installCampusBuses(
  ground: (x: number, z: number) => number,
): Promise<CampusBusSystem> {
  const { buses, stops } = createBusFleet()
  const playerState: BusPassengerState = {
    waitingStopId: null,
    ridingBusId: null,
    requestedStopId: null,
    doorwayOccupied: false,
    seatIndex: 0,
  }
  let camMode: 'exterior' | 'interior' = 'exterior'
  const hud = typeof document !== 'undefined' && typeof document.createElement === 'function' ? createBusHud() : null
  const rigs: BusRig[] = []
  const stopVisuals: StopVisual[] = []
  const walkers: WalkerNpc[] = []

  if (typeof self !== 'undefined') {
    const asset = await loader.loadAsync('/veh/Shuttle.glb')
    for (const st of stops) stopVisuals.push(buildShelter(st, ground))
    buses.forEach((b, i) => rigs.push(buildBusRig(asset.scene, b, i)))
  }

  let blinkClock = 0
  let stopHudClock = 0
  const walkerColors = [0, 1, 2, 3, 4, 5]

  const findBus = (id: string | null) => buses.find((b) => b.id === id) ?? null
  const findRig = (id: string | null) => rigs.find((r) => r.state.id === id) ?? null
  const nearOpenBus = (x: number, z: number) => {
    for (const b of buses) {
      if (b.phase !== 'opening' && b.phase !== 'boarding') continue
      const d = busDoorWorldPoint(b, 1.35)
      if (Math.hypot(x - d.x, z - d.z) <= 4.3) return b
    }
    return null
  }
  const nearestStopInfo = (x: number, z: number) => {
    const { index } = nearestStop(x, z, 13.5)
    if (index < 0) return null
    const st = stops[index]
    let best: BusState | null = null
    let bestEta = Infinity
    for (const b of buses) {
      const eta = estimateEtaSeconds(b, st.def.s)
      if (eta < bestEta) { bestEta = eta; best = b }
    }
    return { stop: st, bus: best, eta: bestEta }
  }

  const spawnWalker = (mode: 'board' | 'alight', bus: BusState, stopIndex: number) => {
    if (walkers.length > 10 || typeof self === 'undefined') return
    const st = stops[stopIndex].def
    const door = busDoorWorldPoint(bus, 0.9)
    const plat = stopWorldPoint(st, st.shelterOffset - 0.35, (Math.random() - 0.5) * 1.8)
    const { group, legs } = makeStudentFigure(walkerColors[walkers.length % walkerColors.length], false)
    const start = mode === 'alight' ? door : plat
    const target = mode === 'alight' ? stopWorldPoint(st, st.shelterOffset + 0.3, (Math.random() > 0.5 ? 1 : -1) * 3.8) : door
    group.position.set(start.x, ground(start.x, start.z), start.z)
    world.add(group)
    walkers.push({
      group,
      legs,
      mode,
      busId: bus.id,
      stopIndex,
      progress: 0,
      startX: start.x,
      startZ: start.z,
      targetX: target.x,
      targetZ: target.z,
      phase: Math.random() * Math.PI * 2,
    })
  }

  return {
    buses,
    stops,
    playerState,
    get camMode() { return camMode },
    toggleCam() {
      camMode = camMode === 'exterior' ? 'interior' : 'exterior'
      return camMode === 'interior' ? '已切换：车内靠窗视角' : '已切换：车外跟随视角'
    },
    ridingBus() {
      return findBus(playerState.ridingBusId)
    },
    nearOpenBus,
    nearestStopInfo,
    interact(x, z, ridingBike) {
      const riding = findBus(playerState.ridingBusId)
      if (riding) {
        if (riding.phase === 'opening' || riding.phase === 'boarding') {
          const exit = busDoorWorldPoint(riding, 1.85)
          playerState.ridingBusId = null
          playerState.requestedStopId = null
          const outYaw = Math.atan2(-riding.fz, riding.fx) - Math.PI / 2
          return {
            action: 'alight',
            x: exit.x,
            z: exit.z,
            yaw: outYaw,
            message: `已下车 · 欢迎来到${stops[riding.activeStopIndex]?.def.name ?? '站台'}`,
          }
        }
        const bell = ringStopBell(riding, playerState)
        return { action: 'bell', message: bell.message }
      }
      const openBus = nearOpenBus(x, z)
      if (openBus) {
        if (ridingBike) return { action: 'none', message: '请先按 F 下自行车再乘坐校园公交' }
        if (openBus.passengers >= openBus.capacity) return { action: 'none', message: '本班车已满员，请等候下一班' }
        playerState.waitingStopId = null
        playerState.ridingBusId = openBus.id
        openBus.passengers = Math.min(openBus.capacity, openBus.passengers + 1)
        const nextSt = stops[(openBus.activeStopIndex + 1) % stops.length].def
        return {
          action: 'board',
          message: `已上车 ${openBus.code}（南强1线）· 下一站${nextSt.name}`,
        }
      }
      return { action: 'none' }
    },
    update(t, dt, mode, px, pz, playerRidingBike, obstacles, hudHidden) {
      blinkClock += dt
      stopHudClock += dt
      const blinkOn = Math.sin(blinkClock * Math.PI * 4.4) > 0

      // Detect player waiting near any stop & standing in an open doorway.
      const near = !playerState.ridingBusId && !playerRidingBike ? nearestStop(px, pz, 9.5) : { index: -1, distance: 99 }
      playerState.waitingStopId = near.index >= 0 ? stops[near.index].def.id : null
      playerState.doorwayOccupied = false
      if (!playerState.ridingBusId) {
        for (const b of buses) {
          if (b.phase === 'boarding' || b.phase === 'closing') {
            const d = busDoorWorldPoint(b, 1.0)
            if (Math.hypot(px - d.x, pz - d.z) < 1.15) playerState.doorwayOccupied = true
          }
        }
      }

      // Include player & cars in obstacle yielding (skip player when riding inside!).
      const yieldList = playerState.ridingBusId
        ? obstacles.filter((o) => o.label !== '玩家')
        : obstacles
      stepBusSystem(buses, stops, dt, playerState, yieldList)

      let toast: string | undefined
      for (const b of buses) {
        for (const ev of b.events) {
          const [kind, idxStr] = ev.split(':')
          const idx = Number(idxStr)
          if (kind === 'npc-alight') spawnWalker('alight', b, idx)
          if (kind === 'npc-board') spawnWalker('board', b, idx)
          if (playerState.ridingBusId === b.id) {
            if (kind === 'arrived') toast = `${b.code} 到站：${stops[idx].def.name}，先下后上`
            if (kind === 'doors-open') toast = `${stops[idx].def.name} 车门已开 · 按 E / F 下车`
            if (kind === 'depart') toast = `车辆离站，下一站：${stops[(idx + 1) % stops.length].def.name}`
          } else if (playerState.waitingStopId === stops[idx]?.def.id) {
            if (kind === 'approach') toast = `${b.code} 即将进站 · ${stops[idx].def.name}`
            if (kind === 'doors-open') toast = `${b.code} 已开门 · 按 E / F 上车`
            if (kind === 'door-reopen') toast = '检测到车门有人，已重新开门'
          }
        }
      }

      // Update walking boarding/alighting NPC animations.
      for (let i = walkers.length - 1; i >= 0; i--) {
        const w = walkers[i]
        w.progress += dt / 1.55
        if (w.progress >= 1) {
          world.remove(w.group)
          walkers.splice(i, 1)
          continue
        }
        const u = w.progress
        const wx = w.startX + (w.targetX - w.startX) * u
        const wz = w.startZ + (w.targetZ - w.startZ) * u
        w.group.position.set(wx, ground(wx, wz), wz)
        w.group.rotation.y = Math.atan2(w.targetX - w.startX, w.targetZ - w.startZ)
        const swing = Math.sin(t * 9.5 + w.phase) * 0.42
        w.legs[0].rotation.x = swing
        w.legs[1].rotation.x = -swing
      }

      // Update 3D bus rigs (4-wheel ground plane, suspension pitch/roll, doors, blinkers, LED, seated pax).
      for (const rig of rigs) {
        const b = rig.state
        const c = Math.cos(b.yaw), s = Math.sin(b.yaw)
        const sampleW = (lx: number, lz: number) => ground(b.x + lx * c + lz * s, b.z - lx * s + lz * c)
        const fl = sampleW(1.55, -0.65), fr = sampleW(1.55, 0.65)
        const rl = sampleW(-1.55, -0.65), rr = sampleW(-1.55, 0.65)
        const targetPitch = Math.atan((fl + fr - rl - rr) / 6.2) - Math.max(-0.025, Math.min(0.025, b.accel * 0.004))
        const targetRoll = Math.atan((fl + rl - fr - rr) / 2.6)
        rig.pitch += (targetPitch - rig.pitch) * Math.min(1, dt * 10)
        rig.roll += (targetRoll - rig.roll) * Math.min(1, dt * 10)

        rig.root.position.set(b.x, (fl + fr + rl + rr) * 0.25, b.z)
        rig.root.rotation.set(rig.roll, b.yaw, rig.pitch, 'YXZ')

        const spin = -b.odometer / BUS_WHEEL_RADIUS
        if (rig.steerFL) rig.steerFL.rotation.y = b.steer
        if (rig.steerFR) rig.steerFR.rotation.y = b.steer
        for (const w of rig.wheels) w.rotation.z = spin

        if (Math.abs(b.doorOpen - rig.lastDoorUpdate) > 1e-3) {
          const ang = -b.doorOpen * (Math.PI * 0.48)
          for (const h of rig.hinges) h.rotation.y = ang
          rig.lastDoorUpdate = b.doorOpen
        }

        const headInt = darkness.value ? 12 : wetness.value ? 2.4 : 0.16
        const tailInt = b.braking ? (darkness.value ? 14 : 6.5) : darkness.value ? 7.5 : wetness.value ? 1.8 : 0.14
        for (const hm of rig.headMats) hm.emissiveIntensity = headInt
        for (const tm of rig.tailMats) tm.emissiveIntensity = tailInt

        const lOn = blinkOn && (b.leftSignal || b.hazards) ? 6.0 : 0
        const rOn = blinkOn && (b.rightSignal || b.hazards) ? 6.0 : 0
        for (const bm of rig.leftBlinkMats) bm.emissiveIntensity = lOn
        for (const bm of rig.rightBlinkMats) bm.emissiveIntensity = rOn

        if (b.ledText !== rig.lastLed) {
          paintLed(rig.ledCanvas, b.ledText, b.bellRung ? '#ff7d5e' : '#ffc652')
          rig.ledTex.needsUpdate = true
          rig.lastLed = b.ledText
        }

        const isPlayerHere = playerState.ridingBusId === b.id
        rig.playerProxy.visible = isPlayerHere && camMode === 'exterior'
        const npcPax = Math.max(0, b.passengers - (isPlayerHere ? 1 : 0))
        rig.paxMeshes.forEach((m, k) => {
          // Reserve seat 0 for player proxy when player is aboard.
          m.visible = isPlayerHere ? k > 0 && k <= npcPax : k < npcPax
        })
      }

      // Refresh stop ETA boards & waiting student idle sway every ~0.4 s.
      if (stopHudClock > 0.35) {
        stopHudClock = 0
        for (const sv of stopVisuals) {
          let bestEta = Infinity
          let bestBus: BusState | null = null
          for (const b of buses) {
            const eta = estimateEtaSeconds(b, sv.stop.def.s)
            if (eta < bestEta) { bestEta = eta; bestBus = b }
          }
          const hereOpen =
            bestBus &&
            bestBus.activeStopIndex >= 0 &&
            stops[bestBus.activeStopIndex].def.id === sv.stop.def.id &&
            (bestBus.phase === 'opening' || bestBus.phase === 'boarding')
          const line2 = hereOpen
            ? `${bestBus!.code} 正在上下客`
            : bestEta <= 6
              ? `${bestBus!.code} 即将进站`
              : `${bestBus!.code} · 约 ${bestEta}s 到站`
          if (line2 !== sv.lastLed) {
            paintStopLed(sv.ledCanvas, sv.stop.def.name, line2, hereOpen ? '#52e0b8' : bestEta <= 6 ? '#ff7d5e' : '#ffc652')
            sv.ledTex.needsUpdate = true
            sv.lastLed = line2
          }
          sv.waiters.forEach((w, k) => {
            w.visible = k < sv.stop.waitingNpcs
            if (w.visible) {
              const approachShift = bestEta <= 8 ? -0.25 : 0
              w.position.z = -0.38 + (k % 2) * 0.14 + approachShift
              w.rotation.y = Math.PI + Math.sin(t * 0.9 + k * 1.4) * 0.08
            }
          })
        }
      }

      // Update floating bus HUD card.
      if (hud) {
        const riding = findBus(playerState.ridingBusId)
        const waitInfo = !riding ? nearestStopInfo(px, pz) : null
        hud.update({
          ridingBus: riding,
          waitingStop: waitInfo?.stop ?? null,
          waitingBus: waitInfo?.bus ?? null,
          camMode,
          requestedStopId: playerState.requestedStopId,
          hidden: hudHidden,
        })
      }

      void mode
      return { riding: !!playerState.ridingBusId, toast }
    },
    applyCamera(cam, yaw, pitch, floorFn) {
      const rig = findRig(playerState.ridingBusId)
      if (!rig) return false
      const b = rig.state
      if (camMode === 'interior') {
        // Seated right-side window seat eye level clearing the front seat grab handle.
        const eyeLocal = new T.Vector3(0.56, 1.66, 0.42)
        rig.root.updateMatrixWorld(true)
        const eye = eyeLocal.applyMatrix4(rig.root.matrixWorld)
        cam.position.copy(eye)
        const dir = new T.Vector3(
          Math.sin(yaw) * Math.cos(pitch),
          -Math.sin(pitch),
          -Math.cos(yaw) * Math.cos(pitch),
        )
        cam.lookAt(eye.clone().add(dir))
      } else {
        // Smooth exterior chase camera trailing the teal-and-ivory campus shuttle.
        const back = new T.Vector3(-b.fx, 0, -b.fz)
        const dist = 8.4
        const pos = new T.Vector3(
          rig.root.position.x + back.x * dist + Math.sin(yaw) * 0.0,
          rig.root.position.y + 3.45 - Math.sin(pitch) * 1.4,
          rig.root.position.z + back.z * dist,
        )
        pos.y = Math.max(pos.y, floorFn(pos.x, pos.z) + 0.5)
        cam.position.copy(pos)
        cam.lookAt(rig.root.position.x + b.fx * 1.8, rig.root.position.y + 1.35, rig.root.position.z + b.fz * 1.8)
      }
      return true
    },
    blocked(x, z, r) {
      if (playerState.ridingBusId) return false
      for (const b of buses) {
        const dx = x - b.x, dz = z - b.z
        const localX = dx * b.fx + dz * b.fz
        const localZ = -dx * b.fz + dz * b.fx
        if (Math.abs(localX) < 2.4 + r && Math.abs(localZ) < 0.92 + r) return true
      }
      return false
    },
  }
}
