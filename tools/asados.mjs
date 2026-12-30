// Integration test with ephemeral identities. Intercept all relays and LNURL requests.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {preview} from 'vite'
import {finalizeEvent,generateSecretKey,getPublicKey,verifyEvent} from 'nostr-tools/pure'
import {matchFilter} from 'nostr-tools/filter'
import {encrypt,getConversationKey} from 'nostr-tools/nip44'
import {unwrapEvent} from 'nostr-tools/nip59'
import {bech32} from '@scure/base'
import {signedInvoice} from './payments/bolt.mjs'
import {launchTestBrowser} from './test-browser.mjs'
import {hosts,inventory} from '../src/asados/events.js'

const admin=generateSecretKey(),wallet=generateSecretKey(),buyer=generateSecretKey()
const history=new Map(),listeners=new Set(),bills=[],errors=[]
const now=()=>Math.floor(Date.now()/1000)
const server=await preview({build:{outDir:process.env.ASADOS_SITE||'dist'},preview:{host:'127.0.0.1',port:0}})
const base=server.resolvedUrls.local[0]
const browser=await launchTestBrowser()
function broadcast(event){
  assert(verifyEvent(event))
  history.set(event.id,event)
  for(const emit of listeners)emit(event)
}
function mockInvoice(request){
  const field=(type,text)=>[type,1,20,...bech32.toWords(createHash('sha256').update(text).digest())]
  const time=Array.from({length:7},(_,i)=>Math.floor(now()/32**(6-i))%32)
  return signedInvoice('lnbc210n',[...time,...field(1,request+'payment'),...field(23,request)])
}
async function page(path,host=false,mobile=false,secret=host?admin:generateSecretKey()){
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1150,height:780},
    permissions:['clipboard-write','clipboard-read']})
  p.setDefaultTimeout(12000)
  p.on('pageerror',error=>errors.push(error.message))
  await p.exposeFunction('signTest',data=>finalizeEvent(data,secret))
  await p.exposeFunction('encryptTest',(key,text)=>encrypt(text,getConversationKey(secret,key)))
  await p.addInitScript(()=>{
    window.nostr={signEvent:window.signTest,nip44:{encrypt:window.encryptTest}}
    localStorage.setItem('crypta.graphics.desktop','performance')
  })
  await p.route('**/*',async route=>{
    const location=route.request().url()
    if(location.startsWith(base)){
      if(!location.endsWith('.js'))return route.continue()
      const response=await route.fetch()
      return route.fulfill({response,body:(await response.text()).replaceAll(hosts[0],getPublicKey(admin))})
    }
    const url=new URL(location)
    if(url.hostname!=='primal.net')return route.fulfill({json:{}})
    const description=url.searchParams.get('nostr')
    if(!description)return route.fulfill({json:{tag:'payRequest',minSendable:1000,maxSendable:1e9,
      callback:'https://primal.net/mock',allowsNostr:true,nostrPubkey:getPublicKey(wallet)}})
    const req=JSON.parse(description)
    assert(verifyEvent(req))
    const pr=mockInvoice(description)
    bills.push({req,pr,description})
    return route.fulfill({json:{pr}})
  })
  await p.routeWebSocket('wss://**/*',ws=>{
    const subs=new Map()
    const emit=event=>{
      for(const [id,filter] of subs)if(matchFilter(filter,event))ws.send(JSON.stringify(['EVENT',id,event]))
    }
    listeners.add(emit)
    ws.onClose(()=>listeners.delete(emit))
    ws.onMessage(raw=>{
      const [op,id,filter]=JSON.parse(raw)
      if(op==='CLOSE')subs.delete(id)
      if(op==='EVENT'){
        broadcast(id)
        ws.send(JSON.stringify(['OK',id.id,true,'']))
      }
      if(op==='REQ'){
        subs.set(id,filter)
        for(const event of history.values())if(matchFilter(filter,event))ws.send(JSON.stringify(['EVENT',id,event]))
        ws.send(JSON.stringify(['EOSE',id]))
      }
    })
  })
  await p.goto(base+path)
  return p
}
const click=(p,text)=>p.getByRole('button',{name:text,exact:true}).click()
const snap=(p,name)=>p.screenshot({path:'work/asados-'+name+'.jpg',quality:90})
try{
  const host=await page('asados.html?gestion',true)
  await click(host,'Usar extensión Nostr')
  await host.locator('input[name=day]').fill(new Date(Date.now()+86400000*2).toISOString().slice(0,10))
  await host.locator('input[name=price]').fill('21')
  await host.locator('input[name=capacity]').fill('1')
  await host.getByText('Buenos Aires',{exact:true}).waitFor()
  await snap(host,'gestion')
  await click(host,'Publicar asado')
  await host.getByText('Último lugar disponible').waitFor()
  const event=[...history.values()].find(e=>e.kind===8755)
  const a=await page('asados.html?id='+event.id,false,true)
  let patio
  if(process.argv.includes('--patio')){
    patio=await page('#parrilla')
    await patio.waitForSelector('#enter',{timeout:90000})
    assert.equal(await patio.locator('#name').textContent(),'Parrilla')
    assert.equal(await patio.evaluate(()=>crypta.walker.height(5.78,16.92,44)),null)
    await patio.waitForTimeout(2500)
    const point=await patio.evaluate(()=>{
      const {camera}=crypta
      const spot=camera.position.clone().set(5.503,16.92,2.037).project(camera)
      return [innerWidth*(1+spot.x)/2,innerHeight*(1-spot.y)/2]
    })
    await patio.mouse.click(...point)
    await patio.frameLocator('iframe').getByText('Último lugar disponible',{exact:true}).waitFor()
  }
  const b=patio?patio.frameLocator('iframe'):await page('asados.html')
  await snap(a,'mobile')
  await Promise.all([click(a,'Comprar entrada'),click(b,patio?'Me anoto':'Comprar entrada')])
  await Promise.all([a,b].map(p=>click(p,'Continuar como invitado')))
  await host.getByText('Esperando pago').waitFor()
  await a.waitForTimeout(2100)
  const winners=await Promise.all([a,b].map(p=>p.locator('a[href^="lightning:"]').count()))
  assert.equal(winners[0]+winners[1],1)
  const winner=winners[0]?a:b
  const href=await winner.locator('a[href^="lightning:"]').getAttribute('href')
  const {req,pr,description}=bills.find(bill=>'lightning:'+bill.pr===href)
  const payment=finalizeEvent({kind:9735,created_at:now(),content:'',
    tags:[req.tags.find(t=>t[0]==='p'),['description',description],['bolt11',pr]]},wallet)
  broadcast(payment)
  broadcast(payment)
  for(const p of [a,b,host]){
    await p.getByText('Cupo completo',{exact:true}).waitFor()
    assert.equal(await p.locator('a[href^="lightning:"]').count(),0)
    assert.equal(await p.locator('progress').getAttribute('value'),'1')
  }
  await winner.getByText('Entrada confirmada').waitFor()
  await click(winner,'Copiar enlace privado')
  const url=await (winner===b&&patio?patio:winner).evaluate(()=>navigator.clipboard.readText())
  const mobile=await page(url.slice(base.length),false,true)
  await mobile.getByText('Entrada confirmada').waitFor()
  await snap(mobile,'entrada')
  const image=await mobile.locator('img.qr').getAttribute('src')
  await host.evaluate(async src=>{
    const qr=new Image()
    qr.src=src
    await qr.decode()
    navigator.mediaDevices.getUserMedia=async()=>{
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=qr.width
      const stream=canvas.captureStream(10)
      canvas.getContext('2d').drawImage(qr,0,0)
      return stream
    }
  },image)
  await click(host,'Escanear entrada')
  await host.getByText(/Pagado · Invitado/).waitFor()
  await click(host,'Registrar ingreso')
  await host.getByText(/Ingresó /).waitFor()
  await snap(host,'cerrado')
  await click(host,'Escanear entrada')
  await host.getByText(/Ya ingresó a las/).waitFor()
  await click(host,'Cerrar')
  const sample={id:event.id,created_at:100,capacity:1,price:21,time:300}
  const claim={kind:8756,event:event.id,created_at:101,until:130,payment:'1'.repeat(64),reference:'a'.repeat(64)}
  assert.equal(inventory(sample,[claim],[],110).open,false)
  assert.equal(inventory(sample,[claim],[],130).open,true)
  const paid={...claim,at:120,sats:21}
  const second={...paid,at:121,payment:'2'.repeat(64),reference:'b'.repeat(64)}
  const full=inventory(sample,[],[second,paid,paid],140)
  assert.equal(full.paid.size,1)
  assert(full.paid.has(paid.payment))
  assert.deepEqual(full.overflow,[second])
  if(patio){
    await snap(patio,'board')
    await click(b,'Cerrar ×')
    await patio.waitForSelector('iframe',{state:'detached'})
    await snap(patio,'patio')
    await patio.close()
  }
  broadcast(finalizeEvent({kind:10050,created_at:now(),tags:[['relay','wss://example.invalid']],content:''},buyer))
  const next=finalizeEvent({kind:8755,created_at:now(),tags:event.tags,
    content:JSON.stringify({...JSON.parse(event.content),capacity:2,time:JSON.parse(event.content).time+86400})},admin)
  broadcast(next)
  const signed=await page('asados.html?id='+next.id,false,false,buyer)
  await click(signed,'Comprar entrada')
  await click(signed,'Usar extensión Nostr')
  await signed.getByText('Abrir billetera').waitFor()
  const bill=bills.at(-1)
  assert.equal(bill.req.pubkey,getPublicKey(buyer))
  broadcast(finalizeEvent({kind:9735,created_at:now(),content:'',
    tags:[bill.req.tags.find(t=>t[0]==='p'),['description',bill.description],['bolt11',bill.pr]]},wallet))
  await signed.getByText('Entrada confirmada').waitFor()
  await signed.getByText('1 de 2',{exact:true}).waitFor()
  const another=await page('entradas.html',false,true,buyer)
  await click(another,'Usar extensión Nostr')
  await click(another,'Mostrar QR')
  await another.getByText('Entrada confirmada').waitFor()
  const wrap=[...history.values()].find(e=>e.kind===1059)
  assert(wrap,'El envío privado no llegó al relé simulado')
  const note=unwrapEvent(wrap,buyer)
  assert.equal(note.pubkey,getPublicKey(buyer))
  assert(note.content.includes('entradas.html#'+next.id))
  const unauthorized=await page('asados.html?gestion')
  await click(unauthorized,'Usar extensión Nostr')
  await unauthorized.getByText('Solo Gorila y Naranja pueden gestionar los asados.').waitFor()
  assert.equal(await unauthorized.locator('form').count(),0)
  assert.deepEqual(errors,[])
  console.log('Asados OK · gestión, último lugar, recibos repetidos, invitado móvil, escaneo, ingreso duplicado, vencimiento, Nostr y mensaje cifrado')
}finally{
  await browser.close()
  await server.close()
}
