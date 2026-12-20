import {preview} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const server=await preview({build:{outDir:process.argv[2]||'dist'},preview:{host:'127.0.0.1',port:5195,strictPort:true}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 for(const mobile of [true,false]){
  // The desktop viewport also exercises switching MSAA at unchanged resolution.
  const viewport=mobile?{width:390,height:844}:{width:960,height:540}
  const p=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?3:1})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(/GL_INVALID|Shader Error|FRAMEBUFFER_INCOMPLETE|CONTEXT_LOST/.test(m.text()))errors.push(m.text())})
  const check=async name=>{
   await p.waitForSelector('#enter',{timeout:90000})
   await p.waitForFunction(name=>crypta.viewer.quality===name&&crypta.viewer.settled,name)
   const status=await p.evaluate(()=>{
    const {viewer:v,renderer:r}=crypta,gl=r.getContext()
    const map=crypta.doors.list.flatMap(d=>d.parts).flatMap(part=>part.meshes)
      .find(({m})=>m.material.uniforms.map0).m.material.uniforms.map0.value
    return [v.quality,document.querySelector('#quality').value,gl.drawingBufferWidth,gl.drawingBufferHeight,
      v.u.windowDepth.value.image.width,v.u.frame.value,map.image.width,gl.getError()]
   })
   const [scale,shadow,frame]={performance:[1.25,1536,5],balanced:[2,2048,9],high:[3,3072,15]}[name]
   const {width,height}=p.viewportSize(),d=mobile?scale:1
   console.log(mobile?'touch':'desktop',status)
   assert.deepEqual(status,[name,name,Math.floor(width*d),Math.floor(height*d),shadow,frame,name==='performance'?1024:2048,0])
   assert.deepEqual(errors,[])
  }
  const initial=mobile?'performance':'high'
  await p.goto(server.resolvedUrls.local[0])
  await check(initial)
  await p.click('#settings')
  if(process.env.QUALITY_SHOTS)await p.screenshot({path:'work/quality-'+initial+'.png',scale:'css'})
  for(const name of ['balanced','high','performance','balanced']){
   await p.selectOption('#quality',name)
   await check(name)
  }
  if(mobile){
   await p.setViewportSize({width:844,height:390})
   await p.waitForFunction(()=>crypta.viewer.u.size.value.x===1688)
   await check('balanced')
   if(process.env.QUALITY_SHOTS)await p.screenshot({path:'work/quality-landscape.png',scale:'css'})
  }
  await p.reload()
  await check('balanced')
  await p.click('#settings')
  await p.click('#reset')
  await check(initial)
  await p.close()
 }
}finally{await browser.close();await server.close()}
