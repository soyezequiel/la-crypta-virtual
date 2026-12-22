import assert from 'node:assert/strict'
import {launchTestBrowser} from './test-browser.mjs'
import {preview} from 'vite'
import {startLab} from './mp-lab.mjs'

// Keep this harness independent of internal module names so it can replay a saved build.
export async function scene({dir='dist',mobile=false,shared=false,profile=false},run){
 const server=shared?await startLab(0,dir):await preview({build:{outDir:dir},preview:{host:'127.0.0.1',port:0}})
 const url=shared?server.url:server.resolvedUrls.local[0]
 let browser
 try{
  browser=await launchTestBrowser(['--enable-precise-memory-info'])
  const page=await browser.newPage({viewport:{width:800,height:450},isMobile:mobile,hasTouch:mobile})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.routeWebSocket('wss://**/*',()=>{})
  await page.route('**/*',async r=>{
   const path=r.request().url()
   if(!path.startsWith(url)||path.includes('/wall/'))return r.fulfill({json:{}})
   if(!profile||!path.endsWith('.js'))return r.continue()
   // Count actual Three methods in the served test build only.
   const response=await r.fetch()
   const body=(await response.text()).replace(/\b(setFromCamera|raycast)\([^()]*\)\{/g,
    (match,key)=>match+'window.calls.'+key+'++;')
   await r.fulfill({response,body})
  })
  await page.addInitScript(()=>{
   window.calls={setFromCamera:0,raycast:0}
   localStorage.setItem('crypta.graphics.desktop','performance')
  })
  await page.goto(url+(shared?'?multijugador=bench':''))
  await page.waitForSelector('#enter',{timeout:90000})
  if(shared){
   await page.click('#join')
   await page.click('#simulate')
   await page.waitForFunction(()=>crypta.multiplayer.loaded&&!crypta.multiplayer.dialog.open)
  }
  await run(page)
  assert.deepEqual(errors,[])
 }finally{
  await browser?.close()
  await server.close()
 }
}
