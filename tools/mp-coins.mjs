import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import {bech32} from '@scure/base'
import {signedInvoice} from './payments/bolt.mjs'
import {generateSecretKey,getPublicKey,finalizeEvent,verifyEvent} from 'nostr-tools/pure'
import {PNG} from 'pngjs'
import jsQR from 'jsqr'
import {startLab} from './mp-lab.mjs'
import {launchTestBrowser} from './test-browser.mjs'

const server=await startLab(0,process.env.COIN_SITE)
const browser=await launchTestBrowser(['--allow-loopback-in-peer-connection','--disable-features=WebRtcHideLocalIpsWithMdns',
  '--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
const errors=[],bills=[],wallet=generateSecretKey()
const now=()=>Math.floor(Date.now()/1000)
const keys=[generateSecretKey(),generateSecretKey(),generateSecretKey()]
const names=['Luna','Gorila','Sol']
const sign=(key,kind,tags,content='')=>finalizeEvent({kind,tags,content,created_at:now()},key)
const shots=process.argv.includes('--shots')
if(shots)mkdirSync('work/coins',{recursive:true})
const snap=async(page,name)=>{
  if(shots)await page.screenshot({path:'work/coins/'+name+'.jpg',quality:94})
}
for(const [i,key] of keys.entries()){
  const event=sign(key,0,[],JSON.stringify({display_name:names[i],lud16:names[i].toLowerCase()+'@zap.test'}))
  server.relays.get('second').store.set(event.id,event)
}
function lightning(url){
  const request=new URL(url)
  if(!request.searchParams.has('nostr'))return {tag:'payRequest',allowsNostr:true,nostrPubkey:getPublicKey(wallet),
    callback:'https://zap.test/pay',minSendable:1000,maxSendable:100000000}
  const description=request.searchParams.get('nostr'),zap=JSON.parse(description)
  assert(verifyEvent(zap))
  const sats=Number(request.searchParams.get('amount'))/1000
  const preimage=Buffer.alloc(32,bills.length+1)
  const field=(kind,data)=>[kind,1,20,...bech32.toWords(createHash('sha256').update(data).digest())]
  const stamp=Array.from({length:7},(_,i)=>Math.floor(now()/32**(6-i))%32)
  const pr=signedInvoice('lnbc'+sats*10+'n',[...stamp,...field(1,preimage),...field(23,description)])
  const tags=[zap.tags.find(t=>t[0]==='p'),['description',description],['bolt11',pr]]
  bills.push({pr,preimage:preimage.toString('hex'),tags,zap})
  return {pr}
}
function emit(event){
  const relay=server.relays.get('second')
  relay.store.set(event.id,event)
  for(const client of server.sockets.clients){
    if(client.relay!==relay)continue
    for(const [id,filters] of client.filters){
      if(filters.some(f=>f.kinds?.includes(9735)))client.sendJSON('EVENT',id,event)
    }
  }
}
async function join(i){
  const mobile=i===1
  const page=await browser.newPage(mobile?{isMobile:true,hasTouch:true,viewport:{width:390,height:844}}:
    {viewport:{width:1120,height:790}})
  page.setDefaultTimeout(14000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',msg=>{if(/Shader Error|GL_INVALID|WebGLProgram/.test(msg.text()))errors.push(msg.text())})
  await page.exposeFunction('fixtureSign',event=>finalizeEvent(event,keys[i]))
  await page.exposeFunction('fixturePay',lightning)
  await page.addInitScript(([key,mobile])=>{
    for(const platform of ['mobile','desktop'])localStorage.setItem('crypta.graphics.'+platform,'performance')
    window.nostr={getPublicKey:()=>key,signEvent:e=>window.fixtureSign(e)}
    if(!mobile)window.alby={webln:{enable:async()=>{},sendPayment:async pr=>{
      window.paid=pr
      return {preimage:window.proof||'fe'.repeat(32)}
    }}}
    const fetch=window.fetch
    window.fetch=async(url,...args)=>String(url).startsWith('https://zap.test/')?
      Response.json(await window.fixturePay(String(url))):fetch(url,...args)
  },[getPublicKey(keys[i]),mobile])
  await page.goto(server.url+'?multijugador=coins')
  await page.waitForSelector('#join',{timeout:90000})
  await page.click('#join')
  await page.waitForFunction(()=>crypta.multiplayer.loaded&&crypta.state.active)
  await page.evaluate(i=>{
    window.lab=crypta.multiplayer
    const pos=[[4.65,25.3,2.92],[6.4,25.3,2.92],[5.12,22.72,2.92]][i]
    const dest=[[6.4,25.3,2.92],[4.65,25.3,2.92],[5.12,25.3,2.68]][i]
    lab.game.walker.place(['test',0,pos,dest])
    lab.flushPose()
    lab.game.wake()
    window.flightCount=0
    const add=lab.game.scene.add
    lab.game.scene.add=function(...items){
      if(items.length===1&&items[0].name==='Moneda de zap')window.flightCount++
      return add.apply(this,items)
    }
  },i)
  console.log('Conectado',names[i])
  return page
}
const phase=(page,state)=>page.waitForSelector('#zap-coin[data-phase='+state+']')
try{
  const a=await join(0),b=await join(1),c=await join(2)
  const pages=[a,b,c]
  for(const p of pages)await p.waitForFunction(()=>lab.mesh.peers.size===2&&[...lab.mesh.peers.values()].every(peer=>peer.pose?.y>20&&peer.channel?.readyState==='open'))
  await a.keyboard.press('4')
  await phase(a,'edit')
  await a.mouse.wheel(0,-90)
  await a.waitForFunction(()=>document.querySelector('#zap-coin input').value==='100')
  await c.waitForFunction(()=>!!lab.game.scene.getObjectByName('Moneda en mano'))
  await a.waitForTimeout(370)
  await snap(a,'choose')
  await a.exposeFunction('otherAccount',e=>finalizeEvent(e,keys[2]))
  await a.evaluate(()=>window.nostr.signEvent=window.otherAccount)
  await a.click('#zap-coin .webln')
  await a.waitForFunction(()=>document.querySelector('#zap-coin output').textContent.includes('cuenta cambió'))
  assert.equal(bills.length,0)
  await a.evaluate(()=>window.nostr.signEvent=window.fixtureSign)
  await a.click('#zap-coin .webln')
  await phase(a,'waiting')
  assert.equal(bills[0].tags[0][1],getPublicKey(keys[1]))
  assert.equal(bills[0].zap.pubkey,getPublicKey(keys[0]))
  assert.equal(await a.evaluate(()=>window.paid),bills[0].pr)
  await a.evaluate(()=>document.querySelector('#zap-coin .throw').click())
  assert.equal(await a.evaluate(()=>window.flightCount),0)
  await a.evaluate(proof=>window.proof=proof,bills[0].preimage)
  await a.click('#zap-coin .webln')
  await phase(a,'paid')
  assert.equal(bills.length,1)
  await a.waitForTimeout(580)
  await snap(a,'ready')
  emit(sign(wallet,9735,bills[0].tags))
  await a.click('#zap-coin .throw')
  for(const p of pages){
    await p.waitForFunction(()=>window.flightCount===1)
    console.log('Lanzamiento visible',await p.evaluate(()=>lab.profile.name))
  }
  await c.waitForTimeout(310)
  await snap(c,'throw')
  await b.waitForTimeout(1500)
  await b.tap('#coin-action')
  await phase(b,'edit')
  await b.waitForTimeout(400)
  await snap(b,'mobile')
  await b.tap('#zap-coin .scan')
  await phase(b,'waiting')
  await snap(b,'qr')
  const image=PNG.sync.read(await b.locator('#zap-coin .invoice img').screenshot())
  assert.equal(jsQR(new Uint8ClampedArray(image.data),image.width,image.height)?.data.toLowerCase(),bills[1].pr)
  emit(sign(keys[2],9735,bills[1].tags))
  emit(sign(wallet,9735,[bills[1].tags[0],bills[1].tags[1],bills[0].tags[2]]))
  await b.waitForTimeout(280)
  assert(await b.isHidden('#zap-coin .throw'))
  assert.equal(await b.evaluate(()=>window.flightCount),1)
  await b.tap('#zap-coin .stow')
  await b.waitForFunction(()=>crypta.state.active)
  emit(sign(wallet,9735,bills[1].tags))
  await b.waitForFunction(()=>document.querySelector('#coin-action').textContent.includes('Lanzar'))
  await b.tap('#coin-action')
  await phase(b,'paid')
  await b.tap('#zap-coin .throw')
  for(const p of pages)await p.waitForFunction(()=>window.flightCount===2)
  await a.waitForTimeout(1500)
  await a.keyboard.press('4')
  await phase(a,'edit')
  await a.fill('#zap-coin input','73')
  await a.click('#zap-coin .scan')
  await phase(a,'waiting')
  emit(sign(wallet,9735,bills[0].tags))
  await b.evaluate(()=>lab.logout())
  await a.waitForFunction(()=>lab.mesh.peers.size===1)
  assert(await a.isHidden('#zap-coin .throw'))
  emit(sign(wallet,9735,bills[2].tags))
  await phase(a,'paid')
  assert.match(await a.textContent('#zap-coin output'),/desconectó/)
  await a.click('#zap-coin .throw')
  await a.waitForFunction(()=>window.flightCount===3)
  assert.equal(await c.evaluate(()=>window.flightCount),2)
  await a.evaluate(()=>lab.logout())
  assert.equal(await a.locator('#zap-coin,#coin-action').count(),0)
  assert.deepEqual(errors,[])
  console.log('OK · WebLN, QR, rechazo de pruebas falsas, pago único y lanzamiento con espectador')
}finally{
  await browser.close()
  await server.close()
}
