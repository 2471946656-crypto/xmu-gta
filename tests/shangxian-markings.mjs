// After npm run build: python3 tools/slot --budget 4500,2900,480 node tests/shangxian-markings.mjs
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', open: false } })
let browser
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chrome'),
    args: process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : ['--enable-gpu'],
  })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(server.resolvedUrls.local[0] + '?campus=siming')
  await page.getByRole('button', { name: '上弦望海', exact: true }).click({ timeout: 60000 })
  await page.keyboard.press('h')
  await page.waitForTimeout(1500)
  assert.deepEqual(errors, [])
  assert.ok(await page.locator('canvas').first().evaluate(canvas => {
    const gl = canvas.getContext('webgl2')
    return gl && !gl.isContextLost() && gl.drawingBufferWidth === 1920 && gl.drawingBufferHeight === 1080
  }), 'Expected a live 1920x1080 WebGL canvas')
  // Two clear stretches of halfway line, away from the circle and sidelines.
  // Measure lossless pixels relative to the adjacent turf, not a golden JPEG.
  const clip = { x: 900, y: 480, width: 120, height: 180 }
  const png = await page.screenshot({ clip })
  const samples = await page.evaluate(async ({ bytes, clip }) => {
    const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
    const ctx = new OffscreenCanvas(clip.width, clip.height).getContext('2d')
    ctx.drawImage(image, 0, 0)
    const { data } = ctx.getImageData(0, 0, clip.width, clip.height)
    const median = a => a.sort((a, b) => a - b)[Math.floor(a.length / 2)]
    function sample(start, end) {
      const widths = [], contrasts = []
      for (let y = start; y <= end; y++) {
        const x = Math.round(960 - (y - 540) * 0.134) - clip.x
        const blue = dx => data[((y - clip.y) * clip.width + x + dx) * 4 + 2]
        const grass = median([-15, -12, -10, 10, 12, 15].map(blue))
        const row = Array.from({ length: 15 }, (_, i) => blue(i - 7) - grass)
        const peak = Math.max(...row)
        widths.push(row.filter(value => value >= peak / 2).length)
        contrasts.push(peak)
      }
      return { width: median(widths), contrast: median(contrasts) }
    }
    return { far: sample(484, 505), near: sample(590, 650) }
  }, { bytes: [...png], clip })
  console.log(samples)
  assert.deepEqual(errors, [])
  // The 15.6 cm stripe projects to about 1.8 px here and 3.1 px nearer the camera.
  assert.ok(samples.far.width >= 1 && samples.far.width <= 3, 'Far line spreads into adjacent grass')
  assert.ok(samples.near.width >= 2 && samples.near.width <= 5, 'Near line width changed')
  assert.ok(samples.near.contrast > 40 && samples.far.contrast > 0.9 * samples.near.contrast,
    'Halfway line fades at a shallow angle')
} finally {
  await browser?.close()
  await server.close()
}
