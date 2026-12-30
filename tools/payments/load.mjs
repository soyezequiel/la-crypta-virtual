// Run after both builds. Block external providers and public relays.
import {launchTestBrowser} from '../test-browser.mjs'
import {readdirSync,statSync} from 'node:fs'
import {preview} from 'vite'

for(const dir of ['dist/assets','work/multiplayer/site/assets']){
  const files=readdirSync(dir).filter(f=>f.endsWith('.js'))
  console.log(dir,files.reduce((n,f)=>n+statSync(dir+'/'+f).size,0))
}
const server=await preview({preview:{host:'127.0.0.1',port:0}})
const browser=await launchTestBrowser()
try{
  for(let i=0;i<3;i++){
    const page=await browser.newPage()
    await page.route('https://**/*',r=>r.abort())
    await page.routeWebSocket('wss://**/*',ws=>ws.close())
    await page.goto(server.resolvedUrls.local[0])
    await page.waitForSelector('#enter',{timeout:90000})
    console.log(await page.evaluate(()=>Math.round(performance.now())))
    await page.close()
  }
}finally{
  await browser.close()
  await server.close()
}
