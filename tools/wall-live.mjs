import {launchTestBrowser} from './test-browser.mjs'
import {spawn} from 'node:child_process'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {generateSecretKey,getPublicKey,finalizeEvent} from 'nostr-tools/pure'
import {createHash} from 'node:crypto'
import {bech32} from '@scure/base'
import {signedInvoice} from './payments/bolt.mjs'
import {contacts} from '../src/contacts.js'
import {slots,width,height} from '../src/wall-event.js'
import assert from 'node:assert/strict'
const base='http://127.0.0.1:5204/'
const cwd=mkdtempSync(join(tmpdir(),'crypta-'))
const server=spawn(process.execPath,['launch.mjs'],{windowsHide:true,env:{...process.env,CRYPTA_PORT:'5204',CRYPTA_ARCHIVE:join(cwd,'test.ndjson')}})
server.stderr.pipe(process.stderr)
await once(server.stdout,'data')
const browser=await launchTestBrowser()
const wallet=generateSecretKey(),user=generateSecretKey()
const errors=[],tips=[],events=[],wallFeeds=[]
const shot=(p,id)=>p.screenshot({path:join(process.env.WALL_REVIEW_DIR||'review','cc-'+id+'.jpg'),quality:92})
async function view(mobile){
 const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:810},isMobile:mobile,hasTouch:mobile})
 p.on('pageerror',e=>{errors.push(e.message);console.log(e)})
 p.on('console',o=>{if(o.type()==='error')console.log(o.text().slice(0,1500))})
 await p.route('https://**/*',r=>r.fulfill({json:{allowsNostr:true,nostrPubkey:getPublicKey(wallet),callback:'https://local.test/bill',minSendable:1000,maxSendable:1e8,tag:'payRequest'}}))
 await p.routeWebSocket('wss://**/*',ws=>ws.onMessage(msg=>{
  const [type,id]=JSON.parse(msg)
  if(id==='muro')wallFeeds.push(e=>ws.send(JSON.stringify(['EVENT',id,e])))
  if(id==='live-tips')tips.push(e=>ws.send(JSON.stringify(['EVENT',id,e])))
  if(type==='EVENT'){
    events.push(id)
    ws.send(JSON.stringify(['OK',id.id,true,'']))
  }
 }))
 return p
}
function zap(i,sats){
 const created_at=Math.floor(Date.now()/1000)
 const field=(type,s)=>[type,1,20,...bech32.toWords(createHash('sha256').update(s).digest())]
 const time=Array.from({length:7},(_,i)=>Math.floor(created_at/32**(6-i))%32)
 const tag=['p',contacts[i].key]
 const desc=JSON.stringify(finalizeEvent({created_at,kind:9734,content:'',tags:[tag,['amount',String(sats*1000)]]},user))
 const pr=signedInvoice('lnbc'+(sats*10)+'n',[...time,...field(1,desc+'payment'),...field(23,desc)])
 const e=finalizeEvent({created_at,kind:9735,content:'',tags:[tag,['bolt11',pr],['description',desc]]},wallet)
 for(const send of tips)send(e)
}
try{
 const p=await view(false),m=await view(true)
 p.setDefaultTimeout(6500)
 await p.goto(base)


 await p.waitForSelector('#enter',{timeout:45000})
 await p.locator('#places').click()
 await p.getByText('Muro de firmas',{exact:false}).first().click()

 await p.waitForSelector('#wall-dock img')
 await p.waitForTimeout(800)
 await shot(p,'wall')
 await p.keyboard.press('e')
 const url=await p.locator('.wall-panel a').getAttribute('href',{timeout:4500})
 assert.match(url,/firma.html$/)
 assert(!url.includes('127.0.0.1'))
 await p.keyboard.press('Escape')
 await m.goto(url)
 assert.equal(await m.locator('#world').count(),0)
 m.setDefaultTimeout(7000)
 const c=m.locator('canvas[aria-label^=Dibuj]')
 const box=await c.boundingBox()
 const touch=await m.context().newCDPSession(m)
 const tap=async selector=>{
  const el=m.locator(selector)
  await el.waitFor()
  const b=await el.boundingBox()
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]})
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 }
 await tap('.pen-row button:nth-child(4)')
 const draw=async pts=>{
  for(const [i,[x,y]] of pts.entries()){
   await m.waitForTimeout(65)
   await touch.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:box.x+x*box.width,y:box.y+y*box.height}]})
  }
  await m.waitForTimeout(125)
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await m.waitForTimeout(380)
 }
 await draw([[.18,.75],[.29,.23],[.38,.71],[.47,.18]])
 await draw([[.58,.46],[.53,.39],[.46,.54],[.45,.68],[.50,.70],[.59,.42],[.57,.67],[.62,.69],[.67,.52]])
 await tap('.pen-row button:nth-child(5)')
 await draw([[.8,.15],[.71,.5],[.82,.46],[.75,.79]])
 await m.fill('.alias input','Nati')
 await shot(m,'phone')
 await tap('.next')
 if(!await m.isVisible('.forward'))console.log(await m.locator('body').innerText())
 await tap('.forward')
 await shot(m,'place')
 await tap('.guest')
 await m.waitForSelector('.thanks',{timeout:10000}).catch(async e=>{console.log(await m.locator('.ink output').textContent());throw e})
 await p.waitForFunction(()=>crypta.mural.page.filter(Boolean).length===1,null,{timeout:5000})
 await p.waitForTimeout(3400)
 await shot(p,'signed')
 await shot(m,'thanks')
 assert(events.length)
 assert.equal((await p.request.post(base+'wall/sign',{data:{...events[0],id:'1'.repeat(64)}})).status(),409)
 // Project the center of the signed slot with the current menu camera.
 const [x,y]=await p.evaluate(({slots,width,height})=>{
  const {mural,camera}=crypta
  const [u,v]=slots[mural.page.findIndex(row=>row?.name==='Nati')]
  const point=camera.position.clone().set(.352,10.06+((u+width/2)/2048-.5)*3.35,
   4.76+(.5-(v+height/2)/1200)*1.96).project(camera)
  return [(1+point.x)*innerWidth/2,(1-point.y)*innerHeight/2]
 },{slots,width,height})
 assert.equal(await p.evaluate(([clientX,clientY])=>crypta.mural.target({clientX,clientY})?.name,[x,y]),'Nati')
 await p.mouse.click(x,y)
 assert.equal(await p.locator('.wall-panel h2').textContent(),'Nati')
 await p.keyboard.press('Escape')
 await p.exposeFunction('signLocal',e=>finalizeEvent(e,user))
 await p.evaluate(()=>window.nostr={signEvent:window.signLocal})
 await p.click('#wall-dock .here')
 await p.locator('.sheet canvas').click({position:{x:30,y:65}})
 await p.click('.undo')
 assert(await p.locator('.ink .next').isDisabled())
 await p.locator('.sheet canvas').click({position:{x:140,y:60}})
 await p.fill('.alias input','Nacho')
 await p.click('.ink .next')
 await p.click('.ink .sign')
 await p.click('.ink .see')
 await p.waitForFunction(()=>crypta.mural.page.filter(Boolean).length===2)
 await p.waitForTimeout(150)
 assert.equal(await p.evaluate(()=>crypta.mural.target()?.name),'Nacho')
 assert(wallFeeds.length)
 const fromRelay=finalizeEvent({...events[0],content:JSON.stringify({...JSON.parse(events[0].content),name:'Relay'})},generateSecretKey())
 for(const send of wallFeeds)send(fromRelay)
 await p.waitForFunction(()=>crypta.mural.page.filter(Boolean).length===3,null,{timeout:4500})
 tips.length=0
 await p.reload()
 await p.waitForSelector('#enter',{timeout:45000})
 await p.waitForFunction(()=>crypta.mural.page.filter(Boolean).length===3)
 await p.waitForTimeout(700)
 assert(tips.length>0)
 zap(0,21)
 await p.waitForFunction(()=>crypta.skyShow.waiting===1,null,{timeout:5000})
 await p.click('#sky-alert')
 await p.waitForTimeout(1400)
 await shot(p,'small')
 await p.waitForTimeout(1700)
 zap(1,10000)
 await p.waitForFunction(()=>crypta.skyShow.uniforms.meteorCount.value===1,null,{timeout:5000})
 await p.waitForTimeout(2100)
 await shot(p,'meteor')
 assert.equal(await p.evaluate(()=>crypta.skyShow.waiting),0)
 await p.waitForTimeout(2600)
 await shot(p,'night')
 assert.equal(await p.evaluate(()=>crypta.skyShow.uniforms.meteorCount.value),0)
 assert.deepEqual(errors,[])
 console.log('Wall, mobile, LAN sync, Nostr, two recipients, animation and dedup OK.')
}finally{
 await browser.close()
 server.kill()
}
