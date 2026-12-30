import test from 'node:test'
import assert from 'node:assert/strict'
import {generateSecretKey,finalizeEvent,getPublicKey,verifyEvent} from 'nostr-tools/pure'
import {createPayments,distribution,shares,direct,crypta,naranja} from '../../src/payments/index.js'
import {authorizeCommercialOrder,commercialOrder,offerTemplate,readOffer} from '../../src/payments/commercial.js'
import {commercialRoute} from '../../src/payments/configuration.js'
import {lab} from './helpers.mjs'
import QRCode from 'qrcode'
import jsQR from 'jsqr'
import {PNG} from 'pngjs'
import {digest} from './bolt.mjs'

// Simulate independent forwarding at provider receipt time. lookup never pays.
function simulator(){
  const signer=generateSecretKey(),journal=new Map(),counts=[0,0]
  let online=true
  function settle(row,states,fees=[0,0]){
    row.parts.forEach((part,index)=>{
      if(journal.get(part.legId)?.status==='COMPLETED')return
      const report={hash:row.hash,address:part.address,legId:part.legId,status:states[index]}
      if(report.status==='COMPLETED'){
        counts[index]++
        Object.assign(report,{transferHash:digest(part.legId).toString('hex'),fee:fees[index],
          received:part.pending-Math.max(fees[index],part.reserve)})
      }
      const proof=finalizeEvent({kind:29999,created_at:1800000000,tags:[],content:JSON.stringify(report)},signer)
      journal.set(part.legId,{...report,proof})
    })
  }
  const adapter={
    capabilities:{multiple:true,percentages:true,byHash:true,reserves:true,residuals:true,retention:true,partial:true,notifications:true},
    lookup(){
      if(!online)throw Error('offline')
      return structuredClone([...journal.values(),...journal.values()])
    },
    verify({proof,...report}){
      return verifyEvent(proof)&&proof.content===JSON.stringify(report)&&journal.get(report.legId)?.proof.id===proof.id
    }
  }
  return {adapter,counts,settle,journal,online:value=>online=value}
}

test('D01–04 D06 D07 D25 P05–06 P10 gross split with deterministic tie',()=>{
  assert.equal(direct.mode,'direct')
  for(const [type,expected] of [['virtual',[50000000,50000000]],['physical',[35000000,65000000]]]){
    const rows=distribution(100000000,shares(type))
    assert.deepEqual(rows.map(r=>r.assigned),expected)
    assert.deepEqual(rows.map(r=>r.address),[naranja.address,crypta.address])
  }
  assert.equal(shares('virtual','other@test.invalid')[1].address,'other@test.invalid')
  assert.equal(crypta.address,'jollygecko9@primal.net')
  assert.deepEqual(distribution(3,shares('virtual')).map(r=>r.assigned),[2,1])
  for(const gross of [11,21001,Number.MAX_SAFE_INTEGER]){
    assert.equal(distribution(gross,shares('physical')).reduce((s,p)=>s+p.assigned,0),gross)
  }
  for(const address of [crypta.address,naranja.address,'player@zap.test']){
    const [part]=distribution(21000,[{address,bps:10000}])
    assert.equal(part.assigned,21000)
    assert.equal(part.sent+part.fee,0)
  }
})
test('D05 D08–10 missing provider, minimum, invalid shares',async()=>{
  assert.throws(()=>shares('asado'))
  assert.throws(()=>shares('asado',crypta.address,3500))
  const invalid=shares('virtual')
  assert.throws(()=>distribution(1,invalid))
  assert.throws(()=>distribution(100,[invalid[0],invalid[0]]))
  assert.throws(()=>distribution(100,[invalid[0]]))
  assert.throws(()=>distribution(100,[{...invalid[0],reserve:50},invalid[1]]))
  const {create,engine,state}=lab()
  const id=await create({mode:'automatic',shares:invalid,settlementProvider:'future'})
  assert.equal((await engine.getStatus(id)).error,'CONFIGURATION_INCOMPLETE')
  await assert.rejects(engine.issueInvoice(id))
  assert.equal(state.bills.length,0)
})
test('a new commercial percentage applies to new orders and preserves quoted terms',async()=>{
  const sim=simulator()
  const {engine,create}=lab({settlements:{test:sim.adapter}})
  const options={mode:'automatic',settlementProvider:'test',idempotencyKey:'sponsor-1'}
  const id=await create({...options,shares:shares('physical',crypta.address,4250)})
  const updated={...options,shares:shares('physical',crypta.address,6000)}
  await assert.rejects(create(updated),/Condiciones diferentes/)
  const next=await create({...updated,idempotencyKey:'sponsor-2'})
  assert.deepEqual((await engine.getStatus(id)).shares.map(part=>part.bps),[4250,5750])
  assert.deepEqual((await engine.getStatus(next)).shares.map(part=>part.bps),[6000,4000])
  assert.deepEqual(shares('virtual',crypta.address,0),[{address:crypta.address,bps:10000}])
  assert.deepEqual(shares('virtual',crypta.address,10000),[{address:naranja.address,bps:10000}])
  for(const invalid of [-1,10001,12.5,'4250',null]){
    assert.throws(()=>shares('virtual',crypta.address,invalid),/fuera de rango/)
  }
})
test('sales and flag sponsorships use their signed routes, including earlier sponsorship links',async()=>{
  const admin=generateSecretKey()
  const {deps,info,options,state}=lab()
  const at=state.time
  const issuers=[getPublicKey(admin)]
  const buyer=options.payer.pubkey
  const sale=commercialRoute('sale')
  const sponsorship=commercialRoute('sponsorship')
  const infoFor=route=>({...info,nostrPubkey:route.receiptKey,callback:route.callback})
  const cases=[
    {type:'sale',address:'lacryptavirtual@rizful.com',bps:[5000,5000]},
    {type:'sponsorship',address:'lacryptabanderas@rizful.com',bps:[3500,6500]},
    {type:'sponsorship',previous:sale.id,address:'lacryptavirtual@rizful.com',bps:[5000,5000]}
  ]
  for(const [index,{type,previous,address,bps}] of cases.entries()){
    const template=offerTemplate({type,title:'Cobro de prueba',amountMsat:21000},at)
    if(previous)template.content=JSON.stringify({...JSON.parse(template.content),route:previous})
    const signed=finalizeEvent(template,admin)
    assert.throws(()=>readOffer(signed,at),/firma de Naranja o Gorila/)
    assert.throws(()=>readOffer({...signed,content:'{}'},at,issuers))
    const offer=readOffer(signed,at,issuers)
    const route=commercialRoute(type,offer.route)
    const routeInfo=infoFor(route)
    const engine=createPayments({...deps,scope:buyer,authorize:i=>authorizeCommercialOrder(i,offer,buyer)})
    const order=commercialOrder(offer,buyer)
    const id=await engine.createIntent(order,{info:routeInfo})
    assert.equal(await engine.createIntent(order,{info:routeInfo}),id)
    const bill=await engine.issueInvoice(id)
    assert.equal(bill.amount,21000)
    const stored=await engine.getStatus(id)
    assert.equal(stored.recipient.address,address)
    assert.equal(stored.settlement.status,'PLANNED')
    assert.deepEqual(stored.shares.map(s=>s.bps),bps)
    assert.deepEqual(stored.shares.map(s=>s.address),['naranja@walletofsatoshi.com',crypta.address])
    assert.equal(JSON.parse(state.bills[index].description).tags.find(t=>t[0]==='reference')[1],offer.id)
    for(const variation of [{recipient:crypta},{type:'coin'},{settlementProvider:'otro'},{shares:shares('physical')}]){
      await assert.rejects(engine.createIntent({...order,...variation},{info:routeInfo}))
    }
    await assert.rejects(engine.createIntent({...order,amountMsat:22000},{info:routeInfo}),/no autorizadas/)
    const other=route===sale?sponsorship:sale
    await assert.rejects(engine.createIntent(order,{info:infoFor(other)}),/ruta de cobro/)
    await assert.rejects(engine.createIntent({...order,resourceVersion:other.id,settlementProvider:other.id,
      recipient:other.recipient,shares:other.shares},{info:infoFor(other)}))
    await assert.rejects(engine.createIntent({...options,type:'postnet',benefit:undefined,
      recipient:route.recipient},{info:routeInfo}),/ruta de cobro/)
  }
  assert.equal(state.sent,0)
})
test('P07 D11–24 partial, offline, lost response, duplicate proofs, immutable snapshot',async()=>{
  const sim=simulator()
  const {engine,deps,start,event,state}=lab({settlements:{test:sim.adapter}})
  const policy=shares('physical')
  policy[0].reserve=1200
  const {id,bill,status}=await start({mode:'automatic',shares:policy,settlementProvider:'test'})
  policy[0].bps=1
  assert.equal((await status()).shares[0].bps,3500)
  const image=PNG.sync.read(await QRCode.toBuffer(bill.pr.toUpperCase()))
  const qr=jsQR(new Uint8ClampedArray(image.data),image.width,image.height)
  assert.equal(qr.data.toLowerCase(),bill.pr)
  await engine.payWithWebLN(bill)
  await engine.accept(event())
  const row=await engine.getSettlement(id)
  assert.equal(row.status,'PENDING')
  assert.equal((await status()).state,'CONFIRMED_PROVIDER')
  assert.equal(row.hash,bill.payment)
  policy[1].address='changed'
  assert.equal(row.parts[1].address,crypta.address)
  sim.settle(row,['COMPLETED','FAILED'],[1000,0])
  await engine.reconcile(id)
  assert.equal((await engine.getSettlement(id)).status,'PARTIAL')
  sim.online(false)
  assert.equal((await engine.reconcile(id)).settlement.error,'UNAVAILABLE')
  sim.online(true)
  sim.settle(row,['COMPLETED','UNKNOWN'])
  assert.equal((await engine.reconcile(id)).settlement.parts[1].status,'UNKNOWN')
  sim.settle(row,['COMPLETED','COMPLETED'],[1000,1500])
  const resumed=createPayments(deps)
  await resumed.restorePending()
  await resumed.reconcile(id)
  const done=await resumed.getSettlement(id)
  assert.equal(done.status,'COMPLETED')
  assert.equal(done.parts[0].residual,200)
  assert.deepEqual(done.parts.map(p=>p.fee),[1000,1500])
  assert.equal(done.parts.reduce((s,p)=>s+p.received+p.fee+p.pending+p.retained,0),21000)
  assert.deepEqual(sim.counts,[1,1])
  assert.equal(state.sent,1)
  assert.equal(state.bills.length,1)
})
test('tampered settlement reports never complete a transfer',async()=>{
  const sim=simulator()
  const {engine,start,event}=lab({settlements:{test:sim.adapter}})
  const {id}=await start({mode:'automatic',shares:shares('virtual'),settlementProvider:'test'})
  await engine.accept(event())
  const row=await engine.getSettlement(id)
  sim.settle(row,['COMPLETED','PENDING'])
  sim.journal.get(row.parts[0].legId).fee=5000
  assert.equal((await engine.reconcile(id)).settlement.status,'REVIEW_REQUIRED')
})
