import test from 'node:test'
import assert from 'node:assert/strict'
import {finalizeEvent,generateSecretKey,getPublicKey} from 'nostr-tools/pure'
import {permissions,initialRoles,gorila,naranja,recoverDecision,createPayments} from '../../src/payments/index.js'
import {lab,memory} from './helpers.mjs'

test('S01–07 S09 equal roles, scoped revocation, temporary keys, old signature and account switch',async()=>{
  const roles=initialRoles()
  assert.equal(roles.get(naranja.key).size,6)
  assert.deepEqual(roles.get(naranja.key),roles.get(gorila))
  const sk=generateSecretKey(),account=getPublicKey(sk)
  const sign=payload=>finalizeEvent(payload,sk)
  const signer={signEvent:sign}
  const grant=permissions({roles,storage:memory()})
  for(const action of ['percentages','recipients'])await assert.rejects(grant(account,signer,action,{}))
  roles.set(account,new Set(['read','approve']))
  const decision=await grant(account,signer,'approve',{order:'one'})
  await assert.rejects(grant(account,{signEvent:()=>decision},'approve',{order:'two'}))
  await assert.rejects(grant(account,{signEvent:r=>finalizeEvent(r,generateSecretKey())},'approve',{}))
  await assert.rejects(grant(account,{signEvent:r=>{
    roles.get(account).delete('approve')
    return sign(r)
  }},'approve',{}))
  assert.equal((await grant(account,signer,'read',{})).pubkey,account)
})
test('S08 S10 no local price changes, preimages or private metadata in public tags',async()=>{
  const {start,state}=lab()
  await assert.rejects(start({amountMsat:22000}))
  const secret=crypto.randomUUID()
  await start({metadata:{private:secret}})
  assert(!state.bills[0].description.includes(secret))
  assert(!state.bills[0].description.includes(state.bills[0].preimage))
})
test('E01–03 E09–10 R09 I12 I14 signed, account-bound recovery with out-of-order decisions',async()=>{
  const {start,event,engine,options,state}=lab({fulfillers:{}})
  const {bill,id}=await start()
  await engine.accept(event())
  const row=await engine.reconcile(id)
  assert.equal(row.delivery,'READY')
  assert.equal(state.delivered,0)
  const issuer=generateSecretKey(),account=options.payer.pubkey
  const policy={account,authorized:key=>key===getPublicKey(issuer),at:state.time}
  const sign=(revision,status)=>finalizeEvent({kind:28757,created_at:state.time,tags:[['p',account]],
    content:JSON.stringify({version:1,revision,state:status,termsId:row.termsId,paymentHash:bill.payment,
      fulfillmentId:row.fulfillmentId})},issuer)
  const device=memory(),proof=sign(2,'FULFILLED')
  await assert.rejects(recoverDecision(device,proof,{...policy,account:getPublicKey(generateSecretKey())}))
  for(const decision of [proof,sign(1,'REVIEW_REQUIRED'),proof]){
    const saved=await recoverDecision(device,decision,policy)
    assert.equal(saved.state,'FULFILLED')
    assert.equal(saved.account,account)
  }
  await assert.rejects(recoverDecision(device,sign(2,'REJECTED'),policy))
  assert.equal((await recoverDecision(memory(),proof,policy)).paymentHash,bill.payment)
})
test('E04–08 simulated consumer approval, correction, renewal and manual review',async()=>{
  const {engine,event,create,deps,state}=lab({fulfillers:{}})
  const initial={period:30}
  const id=await create({metadata:initial})
  const bill=await engine.issueInvoice(id)
  await engine.accept(event())
  initial.period=90
  assert.equal(await engine.fulfill(id),'READY')
  const issuer=generateSecretKey()
  const policy={account:(await engine.getStatus(id)).payer.pubkey,authorized:k=>k===getPublicKey(issuer),at:state.time}
  const row=await engine.getStatus(id)
  const decide=(revision,decision)=>recoverDecision(deps.storage,finalizeEvent({
    kind:28757,tags:[['p',policy.account]],created_at:state.time,
    content:JSON.stringify({version:1,revision,state:decision,fulfillmentId:row.fulfillmentId,
      paymentHash:bill.payment,termsId:row.termsId})
  },issuer),policy)
  assert.equal((await decide(1,'REJECTED')).state,'REJECTED')
  assert.equal((await engine.getStatus(id)).state,'CONFIRMED_PROVIDER')
  assert.equal((await decide(2,'READY')).state,'READY')
  assert.equal(state.bills.length,1)
  const periods=new Map()
  const consumer=createPayments({...deps,fulfillers:{mock:i=>{
    const starts=state.time
    return {starts,ends:starts+i.metadata.period}
  }}})
  state.time+=120
  for(const order of ['original','renewal','renewal']){
    const target=order==='original'?id:await create({reference:order,idempotencyKey:order})
    if(order==='renewal'&&!periods.has(order)){
      await engine.issueInvoice(target)
      await engine.accept(event(1))
    }
    await consumer.fulfill(target)
    const row=await consumer.getStatus(target)
    const {result}=await deps.storage.read(tx=>tx.get('benefit:'+row.fulfillmentId))
    if(!periods.has(order))state.time=result.ends
    periods.set(order,result)
  }
  assert.equal(periods.size,2)
  assert.equal(periods.get('original').ends-periods.get('original').starts,30)
  assert.equal(periods.get('renewal').starts,periods.get('original').ends)
  assert.equal(state.bills.length,2)
  await engine.reviewRefund(id,bill.payment,21000,'Revisión manual')
  const reviewed=await engine.getStatus(id)
  assert.equal(reviewed.refund.evidence,null)
  assert.equal(reviewed.state,'CONFIRMED_PROVIDER')
})
