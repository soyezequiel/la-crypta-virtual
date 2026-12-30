import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'vite'
import {writeFile} from 'node:fs/promises'
import {generateSecretKey,getPublicKey,finalizeEvent} from 'nostr-tools/pure'
import {launchTestBrowser} from '../test-browser.mjs'
import {startLab} from '../mp-lab.mjs'
import {fixture} from './bolt.mjs'

test('IndexedDB migration, separate tabs, disconnected relays and recovery',async t=>{
  const outDir='work/payments-browser'
  await build({configFile:false,logLevel:'error',build:{outDir,lib:{entry:'src/payments/index.js',name:'payments',formats:['es'],fileName:()=> 'payments.js'}}})
  await writeFile(outDir+'/index.html','<!doctype html><script type="module">import * as api from "./payments.js";window.api=api</script>')
  const lab=await startLab(0,outDir)
  t.after(()=>lab.close())
  const browser=await launchTestBrowser()
  t.after(()=>browser.close())
  const context=await browser.newContext()
  const wallet=generateSecretKey(),buyer=generateSecretKey()
  const time=1800000000,preimage=Buffer.alloc(32,12)
  const info={tag:'payRequest',minSendable:1,maxSendable:1e9,allowsNostr:true,nostrPubkey:getPublicKey(wallet),callback:'https://test.invalid/'}
  let sends=0,invoices=0,proof
  const errors=[]
  await context.exposeFunction('sign',event=>finalizeEvent(event,buyer))
  await context.exposeFunction('pay',async()=>{sends++;return {preimage:preimage.toString('hex')}})
  await context.exposeFunction('issue',(person,description)=>{
    invoices++
    const pr=fixture(description,time,preimage)
    proof=finalizeEvent({kind:9735,created_at:time,content:'',tags:[['p',person.key],['description',description],['bolt11',pr]]},wallet)
    return pr
  })
  async function load(page){
    await page.goto(lab.url)
    await page.waitForFunction(()=>window.api)
    await page.evaluate(async({time,info,account})=>{
      window.storage=api.indexedStorage()
      window.options={type:'sample',resourceId:'abc',reference:'shared',amountMsat:21000,idempotencyKey:'shared',
        payer:{mode:'nostr',pubkey:account},recipient:api.crypta,benefit:'sample'}
      const transport={follow(i,accept,signal){
        for(const name of ['first','second']){
          const ws=new WebSocket(location.origin.replace('http','ws')+'/relay/'+name)
          signal.addEventListener('abort',()=>ws.close(),{once:true})
          ws.onopen=()=>ws.send(JSON.stringify(['REQ','payments',{kinds:[9735],authors:[i.info.nostrPubkey]}]))
          ws.onmessage=async e=>{
            const [type,,event]=JSON.parse(e.data)
            if(type==='EVENT')await accept(event)
          }
        }
      }}
      window.engine=api.createPayments({storage,scope:account,clock:()=>time,transport,
        channel:new BroadcastChannel('payments-test'),authorize:i=>i.amountMsat===21000&&i.payer.pubkey===account,
        providers:{lnurl:{discover:()=>info,issue:(i,request)=>issue(i.recipient,request)}},
        signer:{signEvent:sign},wallet:{enable(){},sendPayment:pay},
        fulfillers:{sample:i=>({owner:i.payer.pubkey})}})
    },{time,info,account:getPublicKey(buyer)})
  }
  const a=await context.newPage(),b=await context.newPage()
  for(const page of [a,b])page.on('pageerror',e=>errors.push(e.message))
  await load(a)
  await a.evaluate(async()=>{
    await new Promise(resolve=>{
      const req=indexedDB.open('crypta.payments',1)
      req.onupgradeneeded=()=>req.result.createObjectStore('ledger').put({hashes:['fixture']},'old')
      req.onsuccess=()=>{req.result.close();resolve()}
    })
  })
  assert.deepEqual(await a.evaluate(()=>storage.read(tx=>tx.byHash('fixture'))),{hashes:['fixture']})
  assert(await a.evaluate(()=>api.indexedStorage(null).read(()=>{}).then(()=>false,()=>true)))
  await load(b)
  const [id,second]=await Promise.all([a,b].map(page=>page.evaluate(()=>engine.createIntent(options))))
  assert.equal(id,second)
  const attempts=await Promise.allSettled([a,b].map(page=>page.evaluate(id=>engine.issueInvoice(id),id)))
  const [bill]=attempts.filter(r=>r.status==='fulfilled').map(r=>r.value)
  assert.equal(invoices,1)
  assert.equal(bill.intentId,id)
  await b.evaluate(id=>engine.observe(id,row=>window.state=row.state),id)
  const results=await Promise.allSettled([a,b].map(page=>page.evaluate(bill=>engine.payWithWebLN(bill),bill)))
  assert.equal(results.filter(r=>r.value).length,1)
  assert.equal(sends,1)
  await b.waitForFunction(()=>window.state==='CONFIRMED_LOCAL')
  lab.online(false)
  await a.close()
  await b.reload()
  await load(b)
  assert.equal(await b.evaluate(async id=>(await engine.getStatus(id)).state,id),'CONFIRMED_LOCAL')
  lab.relays.get('second').store.set(proof.id,proof)
  await b.evaluate(id=>engine.observe(id,row=>window.financial=row.state),id)
  lab.online(true)
  await b.evaluate(()=>engine.restorePending())
  await b.waitForFunction(()=>window.financial==='CONFIRMED_PROVIDER',null,{timeout:5000})
  await b.evaluate(()=>engine.restorePending())
  assert.equal(await b.evaluate(async id=>(await engine.getStatus(id)).delivery,id),'FULFILLED')
  assert.equal(sends,1)
  assert.equal(invoices,1)
  assert.equal(lab.relays.get('first').writes+lab.relays.get('second').writes,0)
  await b.evaluate(()=>engine.dispose())
  assert.deepEqual(errors,[])
})

test('A02 R04 R05 R15 two local relays and one rejected reservation',async t=>{
  const outDir='work/payments-feed'
  await build({mode:'multiplayer-test',configFile:false,logLevel:'error',build:{outDir,lib:{
    entry:'src/asados/feed.js',name:'feed',formats:['es'],fileName:()=> 'feed.js'
  }}})
  await writeFile(outDir+'/index.html','<!doctype html><script type="module">import {feed} from "./feed.js";window.controller=new AbortController();window.network=feed(controller.signal,()=>{})</script>')
  const lab=await startLab(0,outDir)
  t.after(()=>lab.close())
  const browser=await launchTestBrowser()
  t.after(()=>browser.close())
  const page=await browser.newPage()
  const wallet=generateSecretKey()
  await page.route('https://**/*',r=>r.fulfill({json:{tag:'payRequest',minSendable:1,maxSendable:1e9,
    allowsNostr:true,nostrPubkey:getPublicKey(wallet),callback:'https://test.invalid/'}}))
  const first=lab.relays.get('first'),second=lab.relays.get('second')
  second.online=false
  await page.goto(lab.url)
  await page.waitForFunction(()=>window.network)
  assert.equal(await page.evaluate(()=>network.ready()),false)
  second.online=true
  await page.waitForFunction(()=>network.ready(),null,{timeout:10000})
  const now=Math.floor(Date.now()/1000)
  const id='1'.repeat(64),payment='2'.repeat(64),reference='3'.repeat(64)
  const hold=finalizeEvent({kind:8756,created_at:now,tags:[['t','la-crypta-asados-v1'],['e',id]],
    content:JSON.stringify({event:id,payment,reference,until:now+3600})},generateSecretKey())
  second.reject=8756
  await assert.rejects(page.evaluate(e=>network.publish(e),hold))
  assert(first.store.has(hold.id))
  assert(!second.store.has(hold.id))
  lab.online(false)
  await page.waitForFunction(()=>!network.ready())
  lab.online(true)
  await page.waitForFunction(()=>network.ready(),null,{timeout:10000})
  await page.evaluate(()=>controller.abort())
  assert.equal(await page.evaluate(()=>network.ready()),false)
})

test('pending coin relay observers are scoped to each visit and account',async t=>{
  const {lab:fixtureLab}=await import('./helpers.mjs')
  const {state,start,event,options}=fixtureLab()
  state.time=Math.floor(Date.now()/1000)
  const {status,id}=await start({type:'coin',benefit:null})
  const outDir='work/payments-visit'
  await build({mode:'multiplayer-test',configFile:false,logLevel:'error',build:{outDir,lib:{
    entry:'tools/payments/visit.mjs',name:'visit',formats:['es'],fileName:()=> 'visit.js'
  }}})
  await writeFile(outDir+'/index.html','<!doctype html><script type="module">import * as api from "./visit.js";window.api=api</script>')
  const lab=await startLab(0,outDir)
  t.after(()=>lab.close())
  const browser=await launchTestBrowser()
  t.after(()=>browser.close())
  const page=await browser.newPage()
  await page.goto(lab.url)
  await page.waitForFunction(()=>window.api)
  await page.evaluate(row=>api.seed(row),await status())
  const observers=()=>[...lab.sockets.clients].reduce((n,socket)=>n+socket.filters.size,0)
  async function expectCount(number){
    for(let i=0;i<100&&observers()!==number;i++)await page.waitForTimeout(30)
    assert.equal(observers(),number)
  }
  async function enter(account){
    await page.evaluate(account=>{window.visit=api.visit(account)},account)
  }
  async function leave(){
    assert.deepEqual(await page.evaluate(async()=>{await visit.dispose();return visit.errors}),[])
    await expectCount(0)
  }
  await enter(getPublicKey(generateSecretKey()))
  await page.waitForTimeout(180)
  assert.equal(observers(),0)
  await leave()
  for(let i=0;i<3;i++){
    await enter(options.payer.pubkey)
    await expectCount(2)
    await leave()
  }
  const proof=event()
  lab.relays.get('second').store.set(proof.id,proof)
  await enter(options.payer.pubkey)
  await expectCount(2)
  for(let count=0;count<100;count++){
    if(await page.evaluate(async id=>(await api.read(id)).state==='CONFIRMED_PROVIDER',id))break
    await page.waitForTimeout(30)
  }
  assert.equal(await page.evaluate(async id=>(await api.read(id)).state,id),'CONFIRMED_PROVIDER')
  await leave()
})
