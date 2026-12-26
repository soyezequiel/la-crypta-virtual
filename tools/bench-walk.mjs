import {paths} from '../src/walk-paths.js'
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'

// Fixed paths through the billiards room, the hall, the garden and the dining room.
// CPU throttling applies only to the renderer process, not the GPU.
const [dir='dist',quality='high',slow='1']=process.argv.slice(2)
const server=await preview({build:{outDir:dir},preview:{host:'127.0.0.1',port:0}})
const browser=await launchTestBrowser(['--enable-webgl-developer-extensions'])
try{
 const viewport=process.argv.includes('--wide')?{width:1316,height:993}:{width:1280,height:900}
 const page=await browser.newPage({viewport})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(/GL_INVALID|Shader Error|FRAMEBUFFER_INCOMPLETE|CONTEXT_LOST/.test(m.text()))errors.push(m.text())})
 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Network.enable')
 await cdp.send('Network.setBlockedURLs',{urls:['https://*','wss://*']})
 const passes=process.argv.includes('--passes')
 const upgrade=process.argv.includes('--upgrade')
 const initial=upgrade?'performance':quality
 await page.addInitScript(q=>{
   localStorage.setItem('crypta.graphics.desktop',q)
   window.tasks=[]
   new PerformanceObserver(list=>{for(const task of list.getEntries())tasks.push(task.duration)}).observe({entryTypes:['longtask']})
 },initial)
 for(const pass of (upgrade||passes?['cold']:['cold','warm'])){
   if(pass==='cold')await page.goto(server.resolvedUrls.local[0])
   else await page.reload()
   await page.waitForFunction(()=>window.crypta?.viewer.settled||document.querySelector('#retry')?.hidden===false,null,{timeout:120000})
   assert(await page.evaluate(()=>window.crypta?.viewer.settled),await page.locator('#status').textContent())
   const stats=await page.evaluate(()=>({
     settled:Math.round(performance.now()),longest:Math.max(0,...tasks),
     blocked:tasks.reduce((s,t)=>s+Math.max(0,t-50),0),quality:crypta.viewer.quality
   }))
   assert.equal(stats.quality,initial)
   console.log(pass,stats)
 }
 if(upgrade){
   await page.click('#settings')
   await page.evaluate(()=>{
     window.tasks.length=0
     window.changing=performance.now()
   })
   await page.selectOption('#quality',quality)
   await page.waitForFunction(q=>crypta.viewer.quality===q&&crypta.viewer.settled,quality)
   console.log('upgrade',await page.evaluate(()=>({
     settled:Math.round(performance.now()-changing),longest:Math.max(0,...tasks),quality:crypta.viewer.quality
   })))
   await page.click('#settings')
 }
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:Number(slow)})
 const result=await page.evaluate(async ({measureGpu,dt,passes,paths})=>{
   const {viewer:v,renderer:r,camera:c,go}=crypta
   const gl=r.getContext(),pixel=new Uint8Array(4)
   const timer=measureGpu&&gl.getExtension('EXT_disjoint_timer_query_webgl2')
   const nextFrame=window.requestAnimationFrame.bind(window)
   // Keep go() and the simulation from interleaving extra frames with queries.
   window.requestAnimationFrame=()=>0
   const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
   const render=r.render
   const out=[]
   for(const [id,start,end,turn] of paths){
     go(id)
     const from=c.position.clone().fromArray(start),to=c.position.clone().fromArray(end)
     const frame=i=>{
       const t=(i%48)/47
       c.position.lerpVectors(from,to,t)
       c.rotation.set(Math.PI/2-.08,0,(1-t)*turn,'ZXY')
       return v.render(dt,false,true)
     }
     const measure=(n,fn,queries)=>{
       const times=[],submit=[]
       let tris=0,calls=0
       for(let i=0;i<n;i++){
         if(queries){
           const query=gl.createQuery()
           queries.push(query)
           gl.beginQuery(timer.TIME_ELAPSED_EXT,query)
         }
         const start=performance.now()
         tris+=fn(i)
         calls+=sceneCalls
         submit.push(performance.now()-start)
         if(queries)gl.endQuery(timer.TIME_ELAPSED_EXT)
         sync()
         times.push(performance.now()-start)
       }
       const percentile=(a,f)=>+a.sort((a,b)=>a-b)[Math.floor(a.length*f)].toFixed(2)
       return {tris:Math.round(tris/n),calls:Math.round(calls/n),submit:percentile(submit,.5),median:percentile(times,.5),p95:percentile(times,.95)}
     }
     let sceneCalls=0
     r.render=function(scene,camera){
       render.call(this,scene,camera)
       if(camera===c)sceneCalls=r.info.render.calls
     }
     measure(48,frame)
     const queries=timer?[]:null
     const row={id,...measure(96,frame,queries)}
     if(queries){
       const deadline=performance.now()+10000
       while(!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE)){
         if(gl.isContextLost()||performance.now()>deadline)throw Error('WebGL timer unavailable')
         await new Promise(nextFrame)
       }
       if(!gl.getParameter(timer.GPU_DISJOINT_EXT)){
         const times=queries.map(q=>gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
         row.gpu=+times.sort((a,b)=>a-b)[48].toFixed(3)
       }
       for(const q of queries)gl.deleteQuery(q)
     }
     // Separate run: never nest TIME_ELAPSED queries or include their
     // overhead in the frame measurement. Identify post passes by target.
     if(passes){
       const timings=new Map(),pending=[]
       const sample=(key,value)=>{
         if(!timings.has(key))timings.set(key,[])
         timings.get(key).push(value)
       }
       let start
       r.render=function(scene,camera){
         const target=r.getRenderTarget()
         const key=camera===c?'scene':!target?'present':target.width===1?'meter':
           camera.isOrthographicCamera?'post':'mirror'
         const before=performance.now()
         if(camera===c)sample('cpuSetup',before-start)
         const q=timer&&gl.createQuery()
         if(q)gl.beginQuery(timer.TIME_ELAPSED_EXT,q)
         render.call(this,scene,camera)
         if(q){
           gl.endQuery(timer.TIME_ELAPSED_EXT)
           pending.push([q,key])
         }
         sample('cpu_'+key,performance.now()-before)
       }
       for(let i=0;i<48;i++){
         start=performance.now()
         frame(i)
         sync()
       }
       if(pending.length){
         const deadline=performance.now()+10000
         while(!gl.getQueryParameter(pending.at(-1)[0],gl.QUERY_RESULT_AVAILABLE)){
           if(gl.isContextLost()||performance.now()>deadline)throw Error('Pass timers unavailable')
           await new Promise(nextFrame)
         }
         const valid=!gl.getParameter(timer.GPU_DISJOINT_EXT)
         for(const [q,key] of pending){
           if(valid)sample('gpu_'+key,gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
           gl.deleteQuery(q)
         }
       }
       for(const [key,values] of timings)row[key]=+values.sort((a,b)=>a-b)[values.length>>1].toFixed(3)
       const {width,height}=v.u.imageTex.value.image
       row.size=width+'x'+height
       // Measure dynamic index traffic separately from the timed draws.
       // Three passes the offset and count in elements, not bytes.
       let bytes=0
       const update=gl.bufferSubData
       gl.bufferSubData=function(target,offset,data,first=0,count=0){
         if(target===gl.ELEMENT_ARRAY_BUFFER){
           const unit=data.BYTES_PER_ELEMENT||1
           bytes+=count?count*unit:data.byteLength-first*unit
         }
         return update.apply(this,arguments)
       }
       try{
         for(let i=0;i<48;i++)frame(i)
         sync()
         row.indexBytes=Math.round(bytes/48)
       }finally{gl.bufferSubData=update}
     }
     // Isolate visibility + pass setup, excluding Three.js draw submission.
     r.render=()=>{}
     try{
       const runs=[]
       for(let j=0;j<6;j++){
         const t=performance.now()
         for(let i=0;i<96;i++)frame(i)
         runs.push((performance.now()-t)/96)
       }
       row.setup=+runs.sort((a,b)=>a-b)[2].toFixed(3)
     }finally{r.render=render}
     out.push(row)
   }
   return {rows:out,error:gl.getError()}
 },{paths,passes,measureGpu:Number(slow)===1,dt:process.argv.includes('--slow-frames')?.08:1/60})
 if(passes)console.log(JSON.stringify(result.rows))
 else console.table(result.rows)
 assert.equal(result.error,0)
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
