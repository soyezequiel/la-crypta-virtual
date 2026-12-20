import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(process.env.URL||'http://127.0.0.1:5188/')
  await page.waitForSelector('#enter',{timeout:90000})
  async function still(){
    // The image and the walker's landing spring must be at rest in the same frame.
    await page.waitForFunction(()=>crypta.viewer.settled&&!crypta.walker.settling)
    const count=await page.evaluate(()=>crypta.frames)
    await page.waitForTimeout(300)
    assert.equal(await page.evaluate(()=>crypta.frames),count,'Unexpected frame while idle')
  }
  await still()
  await page.keyboard.press('n')
  await page.waitForFunction(()=>crypta.viewer.u.night.value===1&&crypta.viewer.u.frame.value===15)
  await still()
  await page.setViewportSize({width:960,height:540})
  await page.waitForFunction(()=>crypta.viewer.u.size.value.x===960)
  await still()
  await page.evaluate(()=>crypta.go(57))
  await page.waitForFunction(()=>crypta.pc.nearby()&&crypta.viewer.settled)
  await page.click('#enter')
  await page.waitForFunction(()=>crypta.state.active)
  await still()
  await page.keyboard.press('e')
  await page.waitForFunction(()=>crypta.pc.video.currentTime>1.5)
  const counts=await page.evaluate(async()=>{
    const {pc,renderer}=crypta
    let draws=0
    const render=renderer.render
    renderer.render=function(s,c){
      if(s.isScene&&c.isPerspectiveCamera)draws++
      return render.call(this,s,c)
    }
    const frames=()=>pc.video.getVideoPlaybackQuality().totalVideoFrames
    const start=frames()
    await new Promise(r=>setTimeout(r,1400))
    renderer.render=render
    return [draws,frames()-start]
  })
  console.log('Video draws and decoded frames',counts)
  assert(counts[0]>0&&counts[0]<=counts[1]+3)
  await page.evaluate(()=>crypta.walker.look(Math.PI/.002,0))
  await page.waitForFunction(()=>crypta.camera.zoom===1&&!crypta.pc.visible)
  await still()
  await page.evaluate(()=>crypta.walker.look(-Math.PI/.002,0))
  await page.waitForFunction(()=>crypta.camera.zoom>2&&crypta.pc.visible)
  await page.keyboard.press('e')
  await page.waitForFunction(()=>crypta.pc.video.paused&&crypta.camera.zoom===1)
  await still()
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>crypta.walker.lift>.1)
  await page.waitForFunction(()=>crypta.walker.lift===0)
  await still()
  assert.deepEqual(errors,[])
  console.log('Idle, night, resize, media, wake and jump OK')
}finally{await browser.close()}
