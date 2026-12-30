import test from 'node:test'
import assert from 'node:assert/strict'
import {generateSecretKey,finalizeEvent,verifyEvent} from 'nostr-tools/pure'
import {createPayments,distribution,shares,direct,crypta,naranja} from '../../src/payments/index.js'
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
