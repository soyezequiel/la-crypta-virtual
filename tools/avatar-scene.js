import * as T from 'three'
import {characters} from '../src/multiplayer/characters.js'

// Exercise the actual MRT shader, including the per-draw tint and cloth uploads.
const renderer=new T.WebGLRenderer(),gl=renderer.getContext()
const debug=gl.getExtension('WEBGL_debug_renderer_info')
const ids=[...characters.keys()]
window.info={ids,renderer:debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)}
renderer.info.autoReset=false
const target=new T.WebGLRenderTarget(640,360,{count:2})
renderer.setRenderTarget(target)
renderer.setClearColor(0x242029)
const round=n=>Math.round(n*1000)/1000
const frame=()=>new Promise(requestAnimationFrame)
const memory=()=>({...renderer.info.memory})
window.sample=async(count,capture)=>{
  if(capture) count=ids.length
  const mirror=count===10 && !capture
  const columns=capture?count:Math.min(count,10)
  const w=capture?count*240:640,h=capture?400:360
  target.setSize(w,h)
  renderer.setRenderTarget(target)
  const width=capture?columns*1.24:Math.max(4,columns*1.1)
  const height=width*h/w
  const camera=new T.OrthographicCamera(-width/2,width/2,height/2,-height/2,.01,50)
  camera.up.set(0,0,1)
  camera.position.set(0,5,1)
  camera.lookAt(0,0,1)
  camera.updateMatrixWorld()
  const reflected=camera.clone()
  reflected.position.y=-15
  reflected.lookAt(0,0,1)
  const scene=new T.Scene(),game={camera,state:{active:true},viewer:{}}
  const audio={level:()=>.72}
  const start=performance.now()
  const actors=await Promise.all(Array.from({length:count},(_,i)=>
    characters.get(ids[count>10 && !capture?0:i%ids.length]).load()))
  const loadMs=round(performance.now()-start)
  const roots=actors.map((a,i)=>{
    scene.add(a.body)
    const root=new T.Group()
    root.position.set((i%columns-(columns-1)/2)*width/columns,mirror && i>=5?-8:0,
      capture?0:(Math.floor(i/columns)-(Math.ceil(count/columns)-1)/2)*1.05)
    root.rotation.z=.22
    return root
  })
  const origins=roots.map(r=>r.position.clone())
  let seed=27
  const random=Math.random
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function update(t) {
    // Move each root along the facing direction at 1.2 m/s. Walking in
    // place no longer exercises the distance-driven gait.
    const distance=(t-1204)*.0012
    for(let i=0;i<count;i++){
      const root=roots[i],origin=origins[i]
      root.position.x=origin.x-distance*Math.sin(.22)
      root.position.y=origin.y+distance*Math.cos(.22)
      actors[i].update(root,mirror && i>=5?13:5,true,0,-.22,t,game,audio)
    }
  }
  function draw() {
    renderer.info.reset()
    renderer.render(scene,camera)
    if(mirror) renderer.render(scene,reflected)
  }
  for(let i=0;i<12;i++) {
    update(1000+i*17)
    draw()
  }
  const times=[]
  let before=await frame(),updateMs=0
  for(let i=0;i<(capture?1:100);i++) {
    const begin=performance.now()
    update(1204+i*17)
    updateMs+=performance.now()-begin
    draw()
    const after=await frame()
    times.push(after-before)
    before=after
  }
  Math.random=random
  times.sort((a,b)=>a-b)
  const mean=times.reduce((a,b)=>a+b)/times.length
  const result={count,loadMs,mean:round(mean),fps:round(1000/mean),p95:round(times[94]),p99:round(times[98]),
    updateMs:round(updateMs/times.length),heapMB:round(performance.memory.usedJSHeapSize/1e6),
    calls:renderer.info.render.calls,...memory()}
  if(capture) {
    const pixels=new Uint8Array(w*h*4)
    renderer.readRenderTargetPixels(target,0,0,w,h,pixels)
    const canvas=document.createElement('canvas')
    canvas.width=w
    canvas.height=h
    const ctx=canvas.getContext('2d'),image=ctx.createImageData(w,h)
    for(let y=0;y<h;y++) image.data.set(pixels.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4)
    const srgb=Uint8ClampedArray.from({length:256},(_,i)=>
      255*T.ColorManagement.workingToColorSpace(new T.Color(i/255,0,0),T.SRGBColorSpace).r)
    for(let i=0;i<image.data.length;i++) if(i%4!==3) image.data[i]=srgb[image.data[i]]
    ctx.putImageData(image,0,0)
    result.png=canvas.toDataURL()
  }
  for(const actor of actors) actor.dispose()
  renderer.render(scene,camera)
  result.after=memory()
  return result
}
