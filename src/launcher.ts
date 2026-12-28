import './launcher.css'
import type { GameSession } from './scene/multiplayer'

const RANDOM_NAMES = [
  '嘉庚晚风', '敬贤车神', '芙蓉黑天鹅', '南强冲浪手', '东门等车人',
  '翔安夜跑人', '一期干饭王', '白城听海', '群贤漫步者', '鹭岛骑行侠',
  '建南星光', '演武场风声', '思源湖影', '凌云路早八', '笃行不倦',
]

const LOAD_SLIDES = [
  { place: '翔安 · 东门', tip: '踏出东门大道便是敬贤路，红棚报到点就在前方，可免费借用凤凰自行车。' },
  { place: '南强 1 线 · 厦门金龙纯电公交', tip: '在任意站台招手即停，按 E / F 上下车，按 V 切换车内靠窗与车外 360° 自由视角。' },
  { place: '一期运动场 & 地下车库', tip: '操场与地面齐平、北口直通体育场，四角 P1–P4 地下车库入口均按实测位置还原。' },
  { place: '芙蓉湖与跨湖石桥', tip: '沿群贤北路向北可眺望爱秋体育馆与游泳馆，按 K 随时存档、按 L 读取进度。' },
]

function randomNick() {
  const base = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)]
  const num = Math.floor(10 + Math.random() * 89)
  return `${base}${num}`
}

async function fetchOnlineCount(): Promise<{ ok: boolean; online: number }> {
  try {
    const r = await fetch('/api/health', { cache: 'no-store' })
    if (!r.ok) return { ok: false, online: 0 }
    const d = await r.json()
    return { ok: !!d.ok, online: Number(d.online) || 0 }
  } catch {
    return { ok: false, online: 0 }
  }
}

async function checkNickname(name: string): Promise<{ available: boolean; message: string; normalized?: string }> {
  const trimmed = name.trim().replace(/\s+/g, ' ')
  if ([...trimmed].length < 2) return { available: false, message: '昵称至少需要 2 个字符' }
  if ([...trimmed].length > 16) return { available: false, message: '昵称最多 16 个字符' }
  if (/[\u0000-\u001f\u007f<>]/.test(trimmed)) return { available: false, message: '不能包含控制字符或 < >' }
  try {
    const r = await fetch(`/api/check-name?name=${encodeURIComponent(trimmed)}`, { cache: 'no-store' })
    if (!r.ok) return { available: false, message: '联机服务暂不可用，可先体验单人模式' }
    const d = await r.json()
    return {
      available: !!d.available,
      message: d.available ? `✓ 「${trimmed}」可以使用` : (d.message || '该昵称已被占用'),
      normalized: d.normalized,
    }
  } catch {
    return { available: false, message: '联机服务暂不可用，可先体验单人模式' }
  }
}

/** Shows the GTA VI-inspired landing screen and returns the chosen solo/online session. */
export function showLauncher(): Promise<GameSession> {
  return new Promise((resolve) => {
    const root = document.createElement('div')
    root.id = 'xmu-launcher'
    root.innerHTML = `
      <div class="xl-bg"></div>
      <div class="xl-sun"></div>
      <div class="xl-water-glow"></div>
      <svg class="xl-skyline" viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <g fill="#12122e">
          <path d="M0,320 L0,255 L80,255 L110,218 L185,202 L260,218 L290,255 L420,255 L435,198 L452,198 L475,180 L540,174 L564,198 L610,198 L628,245 L720,245 L748,220 L820,206 L885,222 L910,255 L1035,255 L1060,235 L1140,218 L1220,235 L1250,255 L1440,255 L1440,320 Z"/>
          <path d="M130,255 C135,210 155,155 182,112 C152,118 132,126 116,138 C134,116 154,104 180,101 C156,88 135,84 108,90 C138,76 164,78 188,92 C192,66 196,52 214,40 C205,64 202,80 202,94 C224,78 248,74 274,80 C248,88 228,96 208,108 C236,110 258,120 274,136 C248,126 226,122 200,120 C176,162 156,210 150,255 Z"/>
          <path d="M1260,255 C1256,204 1244,158 1222,118 C1248,124 1268,132 1282,144 C1268,122 1250,110 1224,105 C1248,92 1272,88 1296,94 C1268,80 1240,82 1216,96 C1214,72 1208,56 1192,44 C1202,68 1206,84 1204,98 C1180,84 1156,80 1132,88 C1158,94 1178,102 1198,112 C1172,116 1150,124 1136,140 C1162,130 1184,124 1208,124 C1226,164 1236,206 1240,255 Z"/>
        </g>
      </svg>
      <div class="xl-vignette"></div>
      <div class="xl-shell">
        <div class="xl-topbar">
          <div class="xl-chip">翔安校区 · 东门</div>
          <div class="xl-chip" id="xl-online-badge"><span class="xl-dot offline" id="xl-online-dot"></span><span id="xl-online-text">正在检测联机人数…</span></div>
        </div>
        <div class="xl-hero">
          <div class="xl-kicker">Xiamen University · Lu Island</div>
          <h1 class="xl-logo">
            <span class="xl-logo-main">XMU</span>
            <span class="xl-logo-accent">GTA</span>
          </h1>
          <div class="xl-subtitle">鹭岛新生　·　九月报到日</div>
          <div class="xl-actions">
            <button type="button" class="xl-btn xl-btn-primary" id="xl-solo">
              <span class="xl-btn-title">单人模式</span>
              <span class="xl-btn-sub">SOLO · 立即出发</span>
            </button>
            <button type="button" class="xl-btn" id="xl-online">
              <span class="xl-btn-title">多人联机</span>
              <span class="xl-btn-sub">ONLINE · 同校实时漫游</span>
            </button>
          </div>
          <div class="xl-join-panel" id="xl-join-panel">
            <div class="xl-join-label">
              <span>填写你的联机昵称（每人唯一）</span>
              <button type="button" class="xl-random-btn" id="xl-random">随机一个</button>
            </div>
            <div class="xl-input-row">
              <input class="xl-input" id="xl-nick" type="text" maxlength="16" placeholder="例如：嘉庚晚风" autocomplete="off" />
              <button type="button" class="xl-go-btn" id="xl-go">进入校园</button>
            </div>
            <div class="xl-hint" id="xl-hint">支持 2–16 个中文、字母或数字，进入后会在角色头顶显示</div>
          </div>
        </div>
        <div class="xl-bottom">
          <div>开放校园漫游 · 翔安东门 / 敬贤路 / 南强 1 线</div>
          <div class="xl-campuses">
            <a href="?campus=siming">思明校区</a>
            <a href="?campus=malaysia">马来西亚分校</a>
          </div>
        </div>
      </div>
    `
    document.body.append(root)

    const dot = root.querySelector('#xl-online-dot') as HTMLSpanElement
    const onlineText = root.querySelector('#xl-online-text') as HTMLSpanElement
    const panel = root.querySelector('#xl-join-panel') as HTMLDivElement
    const input = root.querySelector('#xl-nick') as HTMLInputElement
    const hint = root.querySelector('#xl-hint') as HTMLDivElement
    const goBtn = root.querySelector('#xl-go') as HTMLButtonElement

    let onlineAlive = false
    const saved = (() => { try { return localStorage.getItem('xmu-gta-nick') || '' } catch { return '' } })()
    if (saved) input.value = saved

    const refreshOnline = async () => {
      const status = await fetchOnlineCount()
      onlineAlive = status.ok
      dot.classList.toggle('offline', !status.ok)
      onlineText.textContent = status.ok ? `联机大厅 · ${status.online} 人在线` : '联机大厅暂离线（可单人游玩）'
    }
    refreshOnline()
    const poll = window.setInterval(refreshOnline, 8000)

    let checkSeq = 0
    const liveCheck = async () => {
      const v = input.value
      if (!v.trim()) {
        hint.className = 'xl-hint'
        hint.textContent = '支持 2–16 个中文、字母或数字，进入后会在角色头顶显示'
        return
      }
      const seq = ++checkSeq
      const res = await checkNickname(v)
      if (seq !== checkSeq) return
      hint.className = `xl-hint ${res.available ? 'ok' : 'err'}`
      hint.textContent = res.message
    }
    let debounce = 0
    input.addEventListener('input', () => {
      clearTimeout(debounce)
      debounce = window.setTimeout(liveCheck, 220)
    })

    const finish = (session: GameSession) => {
      clearInterval(poll)
      root.classList.add('is-hidden')
      window.setTimeout(() => root.remove(), 580)
      resolve(session)
    }

    ;(root.querySelector('#xl-solo') as HTMLButtonElement).onclick = () => {
      finish({ mode: 'solo', nickname: '' })
    }

    ;(root.querySelector('#xl-online') as HTMLButtonElement).onclick = () => {
      panel.classList.add('is-open')
      input.focus()
      if (input.value.trim()) liveCheck()
    }

    ;(root.querySelector('#xl-random') as HTMLButtonElement).onclick = () => {
      input.value = randomNick()
      liveCheck()
    }

    const submitOnline = async () => {
      goBtn.disabled = true
      hint.className = 'xl-hint'
      hint.textContent = '正在校验昵称是否可用…'
      const res = await checkNickname(input.value)
      goBtn.disabled = false
      if (!res.available) {
        hint.className = 'xl-hint err'
        hint.textContent = res.message
        if (!onlineAlive) {
          hint.textContent = '联机服务暂未连接，请稍后重试或选择单人模式'
        }
        return
      }
      const nick = input.value.trim().replace(/\s+/g, ' ')
      try { localStorage.setItem('xmu-gta-nick', nick) } catch {}
      finish({ mode: 'online', nickname: nick })
    }

    goBtn.onclick = submitOnline
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitOnline()
    })
  })
}

/** Shows the GTA-style map loading screen driven by real milestone progress callbacks. */
export function showLoadingScreen(mode: 'solo' | 'online', nickname: string) {
  const el = document.createElement('div')
  el.id = 'xmu-loading'
  el.innerHTML = `
    <div class="xload-art"></div>
    <div class="xload-badge">${mode === 'online' ? `多人联机 · ${nickname}` : '单人模式 · 鹭岛新生'}</div>
    <div class="xload-row">
      <div class="xload-tip-box">
        <div class="xload-place" id="xload-place">${LOAD_SLIDES[0].place}</div>
        <div class="xload-tip" id="xload-tip">${LOAD_SLIDES[0].tip}</div>
      </div>
      <div class="xload-status-box">
        <div class="xload-ring"></div>
        <div class="xload-meta">
          <div class="xload-label"><span id="xload-label">正在准备地图资源…</span><span id="xload-pct">8%</span></div>
          <div class="xload-bar"><div class="xload-fill" id="xload-fill"></div></div>
        </div>
      </div>
    </div>
  `
  document.body.append(el)

  const placeEl = el.querySelector('#xload-place') as HTMLDivElement
  const tipEl = el.querySelector('#xload-tip') as HTMLDivElement
  const labelEl = el.querySelector('#xload-label') as HTMLSpanElement
  const pctEl = el.querySelector('#xload-pct') as HTMLSpanElement
  const fillEl = el.querySelector('#xload-fill') as HTMLDivElement

  let slideIdx = 0
  const slideTimer = window.setInterval(() => {
    slideIdx = (slideIdx + 1) % LOAD_SLIDES.length
    placeEl.textContent = LOAD_SLIDES[slideIdx].place
    tipEl.textContent = LOAD_SLIDES[slideIdx].tip
  }, 3400)

  let bestPct = 8
  return {
    progress(pct: number, label: string) {
      bestPct = Math.max(bestPct, Math.min(100, Math.round(pct)))
      labelEl.textContent = label
      pctEl.textContent = `${bestPct}%`
      fillEl.style.width = `${bestPct}%`
    },
    done() {
      clearInterval(slideTimer)
      labelEl.textContent = '欢迎来到厦门大学！'
      pctEl.textContent = '100%'
      fillEl.style.width = '100%'
      window.setTimeout(() => {
        el.classList.add('is-hidden')
        window.setTimeout(() => el.remove(), 600)
      }, 280)
    },
  }
}
