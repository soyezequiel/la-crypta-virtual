import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {startLab} from './mp-lab.mjs'
import {measureRoute} from './multiplayer-route.mjs'

const server=await startLab()
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--autoplay-policy=no-user-gesture-required',
  '--disable-background-timer-throttling','--disable-renderer-backgrounding']})
try {
  const touch=process.argv.includes('--touch')
  const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},
    isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?3:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    for (const device of ['mobile','desktop']) localStorage.setItem('crypta.graphics.'+device,'performance')
  })
  await page.goto(server.url+'?multijugador=speed')
  await page.click('#join',{timeout:120000})
  await page.click('#simulate')
  await page.waitForFunction(()=>crypta.multiplayer.identity && !document.querySelector('#visit').open)
  if (!await page.evaluate(()=>crypta.state.active)) await page.click('#enter')
  const [topic,account]=await page.evaluate(()=>[crypta.multiplayer.topic,crypta.multiplayer.identity.account])
  const single=process.argv.includes('--listener')
  const bots=await browser.newPage()
  await bots.goto(server.url+'tools/mp-drill.html?topic='+encodeURIComponent(topic)+(single?'&listener='+account:''))
  await bots.evaluate(async()=>{
    for (let n=0;n<14;n++){
      await drill.join()
      await new Promise(resolve=>setTimeout(resolve,350))
    }
  })
  await bots.waitForFunction(size=>drill.count().every(n=>n===size),single?1:14,{timeout:90000})
  await bots.evaluate(()=>{
    drill.clients.forEach((c,i)=>c.mesh.broadcast({type:'pose',seq:1,
      x:2.8+(i%4),y:4.2+Math.floor(i/4),z:4.96,yaw:0,floor:3.4}))
  })
  await page.bringToFront()
  if (!await page.evaluate(()=>crypta.state.active)) await page.click('#enter')
  await page.waitForFunction(()=>crypta.multiplayer.voice.sources.size===14)
  const run=await page.evaluate(measureRoute)
  console.log(touch?'Táctil':'Escritorio',single?'14 enlaces':'105 enlaces',run)
  assert.deepEqual(errors,[])
  assert(run.samples>500 && run.quality==='performance' && run.shotToFrameMs>0)
  assert(Math.hypot(run.end[0]-3.88,run.end[1]-19.08)<.01)
  await bots.evaluate(()=>drill.stop())
}finally{
  await browser.close()
  await server.close()
}
