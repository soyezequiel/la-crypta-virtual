import {preview} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'

const server=await preview({build:{outDir:process.argv[2]||'dist'},preview:{host:'127.0.0.1',port:5195,strictPort:true}})
const browser=await launchTestBrowser()
try{
 let switched
 for(const [mobile,gpu,initial] of [
   [true,'Adreno (TM) 640','balanced'],
   [false,'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)','balanced'],
   [false,'ANGLE (AMD, AMD Radeon RX 6600 Direct3D11)','high'],
   [false,'ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)','performance']
 ]){
  const mac=gpu.includes('Apple')
  const viewport=mobile?{width:390,height:844}:mac?{width:1470,height:776}:{width:960,height:540}
  const p=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?3:mac?2:1})
  // Exercise existing preferences on the first load, then let the UI own storage.
  if(initial!=='balanced')await p.addInitScript(value=>{
    if(!sessionStorage.seeded){
      localStorage.setItem('crypta.graphics.desktop',value)
      sessionStorage.seeded='1'
    }
  },initial)
  // Only substitute the adapter name. Rendering still runs on the host GPU.
  await p.addInitScript(name=>{
    const proto=WebGL2RenderingContext.prototype,read=proto.getParameter
    proto.getParameter=function(key){
      return key===0x9246?name:read.call(this,key)
    }
  },gpu)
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
      v.u.windowDepth.value.image.width,v.u.frame.value,map.image.width,v.u.useFXAA.value,gl.getError()]
   })
   const [scale,shadow,frame]={performance:[1.25,1536,5],balanced:[2,2048,9],high:[3,3072,15]}[name]
   const {width,height}=p.viewportSize(),d=mobile?scale:1
   const size=mac?{balanced:[1470,776],high:[2383,1258],performance:[1066,562]}[name]:
     name==='balanced'?(mobile?(width>height?[1571,726]:[726,1571]):[1280,720]):
     [Math.floor(width*d),Math.floor(height*d)]
   console.log(mobile?'touch':'desktop',status)
   assert.deepEqual(status,[name,name,...size,shadow,frame,name==='performance'?1024:2048,name==='balanced',0])
   assert.deepEqual(errors,[])
  }
  await p.goto(server.resolvedUrls.local[0])
  await check(initial)
  async function checkMotion(){
    const result=await p.evaluate(()=>{
      const {viewer,camera,go,doors,renderer}=crypta
      const width=()=>viewer.u.imageTex.value.image.width
      go(4)
      viewer.render(1/60,true)
      camera.rotateY(.01)
      const moving=viewer.render(1/60),travel=width()
      const still=viewer.render(1/60),full=width()
      const door=doors.list.find(d=>d.parts[0].id==='main')
      door.open=!door.open
      doors.step(.12,{x:-100,y:-100,z:0})
      viewer.refreshShadows()
      viewer.render(1/60,false,true)
      const swing=width()
      viewer.render(1/60)
      const files=performance.getEntriesByType('resource').map(e=>e.name.split('/').pop())
      return {moving,still,travel,full,swing,rest:width(),error:renderer.getContext().getError(),
        compact:files.some(f=>f.startsWith('motion-')),original:files.includes('dark_wood.jpg')}
    })
    console.log('Desktop motion',result)
    assert(result.compact&&result.moving<result.still)
    assert.equal(result.original,initial!=='performance')
    assert.deepEqual([result.travel,result.full,result.swing,result.rest,result.error],mac?[1470,1470,1470,1470,0]:[800,960,800,960,0])
    return result.moving
  }
  if(mac){
    await checkMotion()
    const size=await p.evaluate(()=>{
      const {viewer:v}=crypta
      v.setTestScale(.5)
      const size=v.u.size.value.toArray()
      v.setTestScale(1)
      return size
    })
    assert.deepEqual(size,[1364,720])
  }
  if(!mobile&&initial==='performance'){
     assert.equal(await checkMotion(),switched)
     // Cancel an upgrade during texture upload. A subsequent upgrade must
     // still bind all original maps together, including the shared uniforms.
     const result=await p.evaluate(async()=>{
       const {viewer,renderer,doors}=crypta
       const uniforms=doors.list.flatMap(d=>d.parts).flatMap(part=>part.meshes)
         .find(({m})=>m.material.uniforms.map0).m.material.uniforms
       const widths=()=>Array.from({length:5},(_,i)=>uniforms['map'+i].value.image.width)
       const upload=renderer.initTexture
       let canceled=false
       renderer.initTexture=function(texture){
         upload.call(this,texture)
         if(!canceled&&texture.image.width===2048){
           canceled=true
           viewer.setQuality('performance')
         }
       }
       try{await viewer.setQuality('high')}finally{renderer.initTexture=upload}
       const before=[canceled,viewer.quality,widths()]
       await Promise.all([viewer.setQuality('balanced'),viewer.setQuality('high')])
       const after=[viewer.quality,widths()]
       await viewer.setQuality('performance')
       return {before,after}
     })
     assert.deepEqual(result,{before:[true,'performance',Array(5).fill(1024)],after:['high',Array(5).fill(2048)]})
   }
  await p.click('#settings')
  if(process.env.QUALITY_SHOTS)await p.screenshot({path:'work/quality-'+initial+'.png',scale:'css'})
  const saved=initial==='performance'?'high':'performance'
  for(const name of ['balanced','high','performance',saved]){
    await p.selectOption('#quality',name)
    await check(name)
    if(initial==='high'&&name==='performance')switched=await checkMotion()
    if(mac&&name==='balanced')await checkMotion()
  }
  if(mobile){
   await p.selectOption('#quality','balanced')
   await check('balanced')
   await p.setViewportSize({width:844,height:390})
   await p.waitForFunction(()=>crypta.viewer.u.size.value.x===1571)
   await check('balanced')
   if(process.env.QUALITY_SHOTS)await p.screenshot({path:'work/quality-landscape.png',scale:'css'})
   await p.selectOption('#quality',saved)
   await check(saved)
  }
  await p.reload()
  await check(saved)
  await p.click('#settings')
  await p.click('#reset')
  await check('balanced')
  assert.equal(await p.evaluate(key=>localStorage.getItem(key),'crypta.graphics.'+(mobile?'mobile':'desktop')),null)
  await p.close()
 }
}finally{await browser.close();await server.close()}
