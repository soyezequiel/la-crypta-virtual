import assert from 'node:assert/strict'
import jsQR from 'jsqr'
import {PNG} from 'pngjs'
import {launchTestBrowser} from './test-browser.mjs'
import {WebSocket} from 'ws'
import {generateSecretKey,getPublicKey,finalizeEvent,verifyEvent} from 'nostr-tools/pure'
import {nsecEncode,npubEncode} from 'nostr-tools/nip19'
import {encrypt,decrypt,getConversationKey} from 'nostr-tools/nip44'
import {authorize,kinds,validGrant,readProfile,restoreIdentity,now} from '../src/multiplayer/identity.js'
import {startLab} from './mp-lab.mjs'

const key = generateSecretKey()
const account = getPublicKey(key)
const sign = event=>finalizeEvent(event,key)
const signer = {getPublicKey:()=>account,signEvent:sign}
const topic = 'test'
const first = await authorize(topic,signer)
const second = await authorize(topic,signer)
assert.notEqual(first.session, second.session)
assert.equal(first.account,second.account)
assert(validGrant(first.grant,topic))
assert(!validGrant(first.grant,'wrong'))
assert(!validGrant(first.grant,topic,first.until))
assert(!validGrant({...JSON.parse(JSON.stringify(first.grant)),sig:'0'.repeat(128)},topic))
const saved = JSON.parse(JSON.stringify(first.remember()))
const resumed = restoreIdentity(topic,saved)
assert.equal(resumed.session,first.session)
assert.equal(resumed.account,account)
assert.equal(resumed.until,first.until)
assert(verifyEvent(resumed.sign(kinds.change,{})))
assert.throws(()=>resumed.sign(kinds.admin,{}))
assert.equal(restoreIdentity('wrong',saved),null)
assert.equal(restoreIdentity(topic,{...saved,secret:second.remember().secret}),null)
resumed.close()
assert.throws(()=>first.sign(kinds.admin,{}))
assert.throws(()=>first.sign(9735,{}))
assert(verifyEvent(first.sign(kinds.change,{object:'chair'})))
await assert.rejects(authorize(topic,{...signer,signEvent:()=>Promise.reject(Error('rechazo'))}))
await assert.rejects(authorize(topic,{...signer,signEvent:e=>finalizeEvent(e,generateSecretKey())}))
await assert.rejects(authorize(topic,{...signer,signEvent:e=>sign({...e,content:'{}'})}))
const profile = {kind:0,tags:[],created_at:now(),content:'{"name":"Sol"}'}
const other = finalizeEvent(profile,generateSecretKey())
assert.equal(readProfile(other).name,readProfile(sign({...profile})).name)
assert.notEqual(other.pubkey,account)
first.close()
assert.throws(()=>first.sign(kinds.change,{}))
second.close()
console.log('Permisos, cuenta, firmas, vencimiento, dos sesiones, homónimos y cierre OK')

async function scan(page) {
  const qr = page.locator('#phone-qr')
  await qr.waitFor()
  await qr.evaluate(img=>img.decode())
  const {data,width,height} = PNG.sync.read(await qr.screenshot())
  const result = jsQR(new Uint8ClampedArray(data),width,height)
  assert(result,'El QR en pantalla debe poder leerse')
  assert(result.data === await page.getAttribute('#phone-link','href'))
  return new URL(result.data)
}
async function checkCleared(page) {
  await page.waitForFunction(()=>!document.querySelector('#phone-qr[src],#phone-link[href]'))
}

// Act as a phone over the isolated relay, including encrypted NIP-46 replies.
async function phone(page,url) {
  const app = generateSecretKey()
  const uri = await scan(page)
  assert.equal(uri.protocol,'nostrconnect:')
  assert.equal(uri.searchParams.get('perms'),'get_public_key,sign_event:'+kinds.grant)
  const socket = new WebSocket(uri.searchParams.get('relay'),{origin:new URL(url).origin})
  const send = (...args)=>socket.send(JSON.stringify(args))
  const conversation = getConversationKey(app,uri.host)
  function reply(id,result) {
    send('EVENT',finalizeEvent({kind:24133,tags:[['p',uri.host]],created_at:now(),
      content:encrypt(JSON.stringify({id,result}),conversation)},app))
  }
  socket.onopen = () => {
    send('REQ','mobile',{kinds:[24133],authors:[uri.host]})
    reply('connect',uri.searchParams.get('secret'))
  }
  socket.onmessage = ({data}) => {
    const [type,,e] = JSON.parse(data)
    if (type !== 'EVENT') return
    const {id,method,params} = JSON.parse(decrypt(e.content,conversation))
    if (method === 'get_public_key') return reply(id,account)
    assert.equal(method,'sign_event')
    const request = JSON.parse(params[0])
    assert.equal(request.kind,kinds.grant)
    reply(id,JSON.stringify(sign(request)))
  }
  try {
    await page.waitForFunction(id=>crypta.multiplayer.identity?.account === id,account,{timeout:12000})
    await checkCleared(page)
    return uri.host
  } finally {socket.close()}
}

const lab = await startLab()
const errors = []
const browser = await launchTestBrowser(['--use-fake-ui-for-media-stream',
  '--use-fake-device-for-media-stream','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
async function open(secret, touch=true, activity) {
  const page = await browser.newPage({isMobile:touch,hasTouch:touch,viewport:{width:844,height:390}})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',msg=>{if(msg.type()==='error' && !/Content Security Policy|Refused to connect|Failed to fetch/.test(msg.text())) console.log(msg.text().slice(0,160))})
  await page.exposeFunction('fixtureSign',event=>finalizeEvent(event,secret))
  await page.addInitScript(id=>{
    localStorage.setItem('crypta.graphics.desktop','performance')
    window.nostr={getPublicKey:()=>id,signEvent:e=>window.fixtureSign(e)}
  },getPublicKey(secret))
  await page.goto(lab.url+'?multijugador=qa')
  if(activity)await page.tap('#loading #activities button[value="'+activity+'"]')
  await page.waitForSelector('#join',{timeout:90000})
  assert(await page.isVisible('#nostr-welcome #join'))
  page.setDefaultTimeout(10000)
  return page
}
async function enter(page,afterLogout=false) {
  await page.click('#join')
  if (afterLogout) await page.click('#extension')
  await page.waitForFunction(()=>crypta.multiplayer.identity && !document.querySelector('#visit').open)
  assert.equal(await page.evaluate(()=>crypta.multiplayer.ideaMode),'extension')
  if (!await page.evaluate(()=>crypta.state.active)) await page.click('#enter')
}
async function extensionFallback(page) {
  await page.evaluate(()=>{
    window.requests=0
    window.nostr.signEvent=()=>{
      window.requests++
      return Promise.reject('cancelado')
    }
  })
  await page.click('#join')
  await page.waitForSelector('#byPhone')
  assert(await page.isVisible('#guest'))
  await page.click('#back')
  await page.click('#join')
  assert.equal(await page.evaluate(()=>window.requests),1)
  await page.evaluate(()=>{
    window.nostr.signEvent=e=>new Promise(resolve=>{
      window.finishExtension=async()=>resolve(await window.fixtureSign(e))
    })
  })
  await page.click('#extension')
  await page.waitForFunction(()=>!!window.finishExtension)
  await page.click('#cancel-extension')
  await page.click('#guest')
  await page.waitForFunction(()=>crypta.state.active && crypta.multiplayer.ideaMode==='guest')
  await page.evaluate(()=>window.finishExtension())
  await page.tap('#pause')
  await page.click('#join')
  assert.equal(await page.evaluate(()=>crypta.multiplayer.ideaMode),'guest')
  await page.click('#logout')
  await page.click('#back')
  console.log('Extensión · rechazo, cambio a invitado y firma tardía OK')
}
async function reopen(page,expectedLabel) {
  const identity = ()=>page.evaluate(()=>{
    const {account,session,until} = crypta.multiplayer.identity
    return {account,session,until}
  })
  const previous = await identity()
  // Prove the restored session itself suppresses the invitation.
  await page.evaluate(()=>sessionStorage.removeItem('crypta.nostr.welcome'))
  await page.reload({waitUntil:'domcontentloaded'})
  await page.waitForSelector('#enter',{timeout:90000})
  assert.deepEqual(await identity(),previous)
  assert.equal(await page.locator('#nostr-welcome').count(),0)
  if (expectedLabel) {
    await page.waitForFunction(label=>document.querySelector('#enter span').textContent===label,expectedLabel)
    assert.equal(await page.isVisible('#visit'),false)
  }
  await page.click('#enter')
  if (expectedLabel) await page.waitForFunction(()=>crypta.state.active)
}
async function localAccess(page) {
  await page.evaluate(()=>{delete window.nostr})
  await page.click('#join')
  assert(await page.isVisible('#guest'))
  await page.click('#other-nostr')
  await page.click('#nsec')
  const field=page.locator('#key-sign input')
  await field.fill(npubEncode(account))
  await field.press('Enter')
  await page.waitForSelector('#key-sign output:not(:empty)')
  assert.equal(await field.inputValue(),'')
  await field.press('Escape')
  await page.click('#guest')
  await page.waitForFunction(()=>crypta.multiplayer.identity && !document.querySelector('#visit').open)
  assert.match(await page.evaluate(()=>crypta.multiplayer.profile.name),/^Invitado · /)
  assert.equal(await page.evaluate(()=>crypta.play.target()?.label),'Patear en el metegol')
  await page.tap('#talk button:nth-child(2)')
  const draft=page.locator('#chat-editor input')
  await draft.fill('¿Alguien para un billar?')
  await page.waitForSelector('#chat-editor button[type=submit]:disabled')
  assert.match(await page.textContent('#chat-range'),/nadie cerca/)
  await draft.press('Enter')
  await page.tap('#chat-editor button[type=button]')
  await page.getByText('T · Borrador',{exact:true}).tap()
  assert.equal(await draft.inputValue(),'¿Alguien para un billar?')
  await page.tap('#pause')
  await page.waitForSelector('#chat-editor[hidden]',{state:'attached'})
  await page.tap('#enter')
  await page.getByText('T · Borrador',{exact:true}).tap()
  assert.equal(await draft.inputValue(),'¿Alguien para un billar?')
  await draft.press('Escape')
  await reopen(page)
  await page.tap('#pause')
  await page.click('#join')
  await page.click('#logout')
  await page.click('#other-nostr')
  await page.click('#nsec')
  await field.fill(nsecEncode(key))
  await field.press('Enter')
  await page.waitForFunction(()=>crypta.multiplayer.identity && !document.querySelector('#visit').open)
  assert.equal(await page.evaluate(()=>crypta.multiplayer.identity.account),account)
  assert.equal(await page.locator('#key-sign').count(),0)
  const stored=await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))
  assert(!stored.includes(nsecEncode(key)) && !stored.includes(Buffer.from(key).toString('hex')))
  await reopen(page)
  await page.tap('#pause')
  await page.click('#join')
  await page.click('#logout')
  await page.waitForFunction(()=>localStorage.getItem(crypta.multiplayer.topic+':visit')===null)
  await page.click('#back')
  console.log('Invitado y nsec · rechazo, cancelación, recarga y cierre sin guardar la clave principal OK')
}
try {
  const fallback = await open(generateSecretKey())
  await extensionFallback(fallback)
  await fallback.close()
  const a = await open(key,true,72)
  assert.equal(await a.textContent('#name'),'Metegol')
  await a.screenshot({path:'work/multiplayer/inicio.png'})
  await a.tap('#welcome-later')
  assert(await a.isVisible('.icons #join'))
  assert.equal(await a.locator('#nostr-welcome').count(),0)
  await localAccess(a)
  await a.evaluate(()=>{crypta.multiplayer.game.home.neon.value=1-crypta.multiplayer.game.home.neon.value})
  await enter(a,true)
  const ownProfile=sign({...profile,created_at:now()})
  for (const relay of lab.relays.values()) relay.store.set(ownProfile.id,ownProfile)
  assert(await a.evaluate(()=>!!crypta.multiplayer.game.home.neon.value===crypta.multiplayer.initial.get('garden/neon')))
  await reopen(a,'Entrar como Sol')
  await a.tap('#pause')
  assert.equal(await a.textContent('#enter span'),'Continuar')
  await a.click('#join')
  await a.click('#logout')
  assert.equal(await a.textContent('#enter span'),'Explorar a solas')
  for (const relay of lab.relays.values()) relay.store.delete(ownProfile.id)
  await a.waitForFunction(()=>localStorage.getItem(crypta.multiplayer.topic+':visit')===null)
  await a.click('#other-nostr')
  await a.click('#byPhone')
  const cancelled = await scan(a)
  await a.click('#back')
  await checkCleared(a)
  await a.click('#join')
  await a.click('#other-nostr')
  await a.click('#byPhone')
  assert.notEqual(await phone(a,lab.url),cancelled.host)
  await a.waitForFunction(()=>!document.querySelector('#visit').open)
  await reopen(a)
  console.log('Extensión y QR NIP-46 · cancelación, nuevo QR, firma, recarga y cierre de sesión OK')
  const b = await open(generateSecretKey())
  await enter(b)
  await a.waitForFunction(()=>[...crypta.multiplayer.mesh.peers.values()].some(p=>p.channel?.readyState==='open' && p.pose))
  await b.evaluate(()=>crypta.go(4))
  await a.waitForFunction(()=>[...crypta.multiplayer.mesh.peers.values()][0]?.pose.x < 4)
  await b.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
  await b.waitForFunction(()=>[...crypta.multiplayer.avatars.values()].some(m=>m.root.visible))
  assert.equal(await b.evaluate(()=>crypta.renderer.getContext().getError()),0)
  console.log('Presencia, movimiento, avatar, reanudación OK')
  await a.evaluate(()=>crypta.go(4))
  await b.bringToFront()
  if (!await b.evaluate(()=>crypta.state.active)) await b.tap('#enter')
  await b.waitForFunction(()=>[...crypta.multiplayer.mesh.peers.values()].some(p=>p.pose&&crypta.camera.position.distanceTo(p.pose)<1))
  await b.keyboard.down('x')
  await a.waitForFunction(()=>[...crypta.multiplayer.avatars.values()].some(m=>m.root.crouch>.99))
  assert(await a.evaluate(()=>{
    const p=[...crypta.multiplayer.mesh.peers.values()][0]
    return Math.abs(crypta.multiplayer.avatars.get(p.id).root.position.z-p.pose.floor)<.06
  }))
  await b.keyboard.up('x')
  await a.waitForFunction(()=>[...crypta.multiplayer.avatars.values()].every(m=>m.root.crouch===0))
  await b.evaluate(()=>{
    const mode=document.querySelector('#voice')
    mode.value='push'
    return mode.onchange()
  })
  await b.keyboard.down('v')
  await b.waitForFunction(()=>[...crypta.multiplayer.mesh.peers.values()].some(p=>p.sender?.track?.enabled))
  await a.waitForFunction(()=>crypta.multiplayer.voice.sources.size===1)
  await b.keyboard.up('v')
  await b.waitForFunction(()=>!crypta.multiplayer.voice.track.enabled &&
    [...crypta.multiplayer.mesh.peers.values()].every(p=>p.sender.track===crypta.multiplayer.voice.track))
  await b.keyboard.down('v')
  await b.evaluate(()=>window.dispatchEvent(new Event('blur')))
  assert(!await b.evaluate(()=>crypta.multiplayer.voice.track.enabled))
  assert(await b.evaluate(()=>crypta.state.active&&document.querySelector('#menu').hidden))
  await b.keyboard.up('v')
  await b.evaluate(()=>crypta.state.microphone.setMode('off'))
  await b.waitForFunction(()=>[...crypta.multiplayer.mesh.peers.values()].every(p=>!p.sender.track))
  await b.keyboard.press('t')
  await b.waitForSelector('#chat-editor button[type=submit]:enabled')
  assert.match(await b.textContent('#chat-range'),/1 persona cerca/)
  await b.keyboard.type('wasd')
  await b.keyboard.press('Enter')
  await a.waitForFunction(()=>document.querySelector('.visitor b')?.textContent==='wasd')
  assert(await a.evaluate(()=>[...crypta.multiplayer.mesh.peers.values()].every(p=>p.until*1000>Date.now())))
  await a.evaluate(async()=>{
    const media=navigator.mediaDevices
    const original=media.getUserMedia
    media.getUserMedia=async()=>{throw new DOMException('Permiso denegado','NotAllowedError')}
    const mode=document.querySelector('#voice')
    mode.value='open'
    await mode.onchange()
    media.getUserMedia=original
    if (mode.value!=='off' || !crypta.multiplayer.voice.sources.size) throw Error('permiso')
  })
  assert.equal(lab.relays.get('first').store.size,0)
  console.log('Audio espacial, pulsar para hablar, pérdida de foco y burbuja efímera OK')
  const {inventoryTest}=await import('./mp-objects.mjs')
  const {candle,water,cup}=await inventoryTest(a,b)
  const total=lab.relays.get('first').store.size
  const chairId = 'chair/3544,10979,3824'
  // Make the dining seat available for the handoff without publishing a setup event.
  for(const p of [a,b])await p.evaluate(id=>{
    const {plan,layout,multiplayer}=crypta
    plan.apply(new Map([['pool',plan.items.get('pool').origin]]),layout.active)
    const seat=multiplayer.shared.adapters.get(id)
    seat.write({...seat.read(),mode:'home',concealed:false})
  },chairId)
  async function pickup(p) {
    await p.evaluate(()=>{
      crypta.walker.place(['Prueba',null,[3.544,12.14,4.96],[3.544,11.17,4.067]])
      crypta.bottles.use()
    })
    await p.waitForFunction(()=>crypta.bottles.held?.chair)
  }
  await pickup(b)
  await a.waitForFunction(id=>crypta.multiplayer.objects.get(id).mode==='remote',chairId)
  assert.equal(lab.relays.get('first').store.size,total)
  await b.evaluate(()=>{
    crypta.go(46)
    crypta.walker.pitch=-.65
    crypta.walker.aim()
  })
  await b.waitForTimeout(1300)
  await b.evaluate(()=>crypta.bottles.release('drop'))
  await b.waitForFunction(id=>crypta.multiplayer.shared.log.head(id)&&!crypta.multiplayer.flights.has(id),chairId,{timeout:25000}).catch(async error=>{
    console.log(await b.evaluate(id=>{
      const l=crypta.multiplayer, o=l.objects.get(id)
      return [o.mode,o.quiet,o.group.position,o.velocity,l.shared.leases.get(id),l.loaded,crypta.state.active,document.hidden]
    },chairId),errors.slice(0,2))
    throw error
  })
  await a.waitForFunction(id=>crypta.multiplayer.shared.log.head(id)&&!crypta.multiplayer.flights.has(id),chairId)
  await b.waitForFunction(()=>!crypta.multiplayer.pending)
  const chairPosition = (p)=>p.evaluate(id=>crypta.multiplayer.objects.get(id).group.position.toArray(),chairId)
  const expected = await chairPosition(b)
  assert(expected[1]>18)
  assert.deepEqual(await chairPosition(a),expected)
  const moves = [...lab.relays.get('first').store.values()].filter(e=>JSON.parse(e.content).object===chairId)
  assert.equal(moves.length,2)
  assert.equal(moves.filter(e=>JSON.parse(e.content).value.flight).length,1)
  console.log('Silla compartida en jardín',expected)
  // Use actual breakable candle colliders above the lawn. A ground impact
  // or the other browser's signed result alone must not satisfy this test.
  const pair=await a.evaluate(()=>crypta.bottles.items.filter(o=>o.candle && o.mode==='home')
    .slice(0,2).map(o=>crypta.multiplayer.ids.get(o)))
  assert.equal(pair.length,2)
  const at=Date.now()+600
  await Promise.all([a,b].map((page,i)=>page.evaluate(async({pair,i,at})=>{
    const l=crypta.multiplayer
    const bodies=pair.map(id=>l.objects.get(id))
    window.airHits=[]
    for(const body of bodies){
      const hit=body.onHit
      body.onHit=(speed,surface,other)=>{
        if(bodies.includes(other))window.airHits.push([speed,body.group.position.z])
        hit(speed,surface,other)
      }
    }
    const body=bodies[i],side=i?1:-1
    if(!l.shared.begin(pair[i]))throw Error('vela ocupada')
    body.mode='held'
    body.group.position.set(4.24+side,25,3.55)
    body.group.quaternion.identity()
    await new Promise(r=>setTimeout(r,Math.max(0,at-Date.now())))
    body.mode='free'
    body.velocity.set(-side*6.5,0,0)
    body.spin.setScalar(0)
    if(!crypta.bottles.released(body,true))throw Error('lanzamiento de vela')
  },{pair,i,at})))
  for(const page of [a,b])await page.waitForFunction(ids=>ids.every(id=>
    crypta.multiplayer.objects.get(id).mode==='broken' && !crypta.multiplayer.flights.has(id)) &&
    !crypta.multiplayer.pending,pair)
  const impacts=await Promise.all([a,b].map(page=>page.evaluate(ids=>({
    hits:window.airHits,heads:ids.map(id=>crypta.multiplayer.shared.log.head(id)),
    positions:ids.map(id=>crypta.multiplayer.objects.get(id).group.position.toArray())
  }),pair)))
  assert.deepEqual(impacts[0],impacts[1])
  assert.equal(impacts[0].hits.length,2)
  assert(impacts[0].hits.every(([speed,z])=>speed>6 && z>3))
  console.log('Dos velas lanzadas en el jardín · ambas escenas calcularon la rotura en el aire',impacts[0].hits)
  const lights=await b.evaluate(()=>{
    const {home,play,monument}=crypta.multiplayer.game
    home.neon.value=1-home.neon.value
    play.onLight()
    play.onFire()
    return [home.neon.value,monument.toggle()]
  })
  await a.waitForFunction(([light,on])=>{
    const {game,shared}=crypta.multiplayer
    return game.home.neon.value===light && game.monument.active===on && shared.log.head('garden/fire')
  },lights)
  await b.waitForFunction(()=>!crypta.multiplayer.pending)
  console.log('Neón, brasero y Obelisco OK')
  for (const p of [a,b]) await p.evaluate(()=>{
    const {plan,layout}=crypta
    layout.apply(true)
    plan.apply(new Map([['stage',plan.items.get('stage').origin]]),true)
  })
  await a.evaluate(()=>{
    window.realClock=Date.now
    Date.now=()=>window.realClock()+4000
    crypta.multiplayer.peerConnected()
  })
  await b.evaluate(()=>{
    const {position}=crypta.play.sky.plate
    const {x,y,z}=position
    crypta.walker.place(['Selector',null,[x-1.35,y,2.92],[x,y,z]])
    crypta.multiplayer.game.wake()
  })
  await b.waitForFunction(()=>crypta.play.target()===crypta.play.sky)
  await b.waitForTimeout(350)
  await b.screenshot({path:'work/multiplayer/selector.png'})
  const night=await b.evaluate(()=>{
    crypta.play.use()
    crypta.multiplayer.game.sound.toggleStage()
    return crypta.multiplayer.environment.sky.night
  })
  await a.waitForFunction(n=>crypta.multiplayer.game.home.night.value===Number(n) &&
    crypta.multiplayer.game.sound.playing,night)
  await a.keyboard.press('n')
  assert.equal(await a.evaluate(()=>!!crypta.multiplayer.game.home.night.value),night)
  await b.waitForTimeout(1100)
  const positions=await Promise.all([a,b].map(p=>p.evaluate(()=>crypta.multiplayer.game.sound.score.position)))
  assert(positions.every(n=>n>.5) && Math.abs(positions[0]-positions[1])<.45,positions.join(','))
  await a.evaluate(()=>crypta.multiplayer.game.sound.setMusic(0))
  assert(await b.evaluate(()=>crypta.multiplayer.game.sound.playing))
  await a.evaluate(()=>crypta.multiplayer.game.sound.setMusic(.6))
  await a.waitForFunction(()=>crypta.multiplayer.game.sound.playing)
  await b.evaluate(()=>crypta.multiplayer.game.sound.toggleStage())
  await a.waitForFunction(()=>!crypta.multiplayer.game.sound.playing)
  await a.evaluate(()=>{Date.now=window.realClock;crypta.multiplayer.peerConnected()})
  // Both visitors need to leave the simulated four-second clock skew.
  // Otherwise a periodic probe during the video can make the spectator
  // treat the next live shot as already four seconds old.
  await b.evaluate(()=>crypta.multiplayer.peerConnected())
  for(const page of [a,b])await page.waitForFunction(()=>{
    const {mesh,environment}=crypta.multiplayer
    const [other]=mesh.peers.keys()
    return other && Math.abs(environment.peerTime(other)-Date.now())<500
  })
  await b.evaluate(()=>crypta.pc.toggle())
  for (const p of [a,b]) await p.waitForFunction(()=>crypta.pc.video.currentTime>.4)
  await b.evaluate(()=>crypta.pc.toggle())
  await a.waitForFunction(()=>crypta.pc.video.paused)
  const video=await Promise.all([a,b].map(p=>p.evaluate(()=>crypta.pc.video.currentTime)))
  assert(Math.abs(video[0]-video[1])<.8,video.join(','))
  console.log('Relojes desfasados cuatro segundos y video de laptop OK',video)
  await b.waitForFunction(()=>!crypta.multiplayer.pending)
  console.log('Cielo, escena, volumen independiente y pausa compartida OK',positions)
  lab.online(false)
  await b.waitForFunction(()=>!crypta.multiplayer.mesh.sockets.size)
  await b.evaluate(()=>{
    const d=crypta.multiplayer.objects.get('door/kitchen')
    d.open=false
    crypta.doors.onIntent(d)
  })
  await a.waitForFunction(()=>!crypta.multiplayer.objects.get('door/kitchen').open,null,{polling:100}).catch(async err=>{
    for (const page of [a,b]) console.log(await page.evaluate(()=>{
      const l=crypta.multiplayer
      return [l.shared.log.head('door/kitchen'),l.pending,l.loaded,document.hidden,l.lastDisconnect,
        [...l.mesh.peers.values()].map(p=>[p.channel?.readyState,p.pc?.connectionState])]
    }))
    throw err
  })
  await b.bringToFront()
  const shot=await a.evaluate(()=>{
    const {mesh,shared}=crypta.multiplayer
    window.poolFrames=0
    const broadcast=mesh.broadcast
    mesh.broadcast=(m,...args)=>{
      if (m.type==='move' && m.id==='pool') window.poolFrames++
      return broadcast(m,...args)
    }
    // Model minimization precisely: animation stops but network timers keep running.
    const raf=window.requestAnimationFrame
    const paused=[]
    window.requestAnimationFrame=callback=>paused.push(callback)
    window.resumeGame=()=>{
      window.requestAnimationFrame=raf
      for(const callback of paused)requestAnimationFrame(callback)
      return [crypta.table.moving,paused.length>0,window.poolFrames]
    }
    crypta.table.shoot({x:2.77,y:5.76})
    return shared.log.head('pool')
  })
  assert(shot)
  await b.waitForFunction(id=>crypta.table.moving && crypta.multiplayer.shared.log.head('pool')===id,shot)
  let balls
  try {
    assert.equal(await b.evaluate(()=>crypta.table.shoot({x:3,y:6})),false)
    await b.waitForFunction(()=>!crypta.table.moving)
    balls=await b.evaluate(()=>crypta.table.balls)
    assert.notEqual(balls[0].x,4.152)
    assert.equal(await b.evaluate(()=>crypta.multiplayer.shared.leases.has('pool')),false)
  } finally {
    assert.deepEqual(await a.evaluate(()=>window.resumeGame()),[true,true,0])
  }
  await a.waitForFunction(()=>!crypta.table.moving)
  assert.deepEqual(await a.evaluate(()=>crypta.table.balls),balls)
  console.log('El espectador terminó con la animación del tirador suspendida. Siete bolas idénticas al volver')
  await a.evaluate(()=>crypta.multiplayer.logout())
  await b.waitForFunction(()=>crypta.multiplayer.mesh.peers.size === 0)
  lab.online(true)
  await b.waitForFunction(()=>!crypta.multiplayer.pending)
  await a.close()
  await b.close()
  const c = await open(generateSecretKey())
  await enter(c)
  await c.waitForFunction(id=>crypta.multiplayer.shared.log.head(id),chairId)
  await c.waitForFunction(()=>crypta.multiplayer.shared.log.head('pool'))
  assert.deepEqual(await c.evaluate(()=>crypta.table.balls),balls)
  assert.equal([...lab.relays.get('first').store.values()].filter(e=>JSON.parse(e.content).object==='pool').length,1)
  console.log('Un solo impulso firmado, recuperación de cada bola desde un perfil nuevo OK')
  assert.deepEqual(await chairPosition(c),expected)
  await c.waitForFunction(()=>crypta.cafe.state==='rest' && !crypta.multiplayer.incomplete)
  assert.deepEqual(await c.evaluate(()=>crypta.cafe.body.read()),cup)
  await c.waitForFunction(v=>Math.abs(crypta.multiplayer.game.home.taps[crypta.cafe.body.read().station].tank.liquid.volume-v)<1e-10,water)
  assert.equal(await c.evaluate(()=>crypta.multiplayer.objects.get('door/kitchen').open),false)
  console.log('Corte, reintento, cierre completo y perfil limpio OK')
  assert.equal(await c.evaluate(()=>!!crypta.multiplayer.game.home.night.value),night)
  await c.evaluate(id=>{
    const l=crypta.multiplayer,body=l.objects.get(id)
    if (body.mode!=='broken' || crypta.bottles.repair(body)) throw Error('vela')
    l.owner=l.identity.account
    if (!crypta.bottles.repair(body)) throw Error('animal')
  },candle)
  await c.waitForFunction(id=>crypta.multiplayer.objects.get(id).mode==='home'&&!crypta.multiplayer.pending,candle)
  console.log('Reposición reservada a animales OK')
  await c.evaluate(async()=>{
    const l=crypta.multiplayer
    l.owner=l.identity.account
    if (!await l.admin.act('party',null,false) || crypta.layout.active) throw Error('montaje')
  })
  await c.waitForFunction(()=>!crypta.multiplayer.pending)
  lab.online(false)
  await c.waitForFunction(()=>!crypta.multiplayer.mesh.sockets.size)
  await c.evaluate(async id=>{
    const l=crypta.multiplayer
    l.shared.log.commit('door/kitchen',true)
    l.shared.begin(id)
    if (!l.pending || !await l.admin.act('reset')) throw Error('restaurar')
    if (!crypta.layout.active || l.shared.leases.size || l.shared.log.head(id)) throw Error('reserva')
    if (!l.objects.get(id).concealed || crypta.plan.items.get('pool').pose[1]!==10.43) throw Error('distribución')
  },chairId)
  lab.online(true)
  await c.waitForFunction(()=>!crypta.multiplayer.pending)
  assert.equal(await c.evaluate(id=>crypta.multiplayer.shared.log.head(id),chairId),null)
  console.log('Restauración firmada con reserva y cambio pendientes OK')
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
  await lab.close()
}
