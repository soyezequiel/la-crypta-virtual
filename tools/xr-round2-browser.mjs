import {preview} from 'vite'
import {headset} from './xr-headset.mjs'
import assert from 'node:assert/strict'
import {launchTestBrowser} from './test-browser.mjs'

const server=await preview({logLevel:'error',build:{outDir:process.argv[2]||'work/quest-next'},preview:{host:'127.0.0.1',port:0}})
let browser
try{
  browser=await launchTestBrowser(['--enable-unsafe-swiftshader'])
  const page=await browser.newPage({viewport:{width:960,height:480},isMobile:true,hasTouch:true})
  const url=server.resolvedUrls.local[0],errors=[]
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)})
  page.on('console',e=>{if(/Shader Error|GL_INVALID|WebGLProgram|^WebXR /.test(e.text()))errors.push(e.text())})
  await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await page.routeWebSocket('**/*',()=>{})
  await page.addInitScript(headset)
  await page.addInitScript(()=>localStorage.setItem('crypta.graphics.mobile','performance'))
  await page.goto(url+'?xrMSAA=4&xrGPU=1')
  await page.waitForSelector('#enter-vr',{timeout:100000})
  await page.click('#enter-vr')
  await page.waitForFunction(()=>window.xr?.ticks>3)
  const advance=async()=>page.waitForFunction(t=>xr.ticks>t+2,await page.evaluate(()=>xr.ticks))
  await page.evaluate(()=>{
    window.place=(eye,target)=>{
      crypta.walker.place(['Ensayo',null,eye,target])
      xr.space.dispatchEvent(new Event('reset'))
      xr.pitch=crypta.walker.pitch*180/Math.PI
      right.targetRaySpace=transform(0,1.56,0,xr.pitch)
    }
    const {bottles,asados}=crypta
    asados.toggle()
    window.releases=0
    const release=bottles.release
    bottles.release=(...args)=>{releases++;return release(...args)}
  })
  await page.waitForFunction(()=>crypta.chulengo.lid.rotation.x< -1.4)
  for(const name of ['Cámara de streaming','Bife'])for(const button of [0,1]){
    await page.evaluate(name=>{
      const b=crypta.bottles.items.find(b=>b.name===name),{x,y,z}=b.home
      window.candidate=b
      const height=z>6?7.64:2.92,dx=z>6?.57:-.65
      place([x+dx,y,height],[x,y,z])
      const eye=crypta.camera.position,yaw=crypta.walker.yaw
      const u=x-eye.x,v=y-eye.y,c=Math.cos(yaw),s=Math.sin(yaw)
      right.gripSpace=transform(u*c-v*s,1.56+z-eye.z,-u*s-v*c+.035)
    },name)
    await advance()
    await page.evaluate(button=>{
      window.releases=0
      right.gamepad.buttons[button].pressed=true
      if(!button&&candidate.food)xr.select(right)
    },button)
    await advance()
    const result=await page.evaluate(()=>({
      picked:crypta.bottles.carrying===candidate,grab:crypta.xrMetrics.report().lastGrab,
      eye:crypta.camera.position.toArray(),hand:crypta.walker.xrGrip?.position.toArray(),target:candidate.group.position.toArray()
    }))
    assert(result.picked,JSON.stringify({name,button,result}))
    assert.equal(result.grab.button,button?'grip':'trigger')
    assert.equal(result.grab.reason,'held')
    await page.evaluate(button=>{
      right.gamepad.buttons[button].pressed=false
      if(!button&&candidate.food)xr.select(right,'selectend')
    },button)
    await advance()
    assert.equal(await page.evaluate(()=>releases),1)
    assert(await page.evaluate(()=>!crypta.bottles.carrying&&crypta.resetLocal()))
    assert(await page.evaluate(()=>candidate.group.position.distanceTo(candidate.home)<.03))
    console.log(name,button?'lateral':'gatillo','· agarre, suelta única y reposición OK')
  }
  await page.evaluate(()=>{
    const table=crypta.plan.items.get('rattanTable')
    const [x,y,,z]=table.pose
    place([x+.93,y,z+1.56],[x,y,z+1.79-table.origin[3]])
    right.gripSpace=transform(.22,1.26,-.29)
  })
  await advance()
  assert(await page.evaluate(()=>crypta.ideas.openXR()))
  await page.waitForFunction(()=>crypta.ideas.screenXR?.visible)
  await advance()
  assert(await page.evaluate(()=>!xr.ended&&crypta.state.immersive.visible&&!document.querySelector('dialog[open]')))
  const report=await page.evaluate(()=>crypta.xrMetrics.report())
  assert(report.perEye.every(x=>x>0)&&report.world[1]>0&&report.ms.world.p95>0)
  console.log('Ideas y medición en VR OK',JSON.stringify({samples:report.samples,perEye:report.perEye,gpu:!!report.gpu}))
  await page.evaluate(()=>{xr.pitch=0;right.gamepad.buttons[5].pressed=true})
  await advance()
  await page.evaluate(()=>{
    right.gamepad.buttons[5].pressed=false
    const angle=-.13,dy=(.375-680/1024)*.74
    right.targetRaySpace=transform((827/1024-.5)*.74,xr.y+dy*Math.cos(angle),-dy*Math.sin(angle),angle*180/Math.PI)
    xr.select(right)
  })
  await advance()
  await page.screenshot({path:'work/vr-stats.png'})
  assert.equal(await page.locator('#interaction').isVisible(),false)
  assert(await page.evaluate(()=>!xr.ended&&crypta.state.immersive.visible))
  await page.evaluate(()=>xr.end())
  await page.evaluate(()=>new Promise(requestAnimationFrame))
  assert(await page.evaluate(()=>!crypta.ideas.screenXR&&!crypta.state.immersive))
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
