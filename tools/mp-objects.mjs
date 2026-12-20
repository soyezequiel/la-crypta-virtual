import assert from 'node:assert/strict'

export async function inventoryTest(a,b){
  for (const page of [a,b]) await page.evaluate(()=>crypta.cafe.paid(21,'synthetic-receipt'))
  for (const page of [a,b]) await page.waitForFunction(()=>crypta.cafe.state==='brew')
  const brewer=await a.evaluate(()=>crypta.multiplayer.shared.log.heads.get('coffee/cup').pubkey===crypta.multiplayer.identity.session)?a:b
  const guest=brewer===a?b:a
  await brewer.evaluate(()=>{window.resumeCup=crypta.cafe.update;crypta.cafe.update=()=>false})
  await guest.waitForFunction(()=>crypta.cafe.state==='rest' && crypta.cafe.sips===3)
  await brewer.evaluate(()=>{crypta.cafe.update=window.resumeCup;crypta.multiplayer.game.wake()})
  for (const page of [a,b]) await page.waitForFunction(()=>crypta.cafe.sips===3 && crypta.cafe.state==='rest' &&
    crypta.multiplayer.shared.log.head('coffee/cup'),null,{timeout:22000})
  const events=await a.evaluate(()=>[...crypta.multiplayer.shared.log.events.values()].filter(e=>JSON.parse(e.content).value.order))
  assert.equal(events.length,1)
  console.log('Un solo café por recibo simulado repetido OK')
  await b.evaluate(()=>{
    const cup=crypta.cafe.body
    if (!cup.reserve()) throw Error('ocupada')
    cup.accept()
    if (!crypta.cafe.act('sip')) throw Error('sorbo')
  })
  await a.waitForFunction(()=>crypta.cafe.state==='remote' && crypta.cafe.sips===2)
  await b.waitForFunction(()=>crypta.cafe.state==='held' && crypta.cafe.sips===2)
  await b.keyboard.press('h')
  const reply=async accept=>{
    await a.waitForFunction(()=>!document.querySelector('#talk').lastChild.hidden)
    await a.evaluate(accept=>{
      const no=document.querySelector('#talk').lastChild
      ;(accept?no.previousElementSibling:no).click()
    },accept)
  }
  await reply(false)
  await b.waitForFunction(()=>document.querySelector('#talk').lastChild.previousElementSibling.textContent.includes('Dar a'))
  await b.keyboard.press('h')
  await reply(true)
  await a.waitForFunction(()=>crypta.cafe.state==='held' && crypta.cafe.sips===2).catch(async e=>{
    for (const page of [a,b]) console.log(await page.evaluate(()=>{
      const {shared}=crypta.multiplayer
      return [crypta.cafe.state,crypta.cafe.sips,shared.log.head('coffee/cup'),
        shared.leases.get('coffee/cup')?.owner,document.querySelector('#talk').innerText]
    }))
    throw e
  })
  await b.waitForFunction(()=>crypta.cafe.state==='remote')
  await a.evaluate(()=>crypta.cafe.act('return'))
  await b.waitForFunction(()=>crypta.cafe.state==='rest' && crypta.cafe.sips===2)
  await b.evaluate(()=>{
    const cup=crypta.cafe.body
    if(!cup.reserve())throw Error('taza bloqueada')
    cup.write({...cup.read(),sips:0,level:0,mode:'rest'},false)
    cup.accept()
    crypta.go(73)
  })
  await b.waitForFunction(()=>!!crypta.cafe.canFill())
  await b.evaluate(()=>{
    if(!crypta.cafe.act('fill'))throw Error('dispenser')
    window.resumeCup=crypta.cafe.update
    crypta.cafe.update=()=>false
  })
  await a.waitForFunction(()=>crypta.cafe.state==='fill')
  await a.waitForFunction(()=>crypta.cafe.state==='rest' && crypta.cafe.sips===3)
  await b.evaluate(()=>{crypta.cafe.update=window.resumeCup;crypta.multiplayer.game.wake()})
  await b.waitForFunction(()=>crypta.cafe.state==='rest')
  const volumes=await Promise.all([a,b].map(p=>p.evaluate(()=>crypta.multiplayer.game.home.taps[crypta.cafe.body.read().station].tank.liquid.volume)))
  assert(Math.abs(volumes[0]-volumes[1])<1e-10)
  console.log('Cafetera y dispenser sin animación del autor, sorbo y volumen idéntico OK')
  assert(await b.evaluate(()=>crypta.cafe.act('grab')))
  await b.waitForFunction(()=>crypta.cafe.state==='held')
  await b.waitForTimeout(350)
  const launched=await b.evaluate(()=>{
    const {flights,shared}=crypta.multiplayer
    window.tickFlight=flights.update
    flights.update=()=>false
    if(!crypta.bottles.release('throw',.45))throw Error('lanzar taza')
    if(!flights.has('coffee/cup'))throw Error('faltó el impulso de la taza')
    return shared.log.head('coffee/cup')
  })
  for(const page of [a,b])await page.waitForFunction(id=>{
    const e=crypta.multiplayer.shared.log.heads.get('coffee/cup')
    return e && JSON.parse(e.content).value.landing===id && crypta.cafe.state==='rest'
  },launched,{timeout:22000})
  await b.evaluate(()=>{crypta.multiplayer.flights.update=window.tickFlight})
  const cupStates=await Promise.all([a,b].map(p=>p.evaluate(()=>crypta.cafe.body.read())))
  assert.deepEqual(cupStates[0],cupStates[1])
  console.log('Taza lanzada con el autor en pausa, posición, giro y contenido idénticos OK')
  const id=await b.evaluate(()=>{
    const body=crypta.bottles.items.find(b=>b.candle)
    body.onHit(10,'stone')
    return crypta.multiplayer.ids.get(body)
  })
  await a.waitForFunction(id=>crypta.multiplayer.objects.get(id).mode==='broken',id)
  assert.equal(await a.evaluate(id=>crypta.bottles.repair(crypta.multiplayer.objects.get(id)),id),false)
  for (const page of [a,b]) await page.waitForFunction(()=>!crypta.multiplayer.pending)
  console.log('Rechazo, entrega con dos sorbos, devolución y vela rota OK')
  return {candle:id,water:volumes[0],cup:cupStates[0]}
}
