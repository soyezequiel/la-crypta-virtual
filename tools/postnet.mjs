import {monitorSamples} from './sample-monitor.mjs'
// Local integration test. Intercept discovery, invoices and relays, never broadcast or pay.
import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'
import {finalizeEvent,generateSecretKey,getPublicKey,verifyEvent} from 'nostr-tools/pure'
import {contacts} from '../src/contacts.js'
import {zapProfileRelay} from '../src/local-relays.js'
import {bech32} from '@scure/base'
import {signedInvoice} from './payments/bolt.mjs'
import {createHash} from 'node:crypto'
const keys=[generateSecretKey(),generateSecretKey()]
const wallet=generateSecretKey()
const now=Math.floor(Date.now()/1000)
const sign=(kind,tags,key=wallet,content='')=>finalizeEvent({kind,tags,content,created_at:now},key)
let serial=0
function invoice(description){
 const field=(type,s)=>[type,1,20,...bech32.toWords(createHash('sha256').update(s).digest())]
 const time=Array.from({length:7},(_,i)=>Math.floor(now/32**(6-i))%32)
 return signedInvoice('lnbc210n',[...time,...field(1,Buffer.alloc(32,++serial)),...field(23,description)])
}
const b=await launchTestBrowser()
try{
 const mobile=process.argv.includes('--mobile')
 const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1120,height:720},isMobile:mobile,hasTouch:mobile,permissions:['clipboard-read','clipboard-write']})
 p.setDefaultTimeout(12000)
 const events=[],errors=[],listeners=[],profileListeners=[],profileRelayRequests=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.exposeFunction('signTest',e=>finalizeEvent(e,keys[0]))
 await monitorSamples(p,'effects')
 await p.addInitScript(()=>{
  if(matchMedia('(pointer:coarse)').matches)return
  window.nostr={signEvent:window.signTest}
  window.webln={enable:async()=>{window.enabled=true},sendPayment:async pr=>{
   window.sent=pr
   if(!window.proof)throw Error('cancel')
   return {preimage:window.proof}
  }}
  const image=CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage=function(...args){
   if(this.canvas.width===660&&args[0].src==='https://local.test/avatar')window.avatar=true
   return image.apply(this,args)
  }
  const orig=CanvasRenderingContext2D.prototype.fillText
  window.written=[]
  CanvasRenderingContext2D.prototype.fillText=function(...args){
   if(this.canvas.width===660){
    written.push(String(args[0]))
    if(args[0]==='S'&&args[1]===124)window.profileInitial=true
   }
   orig.apply(this,args)
  }
 })
 await p.route('https://**/*',async route=>{
  const url=new URL(route.request().url())
  if(url.hostname==='image.nostr.build'||url.pathname==='/avatar')return route.fulfill({contentType:'image/svg+xml',
   headers:{'access-control-allow-origin':'*'},body:'<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"><circle cx="25" cy="25" r="25"/></svg>'})
  if(url.pathname==='/avatar-missing')return route.fulfill({
   status:404,headers:{'access-control-allow-origin':'*'}
  })
  const json={allowsNostr:true,nostrPubkey:getPublicKey(wallet),
   callback:'https://lawallet.io/.well-known/lnurlp/naranja',minSendable:1000,maxSendable:1e8,tag:'payRequest'}
  if(url.searchParams.has('nostr')){
   const desc=url.searchParams.get('nostr'),req=JSON.parse(desc)
   assert(verifyEvent(req))
   const pr=invoice(desc)
   const tags=[req.tags.find(t=>t[0]==='p'),['description',desc],['bolt11',pr]]
   events.push(sign(9735,tags))
   return route.fulfill({json:{pr}})
  }
  return route.fulfill({json})
 })
 const sender=getPublicKey(keys[0])
 await p.routeWebSocket('wss://**/*',ws=>ws.onMessage(msg=>{
  const [type,id,filter]=JSON.parse(msg)
  const emit=e=>ws.send(JSON.stringify(['EVENT',id,e]))
  if(new URL(ws.url()).origin===zapProfileRelay&&type==='REQ'){
   profileRelayRequests.push(filter)
   if(id==='profiles'){
    profileListeners.push(emit)
    emit(sign(0,[],keys[0],JSON.stringify({display_name:'Perfil local',picture:'https://local.test/avatar'})))
   }
   return
  }
  if(id==='tips')listeners.push(emit)
 }))
 await p.goto(process.env.URL||'http://127.0.0.1:5189/')
 await p.waitForSelector('#enter',{timeout:40000})
 await p.evaluate(()=>crypta.go(82))
 if(mobile){
  await p.tap('#enter')
  await p.tap('#use')
  await p.screenshot({path:'review/contactos.jpg'})
  await p.locator('.contact').last().tap()
  await p.locator('.presets button').first().tap()
  await p.tap('.pay')
  await p.waitForSelector('.qr img')
  assert.equal(await p.locator('.direct').count(),0)
  assert(JSON.parse(events[0].tags[1][1]).tags.some(t=>t[0]==='anon'))
  assert(listeners.length)
  for(const emit of listeners)emit(events[0])
  await p.waitForFunction(()=>crypta.cafe.state==='brew')
  await p.waitForTimeout(600)
  await p.screenshot({path:'review/pago-movil.jpg'})
  await p.waitForFunction(()=>crypta.cafe.state==='rest')
  await p.tap('[data-action=grab]')
  await p.waitForFunction(()=>crypta.cafe.state==='held')
  await p.waitForTimeout(250)
  await p.screenshot({path:'review/cafe-movil.jpg'})
  await p.tap('[data-action=sip]')
  await p.waitForFunction(()=>crypta.cafe.sips===2)
  await p.tap('[data-action=put]')
  await p.waitForFunction(()=>crypta.cafe.state==='rest')
  assert.deepEqual(errors,[])
  console.log('OK mobile QR, anonymous receipt, pickup, sip and placement')
 }else{
 await p.mouse.click(560,360)
 for(const [i,person] of contacts.entries()){
  await p.locator('.contact').nth(i).click()
  await p.locator('.copy').click()
  assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),person.address)
  await p.locator('.presets button').first().click()
  await p.click('.alternate')
  await p.waitForSelector('.qr img')
  await p.click('button.copy >> nth=0')
  assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),events.at(-1).tags[2][1])
  await p.click('.back');await p.click('.back')
 }
 assert(listeners.length>0)
 const broadcast=evt=>listeners.forEach(send=>send(evt))
 const req=JSON.parse(events[0].tags[1][1])
 assert.equal(req.pubkey,sender)
 const other=JSON.stringify(sign(9734,req.tags.filter(t=>t[0]!=='client'),keys[0]))
 // A correct payment for another Nostr client, a forged wallet, a changed bill.
 broadcast(sign(9735,[events[0].tags[0],['description',other],['bolt11',invoice(other)]]))
 broadcast(sign(9735,events[0].tags,keys[1]))
 broadcast(sign(9735,[...events[0].tags.slice(0,2),['bolt11',invoice('wrong')]]))
 await p.waitForTimeout(250)
 assert(!await p.evaluate(()=>written.includes('Perfil local')))
 assert.equal(await p.evaluate(()=>crypta.cafe.state),'empty')
 await p.locator('.contact').first().click()
 await p.locator('.presets button').first().click()
 await p.screenshot({path:'review/alby.jpg'})
 await p.click('.direct')
 await p.waitForFunction(()=>window.sent&&document.querySelector('#postnet output').textContent.includes('cancelado'))
 assert.equal(await p.evaluate(()=>sent),events[2].tags[2][1])
 assert.equal(await p.evaluate(()=>crypta.cafe.state),'empty')
 await p.evaluate(()=>window.proof='aa'.repeat(32))
 await p.click('.pay')
 await p.waitForFunction(()=>document.querySelector('#postnet output').textContent.includes('Esperando'))
 assert.equal(await p.evaluate(()=>crypta.cafe.state),'empty')
 await p.click('.back')
 await p.evaluate(proof=>window.proof=proof,Buffer.alloc(32,serial+1).toString('hex'))
 await p.click('.direct')
 await p.waitForFunction(()=>crypta.cafe.state==='brew')
 assert(await p.evaluate(()=>enabled&&samplesPlayed.includes('paid')&&samplesPlayed.includes('brew')))
 assert.equal(await p.evaluate(()=>sent),events[3].tags[2][1])
 broadcast(events[3]);broadcast(events[3]);broadcast(events[1])
 await p.waitForFunction(()=>window.avatar&&written.filter(t=>t==='21').length>=2)
 assert(profileRelayRequests.length>0)
 for(const filter of profileRelayRequests)assert.deepEqual(filter,{kinds:[0],authors:[sender]})
 assert(!await p.evaluate(()=>written.includes('42')))
 assert(profileListeners.length>0)
 const missingPhoto=p.waitForResponse(r=>r.url()==='https://local.test/avatar-missing'&&r.status()===404)
 const update=finalizeEvent({kind:0,tags:[],created_at:now+1,content:JSON.stringify({
  display_name:'Sin foto',picture:'https://local.test/avatar-missing'
 })},keys[0])
 for(const emit of profileListeners)emit(update)
 await missingPhoto
 await p.waitForFunction(()=>window.profileInitial&&written.includes('Sin foto'))
 await p.waitForTimeout(1950)
 await p.screenshot({path:'review/espresso.jpg'})
 await p.waitForFunction(()=>crypta.cafe.state==='rest')
 await p.waitForTimeout(600)
 await p.screenshot({path:'review/listo.jpg'})
 await p.keyboard.press('e')
 await p.waitForFunction(()=>crypta.cafe.state==='held')
 await p.screenshot({path:'review/taza.jpg'})
 await p.evaluate(()=>{
  // Aim at the pool table in its current room, including builder layouts.
  const {camera,plan}=crypta
  const [x,y,yaw,z]=plan.items.get('pool').pose
  camera.position.set(x+1.35*Math.sin(yaw),y-1.35*Math.cos(yaw),z+1.56)
  camera.lookAt(x,y,z+.48)
  window.dispatchEvent(new Event('resize'))
 })
 await p.waitForTimeout(220)
 await p.keyboard.press('g')
 await p.waitForFunction(()=>crypta.cafe.state==='rest')
 await p.waitForTimeout(150)
 await p.screenshot({path:'review/apoyada.jpg'})
 await p.keyboard.press('e')
 await p.waitForFunction(()=>crypta.cafe.state==='held')
 await p.evaluate(()=>crypta.go(84))
 await p.keyboard.press('f')
 await p.waitForTimeout(450)
 await p.screenshot({path:'review/sorbo.jpg'})
 await p.waitForFunction(()=>crypta.cafe.sips===2)
 await p.keyboard.press('g')
 await p.waitForFunction(()=>crypta.cafe.state==='rest')
 await p.evaluate(()=>crypta.go(66))
 await p.waitForTimeout(600)
 await p.screenshot({path:'review/mesa.jpg'})
 await p.mouse.click(633,380)
 await p.waitForFunction(()=>crypta.cafe.state==='held')
 for(const remaining of [1,0]){
  await p.click('#coffee [data-action=sip]')
  await p.waitForFunction(n=>crypta.cafe.sips===n,remaining)
 }
 await p.click('#coffee [data-action=put]')
 await p.waitForFunction(()=>crypta.cafe.state==='brew')
 await p.evaluate(()=>crypta.go(83))
 await p.keyboard.press('e')
 await p.waitForSelector('dialog img.board')
 await p.screenshot({path:'review/rankings.jpg'})
 await p.keyboard.press('Escape')
 // The physical display never opens the browser dialog. Only use our
 // intercepted LNURL endpoint and locally signed test receipts above.
 await p.evaluate(()=>{for(const row of [0,0,0,1])crypta.pay.select(row)})
 await p.waitForFunction(()=>crypta.pay.xrStep==='qr')
 assert(!await p.evaluate(()=>crypta.pay.active))
 const receipt=events.at(-1)
 assert(JSON.parse(receipt.tags[1][1]).tags.some(t=>t[0]==='anon'))
 broadcast(receipt)
 await p.waitForFunction(()=>crypta.pay.xrStep==='paid')
 console.log('Pantalla del postnet, QR y recibo simulado OK')
 assert.deepEqual(errors,[])
 console.log('OK · Alby mock, receipt, duplicate, wrong preimage, cancel, two rankings, serving, pickup, three sips, put down, queue')
 }
}finally{await b.close()}
