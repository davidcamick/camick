// Run after npm run build on an idle system. Use the same network and CPU
// settings for each revision. Mobile startup includes the decoded studio,
// even when Chromium omits the full-screen background from LCP.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const kbps = Number(process.env.CAMICK_KBPS || 1600)
const server = await preview({ preview: { host: '127.0.0.1', port: 4174 } })
let browser
try {
  const origin = server.resolvedUrls.local[0]
  browser = await chromium.launch({ executablePath: process.env.CAMICK_EXECUTABLE })
  const results = []
  await mkdir('review', { recursive: true })
  for (let run = 0; run < 3; run++) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true
    })
    const session = await page.context().newCDPSession(page)
    await session.send('Network.enable')
    await session.send('Network.emulateNetworkConditions', {
      offline: false, latency: 100, downloadThroughput: kbps * 1000 / 8,
      uploadThroughput: 750000 / 8, connectionType: 'cellular4g'
    })
    await session.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await page.addInitScript(() => {
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
      window.mobileReady = (async () => {
        const selector = 'main.ready:not([inert]) .swipe-intro:enabled'
        while (!document.querySelector(selector) || document.querySelector('#first-light, #studio-cover')) {
          if (performance.now() > 15000) throw Error('Studio controls did not appear')
          await frame()
        }
        const img = document.querySelector('.mobile-stage img')
        await img.decode()
        await frame()
        await frame()
        if (!img.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) throw Error('Studio hidden')
        return Math.round(performance.now())
      })()
    })
    await page.goto(origin)
    const ready = await page.evaluate(() => window.mobileReady)
    const bytes = await page.evaluate(() => ['navigation', 'resource']
      .flatMap(kind => performance.getEntriesByType(kind))
      .reduce((sum, entry) => sum + entry.encodedBodySize, 0))
    console.log({ kbps, ready, bytes })
    if (!run) await page.screenshot({ path: 'review/phone-studio-3x.png' })
    results.push(ready)
    await page.close()
  }
  console.log('Median time to usable studio (ms)', results.sort((a, b) => a - b)[1])
  assert.ok(Math.max(...results) < 5000, 'A cold start exceeded five seconds')
} finally {
  await browser?.close()
  await server.close()
}
