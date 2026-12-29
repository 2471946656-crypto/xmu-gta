// After npm run build. Run under tools/slot, optionally with --swiftshader.
// Pass --a3 for the library approach. This counts GL work, not FPS.
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const output = '.work/sepang-frames'
const a3 = process.argv.includes('--a3')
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
  await page.addInitScript((a3) => {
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
    let ms = 7900
    window.requestAnimationFrame = (callback) => pending.push(callback)
    window.advance = (stop) => {
      if (stop) [...document.querySelectorAll('nav button')].find((b) => b.textContent === stop).click()
      calls = triangles = 0
      const time = a3 ? (ms += 100) : 8000
      for (const next of pending.splice(0)) next(time)
    }
    window.measure = ([stop, mode]) => {
      const weather = document.querySelector('#weather')
      for (let i = 0; i < 3 && !weather.textContent.includes(mode); i++) weather.click()
      if (!weather.textContent.includes(mode)) throw Error('Weather selection failed')
      window.advance(stop)
      const canvas = document.querySelector('canvas')
      return {
        calls,
        triangles,
        size: [canvas.width, canvas.height],
        image: (a3 ? canvas.toDataURL('image/webp', 0.91) : canvas.toDataURL('image/jpeg', 0.92)).split(',')[1],
      }
    }
  }, a3)
  await page.goto(web.resolvedUrls.local[0] + '?campus=malaysia', { waitUntil: 'networkidle', timeout: 120000 })
  await page.waitForFunction(() => document.querySelector('nav button'), null, {
    polling: 300,
    timeout: 60000,
  })
  async function capture(file, stop, mode) {
    const { calls, triangles, size, image } = await page.evaluate(
      (view) => window.measure(view),
      [stop, mode],
    )
    assert.deepEqual(errors, [])
    assert.deepEqual(size, [1920, 1080])
    assert(calls > 10 && triangles > 0)
    await writeFile(output + '/' + file + (a3 ? '.webp' : '.jpg'), Buffer.from(image, 'base64'))
    console.log(file, stop ?? '跟随', mode, { calls, triangles, size })
  }
  await capture('gate', '正门', '晴天')
  if (!a3) {
    await capture('gallery', '教学连廊', '阵雨')
    await capture('d1', '学生公寓', '夜晚')
  } else {
    async function drag(dx, dy) {
      await page.mouse.move(740, 390)
      await page.mouse.down()
      await page.mouse.move(740 + dx, 390 + dy)
      await page.mouse.up()
    }
    const hall = await page.getByRole('button', { name: /^(德旺主楼|百姓大楼)$/ }).textContent()
    await capture('day', hall, '晴天')
    await capture('rain', hall, '阵雨')
    await capture('night', hall, '夜晚')
    await capture('control', '泳池', '晴天')
    // Use the game controls so collision, LOD and camera follow stay active.
    await page.evaluate((stop) => window.advance(stop), hall)
    await drag(261, 135)
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await page.evaluate(() => {
      for (let i = 0; i < 18; i++) window.advance()
    })
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    await drag(-95, 9)
    await page.mouse.wheel(0, -320)
    await capture('bench-day', null, '晴天')
    await capture('bench-rain', null, '阵雨')
    await capture('bench-night', null, '夜晚')
    await drag(710, 0)
    await capture('return', null, '晴天')
    await capture('steps', '临湖台阶', '夜晚')
  }
} finally {
  await browser?.close()
  await web.close()
}
