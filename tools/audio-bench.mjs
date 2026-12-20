import {preview} from 'vite'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const server=await preview({build:{outDir:process.argv[2]||'dist'},preview:{host:'127.0.0.1',port:5197,strictPort:true}})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(server.resolvedUrls.local[0])
 await p.waitForSelector('#enter',{timeout:90000})
 await p.click('#enter')
 await p.waitForFunction(()=>crypta.state.active)
 console.log(await p.evaluate(()=>{
   const {viewer,renderer}=crypta,gl=renderer.getContext()
   // Hold the exposure integrator's dt constant for pixel comparisons only.
   window.renderScene=viewer.render
   viewer.render=(dt,...args)=>renderScene(1/60,...args)
   return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
 }))
 // Start away from the default view so each measurement begins with a camera cut.
 for(const id of [23,4,12,72]){
   if(id===12)await p.keyboard.press('n')
   await p.evaluate(async id=>{
     crypta.go(id)
     await new Promise(requestAnimationFrame)
   },id)
   await p.waitForFunction(()=>crypta.viewer.settled)
   const frames=await p.evaluate(()=>crypta.frames)
   await p.waitForTimeout(320)
   assert.equal(await p.evaluate(()=>crypta.frames),frames)
   const folder=process.argv[2]?'work/bench-reference':'work/bench-current'
   mkdirSync(folder,{recursive:true})
   const image=await p.locator('#world').screenshot({path:folder+'/'+id+'.png'})
   console.log(id,createHash('sha256').update(image).digest('hex').slice(0,16),await p.evaluate(()=>crypta.tris))
 }
 // Same route and camera motion on each build. Include audio, walking and real frame scheduling.
 console.log(await p.evaluate(async()=>{
   const {walker,go}=crypta
   crypta.viewer.render=window.renderScene
   const frame=()=>new Promise(requestAnimationFrame)
   const times=[],tick=walker.tick
   walker.tick=function(){tick.call(this,1/60)}
   for(const id of [23,4,23,4,23,4]){
     go(id)
     walker.keys.add('KeyW')
     let last=await frame()
     for(let i=0;i<100;i++){
       if(i===50)walker.jump()
       walker.look(Math.sin(i*.1)*10,0)
       const t=await frame()
       if(i>=10)times.push(t-last)
       last=t
     }
   }
   walker.stop()
   times.sort((a,b)=>a-b)
   const mean=times.reduce((a,b)=>a+b,0)/times.length
   return {samples:times.length,fps:+(1000/mean).toFixed(2),mean:+mean.toFixed(3),p95:+times[Math.floor(times.length*.95)].toFixed(2)}
 }))
 assert.deepEqual(errors,[])
}finally{await b.close();await server.close()}
