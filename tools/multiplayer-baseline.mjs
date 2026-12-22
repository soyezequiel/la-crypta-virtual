import assert from 'node:assert/strict'
import {mkdir, writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {launchTestBrowser} from './test-browser.mjs'
import {preview} from 'vite'
import {measureRoute} from './multiplayer-route.mjs'

const device = process.argv[2] ?? 'desktop'
assert(['desktop', 'touch', 's21'].includes(device))
const phone = device === 's21'
const server = await preview({
  build: {outDir: process.argv[3] ?? 'dist'},
  preview: {host: '127.0.0.1', port: phone ? 5210 : 0, strictPort: true}
})
const url = server.resolvedUrls.local[0]
let browser, page
try {
  // For Android use adb reverse tcp:5210 tcp:5210 and forward
  // tcp:9223 localabstract:chrome_devtools_remote on an authorized S21.
  if (phone) {
    browser = await chromium.connectOverCDP('http://127.0.0.1:9223')
    page = await browser.contexts()[0].newPage()
  } else {
    browser = await launchTestBrowser()
    const touch = device === 'touch'
    page = await browser.newPage({
      viewport: touch ? {width:844,height:390} : {width:1280,height:720},
      isMobile:touch, hasTouch:touch, deviceScaleFactor:touch ? 3 : 1
    })
  }
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.routeWebSocket(/.*/, () => {})
  await page.route('**/*', route => {
    const target = route.request().url()
    return target.startsWith(url) && !target.startsWith(url+'wall/')
      ? route.continue() : route.fulfill({json:{}})
  })
  await page.addInitScript(() => {
    // Select the same quality on each device without writing user preferences.
    const getItem = Storage.prototype.getItem
    Storage.prototype.getItem = function(key) {
      if (key === 'crypta.graphics.desktop' || key === 'crypta.graphics.mobile') return 'performance'
      return getItem.call(this, key)
    }
    new MutationObserver((changes, observer) => {
      if (!document.body?.classList.contains('ready')) return
      window.readyMs = performance.now()
      observer.disconnect()
    }).observe(document, {subtree:true, attributes:true, attributeFilter:['class']})
  })
  await page.goto(url)
  await page.waitForSelector('#enter',{timeout:180000})
  const info = await page.evaluate(async () => ({
    loadMs: window.readyMs,
    model: (await navigator.userAgentData?.getHighEntropyValues(['model']))?.model,
    bundle: document.querySelector('script[type="module"]').getAttribute('src'),
    width: innerWidth, height: innerHeight, dpr: devicePixelRatio
  }))
  if (phone) assert.match(info.model, /^SM-G99[168]/, 'Se requiere un Galaxy S21 físico')
  await page.click('#enter')
  await page.waitForFunction(() => crypta.state.active)
  const run = await page.evaluate(measureRoute)
  const report = {device, ...info, ...run, errors}
  console.log(report)
  assert.deepEqual(errors, [])
  assert(info.loadMs > 0)
  assert(Math.hypot(run.end[0]-3.88, run.end[1]-19.08) < .01)
  assert.equal(run.quality, 'performance')
  assert(run.shotToFrameMs > 0 && run.samples > 500)
  assert.equal(run.idleFrames500ms, 0)
  await mkdir('work/multiplayer', {recursive:true})
  await writeFile('work/multiplayer/'+device+'.json', JSON.stringify(report,null,2)+'\n')
} finally {
  await page?.close()
  await browser?.close()
  await server.close()
}
