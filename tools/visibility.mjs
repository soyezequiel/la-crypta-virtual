import {createServer} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'

// Compare both paths synchronously in one animation frame so the smoke, mural,
// video, exposure and camera are identical. Only this test build has the switch.
const server=await createServer({server:{host:'127.0.0.1',port:5199,strictPort:true},plugins:[{
 name:'compare-visibility',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/main.js'))return code.replace('window.crypta={plan','window.crypta={futbol,plan')
  if(!id.endsWith('/src/scene-visibility.js'))return
  const start=code.indexOf('collect(independent)')
  assert(start>=0)
  const full=`if(window.fullScene){
     camera.layers.disable(2)
     for(const {m} of clusters)m.visible=!m.userData.stored
     for(const {m} of fixed)m.visible=!m.userData.stored
     return
   }
   camera.layers.enable(2)
   level=2
   `
  return code.slice(0,start)+full+code.slice(start)
 }
}]})
await server.listen()
const browser=await launchTestBrowser()
try{
 const p=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:3,isMobile:true,hasTouch:true})
 await p.routeWebSocket('wss://**/*',()=>{})
 p.on('pageerror',console.error)
 await p.goto(server.resolvedUrls.local[0])
 await p.waitForSelector('#enter',{timeout:90000})
 // Keep the original 3x reference resolution even on a touch viewport.
 await p.tap('#settings')
 await p.selectOption('#quality','high')
 await p.tap('#settings')
 const results=[]
 for(const [width,height] of [[844,390],[390,844]]){
  await p.setViewportSize({width,height})
  await p.waitForFunction(w=>crypta.viewer.u.size.value.x===w*3,width)
  const rows=await p.evaluate(()=>{
   const {viewer,renderer,go,views}=crypta,gl=renderer.getContext()
   const {x,y}=viewer.u.size.value
   const a=new Uint8Array(x*y*4),b=new Uint8Array(a.length)
   const draw=(buffer,full)=>{
    window.fullScene=full
    viewer.render(1/60,true)
    gl.readPixels(0,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
   }
   const changes=[]
   function compare(id){
    // The full-scene switch bypasses distance-based car geometry selection.
    // Establish this camera's LOD before comparing the two visibility paths.
    window.fullScene=false
    viewer.render(1/60,true)
    draw(a,true)
    draw(b,false)
    let count=0,max=0
    for(let j=0;j<a.length;j++)if(a[j]!==b[j]){
     count++
     max=Math.max(max,Math.abs(a[j]-b[j]))
    }
    if(count)changes.push({id,count,max})
   }
   for(let id=1;id<=views.length;id++){
    go(id)
    compare(id)
   }
   const {camera,futbol}=crypta
   // Track the ball after its rest position has left the view. The normal
   // tour frames the entire table, so it cannot detect mid-shot culling.
   go(72)
   const mute={game(){}}
   futbol.kick(mute)
   const start=performance.now(),fov=camera.fov
   for(const ms of [310,395,460,500,540,570]){
    futbol.update(start+ms,mute)
    camera.position.set(9.83,19.293,1.025)
    camera.lookAt(9.735,19.556,.818)
    camera.fov=39
    viewer.resetView()
    compare('shot '+ms)
   }
   futbol.update(start+2000,mute)
   // Intermediate sight lines at floor transitions, the balcony and garden.
   for(const [i,v] of [
    [7.1,5.2,4.8,7.36,9.5,4.62],[8.1,16.5,7.4,5.6,28,1.9],
    [5.4,23.6,3.6,5.3,31,1.96],[4.1,11.65,4.9,3.2,10.32,4.2],
    [5.9,22,3.1,5.4,13,5.1],[7.8,10.12,5.3,9.5,10.5,5.5]
   ].entries()){
    camera.position.set(...v.slice(0,3))
    camera.lookAt(...v.slice(3))
    camera.fov=60
    viewer.resetView()
    compare('crossing '+i)
   }
   camera.fov=fov
   // Garden wall behind the sky selector. The first small step towards
   // night must not switch the backdrop off while the ivy stays sunlit.
   const original=viewer.u.night.value
   camera.position.set(9.13,27.44,3.06)
   camera.lookAt(9.76,27.51,2.96)
   camera.fov=42
   viewer.resetView()
   viewer.u.night.value=0
   draw(a,false)
   viewer.u.night.value=.01
   draw(b,false)
   viewer.u.night.value=original
   let blackouts=0
   for(let j=1;j<a.length;j+=4)if(a[j]-b[j]>36)blackouts++
   return {views:views.length,additional:12,changes,blackouts,pixels:x*y}
  })
  console.log(width,rows)
  assert(rows.blackouts<rows.pixels*.001,'garden wall went dark at the start of twilight')
  results.push(...rows.changes)
 }
 // Allow a single 8-bit rounding step on fewer than 0.01% of pixels.
 assert.deepEqual(results.filter(row=>row.max>1||row.count>=296),[])
}finally{await browser.close();await server.close()}
