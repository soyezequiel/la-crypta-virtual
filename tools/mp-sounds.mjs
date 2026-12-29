import assert from 'node:assert/strict'
import {generateSecretKey,getPublicKey,finalizeEvent} from 'nostr-tools/pure'
import {launchTestBrowser} from './test-browser.mjs'
import {startLab} from './mp-lab.mjs'
import cues from '../src/audio/avisos.json' with {type:'json'}
import {characters} from '../src/multiplayer/characters.js'

const labServer=await startLab()
const browser=await launchTestBrowser(['--allow-loopback-in-peer-connection','--disable-features=WebRtcHideLocalIpsWithMdns',
  '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-background-timer-throttling',
  '--disable-renderer-backgrounding','--autoplay-policy=no-user-gesture-required'])
const errors=[]
const owner=generateSecretKey(),guest=generateSecretKey()
async function client(secret) {
  const page=await browser.newPage({viewport:{width:960,height:720}})
  page.on('pageerror',error=>{errors.push(error.message);console.error(error.message)})
  await page.exposeFunction('signFixture',event=>finalizeEvent(event,secret))
  await page.addInitScript(({key,offsets,end})=>{
    localStorage.setItem('crypta.graphics.desktop','performance')
    localStorage.setItem('crypta.audio.microphone',JSON.stringify({mode:'off'}))
    window.nostr={getPublicKey:()=>key,signEvent:window.signFixture}
    window.clips=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args) {
      const name=offsets[args[1]]
      if (name && Math.abs(this.buffer.duration-end)<.15) clips.push(name)
      return start.apply(this,args)
    }
  },{key:getPublicKey(secret),offsets:Object.fromEntries(Object.entries(cues).map(([k,[[t]]])=>[t,k])),
    end:Math.max(...Object.values(cues).map(([[t,d]])=>t+d))})
  await page.goto(labServer.url+'?multijugador=avisos')
  await page.waitForSelector('#join',{timeout:100000})
  return page
}
async function login(page) {
  await page.evaluate(key=>{
    window.lab=crypta.multiplayer
    lab.owner=key
    window.peer=()=>lab.mesh.peers.values().next().value
  },getPublicKey(owner))
  await page.click('#join')
  await page.click('#extension')
  await page.waitForFunction(()=>lab.loaded && crypta.state.active)
}
async function expectClips(page,...names) {
  await page.waitForFunction(n=>clips.length>=n,names.length,{timeout:6000})
  assert.deepEqual(await page.evaluate(()=>clips.splice(0)),names)
}
try {
  const a=await client(owner)
  await a.click('#settings')
  await a.click('#visitSounds summary')
  for (const id of characters.keys()) {
    await a.selectOption('#visitSounds select',id)
    await a.click('#visitSounds button')
    await expectClips(a,'join',id)
  }
  await a.setViewportSize({width:360,height:640})
  assert(await a.evaluate(()=>prefs.scrollWidth===prefs.clientWidth))
  await a.locator('#visitVolume').fill('24')
  await a.uncheck('#visitSounds [name=chat]')
  await a.uncheck('#visitSounds [name=enabled]')
  await a.reload()
  await a.waitForSelector('#join',{timeout:100000})
  assert.equal(await a.inputValue('#visitVolume'),'24')
  assert(!await a.isChecked('#visitSounds [name=chat]'))
  assert(await a.isDisabled('#visitSounds button'))
  await login(a)
  await a.evaluate(()=>document.querySelector('#reset').click())
  assert.equal(await a.inputValue('#visitVolume'),'35')
  assert(await a.isChecked('#visitSounds [name=enabled]'))
  assert(await a.evaluate(key=>lab.admin.act('avatar',key,'aguila'),getPublicKey(guest)))
  const b=await client(guest)
  await login(b)
  for (const p of [a,b]) await p.waitForFunction(()=>peer()?.pose && peer().channel?.readyState==='open')
  await expectClips(a,'join','aguila')
  await expectClips(b,'join','aguila')
  await b.evaluate(()=>{lab.mesh.announce();lab.mesh.announce()})
  await b.evaluate(()=>crypta.state.microphone.setMode('open'))
  await expectClips(a,'unmute')
  await b.waitForTimeout(300)
  await b.keyboard.press('v')
  await expectClips(a,'mute')
  await b.waitForTimeout(300)
  await b.keyboard.press('v')
  await expectClips(a,'unmute')
  await b.evaluate(()=>lab.mesh.transmit(peer(),{type:'chat',text:'hola'}))
  await expectClips(a,'chat')
  await b.waitForTimeout(300)
  await b.evaluate(()=>crypta.state.microphone.setMode('push'))
  await expectClips(a,'mute')
  await b.waitForTimeout(300)
  await b.keyboard.press('v')
  await expectClips(a,'unmute','mute')
  await expectClips(b,'unmute','mute','unmute','mute','unmute','mute')
  await a.waitForTimeout(310)
  await a.evaluate(()=>{
    document.querySelector('#visitSounds [name=chat]').click()
    lab.other(peer(),{type:'chat',text:'hola'})
    lab.other(peer(),{type:'mic',open:'no'})
    lab.other({...peer(),pose:{...peer().pose,x:29}},{type:'mic',open:false})
    const silence=()=>document.querySelector('#members section:first-child div button').click()
    silence()
    lab.other(peer(),{type:'mic',open:true})
    silence()
  })
  await expectClips(a,'mute','unmute')
  assert(await a.evaluate(key=>lab.admin.act('role',key,'Colibrí'),getPublicKey(guest)))
  assert(await a.evaluate(key=>lab.admin.act('avatar',key,''),getPublicKey(guest)))
  await b.evaluate(()=>lab.logout())
  await expectClips(a,'leave','colibri')
  await a.evaluate(()=>lab.logout())
  await expectClips(a,'leave','tigre')
  assert.deepEqual(errors,[])
  console.log('Avisos, especies, preferencias, proximidad, voz y chat OK')
} finally {
  await browser.close()
  await labServer.close()
}
