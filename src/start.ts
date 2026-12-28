// Separate entry chunks keep the two coordinate systems, WebGL contexts and
// asset lifetimes apart. Follow a normal link to release the previous scene.
import { showLauncher, showLoadingScreen } from './launcher'
import type { GameSession } from './scene/multiplayer'

declare global {
  var __XMU_SESSION__: GameSession | undefined
  var __XMU_PROGRESS__: ((pct: number, label: string) => void) | undefined
  var __XMU_READY__: (() => void) | undefined
}

const campusParam = new URLSearchParams(location.search).get('campus')
if (campusParam === 'siming') {
  document.title = '鹭岛新生 · 思明山海'
  document.querySelector('header')!.textContent = '思明 · 山海地形'
  document.querySelector('footer')!.textContent = '正在载入五老峰与白城海岸…'
  await import('./scene/siming')
} else if (campusParam === 'malaysia') {
  document.title = '鹭岛新生 · 马来西亚分校'
  document.querySelector('header')!.textContent = '雪邦 · 马来西亚分校'
  document.querySelector('footer')!.textContent = '正在载入中心湖和主楼群…'
  await import('./scene/malaysia')
} else {
  const session = await showLauncher()
  const loader = showLoadingScreen(session.mode, session.nickname)
  globalThis.__XMU_SESSION__ = session
  globalThis.__XMU_PROGRESS__ = (pct, label) => loader.progress(pct, label)
  globalThis.__XMU_READY__ = () => loader.done()
  loader.progress(16, session.mode === 'online' ? '正在准备联机通道与场景引擎…' : '正在初始化场景引擎…')
  await import('./game')
}
export {}
