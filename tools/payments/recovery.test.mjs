import test from 'node:test'
import assert from 'node:assert/strict'
import {createPayments} from '../../src/payments/index.js'
import {lab} from './helpers.mjs'

test('I01–03 I09–11 I14 R01–02 R05–08 replay and atomic benefit after restart',async()=>{
  const {engine,start,state,event,deps}=lab()
  const {id,bill,status}=await start()
  assert.equal((await status()).state,'AWAITING_PAYMENT')
  assert.equal(await engine.payWithWebLN(bill),true)
  assert.equal((await status()).state,'CONFIRMED_LOCAL')
  state.time+=4000
  const proof=event()
  const other=createPayments(deps)
  for(let i=0;i<100;i++)await (i%2?engine:other).accept(proof)
  assert.equal((await status()).delivery,'READY')
  await Promise.all([other.restorePending(),engine.restorePending()])
  assert.equal((await status()).delivery,'FULFILLED')
  assert.equal((await status()).attempts.length,1)
  assert.equal(state.sent,1)
  assert.equal(state.delivered,1)
})
test('I04–06 C06 receipt during WebLN and concurrent double click',async()=>{
  const {engine,start,state,event,deps}=lab()
  const {bill,status}=await start()
  const wallet={enable(){},async sendPayment(pr){
    assert.equal((await status()).state,'PAYMENT_IN_PROGRESS')
    await engine.accept(event())
    return deps.wallet.sendPayment(pr)
  }}
  await Promise.allSettled([engine.payWithWebLN(bill,wallet),createPayments(deps).payWithWebLN(bill,wallet)])
  const row=await status()
  assert.equal(state.sent,1)
  assert.equal(row.state,'CONFIRMED_PROVIDER')
  assert.equal(row.attempts[0].local,true)
  assert(!JSON.stringify(row).includes(state.bills[0].preimage))
})
test('I07 two effective transfers, one benefit and a review',async()=>{
  const {engine,start,event,state}=lab()
  const {id,status}=await start()
  await engine.issueInvoice(id,{retry:true})
  await engine.accept(event(1))
  await engine.fulfill(id)
  await engine.accept(event())
  const row=await status()
  assert.equal(row.attempts.filter(a=>a.evidence).length,2)
  assert.equal(row.conflicts[0].reason,'EXCESS')
  assert.equal(state.delivered,1)
})
test('I15 two identical amounts are independent',async()=>{
  const {start}=lab()
  const a=await start(),b=await start()
  for(const k of ['intentId','attemptId','requestId','payment'])assert.notEqual(a.bill[k],b.bill[k])
})
for(const [name,response] of [
  ['C07',()=>({preimage:'aa'.repeat(32)})],['C08',()=>({})],['C09',()=>{throw Error('cancel')}],
  ['C10',()=>new Promise(()=>{})],['R03',()=>Promise.reject(Error('offline'))]
])test(name+' I13 UNKNOWN never auto-retries',async()=>{
  const {engine,start,state,deps,event}=lab({timeout:100})
  const {bill,id,status}=await start()
  await engine.payWithWebLN(bill,{enable(){},sendPayment:response}).catch(()=>{})
  assert.equal((await status()).state,'UNKNOWN')
  await assert.rejects(engine.issueInvoice(id,{retry:true}))
  await createPayments(deps).restorePending()
  assert.equal(state.sent,0)
  assert.equal(state.bills.length,1)
  await engine.accept(event())
  assert.equal((await status()).state,'CONFIRMED_PROVIDER')
})
test('R06 expired invoice accepts late proof, no late dispatch',async()=>{
  const {engine,start,event,state}=lab()
  const {id,bill}=await start()
  state.time+=3601
  assert.equal((await engine.reconcile(id)).state,'EXPIRED')
  await assert.rejects(engine.payWithWebLN(bill))
  await engine.accept(event())
  assert.equal((await engine.getStatus(id)).state,'CONFIRMED_PROVIDER')
})
test('R13 storage exhausted before invoice or wallet',async()=>{
  const {engine,start,state,deps,create}=lab()
  const {bill}=await start()
  deps.storage.write=async()=>{throw Error('quota')}
  await assert.rejects(create(),/quota/)
  await assert.rejects(engine.payWithWebLN(bill),/quota/)
  assert.equal(state.sent,0)
})
test('S08 S12 R14 never deliver from local flags or changed terms',async()=>{
  const {engine,start,deps,state}=lab()
  const {id}=await start()
  async function tamper(changes){
    await deps.storage.write(async tx=>{
      const k='intent:'+id
      await tx.put(k,{...await tx.get(k),...changes})
    })
  }
  await tamper({state:'CONFIRMED_PROVIDER',delivery:'READY'})
  await assert.rejects(engine.fulfill(id))
  await tamper({amountMsat:1})
  await assert.rejects(engine.getStatus(id))
  assert.equal(state.delivered,0)
})
test('S11 R19 account scope',async()=>{
  const {start,deps}=lab()
  const {id}=await start()
  const other=createPayments({...deps,scope:'other'})
  assert.deepEqual(await other.getHistory(),[])
  await assert.rejects(other.getStatus(id))
})

test('R16 paginate a saturated second, preserve previous seconds',async()=>{
  const {nextPage}=await import('../../src/payments/history.js')
  const filter={kinds:[9735],limit:400,since:5}
  let page=nextPage({filter,count:400,oldest:12})
  assert.equal(page.filter.since,12)
  assert.equal(page.filter.until,12)
  page=nextPage({...page,count:400,oldest:12})
  assert.equal(page.filter.limit,800)
  assert.deepEqual(nextPage({...page,count:602,oldest:12}).filter,{...filter,until:11})
  assert.throws(()=>nextPage({...page,filter:{...page.filter,limit:6400},count:6400}))
})
test('timeout while enabling must not dispatch later',async()=>{
  const {engine,start,state}=lab({timeout:20})
  const {bill}=await start()
  let enable
  const pending=engine.payWithWebLN(bill,{enable:()=>new Promise(r=>enable=r),sendPayment:()=>state.sent++})
  await assert.rejects(pending)
  enable()
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(state.sent,0)
})
test('R18 closing UI after dispatch keeps the financial result',async()=>{
  const {engine,start,deps}=lab()
  const {bill,status}=await start()
  let open=true
  assert(await engine.payWithWebLN(bill,{enable(){},sendPayment(pr){
    open=false
    return deps.wallet.sendPayment(pr)
  }},()=>open))
  assert.equal((await status()).state,'CONFIRMED_LOCAL')
})

test('R07 provider receipt precedes invoice callback completion',async()=>{
  const {provider,engine,event,create}=lab()
  const issue=provider.issue
  provider.issue=async(...args)=>{
    const pr=await issue(...args)
    await engine.accept(event())
    return pr
  }
  const id=await create()
  await assert.rejects(engine.issueInvoice(id),/Pago registrado/)
  assert.equal((await engine.getStatus(id)).state,'CONFIRMED_PROVIDER')
})
test('C10 late WebLN proof after timeout reconciles without a retry',async()=>{
  const {start,engine,state}=lab({timeout:80})
  const {bill,status}=await start()
  let complete
  await assert.rejects(engine.payWithWebLN(bill,{enable(){},sendPayment(){return new Promise(resolve=>complete=resolve)}}))
  assert.equal((await status()).state,'UNKNOWN')
  complete({preimage:state.bills[0].preimage})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal((await status()).state,'CONFIRMED_LOCAL')
})
