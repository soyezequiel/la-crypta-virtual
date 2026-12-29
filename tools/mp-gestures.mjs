import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'
import {startLab} from './mp-lab.mjs'
import {mkdirSync} from 'node:fs'
mkdirSync('work/gestos',{recursive:true})
import {characters} from '../src/multiplayer/characters.js'

// Isolated, ephemeral accounts. The simulated owner signs its own change.
const id='mapache'
const {model:name}=characters.get(id)
const server=await startLab()
const loopback=['--allow-loopback-in-peer-connection','--disable-features=WebRtcHideLocalIpsWithMdns']
const browser=await launchTestBrowser([...loopback,'--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
const errors=[]
async function join(owner,mobile=false) {
  const page=await browser.newPage(mobile?
    {viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1120,height:820}})
  await page.addInitScript(()=>{for(const platform of ['mobile','desktop'])localStorage.setItem('crypta.graphics.'+platform,'performance')})
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('console',m=>{if(/Shader Error|GL_INVALID|Tigre\.|Gorila\.|Pantera\.|Avestruz\.|Oso\.|WebGLProgram/.test(m.text()))errors.push(m.text())})
  page.setDefaultTimeout(45000)
  await page.goto(server.url+'?multijugador=pruebagestos')
  await page.waitForSelector('#enter',{timeout:100000})
  await page.evaluate(([owner,name])=>{
    window.lab=crypta.multiplayer
    if(owner)lab.owner=owner
    document.querySelector('#alias').value=owner?'Visita':name
  },[owner,name])
  await page.click('#join')
  await page.click('#simulate')
  await page.waitForFunction(()=>lab.identity&&lab.game.state.active)
  console.log('joined',!!owner)
  await page.evaluate(owner=>{
    const pos=owner?[7.33,4.55,4.94]:[7.33,6.65,4.94]
    lab.game.walker.place(['test',0,pos,[7.33,owner?6.65:4.55,owner?4.26:4.92]])
    lab.game.wake()
  },owner)
  return page
}
try{
  const a=await join()
  await a.waitForFunction(()=>lab.loaded)
  assert(await a.evaluate(id=>{
    lab.owner=lab.identity.account
    return lab.admin.act('avatar',lab.owner,id)
  },id))
  await a.waitForFunction(()=>!lab.pending)
  const b=await join(await a.evaluate(()=>lab.identity.account),true)
  await b.waitForFunction(name=>[...lab.avatars.values()][0]?.character?.body.visible && lab.game.scene.getObjectByName(name+'Avatar'),name)

  const key=await a.evaluate(()=>lab.identity.session)
  const c=await join(await a.evaluate(()=>lab.identity.account))
  const pages=[a,b,c]
  await Promise.all(pages.map((p,i)=>p.evaluate(i=>{
    const pos=[[4.65,25.3,2.92],[5.58,25.3,2.92],[5.12,22.72,2.92]][i]
    lab.game.walker.place(['test',0,pos,[[5.58,25.3,2.92],[4.65,25.3,2.92],[5.12,25.3,2.68]][i]])
    // The clock offset can be half a millisecond. Both reports must
    // still be accepted as integer timestamps by the spectator.
    if(!i)lab.environment.peerTime=()=>Date.now()+.5
    lab.flushPose()
    lab.game.wake()
  },i)))
  for(const p of pages)await p.waitForFunction(()=>lab.mesh.peers.size===2&&[...lab.mesh.peers.values()].every(q=>q.pose?.y>20&&q.channel?.readyState==='open'))
  await c.waitForFunction(k=>lab.avatars.get(k)?.character?.body.visible,key)
  const snap=(p,kind)=>p.screenshot({path:'work/gestos/'+kind+'.jpg',quality:94})
  const pending=p=>p.waitForSelector('#gestures button:nth-child(3):not([hidden])',{timeout:4500})
  console.log('Three participants connected')
  await a.keyboard.press('1')
  await c.waitForFunction(k=>lab.gestures.sample(k,performance.now())?.kind==='wave',key,{timeout:3500})
  await c.waitForTimeout(650)
  await Promise.all([snap(c,'wave'),snap(a,'wave-first')])
  await a.waitForTimeout(1450)
  await a.keyboard.press('2')
  console.log('invitation',await a.textContent('#gestures'))
  await pending(b)
  await snap(b,'offer')
  await b.tap('#gestures button:nth-child(3)')
  await a.waitForSelector('#gestures button:nth-child(3)',{state:'hidden',timeout:2500})
  await b.waitForTimeout(2100)
  await a.keyboard.press('2')
  await pending(b)
  await b.tap('#gestures button:nth-child(2)')
  await Promise.all(pages.map(p=>p.waitForFunction(()=>[lab.identity.session,...lab.mesh.peers.keys()].filter(k=>lab.gestures.sample(k,performance.now())?.kind==='five').length===2,null,{timeout:3000})))
  console.log('both players and spectator saw the pair')
  await c.waitForFunction(k=>performance.now()-lab.gestures.sample(k,performance.now())?.start>650,key,{timeout:2200})
  await Promise.all([snap(c,'contact'),snap(a,'first'),snap(b,'second')])
  for(const p of [a,b])assert(await p.evaluate(()=>lab.game.scene.getObjectByName('Manos locales')?.visible))
  await c.waitForTimeout(1650)
  for(const p of [a,b])assert(!await p.evaluate(()=>lab.game.scene.getObjectByName('Manos locales')?.visible))
  await snap(c,'rest')
  assert(await c.evaluate(()=>[...lab.mesh.peers.keys()].every(k=>!lab.gestures.sample(k,performance.now()))))
  await c.keyboard.press('2')
  assert.match(await c.textContent('#gestures [role=status]'),/distancia/)
  await a.keyboard.press('2')
  await pending(b)
  await a.keyboard.press('3')
  await b.waitForSelector('#gestures button:nth-child(3)',{state:'hidden',timeout:2500})
  await b.evaluate(()=>lab.logout())
  assert.equal(await b.locator('#gestures').count(),0)
  assert.deepEqual(errors,[])
  console.log('OK · wave, decline, acceptance, spectator, logout')
}finally{await browser.close();await server.close()}
