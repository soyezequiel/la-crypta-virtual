// Screen-space stability on the actual stereo output before hands and overlays.
// Move the projection one display pixel per axis. Compare the same rays after
// alignment, with simulation frozen within each stop. This is not an FPS test.
// node tools/xr-shimmer.mjs before
// node tools/xr-shimmer.mjs after --compare=before
// Use --fixed on both runs for matched wind and lossless captures of both eyes.
// Use --still for stationary sharpness, XR_FRAMES for sustained motion.
// --selection measures CPU preparation during head motion before capturing
// the final pose. Use multiview and views without an active mirror.
import {build,preview} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import {headset} from './xr-headset.mjs'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const label=process.argv[2]||'current'
assert.match(label,/^[\w-]+$/)
const reference=process.argv.find(a=>a.startsWith('--compare='))?.slice(10)
if(reference){
  assert.match(reference,/^[\w-]+$/)
  assert.notEqual(reference,label)
}
// Compare the same recorded build with a fixed XR clock and seed. Reuse
// only local test builds so that an older working tree need not be restored.
const fixed=process.argv.includes('--fixed')
const selection=process.argv.includes('--selection')
const reuse=process.argv.find(a=>a.startsWith('--site='))?.slice(7)
if(reuse)assert.match(reuse,/^[\w-]+$/)
const folder='work/xr-shimmer/'+label,outDir=reuse?'work/xr-shimmer/'+reuse+'/site':folder+'/site'
const scale=Number(process.env.XR_SCALE||.72),atlas=process.argv.includes('--atlas')
const legacy=process.argv.includes('--legacy')
const width=Number(process.env.XR_WIDTH||672),height=Math.round(width*22/21)
const frames=Number(process.env.XR_FRAMES||4)
const step=process.argv.includes('--still')?0:1
assert.ok(Number.isInteger(frames)&&frames>=3)
const stops=JSON.parse(await readFile('public/views.json','utf8'))
stops.push(['Calle',null,[4.05,-9.29,1.56],[3,-20,3.5]],
  ['Fachada',null,[4,-9.29,1.56],[5,0,5]],['Vereda',null,[1,-5.5,1.56],[23,-6,3.8]],
  ['Escenario',null,[5.14,19.45,2.92],[5.68,35,2.29]],['Espejo',null,[9.11,16.374,1.56],[10,16.374,1.56]])
const ids=process.env.XR_VIEWS?.split(',').map(Number)||
  (selection?[50,48,46,1,50,48,46,1]:stops.map((_,i)=>i+1))
if(selection)assert.ok(!atlas&&!legacy&&!process.argv.includes('--still'))
assert.ok(ids.every(id=>stops[id-1]))
assert.ok(scale>0&&scale<=1&&Number.isInteger(width)&&width>=128)
await mkdir(folder,{recursive:true})
if(!reuse)await build({logLevel:'error',base:'./',build:{outDir}})
const server=await preview({logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0}})
let browser
try{
  browser=await launchTestBrowser(['--enable-unsafe-swiftshader'])
  const page=await browser.newPage({viewport:{width:960,height:480}})
  page.setDefaultTimeout(180000)
  const url=server.resolvedUrls.local[0]
  await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await page.routeWebSocket('wss://**/*',()=>{})
  const mock=headset.toString().replaceAll('2000,1100',[2*width,height].join(','))
    .replace('999,y:0,width:left?999:1001,height:1100',width+',y:0,width:'+width+',height:'+height)
  assert.ok(mock.includes('width:'+width+',height:'+height))
  if(fixed)await page.addInitScript(()=>{
    let seed=72
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  })
  // Simulate a browser with only the base WebGL layer and individual draws.
  const layer=legacy?mock
    .replace('this.framebufferWidth=gl.drawingBufferWidth','this.framebufferWidth='+2*width)
    .replace('this.framebufferHeight=gl.drawingBufferHeight','this.framebufferHeight='+height):mock
  const runtime=fixed?layer.replace('callback(now,this)','callback(1000+this.ticks*1000/72,this)'):layer
  await page.addInitScript('('+runtime+')()')
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(/Shader Error|GL_INVALID|WebGLProgram|^WebXR |^Multiview /.test(m.text())){
    errors.push(m.text());console.error(m.text().slice(0,500))
  }})
  const options=new URLSearchParams()
  if(atlas)options.set('xrMV','0')
  if(legacy)options.set('xrMultiDraw','0')
  await page.goto(url+'?'+options)
  await page.waitForFunction(()=>document.body.classList.contains('ready'))
  if(legacy)await page.evaluate(()=>{window.XRWebGLBinding=undefined})
  await page.evaluate(({width:w,height:h,scale,stops,ids,frames,step,reuse,fixed,selection})=>{
    const {viewer,camera,renderer,walker}=crypta
    // The breeze comes from the independent AudioContext clock. Keep grass
    // and fabric in the same nonzero wind for both recordings.
    if(fixed)Object.defineProperty(crypta.sound,'breeze',{value:.19})
    const gl=renderer.getContext(),render=renderer.render,stereo=viewer.stereo
    const pixels=()=>new Uint8Array(w*h*4)
    const eyes=[[pixels(),pixels()],[pixels(),pixels()]]
    window.results=[]
    let frame=-1,index=0,eyeIndex,presenting=false
    renderer.render=function(obj,cam){
      const r=render.apply(this,arguments)
      if(!reuse&&presenting&&!renderer.getRenderTarget()?.isXRRenderTarget)
        throw Error('Offscreen draw between eyes')
      if(frame>=0&&renderer.getRenderTarget()?.isXRRenderTarget&&cam.isOrthographicCamera){
        presenting=eyeIndex===0
        gl.readPixels(eyeIndex*w,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,eyes[eyeIndex][frame%2])
        eyeIndex++
      }
      return r
    }
    function sample(buffers){
      const a=buffers[(frame-1)%2],b=buffers[frame%2]
      let total=0,large=0,grad=0,n=0
      for(let y=8;y<h-8;y++)for(let x=8;x<w-8;x++){
        const i=4*(x+y*w),j=i+4*step*(1-w)
        for(let c=0;c<3;c++){
          const delta=Math.abs(a[i+c]-b[j+c])
          total+=delta
          if(delta>18)large++
          grad+=Math.abs(a[i+c]-a[i+c+4])+Math.abs(a[i+c]-a[i+c+4*w])
          n++
        }
      }
      return [total/n,large/n,grad/(2*n)]
    }
    viewer.stereo=function(...args){
      const s=stereo.apply(this,args),draw=s.draw,inv=camera.matrix.clone()
      function profile(pose,overlay){
        if(viewer.mirrors.active)throw Error('Select a view without reflections')
        const pos=camera.position.clone(),rot=camera.quaternion.clone()
        const times=[],mark=s.metrics.mark,stop={}
        let start
        // Stop before GPU submission. The draw's finally block restores
        // batches and visibility even when leaving through this marker.
        s.metrics.mark=label=>{
          if(label==='reflections')start=performance.now()
          if(label==='selection'){
            times.push(performance.now()-start)
            throw stop
          }
        }
        try{
          for(let j=0;j<180;j++){
            const swing=Math.sin(j*.081)
            camera.position.copy(pos)
            camera.position.x+=.09*swing
            camera.quaternion.copy(rot)
            camera.rotateOnWorldAxis(camera.up,swing*.34)
            camera.updateMatrixWorld()
            inv.fromArray(pose.transform.matrix).invert().premultiply(camera.matrixWorld)
            try{draw.call(s,pose,inv,overlay)}catch(e){if(e!==stop)throw e}
          }
        }finally{s.metrics.mark=mark}
        if(times.length!==180)throw Error('Missing selection markers')
        return times
      }
      s.draw=function(pose,origin,overlay){
        if(index>=ids.length)return
        const id=ids[index++],view=stops[id-1]
        walker.place(view)
        camera.updateMatrixWorld()
        // The normal frame already selected mirrors before this test moved
        // the camera. Refresh from this stop, without a remote avatar.
        viewer.mirrors.update({state:{active:false}})
        inv.fromArray(pose.transform.matrix).invert().premultiply(camera.matrixWorld)
        const projs=pose.views.map(v=>v.projectionMatrix.slice())
        const samples=[]
        s.metrics.scale=scale
        s.metrics.pressure=2
        const times=selection?profile(pose,overlay):undefined
        let n
        for(frame=0;frame<frames;frame++){
          pose.views.forEach((v,i)=>{
            v.projectionMatrix[8]=projs[i][8]-2*step*frame/w
            v.projectionMatrix[9]=projs[i][9]+2*step*frame/h
          })
          eyeIndex=0
          n=draw.call(s,pose,inv,overlay)
          if(eyeIndex!==2||gl.getError())throw Error('Stereo draw failed at '+id)
          if(frame>=2)samples.push(...eyes.map(sample))
        }
        frame=-1
        const canvas=document.createElement('canvas')
        canvas.width=w;canvas.height=h
        const ctx=canvas.getContext('2d'),im=ctx.createImageData(w,h)
        function capture(buffers){
          const last=buffers[(frames-1)%2]
          for(let y=0;y<h;y++)im.data.set(last.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4)
          ctx.putImageData(im,0,0)
          return canvas.toDataURL(fixed?'image/png':'image/jpeg',.94).split(',')[1]
        }
        results.push({id,name:view[0],times,samples,multi:s.metrics.multiview,calls:s.metrics.worldCalls,triangles:n,combined:s.metrics.combined,
          mirrorPixels:s.metrics.reflections.map(r=>r.pixels),
          image:capture(eyes[0]),right:fixed?capture(eyes[1]):null})
        return n
      }
      return s
    }
  },{width,height,scale,stops,ids,frames,step,reuse,fixed,selection})
  await page.click('#enter-vr')
  const rows=[]
  const imageName=(id,i)=>selection?(i+1)+'-'+id:String(id)
  for(const id of ids){
    await page.waitForFunction(()=>results.length||document.querySelector('#enter-vr')?.title)
    assert.deepEqual(errors,[])
    const {image,right,...row}=await page.evaluate(()=>results.shift())
    assert.equal(row.id,id)
    const file=folder+'/'+imageName(id,rows.length)
    await writeFile(file+(fixed?'-L.png':'.jpg'),Buffer.from(image,'base64'))
    if(right)await writeFile(file+'-R.png',Buffer.from(right,'base64'))
    rows.push(row)
    if(rows.length%8===0)console.log(rows.length,'/',ids.length)
  }
  assert.deepEqual(errors,[])
  assert.ok(rows.every(r=>r.multi===!atlas))
  if(legacy){
    assert.equal(await page.evaluate(()=>xr.projection),false)
    assert.ok(rows.every(r=>!r.combined))
  }
  for(const row of rows)if(row.name==='Espejo')
    assert.ok(row.mirrorPixels[0]>0&&row.mirrorPixels[0]===row.mirrorPixels[1],'Missing stereo mirror')
  const samples=rows.flatMap(r=>r.samples)
  const average=samples.reduce((acc,s)=>acc.map((v,i)=>v+s[i]/samples.length),[0,0,0])
  assert.ok(average[2]>0,'Empty or constant frame')
  console.log({label,width,height,scale,atlas,average})
  if(selection)console.table(rows.map(({name,times})=>{
    const sorted=times.toSorted((a,b)=>a-b)
    return {name,medianMs:sorted[90].toFixed(1),p95Ms:sorted[170].toFixed(1),maxMs:sorted.at(-1).toFixed(1)}
  }))
  await writeFile(folder+'/report.json',JSON.stringify({width,height,scale,atlas,legacy,frames,step,fixed,selection,average,rows},null,2))
  if(reference){
    const before=JSON.parse(await readFile('work/xr-shimmer/'+reference+'/report.json','utf8'))
    assert.equal(!!before.fixed,fixed)
    assert.equal(!!before.selection,selection)
    assert.equal(before.frames??4,frames)
    assert.equal(before.step??1,step)
    assert.deepEqual([width,height,scale,atlas,ids],[before.width,before.height,before.scale,before.atlas,before.rows.map(r=>r.id)])
    const error=row=>row.samples.reduce((total,s)=>total+s[0],0)
    const worse=rows.filter((r,i)=>error(r)>error(before.rows[i])).map(r=>r.id)
    console.log({worse,relative:average.map((v,i)=>before.average[i]?v/before.average[i]:null)})
    if(fixed){
      const changed=[]
      for(const [i,id] of ids.entries())for(const eye of ['L','R']){
        const file=imageName(id,i)+'-'+eye+'.png'
        const prior=await readFile('work/xr-shimmer/'+reference+'/'+file)
        if(!prior.equals(await readFile(folder+'/'+file)))changed.push(file)
      }
      console.log({changedPNGs:changed})
    }
    assert.ok(average[0]<=before.average[0]&&average[1]<=before.average[1],'Increased temporal error')
    assert.ok(average[2]>=before.average[2]*.85,'Inspect loss of spatial detail')
  }
}finally{
  await browser?.close()
  await server.close()
}
