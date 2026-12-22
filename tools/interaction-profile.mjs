import assert from 'node:assert/strict'
import {scene} from './interaction-scene.mjs'

const [solo='dist',multi='work/multiplayer/site',runs='3']=process.argv.slice(2)
for(const mode of process.argv.slice(5).length?process.argv.slice(5):['desktop','touch','shared']){
 const shared=mode==='shared',mobile=mode==='touch'
 await scene({dir:shared?multi:solo,mobile,shared,profile:true},async page=>{
  await page.evaluate(()=>crypta.go(49))
  if(!await page.evaluate(()=>crypta.state.active)){
   if(mobile)await page.tap('#enter')
   else await page.click('#enter')
  }
  await page.waitForFunction(()=>crypta.state.active&&crypta.viewer.settled)
  const cdp=await page.context().newCDPSession(page)
  async function heap(){
   await cdp.send('HeapProfiler.collectGarbage')
   return (await cdp.send('Runtime.getHeapUsage')).usedSize
  }
  const start=await heap()
  for(let run=1;run<=Number(runs);run++){
   const stats=await page.evaluate(async shared=>{
    const {state,walker,bottles,cafe,pc,monument,go,doors,play,pay,mural,camera}=crypta
    const out={}
    const measure=(fn,n)=>{
     const t=performance.now()
     for(let i=0;i<n;i++)fn()
     return (performance.now()-t)*1000/n
    }
    const frameSample={}
    const world=()=>{cafe.update(0,true,false,false,frameSample);bottles.update(0,true,false,frameSample)}
    // Same public detector counters in both builds. Excludes private aim helpers.
    let queries=0
    const restore=[]
    for(const [owner,name] of [[pc,'nearby'],[monument,'nearby'],[pay,'target'],[mural,'target'],
      [play,'target'],[doors,'nearby'],[cafe,'atPanel'],[cafe,'aimed'],[bottles,'aim'],[cafe,'target']]){
     const orig=owner[name]
     if(!orig)continue
     owner[name]=function(e){queries++;return orig.apply(this,arguments)}
     restore.push(()=>owner[name]=orig)
    }
    const sample=name=>{
     world()
     measure(()=>state.prompt(frameSample),200)
     queries=calls.raycast=calls.setFromCamera=0
     const preview=()=>state.prompt(frameSample)
     const us=measure(preview,4000)
     out[name]={us,queries:queries/4000,rays:calls.setFromCamera/4000,meshes:calls.raycast/4000}
     queries=calls.setFromCamera=calls.raycast=0
     out[name].withHUD=measure(()=>{world();state.prompt(frameSample)},300)
     out[name].hudQueries=queries/300
     out[name].hudRays=calls.setFromCamera/300
     out[name].hudMeshes=calls.raycast/300
    }
    for(const [id,name] of [[49,'empty'],[57,'laptop'],[82,'near'],[74,'panel'],[83,'tv']]){
     go(id)
     sample(name)
    }
    go(57)
    const test=monument.nearby
    monument.nearby=()=>true
    sample('overlap')
    monument.nearby=test
    if(!shared){
     bottles.take(bottles.items.find(b=>b.name==='Frasco'))
     sample('held')
     bottles.release('return')
    }
    for(const reset of restore)reset()
    const original=pc.intent
    let executed=0
    pc.intent=()=>{executed++}
    go(57)
    world()
    out.dispatch=measure(()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE'})),500)
    out.executed=executed
    pc.intent=original
    go(49)
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const {viewer,renderer}=crypta
    const render=viewer.render
    let draws=0
    viewer.render=function(...args){
     const before=renderer.info.render.frame
     const result=render.apply(this,args)
     if(renderer.info.render.frame!==before)draws++
     return result
    }
    for(const scenario of ['walk','turn']){
     let last=await frame()
     const times=[]
     for(let i=0;i<128;i++){
      if(i===8)draws=0
      if(scenario==='turn')walker.look(115,0)
      else {camera.position.x+=i%2?.025:-.025;walker.onInput()}
      const now=await frame()
      if(i>=8)times.push(now-last)
      last=now
     }
     times.sort((a,b)=>a-b)
     const mean=times.reduce((a,b)=>a+b,0)/times.length
     out[scenario]={mean,draws,fps:1000*draws/(mean*times.length),p95:times[Math.floor(times.length*.95)],p99:times[Math.floor(times.length*.99)]}
    }
    viewer.render=render
    go(49)
    for(let i=0;i<50&&!crypta.viewer.settled;i++)await frame()
    await new Promise(r=>setTimeout(r,350))
    const before=crypta.frames
    await new Promise(r=>setTimeout(r,600))
    out.idle=crypta.frames-before
    return out
   },shared)
   console.log(JSON.stringify({mode,run,heap:await heap(),start,...stats},(k,v)=>typeof v==='number'?+v.toFixed(3):v))
   assert.equal(stats.executed,500)
   assert(stats.tv.rays>0&&stats.tv.meshes>0)
   if(!shared)assert.equal(stats.idle,0)
  }
 })
}
