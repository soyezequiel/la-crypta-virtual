import fs from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
const addr='http://127.0.0.1:'+(process.env.QUEST_PORT||52815)
const tabs=await (await fetch(addr+'/json/list')).json()
const tab=tabs.find(t=>t.type==='page'&&t.url.startsWith('http://127.0.0.1:5199/'))
if(!tab)throw Error('Abrí La Crypta en las Quest')
const ws=new WebSocket(tab.webSocketDebuggerUrl)
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j})
let id=0
const queue=new Map()
ws.onmessage=({data})=>{
 const d=JSON.parse(data)
 if(d.id)queue.get(d.id)?.(d)
 if(d.method==='Runtime.exceptionThrown')console.error('error',d.params.exceptionDetails.exception?.description?.slice(0,420))
 if(d.method==='Runtime.consoleAPICalled'&&['error','warning'].includes(d.params.type))console.error(d.params.args.map(a=>a.description||a.value).join(' ').slice(0,550))
}
function call(method,params={}){return new Promise((r,j)=>{const n=++id;let timer=setTimeout(()=>j(Error(method+' timeout')),35000);queue.set(n,d=>{queue.delete(n);clearTimeout(timer);if(d.error)j(d.error);else r(d.result)});ws.send(JSON.stringify({id:n,method,params}))})}
async function run(expression,userGesture=false){
 const d=await call('Runtime.evaluate',{expression,userGesture,awaitPromise:true,returnByValue:true});if(d.exceptionDetails)throw Error(d.exceptionDetails.exception?.description);return d.result.value}
async function until(expr,ms=32000){
 const timeout=Date.now()+ms
 do{const v=await run(expr);if(v)return v;await delay(500)}while(Date.now()<timeout)
 throw Error('Tiempo de espera '+expr+' '+JSON.stringify(await run('({f:document.hasFocus(),frames:window.crypta?.frames,vr:window.crypta?.state.immersive?.visible,msg:document.querySelector("#enter-vr")?.title})')))
}
function setup(){
 const g=crypta,cam=g.camera,r=g.renderer,gl=r.getContext(),view=g.viewer
 const base=view.stereo,update=view.mirrors.update,render=r.render
 const a=window.measure={marks:[],active:false,frames:0}
 const up=cam.up.clone().set(0,0,1),goal=cam.position.clone(),start=goal.clone(),rot=cam.matrix.clone(),world=cam.matrix.clone()
 const q=cam.quaternion.clone(),tr=cam.matrix.clone()
 const originalCam=cam.position.clone(),originalRot=cam.quaternion.clone()
 a.place=(name,eye,look,motion,viewTime)=>{
   // Recorded seated views use a nearby safe floor for the walker.
   // The measured camera still follows the original eye and gaze.
   g.walker.place([name,viewTime,eye,look])
   goal.fromArray(look);start.fromArray(eye)
   a.motion=motion;a.start=performance.now();a.name=name;a.active=true
 }
 view.mirrors.update=function(...args){
  if(a.active){
    originalCam.copy(cam.position);originalRot.copy(cam.quaternion)
    const t=(performance.now()-a.start)/1000
    const swing=a.motion?Math.sin(t*1.8):0
    cam.position.copy(start)
    cam.position.x+=swing*.09
    rot.lookAt(cam.position,goal,up)
    cam.quaternion.setFromRotationMatrix(rot).premultiply(q.setFromAxisAngle(up,swing*.34))
    cam.updateMatrixWorld()
  }
  return update.apply(this,args)
 }
 view.stereo=function(...args){
   const stereo=base.apply(this,args)
   a.session=args[1]
   a.session.addEventListener('visibilitychange',()=>{if(a.session.visibilityState!=='visible')a.interrupted=true})
   const draw=stereo.draw
   stereo.draw=function(pose,origin,overlay){
     if(!a.active)return draw.call(this,pose,origin,overlay)
     world.copy(cam.matrixWorld).multiply(tr.fromArray(pose.transform.matrix).invert())
     try{
       const result=draw.call(this,pose,world,overlay)
       a.frames++
       a.marks.push([performance.now(),stereo.metrics.worldCalls,stereo.metrics.worldTriangles,
         stereo.metrics.combined??0,stereo.metrics.eyeWidth,stereo.metrics.eyeHeight])
       if(a.marks.length>12000)a.marks.splice(0,6000)
       return result
     }finally{
       cam.position.copy(originalCam);cam.quaternion.copy(originalRot);cam.updateMatrixWorld()
     }
   }
   return stereo
 }
 a.capture=()=>new Promise((ok,fail)=>{
   let done=0
   const timer=setTimeout(()=>{r.render=render;fail(Error('No hubo imagen'))},9000)
   r.render=function(scene,camera){
     const ret=render.apply(this,arguments),rt=r.getRenderTarget()
     if(!rt?.isXRRenderTarget||!camera.isPerspectiveCamera||camera.isArrayCamera)return ret
     try{
       const {x,y,z:w,w:h}=rt.viewport
       const src=new Uint8Array(w*h*4)
       gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,src)
       const canvas=document.createElement('canvas')
       canvas.width=w;canvas.height=h
       const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(w,h)
       for(let i=0;i<h;i++)pixels.data.set(src.subarray(i*w*4,(i+1)*w*4),(h-1-i)*w*4)
       for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=255
       ctx.putImageData(pixels,0,0)
       a.images??=[]
       a.images[done++]=canvas.toDataURL('image/jpeg',.96).split(',')[1]
       if(done===2){clearTimeout(timer);r.render=render;ok(true)}
     }catch(e){clearTimeout(timer);r.render=render;fail(e)}
     return ret
   }
 })
 a.stop=()=>{a.active=false;view.stereo=base;view.mirrors.update=update;r.render=render;g.state.immersive?.end();delete window.measure}
 return {build:document.querySelector('script[type="module"]').src.split('/').pop(),gl:gl.getSupportedExtensions().filter(x=>x.includes('view')||x==='WEBGL_multi_draw')}
}
const stops=JSON.parse(fs.readFileSync(new URL('../public/views.json',import.meta.url),'utf8'))
const atView=name=>{
 const [,time,eye,look]=stops.find(v=>v[0]===name)
 return [eye,look,time]
}
const scenes={
 sala:[[1.23,10.43,4.96],[6.5,10.43,4.72]],
 cocina:[[8.12,14.82,4.96],[8.01,16.69,4.65]],
 jardin:[[5.14,17.45,2.92],[5.68,35,2.29]],
 sillones:atView('Vista desde los sillones'),
 contrafrente:atView('Contrafrente desde el jardín'),
 fachada:[[4,-9.29,1.56],[5,0,5]],
 postnet:[[3.414,13.23,4.96],[3.34,13.8,4.61]],
 pool:[[1.32,5.638,4.6725],[3.30,5.638,3.885]],
 espejo:[[9.11,16.374,1.56],[10,16.374,1.56]],
 calle:[[4.05,-9.29,1.56],[3,-20,3.5]]
}
const [tag='base',names='sala,cocina,jardin',seconds=5,shots='none',params='xrGPU=1']=process.argv.slice(2)
if(!/^[\w-]+$/.test(tag))throw Error('Etiqueta inválida')
if(names.split(',').some(n=>!Object.hasOwn(scenes,n))||!(Number(seconds)>0))throw Error('Recorrido inválido')
fs.mkdirSync('work',{recursive:true})
const inUse='!!(window.measure||window.crypta?.multiplayer?.identity||window.crypta?.multiplayer?.mesh||window.crypta?.multiplayer?.shared||window.crypta?.state?.active||window.crypta?.state?.immersive)'
const log=v=>{fs.appendFileSync('work/qperf-'+tag+'.jsonl',JSON.stringify(v)+'\n');console.log(JSON.stringify(v))}
let installed=false
try{
 await call('Runtime.enable')
 await call('Page.bringToFront')
 if(await run(inUse))throw Error('Se necesita la pantalla de inicio en solitario')
 await delay(500)
 if(params!=='keep'){
   await call('Page.navigate',{url:'http://127.0.0.1:5199/?'+params+'&qbench='+tag})
   await delay(1400)
 }
 // A headset on a stand can pause rAF during tracking recovery. Only
 // begin a measurement after the app has actually completed warmup.
 // The menu is shown on frame two and stops drawing once it settles.
 // Wait for an actual browser frame even if the game is now idle.
 await until('!!window.crypta&&crypta.frames>=2&&document.querySelector("#enter-vr")?.disabled===false&&!crypta.state.immersive&&document.visibilityState==="visible"',160000)
 await run('new Promise(resolve=>requestAnimationFrame(()=>resolve(true)))')
 if(await run(inUse))throw Error('La pantalla de inicio ya está en uso')
 const info=await run('('+setup.toString()+')()')
 installed=true
 log(info)
 await delay(1200)
 const point=await run(`(()=>{const b=document.querySelector('#enter-vr'),{x,y,width,height}=b.getBoundingClientRect();return {x:x+width/2,y:y+height/2}})()`)
 await call('Input.dispatchMouseEvent',{...point,type:'mousePressed',button:'left',clickCount:1})
 await call('Input.dispatchMouseEvent',{...point,type:'mouseReleased',button:'left',clickCount:1})
 await delay(350)
 if(await run('!crypta.state.immersive&&!document.querySelector("#enter-vr").disabled'))await run('document.querySelector("#enter-vr").click();true',true)
 await until('window.measure?.session&&crypta.state.immersive?.visible&&crypta.xrMetrics?.worldCalls>0',90000)
 console.log('Muestras de luz precalculadas',await run('crypta.xrMetrics.bakedSamples??0'))
 for(const name of names.split(',')){
   const pose=scenes[name]
   if(!pose)throw Error(name)
   const place=moving=>run('measure.place(...'+JSON.stringify([name,pose[0],pose[1],moving,pose[2]])+')')
   await place(false)
   await delay(name===names.split(',')[0]?4900:1800)
   if(shots==='both'){
     await run('measure.capture()')
     for(let i=0;i<2;i++){
       const length=await run('measure.images['+i+'].length')
       let img=''
       for(let j=0;j<length;j+=48000)img+=await run('measure.images['+i+'].slice('+j+','+(j+48000)+')')
       fs.writeFileSync('work/qperf-'+tag+'-'+name+i+'.jpg',Buffer.from(img,'base64'))
     }
     await run('measure.images=null')
     await delay(600)
   }
   await place(true)
   // Align native VrApi samples with the measured window on the headset.
   // Frame durations themselves use the monotonic clock in stereo.draw.
   await run('measure.interrupted=false;measure.marks.length=0;measure.startWall=Date.now()')
   await delay(seconds*1000)
   const row=await run(`(()=>{
     const {marks:a,session:s}=measure,g=crypta,m=g.xrMetrics.report()
     const ms=a.slice(1).map((x,i)=>x[0]-a[i][0]).sort((a,b)=>a-b)
     const q=(data,x)=>data[Math.ceil(data.length*x)-1]
     const mean=i=>Math.round(a.reduce((s,x)=>s+x[i],0)/a.length)
     const dt=ms.reduce((s,x)=>s+x,0)
     const budget=1000/72
     return {startWall:measure.startWall,endWall:Date.now(),name:measure.name,
       frames:ms.length,seconds:+(dt/1000).toFixed(3),fps:+(ms.length*1000/dt).toFixed(2),
       p50:q(ms,.5),p95:q(ms,.95),p99:q(ms,.99),max:ms.at(-1),over1_5FramesAt72:ms.filter(v=>v>1.5*budget).length,
       hz:s.frameRate,visible:!measure.interrupted&&g.state.immersive?.visible,mirror:!!g.viewer.mirrors.active,
       calls:mean(1),tris:mean(2),combined:mean(3),res:m.perEye,minEye:[4,5].map(i=>Math.min(...a.map(v=>v[i]))),
       cpu:m.ms.cpu.p50,select:m.ms.selection.p50,world:m.ms.world.p50,tracking:m.ms.tracking.p50,
       composite:m.ms.composite.p50,foveation:m.foveation,shader:g.renderer.info.programs.length,
       gl:g.renderer.getContext().getError(),multiview:m.multiview}
   })()`)
   log(row)
   if(!row.visible||!row.frames||row.gl)throw Error('Sesión interrumpida')
 }
}finally{
 if(installed)await run('window.measure?.stop()').catch(()=>{})
 ws.close()
}
