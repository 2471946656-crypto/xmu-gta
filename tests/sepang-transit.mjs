// After npm run build: python3 tools/slot --budget 4300,1700,480 node tests/sepang-transit.mjs
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { launchBrowser } from './arrivalBrowser.mjs'

const server = await preview({ preview: { host: '127.0.0.1', open: false } })
let browser
try {
  browser = await launchBrowser()
  const page = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0] + '?campus=malaysia')
  const menu = page.locator('main details.transit')
  const title = menu.locator('summary')
  await menu.getByText('雪邦机场接驳', { exact: true }).waitFor()
  for (const [width, height] of [[390, 844], [844, 390], [320, 568], [480, 320], [568, 320]]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(([w, h]) => {
      const canvas = document.querySelector('body > canvas')
      return innerWidth === w && innerHeight === h && canvas.width === w && canvas.height === h
    }, [width, height])
    for (const open of [true, false]) {
      await title.tap()
      assert.equal(await menu.evaluate((d) => d.open), open)
      const areas = await page
        .locator('main header, #weather, main details.transit, main nav, .g6-pause-trigger')
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))
      assert.equal(areas.length, 5)
      for (const [i, a] of areas.entries()) {
        assert(a.left >= 0 && a.right <= width && a.width > 0 && a.top >= 0 && a.bottom <= height && a.height > 0,
          'control outside ' + width + ' × ' + height + ' ' + JSON.stringify(a))
        for (const b of areas.slice(i + 1))
          assert(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top,
            'touch controls overlap at ' + width + ' × ' + height)
      }
      if (!open) continue
      const links = menu.getByRole('link')
      assert.deepEqual(await links.evaluateAll((els) => els.map((a) => a.getAttribute('href'))), ['?', '?campus=siming'])
      for (const link of await links.all()) await link.tap({ trial: true })
    }
  }
  await page.getByRole('button', { name: '德旺主楼', exact: true }).tap()
  await menu.getByText('跨校区', { exact: true }).waitFor()
  await page.getByRole('button', { name: '正门', exact: true }).tap()
  await menu.getByText('雪邦机场接驳', { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Sepang touch menu, weather and stop strip passed')
} finally {
  await browser?.close()
  await server.close()
}
