import assert from 'node:assert/strict'
import {launchTestBrowser} from './test-browser.mjs'
import {preview} from 'vite'
import {generateSecretKey,getPublicKey,finalizeEvent,verifyEvent} from 'nostr-tools/pure'
import {getConversationKey,encrypt,decrypt} from 'nostr-tools/nip44'
import {decode,kind} from '../src/wall-event.js'

// Stand in for the app and both relays. Never forward the test events.
const app=generateSecretKey(),account=generateSecretKey(),pubkey=getPublicKey(account)
const replies=[],published=new Map(),requests=new Map(),errors=[],listeners=new Map()
let pending,mode
function reply(client,id,result){
 const key=getConversationKey(app,client)
 return finalizeEvent({kind:24133,created_at:Math.floor(Date.now()/1000),tags:[['p',client]],
  content:encrypt(JSON.stringify({id,result}),key)},app)
}
function relay(ws){
 let subscription,client
 const send=(...args)=>ws.send(JSON.stringify(args))
 ws.onMessage(message=>{
  const [type,item,filter]=JSON.parse(message)
  if(type==='REQ'&&filter.kinds?.includes(24133)){
   subscription=item
   client=filter['#p'][0]
   listeners.set(client,e=>send('EVENT',item,e))
   if(filter.limit)for(const e of replies)if(e.tags[0][1]===client)send('EVENT',item,e)
  }
  if(type!=='EVENT')return
  assert(verifyEvent(item))
  send('OK',item.id,true,'')
  if(item.kind===kind){published.set(item.id,item);return}
  assert.equal(item.kind,24133)
  assert.equal(item.pubkey,client)
  const {method,id,params}=JSON.parse(decrypt(item.content,getConversationKey(app,client)))
  if(!requests.has(item.id)){
   let result
   if(method==='get_public_key')result=pubkey
   else{
    assert.equal(method,'sign_event')
    const event=JSON.parse(params[0])
    assert.equal(event.pubkey,pubkey)
    assert.equal(event.kind,kind)
    result=JSON.stringify(finalizeEvent(event,mode==='wrong-account'?generateSecretKey():account))
   }
   requests.set(item.id,reply(client,id,result))
  }
  const response=requests.get(item.id)
  if(method==='sign_event'){
   if(mode==='hold'){pending=response;return}
   if(mode==='disconnect'){
    if(!replies.includes(response))replies.push(response)
    ws.close()
    return
   }
  }
  send('EVENT',subscription,response)
 })
}
const server=await preview({build:{outDir:process.argv[2]||'dist'},preview:{host:'127.0.0.1',port:5198}})
const browser=await launchTestBrowser()
try{
 const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
 p.setDefaultTimeout(12000)
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{AbortSignal.any=undefined})
 await p.routeWebSocket('wss://**/*',relay)
 await p.route('https://**/*',r=>r.abort())
 const base=server.resolvedUrls.local[0]
 await p.goto(base)
 await p.waitForSelector('#enter',{timeout:60000})
 await p.tap('#places')
 await p.locator('#rooms button').filter({hasText:'Muro de firmas'}).tap()
 await p.tap('#enter')
 await p.evaluate(()=>crypta.walker.place(['Muro',null,[1.91,9.8,4.96],[.352,10.06,4.76]]))
 await p.tap('#use')
 await p.tap('.wall-actions .here')
 const status=p.locator('.ink output')
 async function draw(){
  await p.tap('.sheet canvas')
  await p.fill('.alias input','Sol')
  await p.tap('.ink .next')
  await p.tap('.ink .forward')
 }
 async function start(){
  await p.tap('.ink .sign')
  const link=p.locator('.remote a')
  await link.waitFor()
  const uri=new URL(await link.getAttribute('href'))
  assert.equal(uri.protocol,'nostrconnect:')
  assert.equal(uri.searchParams.get('perms'),'get_public_key,sign_event:'+kind)
  return uri
 }
 async function connect(modeName){
  mode=modeName
  const uri=await start()
  const result=reply(uri.host,'connect',uri.searchParams.get('secret'))
  replies.push(result)
  listeners.get(uri.host)?.(result)
 }
 await draw()
 const first=await start()
 await p.tap('.cancel')
 await p.locator('.ink .sign:enabled').waitFor({timeout:2000})
 assert.match(await status.innerText(),/cancelada/)
 assert.notEqual(first.host,(await start()).host)
 await p.reload()
 await p.waitForSelector('.ink .place-step',{timeout:60000})
 assert.match(await status.innerText(),/Recuperamos/)
 assert.equal(await p.inputValue('.alias input'),'Sol')
 assert.match(await p.innerText('.ink .number'),/Lugar 2 /)
 assert.equal(published.size,0)
 await connect('hold')
 for(let i=0;!pending&&i<100;i++)await p.waitForTimeout(50)
 assert(pending)
 await p.tap('.cancel')
 await p.locator('.ink .sign:enabled').waitFor({timeout:2000})
 replies.push(pending)
 await connect('wrong-account')
 await p.locator('.ink .sign:enabled').waitFor()
 assert.match(await status.innerText(),/cuenta cambió/)
 assert.equal(published.size,0)
 await connect('disconnect')
 await p.locator('.ink .thanks').waitFor({timeout:25000})
 assert.equal(published.size,1)
 const entry=decode([...published.values()][0])
 assert.equal(entry.event.pubkey,pubkey)
 assert.equal(entry.name,'Sol')
 assert.equal(entry.slot,1)
 await p.tap('.ink .see')
 await p.waitForFunction(()=>window.crypta.mural.page[1]?.name==='Sol')
 await p.goto(base+'firma.html')
 await draw()
 await connect('normal')
 await p.locator('.ink .sign:enabled').waitFor()
 assert.match(await status.innerText(),/ya firmó/)
 assert.equal(published.size,1)
 assert.deepEqual(errors,[])
 console.log('Mobile tour, draft recovery, NIP-46, cancellation, identity, reconnect and duplicate checks OK.')
}finally{
 await browser.close()
 await server.close()
}
