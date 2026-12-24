import {createServer} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'

// Compare both paths synchronously in one animation frame so the smoke, mural,
// video, exposure and camera are identical. Only this test build has the switch.
const server=await createServer({server:{host:'127.0.0.1',port:5199,strictPort:true},plugins:[{
 name:'compare-visibility',enforce:'pre',transform(code,id){
  if(!id.endsWith('/src/renderer.js'))return
  const start=code.indexOf('visibility.prepare(camera,slowFrames>=3)')
  const end=code.indexOf('const source=downsample?',start)
  assert(start>=0&&end>start)
  return code.slice(0,start)+'if(window.fullScene){camera.layers.disable(2);for(const {m} of fixed)m.visible=!m.userData.stored}else{camera.layers.enable(2);'+code.slice(start,end).replace('slowFrames>=3','true')+'}\n'+code.slice(end)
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
   for(let id=1;id<=views.length;id++){
    go(id)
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
   return {views:views.length,changes}
  })
  console.log(width,rows)
  results.push(...rows.changes)
 }
 // Allow a single 8-bit rounding step on fewer than 0.01% of pixels.
 assert.deepEqual(results.filter(row=>row.max>1||row.count>=296),[])
}finally{await browser.close();await server.close()}
