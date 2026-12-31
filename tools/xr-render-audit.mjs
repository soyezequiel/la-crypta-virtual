// Audit what Three submits, not the FPS of the machine running Playwright.
// Keep both variants out of dist and leave the user's current preview alone.
import {build,preview} from 'vite'
import {headset} from './xr-headset.mjs'
import assert from 'node:assert/strict'
import {launchTestBrowser} from './test-browser.mjs'

const outDir='work/xr-render-audit'
const stops=[
  ['Jardín hacia escenario',[5.14,17.45,2.92],[5.68,35,2.29]],
  ['Parrilla',[3.2,17.37,2.92],[5.78,17.18,2.08]],
  ['Muro',[2.827,9.26,4.956],[.34,10.24,4.742]],
  ['Mesa de billar',[1.32,5.638,4.6725],[3.30,5.638,3.885]],
  ['Postnet',[3.414,13.23,4.96],[3.34,13.8,4.61]],
  ['Cocina',[8.12,14.82,4.96],[8.01,16.69,4.65]],
  ['Pileta',[8.36,13.77,4.96],[6.79,14.15,4.61]],
  ['Espejo',[9.11,16.374,1.56],[10,16.374,1.56]],
  ['Espalda al espejo',[9.11,16.374,1.56],[8,16.374,1.56]],
  ['Calle',[4.05,-9.29,1.56],[3,-20,3.5]]
]

// Isolate the geometry switch from the normal change in pixel count.
// Fail explicitly if the two relevant decisions in the renderer have moved.
let patched=false,reflection=false
await build({logLevel:'error',base:'./',build:{outDir},plugins:[{
  name:'xr-audit-only',enforce:'pre',
  transform(code,id){
    if(id.endsWith('/src/mirrors.js')){
      // Separate trial. Use existing simplified index ranges in the reflection
      // only, without changing the avatar, the eye matrices or the target size.
      const call='renderer.render(scene,view)'
      assert.equal(code.split(call).length,2)
      reflection=true
      return code.replace('const focal=stats?', 'const focal=window.auditProduction&&stats?').replace(call,`
        const restore=new Map()
        try{
          if(window.auditReflection)for(const {m,fast} of [...clusters,...fixed]){
            const g=m.geometry
            if(!m.visible||!fast||restore.has(g))continue
            restore.set(g,{...g.drawRange})
            g.setDrawRange(fast.start,fast.count)
          }
          renderer.render(scene,view)
        }finally{
          for(const [g,r] of restore)g.setDrawRange(r.start,r.count)
        }
      `)
    }
    if(!id.endsWith('/src/renderer.js'))return
    const resize='const scale=metrics.scale',detail="view.select('balanced',false,2,true,metrics)"
    code=code.replaceAll('\r\n','\n')
    assert(code.includes(resize)&&code.includes(detail),'Revisar las variantes del ensayo')
    patched=true
    if(process.argv.includes('--trace-gl'))code=code.replace('const depthOnly=',`
      const originalDraw=renderer.renderBufferDirect
      renderer.renderBufferDirect=function(cam,world,g,material,object,group){
        const result=originalDraw.apply(this,arguments)
        if(this.getContext().getError())console.error('GL_INVALID',object.name,object.parent?.name,material.type,material.name)
        return result
      }
      const depthOnly=`)
    return code.replace(resize,'const scale=.96;metrics.pressure=0')
      .replace(detail,"view.select('balanced',!!window.auditFast,2,true,window.auditProduction?metrics:null)")
  }
}]})
assert(patched&&reflection)
const server=await preview({logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0}})
let browser
try{
  browser=await launchTestBrowser(['--enable-unsafe-swiftshader'])
  const page=await browser.newPage({viewport:{width:960,height:480},isMobile:true,hasTouch:true})
  const url=server.resolvedUrls.local[0]
  await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await page.routeWebSocket('wss://**/*',()=>{})
  await page.addInitScript(headset)
  await page.addInitScript(()=>localStorage.setItem('crypta.graphics.mobile','performance'))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|GL_INVALID|WebGLProgram|^WebXR /.test(m.text())){
    if(process.argv.includes('--trace-gl'))console.error(m.text())
    errors.push(m.text())
  }})
  await page.goto(url)
  await page.waitForSelector('#enter-vr',{timeout:100000})
  await page.evaluate(()=>{
    const r=crypta.renderer,draw=r.render,direct=r.renderBufferDirect
    if(!r.info.autoReset)throw Error('Revisar contadores de Three')
    window.samples=[]
    let groups
    r.renderBufferDirect=function(camera,scene,geometry,material,object,group){
      const info=r.info.render,t=info.triangles,c=info.calls
      const result=direct.apply(r,arguments)
      if(groups){
        const label=object.name||object.parent?.name||material.name||'(sin nombre)'
        const row=groups.get(label)||{label,calls:0,tris:0}
        row.calls+=info.calls-c
        row.tris+=info.triangles-t
        groups.set(label,row)
      }
      return result
    }
    r.render=function(scene,camera){
      groups=new Map()
      const result=draw.call(r,scene,camera)
      if(window.xr?.ticks){
        const {calls,triangles}=r.info.render
        const eye=camera.isArrayCamera?camera.cameras[0]:null
        samples.push({tick:xr.ticks,calls,triangles,view:eye?[eye.viewport.z,eye.viewport.w]:null,
          top:[...groups.values()].sort((a,b)=>b.tris-a.tris).slice(0,5)})
      }
      groups=null
      return result
    }
  })
  await page.click('#enter-vr')
  await page.waitForFunction(()=>window.xr?.ticks>4)
  const distance=[5,10,15,18,19,20].map(m=>['Calle a '+m+' m',[4.05-m,-9.29,1.56],[4.05,-9.29,1.56]])
  for(const [label,eye,at] of process.argv.includes('--distance')?distance:stops){
    for(const mode of (process.argv.includes('--production')?['A','D']:label==='Espejo'?['A','B','C','D']:['A','B','D'])){
      const start=await page.evaluate(({eye,at,mode})=>{
        if(mode==='A'){
          crypta.walker.place(['Ensayo',null,eye,at])
          xr.space.dispatchEvent(new Event('reset'))
          xr.pitch=crypta.walker.pitch*180/Math.PI
        }
        window.auditProduction=mode==='D'
        window.auditFast=mode==='B'||mode==='C'
        window.auditReflection=mode==='C'
        samples.length=0
        return xr.ticks
      },{eye,at,mode})
      await page.waitForFunction(t=>xr.ticks>=t+11,start,{timeout:90000})
      const row=await page.evaluate(()=>{
        const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)]
        const ticks=Array.from({length:7},(_,i)=>samples.filter(v=>v.tick===xr.ticks-i))
        const acc=(key,fn=()=>true)=>median(ticks.map(t=>t.filter(fn).reduce((s,v)=>s+v[key],0)))
        if(!ticks.every(t=>t.filter(v=>v.view).length===1))throw Error('Falta un pase estéreo')
        return {eye:crypta.camera.position.toArray().map(v=>+v.toFixed(3)),mirror:crypta.viewer.mirrors.active||null,
          worldCalls:acc('calls',v=>v.view),worldTris:acc('triangles',v=>v.view),
          calls:acc('calls'),tris:acc('triangles'),last:ticks[0].filter(v=>v.triangles>500)}
      })
      assert(row.last.some(p=>p.view?.join('x')==='959x1056'))
      if(process.argv.includes('--distance')&&mode==='D'){
        assert(Math.hypot(row.eye[0]-eye[0],row.eye[1]-eye[1])<.35,'El punto de observación está bloqueado')
        await page.screenshot({path:'work/vr-distance-'+Math.round(4.05-eye[0])+'.png'})
      }
      console.log(JSON.stringify({label,mode,...row}))
    }
  }
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
