export type ViewBudgetHints = {
  deviceMemory?: number
  hardwareConcurrency?: number
  renderer?: string
  mobile?: boolean
}

export function initialViewProfile(hints: ViewBudgetHints = {}) {
  const sw = /swiftshader|llvmpipe|software|warp|subzero/i.test(hints.renderer ?? '')
  const mem = hints.deviceMemory ?? 0
  const cores = hints.hardwareConcurrency ?? 0
  if (sw || hints.mobile || (mem > 0 && mem <= 4) || (cores > 0 && cores <= 4)) {
    return { start: 1.0, max: 2.5 }
  }
  // Note: Chromium caps navigator.deviceMemory at 8 even on 16-128 GiB desktops,
  // so only treat mem <= 4 as genuinely constrained RAM.
  if (cores > 0 && cores < 8) {
    return { start: 2.2, max: 6.5 }
  }
  return { start: 3.2, max: 12.0 }
}

export function detectViewHints(gl?: WebGLRenderingContext | WebGL2RenderingContext | null): ViewBudgetHints {
  const nav = typeof navigator !== 'undefined'
    ? navigator as Navigator & { deviceMemory?: number }
    : undefined
  let renderer = ''
  if (gl) {
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    if (ext) {
      const val = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      if (typeof val === 'string') renderer = val
    }
  }
  const mobile = typeof matchMedia === 'function'
    ? matchMedia('(pointer: coarse)').matches && Math.min(globalThis.innerWidth || 9999, globalThis.innerHeight || 9999) < 820
    : false
  return {
    deviceMemory: nav?.deviceMemory,
    hardwareConcurrency: nav?.hardwareConcurrency,
    renderer,
    mobile,
  }
}

export class ViewBudget {
  scale: number
  readonly max: number
  private ceiling: number
  private samples: number[] = []
  private span = 0
  private warmupMs = 2000
  private cooldownMs = 0
  private probeWaitMs = 0
  private elapsed = 0

  constructor(hints: ViewBudgetHints = {}) {
    const profile = initialViewProfile(hints)
    this.scale = profile.start
    this.max = profile.max
    this.ceiling = profile.max
  }

  sample(rawDtMs: number, inFlight: number): number {
    if (!Number.isFinite(rawDtMs) || rawDtMs <= 0 || rawDtMs > 250) return this.scale
    this.elapsed += rawDtMs
    if (this.elapsed < this.warmupMs) return this.scale
    if (this.cooldownMs > 0) this.cooldownMs = Math.max(0, this.cooldownMs - rawDtMs)
    if (this.probeWaitMs > 0) this.probeWaitMs = Math.max(0, this.probeWaitMs - rawDtMs)
    this.samples.push(rawDtMs)
    this.span += rawDtMs
    if (this.span < 1400 || this.samples.length < 25) return this.scale

    const avg = this.span / this.samples.length
    const sorted = [...this.samples].sort((a, b) => a - b)
    const p90 = sorted[Math.floor(sorted.length * 0.9)]
    this.samples.length = 0
    this.span = 0

    // Severe stutter: back off promptly and hold below the peak before retrying.
    if (avg > 30 || p90 > 38) {
      if (this.scale > 1) {
        this.scale = Math.max(1, +(this.scale * 0.62).toFixed(2))
        this.ceiling = Math.max(1, Math.min(this.ceiling, this.scale))
        this.cooldownMs = 45000
      }
      return this.scale
    }
    // Mild frame pressure (< ~48 FPS sustained or P90 > 24 ms): step back cleanly.
    if (avg > 20.5 || p90 > 24) {
      if (this.scale > 1) {
        this.scale = Math.max(1, +(this.scale * 0.78).toFixed(2))
        this.ceiling = Math.max(1, Math.min(this.ceiling, this.scale))
        this.cooldownMs = 30000
      }
      return this.scale
    }
    if (inFlight > 0 || this.probeWaitMs > 0) return this.scale

    // Smooth headroom (~56-60 FPS): expand gradually toward the device ceiling.
    if (avg <= 17.8 && p90 <= 18.8) {
      const targetMax = this.cooldownMs > 0 ? this.ceiling : this.max
      if (this.scale < targetMax) {
        const step = this.scale < 3 ? 0.6 : this.scale < 6 ? 1.0 : 1.5
        this.scale = Math.min(targetMax, +(this.scale + step).toFixed(2))
        if (this.scale > this.ceiling) this.ceiling = this.scale
        this.probeWaitMs = 2200
      }
    }
    return this.scale
  }
}
