import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import {paths} from '../src/walk-paths.js'

const server=await createServer({server:{host:'127.0.0.1',port:0}})
await server.listen()
const browser=await launchTestBrowser()
try{
  const page=await browser.newPage({viewport:{width:1470,height:776},deviceScaleFactor:2})
  await page.addInitScript(()=>localStorage.setItem('crypta.graphics.desktop','balanced'))
  await page.routeWebSocket('**',ws=>ws.close())
  await page.route('https://**',r=>r.abort())
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(()=>window.crypta?.viewer.settled,null,{timeout:100000})
  const result=await page.evaluate(([id,start,end,turn])=>{
    const {viewer,camera,go,renderer}=crypta, gl=renderer.getContext()
    const {width,height}=renderer.domElement
    const smooth=viewer.u.smoothGrille
    if(!smooth.value||width!==1470||height!==776)throw Error('Expected Balanced at 1470 × 776')
    go(id)
    // Freeze time and exposure. Shift the sample grid by a fifth of a pixel
    // in each direction, counting large luminance jumps in the same crop.
    function sample(dx,dy){
      camera.setViewOffset(width,height,dx,dy,width,height)
      viewer.render(0,false,true)
      const pixels=new Uint8Array(660*290*4)
      gl.readPixels(400,height-470,660,290,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      const luma=new Uint8Array(pixels.length/4)
      for(let i=0;i<pixels.length;i+=4)
        luma[i/4]=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2]
      return luma
    }
    function measure(enabled){
      smooth.value=enabled
      const base=sample(0,0)
      let jumps=0,edges=0
      for(const shift of [sample(.2,0),sample(0,.2)]){
        for(let i=0;i<base.length;i++)if(Math.abs(shift[i]-base[i])>=100)jumps++
      }
      // Guard against passing by erasing the bars or blurring the window.
      for(let i=660;i<base.length;i++)edges+=Math.abs(base[i]-base[i-660])+Math.abs(base[i]-base[i-1])
      return {jumps,edges}
    }
    const original={jumps:0,edges:0},filtered={jumps:0,edges:0}
    for(const t of [.15,.4,.6,.8,.99]){
      camera.position.fromArray(start).lerp(camera.position.clone().fromArray(end),t)
      camera.rotation.set(Math.PI/2-.08,0,(1-t)*turn,'ZXY')
      camera.clearViewOffset()
      viewer.render(1/60,true)
      for(const stats of [original,filtered]){
        const {jumps,edges}=measure(stats===filtered)
        stats.jumps+=jumps
        stats.edges+=edges
      }
    }
    return {original,filtered,error:gl.getError()}
  },paths.find(([id])=>id===61))
  console.log(result)
  assert.equal(result.error,0)
  assert.ok(result.filtered.jumps<.75*result.original.jumps)
  assert.ok(result.filtered.edges>.9*result.original.edges)
}finally{
  await browser.close()
  await server.close()
}
