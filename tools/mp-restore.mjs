import assert from 'node:assert/strict'
import {launchTestBrowser} from './test-browser.mjs'
import {startLab,loopback} from './mp-lab.mjs'

const server=await startLab()
const browser=await launchTestBrowser([...loopback,'--disable-background-timer-throttling','--disable-renderer-backgrounding'])
const errors=[]
let owner
async function join(){
  const page=await browser.newPage({viewport:{width:840,height:640}})
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(server.url+'?multijugador=restaurar')
  await page.waitForSelector('#join',{timeout:100000})
  await page.evaluate(key=>{
    window.lab=crypta.multiplayer
    if(key)lab.owner=key
  },owner)
  await page.click('#join')
  await page.click('#simulate')
  await page.waitForFunction(()=>lab.loaded && lab.game.state.active)
  return page
}
try {
  const a=await join()
  owner=await a.evaluate(()=>lab.owner=lab.identity.account)
  const b=await join()
  const account=await b.evaluate(()=>lab.identity.account)
  assert(!await b.evaluate(()=>lab.admin.act('objects')))
  assert(await a.evaluate(key=>lab.admin.act('avatar',key,'aguila'),account))
  await b.waitForFunction(()=>lab.admin.canRestore(lab.identity.account))
  assert(!await b.evaluate(()=>lab.admin.act('reset')))
  await b.evaluate(()=>document.exitPointerLock())
  await b.click('#join')
  assert(await b.isHidden('#moderation-options'))
  assert(await b.isVisible('#house-options'))
  await b.click('#house-options')
  await b.waitForSelector('#restore-objects')
  assert(await b.getByText('Restaurar la casa',{exact:true}).isHidden())
  assert(await a.evaluate(()=>lab.admin.act('party',null,false)))
  const light=await a.evaluate(()=>{
    const {bottles,home,play}=lab.game
    home.neon.value=1-home.neon.value
    play.onLight()
    const fragile=bottles.items.find(body=>body.parts)
    fragile.onHit(9,'stone')
    const chair=bottles.chairs.find(body=>body.mode==='home')
    if(!bottles.take(chair))throw Error('silla')
    return lab.shared.log.head('garden/neon')
  })
  assert(light)
  await b.waitForFunction(()=>lab.game.bottles.items.some(body=>body.mode==='broken') &&
    lab.shared.leases.size && !lab.game.layout.active)
  b.once('dialog',dialog=>dialog.accept())
  await b.click('#restore-objects')
  await b.waitForFunction(()=>lab.shared.log.objectGeneration()!=='initial' && !lab.pending)
  const generation=await b.evaluate(()=>lab.shared.log.objectGeneration())
  async function check(page) {
    await page.waitForFunction(id=>lab.shared.log.objectGeneration()===id,generation)
    assert.deepEqual(await page.evaluate(()=>{
      const {bottles,layout,cafe}=lab.game
      const {log,leases}=lab.shared
      const moved=[...bottles.items,...bottles.chairs].filter(body=>{
        const id=lab.ids.get(body),initial=lab.initial.get(id)
        return log.head(id) || lab.flights.has(id) || body.group.position.distanceTo(body.home)>.0001 ||
          body.mode!==(body.type==='garden'&&!initial.concealed?'home':initial.mode) ||
          body.parts?.some(p=>p.group.visible)
      })
      return [log.head('garden/neon'),layout.active,!!bottles.carrying,cafe.state,leases.size,moved.map(b=>b.name)]
    }),[light,false,false,'empty',0,[]])
  }
  await check(a)
  await check(b)
  await a.close()
  await b.close()
  const c=await join()
  await check(c)
  assert(await c.evaluate(()=>document.querySelector('#restore-objects').hidden))
  assert.deepEqual(errors,[])
  console.log('Águila · objetos, roturas, manos, montaje, luz y reingreso OK')
} finally {
  await browser.close()
  await server.close()
}
