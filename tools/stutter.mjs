import {preview} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'

const desktop=process.argv.includes('--desktop')
const outDir=process.argv.slice(2).find(arg=>!arg.startsWith('--'))||'dist'
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:0}})
const browser=await launchTestBrowser()
try{
 const p=await browser.newPage(desktop?{viewport:{width:1440,height:1012}}:
   {viewport:{width:844,height:390},deviceScaleFactor:3,isMobile:true,hasTouch:true})
 const client=await p.context().newCDPSession(p)
 await client.send('Network.enable')
 await client.send('Network.setBlockedURLs',{urls:['https://*','wss://*']})
 await p.addInitScript(()=>{
   new MutationObserver((_,observer)=>{
     if(!document.body?.classList.contains('ready'))return
     window.menuReady=Math.round(performance.now())
     observer.disconnect()
   }).observe(document,{subtree:true,attributes:true,attributeFilter:['class']})
 })
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(/GL_INVALID|Shader Error|FRAMEBUFFER_INCOMPLETE|CONTEXT_LOST/.test(m.text()))errors.push(m.text())})
 await p.goto(server.resolvedUrls.local[0])
 await p.waitForSelector('#enter',{timeout:90000})
 await p.waitForFunction(()=>crypta.viewer.settled)
 const results=await p.evaluate(()=>{
   const {renderer:r,viewer:v,camera:c,doors,walker,go}=crypta,gl=r.getContext()
   const pixel=new Uint8Array(4)
   // Force completion only in the benchmark. These are not display FPS.
   const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
   let bytes=0,updates=0,textures=0,shaders=0,tris=0,calls=0
   const render=r.render
   r.render=function(s,cam){
     render.call(this,s,cam)
     if(s.isScene&&cam.isOrthographicCamera){tris+=r.info.render.triangles;calls+=r.info.render.calls}
   }
   const hooks={bufferData:(t,d)=>bytes+=d.byteLength||d,
     bufferSubData:(t,offset,d,start=0,len=0)=>updates+=len?len*d.BYTES_PER_ELEMENT:d.byteLength-start*d.BYTES_PER_ELEMENT,
     texImage2D:()=>textures++,texSubImage2D:()=>textures++,compileShader:()=>shaders++}
   for(const [name,count] of Object.entries(hooks)){
     const call=gl[name].bind(gl)
     gl[name]=(...args)=>{count(...args);return call(...args)}
   }
   function run(n,step){
     const times=[]
     bytes=updates=textures=shaders=tris=calls=0
     for(let i=0;i<n;i++){
       const t=performance.now()
       step(i)
       sync()
       times.push(+(performance.now()-t).toFixed(2))
     }
     const peak=times.indexOf(Math.max(...times))
     times.sort((a,b)=>a-b)
     return {median:times[n>>1],p95:times[Math.floor(n*.95)],max:times[n-1],peak,MB:+(bytes/1e6).toFixed(2),updatedBytesPerFrame:Math.round(updates/n),textures,shaders,tris:Math.round(tris/n),calls:Math.round(calls/n)}
   }
   const out={quality:v.quality,menu:window.menuReady,ready:Math.round(performance.now()),gpu:r.info.memory}
   sync()
   for(const id of [4,40,49,47,82]){
     go(id)
     const rotate=()=>{c.rotateY(Math.PI/24);v.render(1/60,false,true)}
     out['first'+id]=run(48,rotate)
     out['repeat'+id]=run(48,rotate)
   }
   for(const id of ['left','main']){
     const door=doors.list.find(d=>d.parts[0].id===id)
     const part=door.parts[0]
     c.position.set(part.x,part.y+2,door.floor+1.56)
     c.lookAt(part.x,part.y,door.floor+1)
     v.render(1/60,true)
     sync()
     out[id]=run(18,i=>{
       if(i%6===0)door.open=!door.open
       doors.step(.18,c.position)
       v.refreshShadows()
       v.render(1/60,true)
     })
   }
   return out
 })
 console.log(JSON.stringify(results,null,1))
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
