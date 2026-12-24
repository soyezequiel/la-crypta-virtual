import {launchTestBrowser} from './test-browser.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {writeFileSync} from 'node:fs'

// Use the shipped HTTP server: interception via page.route disables Chromium's cache.
const server=spawn(process.execPath,[process.argv[3]||'launch.mjs'],{
  env:{...process.env,CRYPTA_PORT:'0',CRYPTA_PRIVATE:'1'},stdio:['ignore','pipe','inherit']
})
let browser
try{
  const [message]=await Promise.race([
    once(server.stdout,'data'),
    once(server,'exit').then(([code])=>{throw Error(`El servidor terminó antes de iniciar (${code})`)})
  ])
  const url=message.toString().match(/http:\/\/127\.0\.0\.1:\d+\//)[0]
  browser=await launchTestBrowser()
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(/GL_INVALID|Shader Error|FRAMEBUFFER_INCOMPLETE|CONTEXT_LOST/.test(m.text()))errors.push(m.text())})
  const client=await p.context().newCDPSession(p)
  await client.send('Network.enable')
  await client.send('Network.setBlockedURLs',{urls:['https://*','wss://*']})
  // Compare the same profile on every GPU, regardless of the automatic choice.
  const quality=process.env.WORLD_QUALITY||'high'
  await p.addInitScript(quality=>{
    localStorage.setItem('crypta.graphics.desktop',quality)
    performance.setResourceTimingBufferSize(2000)
    const metrics=window.metrics={buffers:0,events:[]}
    const proto=WebGL2RenderingContext.prototype,allocate=proto.bufferData
    proto.bufferData=function(t,b,...args){
      metrics.buffers+=b.byteLength??b
      return allocate.call(this,t,b,...args)
    }
    new MutationObserver(()=>{
      const status=document.querySelector('#status')?.textContent
      if(status&&metrics.events.at(-1)?.[0]!==status)metrics.events.push([status,Math.round(performance.now())])
      if(document.body?.classList.contains('ready'))metrics.ready??=Math.round(performance.now())
    }).observe(document,{childList:true,attributes:true,subtree:true,attributeFilter:['class']})
  },quality)
  const results={browser:browser.version()}
  for(const name of ['cold','reload']){
    if(name==='cold')await p.goto(url)
    else await p.reload()
    await p.waitForFunction(()=>window.metrics.ready&&window.crypta?.viewer.settled,null,{timeout:90000})
    await p.evaluate(()=>{
      const gl=crypta.renderer.getContext()
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
      metrics.settled=Math.round(performance.now())
    })
    await client.send('HeapProfiler.collectGarbage')
    results[name]=await p.evaluate(()=>{
      const resources=performance.getEntriesByType('resource').filter(e=>e.name.startsWith(location.origin+'/')&&!e.name.includes('/wall/'))
      const sum=fn=>resources.reduce((n,e)=>n+fn(e),0)
      return {...metrics,requests:resources.length,transfer:sum(e=>e.transferSize),
        nav:sum(e=>/\/(walk|clearance|sight|slope)\.bin/.test(e.name)?e.transferSize:0),
        largest:resources.toSorted((a,b)=>b.transferSize-a.transferSize).slice(0,4).map(e=>[e.name.split('/').pop(),e.transferSize,Math.round(e.responseEnd)])}
    })
    const {usedSize,backingStorageSize}=await client.send('Runtime.getHeapUsage')
    Object.assign(results[name],{usedSize,backingStorageSize})
  }
  results.frames=await p.evaluate(()=>{
    const {renderer:r,viewer:v,camera:c,doors,walker,views,go}=crypta,gl=r.getContext()
    const pixel=new Uint8Array(4)
    const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    const out={gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),quality:v.quality}
    let calls=0,tris=0
    const render=r.render
    r.render=function(...args){
      render.apply(this,args)
      calls+=r.info.render.calls
      tris+=r.info.render.triangles
    }
    function measure(n,fn){
      const times=[],cpu=[]
      sync()
      calls=tris=0
      for(let i=0;i<n;i++){
        const start=performance.now()
        fn(i)
        cpu.push(performance.now()-start)
        sync()
        times.push(performance.now()-start)
      }
      times.sort((a,b)=>a-b);cpu.sort((a,b)=>a-b)
      return {n,submit:cpu[n>>1],median:times[n>>1],p95:times[Math.floor(n*.95)],calls:Math.round(calls/n),tris:Math.round(tris/n)}
    }
    let t=performance.now()
    for(const view of views)walker.place(view)
    out.placeAll=performance.now()-t
    out.views=views.length
    for(const id of [4,40,49,47,82]){
      go(id)
      const pos=c.position.clone(),q=c.quaternion.clone()
      const frame=i=>{
        c.position.x=pos.x+.1*Math.sin(i*Math.PI/12)
        c.quaternion.copy(q);c.rotateY(i*Math.PI/12)
        v.render(1/60,false,true)
      }
      measure(24,frame)
      out[id]=measure(48,frame)
    }
    const d=doors.list.find(d=>d.parts[0].id==='main')
    const far={x:-100,y:0,z:0}
    const move=i=>{
      if(i%4===0)d.open=!d.open
      doors.step(.17,far)
    }
    measure(8,i=>{move(i);v.refreshShadows()})
    out.shadow=measure(32,i=>{move(i);v.refreshShadows()})
    go(4)
    out.doorFrame=measure(32,i=>{move(i);v.refreshShadows();v.render(1/60,v.quality!=='performance',true)})
    r.render=render
    return out
  })
  assert.equal(results.frames.quality,quality)
  results.images={}
  for(const [id,url] of await p.evaluate(()=>{
    const {viewer,renderer,go}=crypta
    return [4,40,49,47,82,88,30].map(id=>{
      go(id)
      viewer.render(1/60,true)
      return [id,renderer.domElement.toDataURL()]
    })
  }))results.images[id]=createHash('sha256').update(url).digest('hex').slice(0,16)
  assert.deepEqual(errors,[])
  const json=JSON.stringify(results,(_,v)=>typeof v==='number'?+v.toFixed(2):v,2)
  if(process.argv[2])writeFileSync(process.argv[2],json+'\n')
  console.log(JSON.parse(json))
}finally{server.kill();await browser?.close()}
