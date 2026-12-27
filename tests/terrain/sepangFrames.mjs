// After npm run build. Run under tools/slot, optionally with --swiftshader.
// Capture one controlled frame per weather. This counts GL work, not FPS.
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const output = '.work/sepang-frames'
await mkdir(output, { recursive: true })
const web = await preview({ preview: { host: '127.0.0.1' } })
let browser
try {
  browser = await chromium.launch({
    ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }),
    args: [
      '--enable-gpu',
      ...(process.argv.includes('--swiftshader')
        ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-watchdog']
        : []),
    ],
  })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  page.on('requestfailed', (r) => errors.push(r.url()))
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(() => {
    let random = 934
    Math.random = () => (random = (16807 * random) % 2147483647) / 2147483647
    const proto = WebGL2RenderingContext.prototype
    let calls, triangles
    for (const [name, count, instances] of [
      ['drawElements', 1],
      ['drawArrays', 2],
      ['drawElementsInstanced', 1, 4],
      ['drawArraysInstanced', 2, 3],
    ]) {
      const original = proto[name]
      proto[name] = function (...args) {
        calls++
        if (args[0] === this.TRIANGLES) triangles += (args[count] / 3) * (instances ? args[instances] : 1)
        return original.apply(this, args)
      }
    }
    const pending = []
    window.requestAnimationFrame = (callback) => pending.push(callback)
    window.measure = ([stop, mode]) => {
      const button = [...document.querySelectorAll('nav button')].find((b) => b.textContent === stop)
      button.click()
      const weather = document.querySelector('#weather')
      for (let i = 0; i < 3 && !weather.textContent.includes(mode); i++) weather.click()
      if (!weather.textContent.includes(mode)) throw Error('Weather selection failed')
      calls = triangles = 0
      for (const next of pending.splice(0)) next(8000)
      const canvas = document.querySelector('canvas')
      return {
        calls,
        triangles,
        size: [canvas.width, canvas.height],
        jpg: canvas.toDataURL('image/jpeg', 0.92).split(',')[1],
      }
    }
  })
  await page.goto(web.resolvedUrls.local[0] + '?campus=malaysia', { waitUntil: 'networkidle' })
  await page.waitForFunction(() => document.querySelector('nav button'), null, {
    polling: 300,
    timeout: 60000,
  })
  for (const [file, stop, mode] of [
    ['gate', '正门', '晴天'],
    ['gallery', '教学连廊', '阵雨'],
    ['d1', '学生公寓', '夜晚'],
  ]) {
    const { calls, triangles, size, jpg } = await page.evaluate(
      (view) => window.measure(view),
      [stop, mode],
    )
    assert.deepEqual(errors, [])
    assert.deepEqual(size, [1920, 1080])
    assert(calls > 10 && triangles > 0)
    await writeFile(output + '/' + file + '.jpg', Buffer.from(jpg, 'base64'))
    console.log(stop, mode, { calls, triangles, size })
  }
} finally {
  await browser?.close()
  await web.close()
}
