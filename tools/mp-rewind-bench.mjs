// Run both local builds in the same Chrome process. Simulate timestamps, not
// elapsed CPU time. Isolate the flight solver from GPU, signing and relay I/O.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {startLab} from './mp-lab.mjs'
import {writeFileSync} from 'node:fs'

const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--disable-renderer-backgrounding']})
const servers=[],pages=[],errors=[]
const old=process.argv[2]||'work/multiplayer/half-second'
async function open(path) {
  const server=await startLab(0,path)
  servers.push(server)
  const p=await browser.newPage({viewport:{width:960,height:540}})
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>localStorage.setItem('crypta.graphics.desktop','performance'))
  await p.goto(server.url+'?multijugador=rewind')
  await p.click('#join',{timeout:120000})
  await p.click('#simulate')
  await p.waitForFunction(()=>crypta.multiplayer.loaded && !document.querySelector('#visit').open)
  pages.push(p)
}
function measure(count){
  const lab=crypta.multiplayer, f=lab.flights
  const actual=performance.now.bind(performance),wall=Date.now
  const started=Math.floor(wall()/1000)*1000,base=actual()
  const commits=lab.shared.log.commit
  const bodies=crypta.bottles.items.filter(b=>b.name==='Botella').slice(0,2)
  const ids=bodies.map(b=>lab.ids.get(b))
  const initial=ids.map(id=>lab.shared.adapters.get(id).read())
  const out={normal:[],late:[],recovered:[],display:[],total:[],peak:[]}
  let time=0
  function launch(i,direction) {
    const sign=i?1:-1
    const p=[4.24+sign*.85,25,3.55]
    f.start(ids[i],{mode:'free',p,q:[0,0,0,1],volume:bodies[i].liquid.volume,
      flight:{v:1,at:started,p,velocity:[direction*3,0,.5],spin:[0,0,0],thrown:true}},
      {id:ids[i],pubkey:'observer'})
  }
  function tick(ms){
    time=ms
    f.update()
  }
  try {
    // No signed changes, synthetic receipts or remotely triggered actions.
    lab.shared.log.commit=()=>false
    Date.now=()=>started+time
    performance.now=()=>base+time
    for(let n=0;n<count;n++){
      f.clear()
      time=0
      launch(0,-1);launch(1,1)
      const start=actual()
      for(let i=1;i<=48;i++)tick(i*1000/60)
      out.normal.push((actual()-start)/48)
      f.clear()
      time=0
      launch(0,1)
      for(let i=1;i<=48;i++)tick(i*1000/60)
      const late=actual()
      launch(1,-1)
      tick(800)
      out.late.push(actual()-late)
      const display=actual()
      let peak=out.late.at(-1)
      let bounced=false
      for(let i=1;i<=24;i++){
        const t=actual()
        tick(800+i*1000/60)
        peak=Math.max(peak,actual()-t)
        if(bodies[0].velocity.x<0 && bodies[1].velocity.x>0 &&
          bodies.every(b=>b.group.position.z>2))bounced=true
      }
      out.display.push((actual()-display)/24)
      out.total.push(actual()-late)
      out.peak.push(peak)
      out.recovered.push(bounced && bodies[0].group.position.x<bodies[1].group.position.x &&
        bodies[0].group.position.z<2.2 && bodies[1].group.position.z<2.2)
    }
  } finally {
    f.clear()
    ids.forEach((id,i)=>lab.shared.adapters.get(id).write(initial[i],false))
    Date.now=wall
    delete performance.now
    lab.shared.log.commit=commits
  }
  return out
}
function stats(values){
  const sorted=[...values].sort((a,b)=>a-b)
  const round=n=>Number(n.toFixed(4))
  return {median:round(sorted[Math.floor(sorted.length*.5)]),p95:round(sorted[Math.floor(sorted.length*.95)]),
    mean:round(sorted.reduce((a,b)=>a+b,0)/sorted.length),max:round(sorted.at(-1))}
}
try{
  await open(old)
  await open('work/multiplayer/site')
  const results=pages.map(()=>({normal:[],late:[],display:[],peak:[],total:[],recovered:[]}))
  for(const p of pages)await p.evaluate(measure,3)
  for(let block=0;block<10;block++){
    for(const i of block%2?[1,0]:[0,1]){
      await pages[i].bringToFront()
      const v=await pages[i].evaluate(measure,block?10:5)
      if(block)for(const key of Object.keys(v))results[i][key].push(...v[key])
    }
  }
  console.log('Chrome',browser.version())
  for(const [i,r] of results.entries()){
    console.log(i?'2 s':'0.5 s',r.late.length,'runs',r.recovered.filter(Boolean).length,'recovered')
    for(const k of ['normal','late','display','peak','total'])console.log(k,stats(r[k]))
  }
  writeFileSync('work/multiplayer/rewind-bench.json',JSON.stringify(results))
  assert(!results[0].recovered.some(Boolean))
  assert.deepEqual(errors,[])
  assert(results[1].recovered.every(Boolean))
}finally{
  await browser.close()
  for(const s of servers)await s.close()
}
