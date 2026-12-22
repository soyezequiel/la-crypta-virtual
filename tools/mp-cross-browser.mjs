import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {startLab,loopback} from './mp-lab.mjs'

const server=await startLab()
const options={channel:'chrome',args:[...loopback,'--disable-background-timer-throttling','--disable-renderer-backgrounding']}
const browsers=[]
const errors=[]
const read=()=>drill.clients[0].game.bottles.containers.map(b=>[b.mode,...b.group.position.toArray(),...b.group.quaternion.toArray()])
async function join(browser,hz){
  const page=await browser.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(18000)
  await page.goto(server.url+'tools/mp-drill.html?topic=cross&pair')
  await page.evaluate(async hz=>{
    await drill.join()
    const c=drill.clients[0]
    c.hz=hz
    const update=c.flights.update
    c.flights.update=()=>{
      update()
      const [a,b]=c.game.bottles.containers
      if(window.late && c.flights.has('right')){
        if(a.mode==='free' && b.mode==='free' && a.group.position.z>.2){
          window.distances.push(b.group.position.x-a.group.position.x)
        }
        if(a.velocity.x<0 && b.velocity.x>0)window.rebound=[a.velocity.x,b.velocity.x]
        return
      }
      if(a.mode!=='free'||b.mode!=='free'||Math.min(a.group.position.z,b.group.position.z)<1)return
      if(a.velocity.x<0 && b.velocity.x>0 && a.group.position.x<b.group.position.x)
        window.rebound??=[a.velocity.x,b.velocity.x]
      if(a.group.position.x>b.group.position.x)window.passed=true
    }
  },hz)
  await page.waitForFunction(()=>drill.clients[0].loaded)
  return page
}
async function play(pages,offset,drop=false,late=false){
  const at=Date.now()+400
  await Promise.all(pages.map((p,i)=>p.evaluate(async({at,i,offset,late})=>{
    const c=drill.clients[0]
    window.rebound=null
    window.passed=false
    window.late=late && i===2
    if(window.late){
      window.distances=[]
      const start=c.flights.start
      c.flights.start=(id,value,event)=>{
        if(id!=='right')return start(id,value,event)
        c.flights.start=start
        setTimeout(()=>start(id,value,event),800)
      }
    }
    if(i>1)return
    await new Promise(r=>setTimeout(r,Math.max(0,at-Date.now())))
    const sign=i?1:-1
    c.fire(i?'right':'chair',[sign*1.45,i?offset:0,2],[-sign*4,0,0])
  },{at,i,offset,late})))
  await Promise.all(pages.map(p=>p.waitForFunction(()=>['chair','right'].every(id=>drill.clients[0].flights.has(id)))))
  if(drop){
    const index=await pages[0].evaluate(()=>{
      const c=drill.clients[0],heads=c.shared.log.heads
      const leader=[heads.get('chair'),heads.get('right')].sort((a,b)=>a.id<b.id?-1:1)[0]
      return leader.pubkey===c.identity.session?0:1
    })
    await pages.splice(index,1)[0].close()
  }
  await Promise.all(pages.map(p=>p.waitForFunction(()=>{
    const c=drill.clients[0]
    return ['chair','right'].every(id=>!c.flights.has(id) && c.objects.get(id).mode==='rest') && !c.pending
  })))
  const results=await Promise.all(pages.map(p=>p.evaluate(read)))
  const inAir=await Promise.all(pages.map(p=>p.evaluate(()=>[window.rebound,window.passed])))
  for(const [i,[rebound,passed]] of inAir.entries()){
    assert.deepEqual(results[i],results[0])
    assert.equal(passed,offset>.3)
    assert.equal(!!rebound,offset<.3)
    if(i===2 && late){
      const d=await pages[i].evaluate(()=>window.distances)
      assert(d[0]>.55 && Math.min(...d)<.5 && d.at(-1)>.7,d.join(','))
      console.log('800 ms de demora en el observador · distancia visible entre objetos',d)
    }else assert.deepEqual(rebound,inAir[0][0])
  }
  console.log('WebRTC ·',pages.length,'perfiles, desvío',offset,'m, rebote',inAir[0][0],'· reposo común',drop?'tras salir el firmante':'OK')
  return results[0]
}
try{
  for(let i=0;i<2;i++)browsers.push(await chromium.launch(options))
  const pages=[]
  for(const [i,hz] of [20,60,30].entries())pages.push(await join(browsers[i%2],hz))
  await Promise.all(pages.map(p=>p.waitForFunction(()=>drill.count()[0]===2)))
  await play(pages,0)
  await play(pages,.42)
  await play(pages,0,false,true)
  const last=await play(pages,.04,true)
  for(const p of pages)await p.close()
  const clean=await join(browsers[0],30)
  await clean.waitForFunction(()=>drill.clients[0].game.bottles.containers.every(b=>b.mode==='rest'))
  assert.deepEqual(await clean.evaluate(read),last)
  for(const {store} of server.relays.values()){
    const events=[...store.values()].filter(e=>['chair','right'].includes(JSON.parse(e.content).object))
    assert.equal(events.length,16)
    assert.equal(events.filter(e=>JSON.parse(e.content).value.landing).length,8)
  }
  assert.deepEqual(errors,[])
  console.log('Perfil limpio y dos relés locales · un impulso y un resultado por objeto y ronda OK')
}finally{
  for(const browser of browsers)await browser.close()
  await server.close()
}
