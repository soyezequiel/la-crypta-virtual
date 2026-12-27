import {preview} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const server=await preview({build:{outDir:process.argv[2]||'dist'},preview:{host:'127.0.0.1',port:5196,strictPort:true}})
const browser=await launchTestBrowser()
try{
 const p=await browser.newPage({viewport:{width:800,height:360},deviceScaleFactor:3,isMobile:true,hasTouch:true})
 await p.addInitScript(()=>localStorage.setItem('crypta.graphics.mobile','performance'))
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(/GL_INVALID|Shader Error|FRAMEBUFFER_INCOMPLETE|CONTEXT_LOST/.test(m.text()))errors.push(m.text())})
 await p.goto(server.resolvedUrls.local[0]+'?fps=1')
 await p.waitForSelector('#enter',{timeout:90000})
 await p.waitForFunction(()=>crypta.viewer.settled)
 const resources=await p.evaluate(()=>performance.getEntriesByType('resource').map(e=>[e.name.split('/').pop(),e.encodedBodySize,Math.round(e.responseEnd)]))
 console.log('Bytes',resources.reduce((s,e)=>s+e[1],0),resources.slice(-10))
 assert(!resources.some(([name])=>name==='dark_wood.jpg'))
 assert(resources.some(([name])=>name.startsWith('motion-')))
 for(const id of [4,40,47,49,82,71,3,57]){
   const data=await p.evaluate(id=>{
     const {renderer:r,viewer:v,camera:c,go}=crypta
     go(id)
     const q=c.quaternion.clone()
     c.rotateY(.02)
     v.render(1/60,true)
     c.quaternion.copy(q)
     const moving=v.render(1/60)
     const motion=v.u.imageTex.value.image.width
     const url=r.domElement.toDataURL()
     const stopped=v.render(1/60)
     const still=v.u.imageTex.value.image.width
     const first=v.u.frame.value
     const again=v.render(1/60,true)
     return {moving,motion,stopped,still,first,again,url,gl:r.getContext().getError()}
   },id)
   const {url,...result}=data
   console.log(id,result)
   if(process.env.MOTION_SHOTS)writeFileSync('work/motion-'+id+'.png',Buffer.from(url.split(',')[1],'base64'))
   assert.equal(data.motion,800)
   assert.equal(data.still,1000)
   assert.equal(data.first,0)
   assert.equal(data.stopped,data.again)
   assert(data.moving<data.stopped)
   assert.equal(data.gl,0)
 }
 await p.tap('#enter')
 await p.waitForSelector('#pad')
 const cdp=await p.context().newCDPSession(p)
 const finger=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{id:1,x,y:160}]:[]})
 await p.evaluate(()=>{
   const {viewer:v}=crypta,render=v.render
   window.widths=[]
   v.render=(...args)=>{
     const t=render(...args)
     widths.push(v.u.imageTex.value.image.width)
     return t
   }
 })
 await finger('touchStart',600)
 for(let x=590;x>=390;x-=10)await finger('touchMove',x)
 await finger('touchEnd')
 await p.waitForFunction(()=>widths.includes(800)&&crypta.viewer.settled)
 assert.equal(await p.evaluate(()=>widths.at(-1)),1000)
 // Continuous rotation keeps the meter running even if a wall blocks walking.
 await p.waitForFunction(()=>{
   crypta.walker.look(3,0)
   return /FPS .*Rendimiento 800×360/.test(document.querySelector('#fps').textContent)
 },null,{timeout:5000})
 assert.deepEqual(errors,[])
 console.log('Touch and full resolution recovery OK')
}finally{await browser.close();await server.close()}
