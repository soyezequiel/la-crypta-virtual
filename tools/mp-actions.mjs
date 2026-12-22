import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {startLab,loopback} from './mp-lab.mjs'

const server=await startLab()
const browser=await chromium.launch({channel:'chrome',args:loopback})
const page=await browser.newPage()
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
try {
  await page.goto(server.url+'tools/mp-drill.html?topic=actions')
  await page.evaluate(async()=>{await drill.join();await drill.join()})
  await page.waitForFunction(()=>drill.count().every(n=>n===1))
  await page.evaluate(()=>{
    const a=drill.clients[0]
    a.shared.begin('chair')
    a.chair.mode='held'
    a.chair.group.position.z=1.7
    a.paused=true
  })
  await page.waitForFunction(()=>drill.clients[1].chair.mode==='remote')
  await page.waitForFunction(()=>drill.clients[1].chair.mode==='free',null,{timeout:9000})
  assert.equal(await page.evaluate(()=>drill.clients[0].shared.leases.get('chair').sequence),1)
  await page.evaluate(()=>{drill.clients[1].chair.mode='rest'})
  await page.waitForFunction(()=>drill.clients.every(c=>c.shared.log.head('chair')&&!c.shared.leases.size))
  await page.evaluate(()=>{drill.clients[0].paused=false})
  console.log('1 · Red activa, animación detenida, un solo mensaje y recuperación de la silla OK')
  const start=await page.evaluate(()=>{
    const a=drill.clients[0]
    a.throwChair()
    a.paused=true
    return a.shared.log.head('chair')
  })
  await page.waitForFunction(()=>drill.clients[1].flights.has('chair') && drill.clients[1].chair.group.position.x>.2)
  await page.waitForFunction(id=>drill.clients.every(c=>!c.flights.has('chair') && c.shared.log.head('chair')!==id),start)
  const positions=await page.evaluate(()=>drill.clients.map(c=>c.chair.group.position.toArray()))
  assert.deepEqual(positions[0],positions[1])
  assert(positions[0][0]>1 && positions[0][2]<.16)
  console.log('2 · Vuelo completo sin el render del lanzador y una posición final común OK')
  await page.evaluate(()=>{
    for(const c of drill.clients){c.paused=false;c.chain()}
    const guest=drill.clients[1]
    window.hits=0
    guest.impact=(_,m)=>{if(m.id==='chair' && m.speed>3.6)window.hits++}
    drill.clients[0].throwChair(8)
  })
  await page.waitForFunction(()=>drill.clients.every(c=>c.shared.log.head('vessel/candle') &&
    c.shared.log.head('vessel/bottle') && !c.flights.has('chair')))
  const chain=await page.evaluate(()=>drill.clients.map(c=>c.game.bottles.containers.map(b=>[b.mode,...b.group.position.toArray()])))
  assert.deepEqual(chain[0],chain[1])
  assert.equal(chain[0][2][0],'broken')
  assert(await page.evaluate(()=>window.hits>0))
  console.log('3 · La silla empuja la botella, se rompe la vela y ambas sesiones coinciden OK')
  const inFlight=await page.evaluate(()=>{
    for(const c of drill.clients)c.paused=true
    const a=drill.clients[0]
    a.throwChair()
    return a.shared.log.head('chair')
  })
  await page.waitForFunction(id=>drill.clients.every(c=>c.shared.log.head('chair')===id && !c.pending),inFlight)
  await page.evaluate(()=>drill.stop())
  const late=await browser.newPage()
  late.on('pageerror',e=>errors.push(e.message))
  await late.goto(server.url+'tools/mp-drill.html?topic=actions')
  await late.evaluate(()=>drill.join())
  await late.waitForFunction(id=>drill.clients[0].shared.log.head('chair')===id &&
    drill.clients[0].flights.has('chair') && drill.clients[0].chair.group.position.x>.05,inFlight)
  await late.waitForFunction(()=>!drill.clients[0].flights.has('chair') && !drill.clients[0].pending)
  assert.deepEqual(await late.evaluate(()=>drill.clients[0].chair.group.position.toArray()),positions[0])
  await late.close()
  console.log('5 · Sala vacía, perfil nuevo, vuelo recuperado por su impulso y reposo idéntico OK')
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
  await server.close()
}
