// After npm run build: python3 tools/slot --budget 4500,2900,480 node tests/siming-transit.mjs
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
  const nav = page.getByRole('navigation', { name: '地形位置' })
  const stop = name => nav.getByRole('button', { name, exact: true })
  const menu = page.locator('main details')
  await menu.locator('summary').waitFor({ timeout: 60000 })
  const states = []
  async function record() {
    // The active camera and transit station update together on the next frame.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)))
    states.push([
      await nav.getByRole('button', { pressed: true }).allTextContents(),
      await menu.locator('summary').textContent(),
      await menu.evaluate(el => el.open),
      (await page.locator('main footer').textContent()).split('　')[0],
    ])
  }

  await stop('白城海岸').click()
  await record()
  await page.keyboard.press('m')
  await stop('隧道西口').click()
  await record()
  assert.deepEqual(await menu.getByRole('link').evaluateAll(links => links.map(a => a.getAttribute('href')).sort()),
    ['?', '?campus=malaysia'])
  await page.keyboard.press('3')
  await record()
  await page.keyboard.press('m')
  await page.keyboard.press('1')
  await record()
  await stop('隧道中段').click()
  await record()
  await stop('白城海岸').click()
  await record()

  assert.deepEqual(errors, [])
  assert.deepEqual(states, [
    [['白城海岸'], '白城海岸渡口 · M', false, '拖动环视'],
    [['隧道西口'], '跨校区 · M', true, '芙蓉隧道'],
    [['芙蓉湖'], '跨校区 · M', true, '拖动环视'],
    [['群贤校门'], '群贤门校巴站 · M', false, '拖动环视'],
    [['隧道中段'], '跨校区 · M', false, '芙蓉隧道'],
    [['白城海岸'], '白城海岸渡口 · M', false, '拖动环视'],
  ])
  console.log('Siming tunnel, orbit selection and transit menu passed')
} finally {
  await browser?.close()
  await server.close()
}
