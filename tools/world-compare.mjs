import assert from 'node:assert/strict'
import {preview} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import {PNG} from 'pngjs'
import {writeFileSync} from 'node:fs'

const [, ,before,after='dist']=process.argv
const slow=process.argv.includes('--slow-frames')
assert(before,'Uso: node tools/world-compare.mjs ruta/al/dist/anterior [dist]')
// Use one rasterization path for procedural canvas textures. The gravel
// alone draws 39k ellipses and Chromium can switch backends between loads.
const browser=await launchTestBrowser(['--disable-accelerated-2d-canvas'])
const errors=[]
async function capture(outDir,visit){
  const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:0}})
  const p=await browser.newPage({viewport:{width:960,height:540}})
  try{
    const url=server.resolvedUrls.local[0]
    await p.routeWebSocket('wss://**/*',()=>{})
    await p.route('**/*',r=>r.request().url().startsWith(url)&&!r.request().url().includes('/wall/')?
      r.continue():r.fulfill({json:{}}))
    p.on('pageerror',error=>errors.push(error.message))
    p.on('console',m=>{if(/GL_INVALID|Shader Error|FRAMEBUFFER_INCOMPLETE|CONTEXT_LOST/.test(m.text()))errors.push(m.text())})
    await p.goto(url)
    await p.waitForFunction(()=>window.crypta?.viewer.settled,null,{timeout:90000})
    const count=await p.evaluate(()=>{
      // Each go() wakes the simulation. Step its clock explicitly so fire,
      // steam and reflections do not depend on PNG encoding or IPC latency.
      const pending=new Set()
      window.requestAnimationFrame=fn=>{pending.add(fn);return pending.size}
      let time=60000
      performance.now=()=>time
      window.step=()=>{
        const callbacks=[...pending]
        pending.clear()
        time+=1000/60
        for(const fn of callbacks)fn(time)
      }
      return crypta.views.length
    })
    const ids=process.env.WORLD_VIEWS?.split(',').map(Number)??Array.from({length:count},(_,i)=>i+1)
    for(const night of [0,1])for(const id of ids){
      const png=await p.evaluate(({id,night,slow})=>{
        const {viewer,renderer,go,camera}=crypta
        viewer.u.night.value=night
        go(id)
        window.step()
        viewer.render(1/60,true)
        if(slow){
          // Return to the same pose in motion, after several slow frames.
          const yaw=camera.rotation.z
          for(const offset of [.02,.015,.01,.005,0]){
            camera.rotation.z=yaw+offset
            viewer.render(.08,false,true)
          }
        }
        return renderer.domElement.toDataURL().split(',')[1]
      },{id,night,slow})
      visit(`${night}:${id}`,Buffer.from(png,'base64'))
    }
  }finally{await p.close();await server.close()}
}
try{
  const reference=new Map(),changes=[]
  await capture(before,(key,bytes)=>reference.set(key,bytes))
  const total=reference.size
  await capture(after,(key,bytes)=>{
    const expected=reference.get(key)
    reference.delete(key)
    if(expected.equals(bytes))return
    const a=PNG.sync.read(expected),b=PNG.sync.read(bytes)
    assert.deepEqual([a.width,a.height],[b.width,b.height])
    let count=0,max=0
    for(let i=0;i<a.data.length;i++)if(a.data[i]!==b.data[i]){
      count++
      max=Math.max(max,Math.abs(a.data[i]-b.data[i]))
    }
    if(count){
      changes.push({key,count,max})
      if(process.env.WORLD_SHOTS){
        const file=`${process.env.WORLD_SHOTS}-${key.replace(':','-')}`
        writeFileSync(file+'-original.png',expected)
        writeFileSync(file+'-current.png',bytes)
      }
    }
  })
  console.log({total,changes,errors})
  assert.equal(reference.size,0)
  assert.deepEqual(errors,[])
  assert.deepEqual(changes.filter(c=>c.max>1||c.count>=960*540*.0001),[])
}finally{await browser.close()}
