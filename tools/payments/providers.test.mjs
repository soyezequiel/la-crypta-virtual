import test from 'node:test'
import assert from 'node:assert/strict'
import {finalizeEvent,generateSecretKey,getPublicKey} from 'nostr-tools/pure'
import {contacts,receipt} from '../../src/zaps.js'
import {createPayments,invoiceFields,fromSats,crypta} from '../../src/payments/index.js'
import {lab,memory} from './helpers.mjs'
import {signedInvoice} from './bolt.mjs'
import {bech32} from '@scure/base'
import {fixture} from './bolt.mjs'

test('P01–04 P08 históricos firmados, alias Primal y LaWallet directo',async t=>{
  const wallet=generateSecretKey(),pubkey=getPublicKey(wallet)
  const at=Math.floor(Date.now()/1000)
  let event
  assert.deepEqual(contacts.map(c=>c.address),['naranja@lawallet.io','jollygecko9@primal.net'])
  for(const person of contacts){
    t.mock.method(globalThis,'fetch',async url=>{
      const description=new URL(url).searchParams.get('nostr')
      if(!description)return Response.json({tag:'payRequest',callback:'https://fixture.test/pay',minSendable:1,maxSendable:1e9,allowsNostr:true,nostrPubkey:pubkey})
      const pr=fixture(person===contacts[1]?'[["text/plain","sats for jollygecko9"]]':description,at)
      event=finalizeEvent({kind:9735,created_at:at,content:'',tags:[['p',person.key],['bolt11',pr],['description',description]]},wallet)
      return Response.json({pr})
    })
    const engine=createPayments({storage:memory()})
    const id=await engine.createIntent({type:'postnet',recipient:person,amountMsat:21000})
    const bill=await engine.issueInvoice(id)
    assert.equal((await engine.getSettlement(id)).status,'DISABLED')
    assert.equal((await engine.calculateDistribution(id))[0].fee,0)
    const item=await receipt(event,person,pubkey)
    assert.equal(item.requestId,bill.requestId)
    assert.equal(item.sats,21)
    assert.equal(item.key,null)
  }
})

test('C01–05 integer BOLT11 parsing, signature and expiry',async()=>{
  const {start,state,info}=lab()
  assert.equal(invoiceFields(fixture('ok',state.time)).amount,21000)
  for(const value of ['lnbc','bad',fixture('ok',state.time,undefined,'lntb210n'),
    fixture('ok',state.time,undefined,'lnbc1p')])assert.throws(()=>invoiceFields(value))
  const {prefix,words}=bech32.decode(fixture('ok',state.time),6000)
  assert.throws(()=>invoiceFields(bech32.encode(prefix,[...words.slice(0,-104),...Array(104).fill(0)],false)))
  assert.throws(()=>invoiceFields(signedInvoice(prefix,[...words.slice(0,-104),...words.slice(7,62)])))
  for(const bad of [0,1.1,Number.MAX_SAFE_INTEGER,-1,NaN])assert.throws(()=>fromSats(bad))
  state.prefix='lnbc220n'
  await assert.rejects(start())
  info.maxSendable=1000
  await assert.rejects(start())
})
test('C11–20 C22–25 S05 invalid signatures, provider, tags, resource, buyer, time',async()=>{
  const {engine,start,event,signer,state,create}=lab()
  const {status}=await start()
  const change=fn=>e=>{
    const req=JSON.parse(e.tags[1][1])
    fn(req)
    e.tags[1][1]=JSON.stringify(signer.signEvent(req))
  }
  const invalid=[
    {...event(),sig:'f'.repeat(128)},event(0,()=>{},generateSecretKey()),
    event(0,e=>e.tags[0][1]='0'.repeat(64)),
    event(0,e=>e.tags[1][1]=e.tags[1][1].replace('order','rogue')),
    event(0,e=>e.tags[1][1]=JSON.stringify({...JSON.parse(e.tags[1][1]),sig:'0'.repeat(128)})),
    event(0,change(r=>r.tags.find(t=>t[0]==='reference')[1]='other')),
    event(0,change(r=>r.tags.find(t=>t[0]==='resource')[1]='other')),
    event(0,e=>e.tags.push(e.tags[0])),event(0,change(r=>r.tags.push(r.tags[0]))),
    event(0,change(r=>r.tags=r.tags.filter(t=>t[0]!=='amount'))),
    event(0,e=>e.created_at--),{type:'gesture',payment:'paid'}
  ]
  for(const bad of invalid)assert.equal(await engine.accept(bad),undefined)
  assert.equal((await status()).state,'AWAITING_PAYMENT')
  assert.equal(state.delivered,0)
  const id=await create()
  await assert.rejects(engine.issueInvoice(id,{signer:{signEvent:e=>finalizeEvent(e,generateSecretKey())}}),/cuenta cambió/)
  assert.equal(state.bills.length,1)
  assert.equal((await engine.accept(event())).receiptId,event().id)
})
test('P09 R17 original provider is pinned',async()=>{
  const {engine,info,start,event}=lab()
  const {id}=await start()
  const original=info.nostrPubkey
  info.nostrPubkey=getPublicKey(generateSecretKey())
  assert(await engine.accept(event()))
  assert.equal((await engine.getStatus(id)).info.nostrPubkey,original)
})
test('C21 alias forbidden for strict operations',async()=>{
  const {start,state}=lab()
  state.alias=true
  await assert.rejects(start(),/zap firmado/)
})
for(const reverse of [true,false])test('I08 conflicting Primal alias receipts, reverse='+reverse,async()=>{
  const {start,event,state,engine,signer}=lab()
  state.alias=true
  const {status}=await start({type:'asado',resourceId:'a'.repeat(64),reference:'b'.repeat(64),benefit:null,recipient:crypta})
  const proof=event(),other=event(0,e=>{
    const req=JSON.parse(e.tags[1][1])
    req.tags.find(t=>t[0]==='reservation')[1]='c'.repeat(64)
    e.tags[1][1]=JSON.stringify(signer.signEvent(req))
  })
  for(const e of reverse?[other,proof]:[proof,other])await engine.accept(e)
  const row=await status()
  assert.equal(row.state,'CONFLICT')
  assert.equal(row.conflicts.length,1)
  assert.equal(row.attempts[0].receiptId,proof.id)
})
