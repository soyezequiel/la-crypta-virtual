import test from 'node:test'
import assert from 'node:assert/strict'
import {inventory,reference,kinds} from '../../src/asados/events.js'
import {verifyTicket} from '../../src/asados/tickets.js'

const id=n=>String(n).repeat(64)
const show={id:id(1),created_at:100,time:200,capacity:1,price:21}
const first={event:show.id,at:121,payment:id(2),reference:reference(id(3)),sats:21}
const late={...first,payment:id(4),reference:reference(id(5)),at:120}
const entry={id:id(6),kind:kinds.entry,created_at:153,event:show.id,payment:first.payment}
const hold={...first,id:id(7),kind:kinds.hold,created_at:110,until:119}
test('A01–04 A07 A10 consolidated ticket survives late older receipt and expired hold',()=>{
  assert.equal(inventory(show,[hold],[],115).open,false)
  assert.equal(inventory(show,[hold],[],119).open,true)
  const initial=inventory(show,[],[first],124)
  assert.equal(initial.review[0].reason,'MISSING_HOLD')
  const row=inventory(show,[hold],[late,first],152,initial.paid)
  assert(row.paid.has(first.payment))
  assert.equal(row.review[0].reason,'EXPIRED_HOLD')
  assert.deepEqual(row.overflow,[late])
})
test('A08 A09 R10 R11 signed admissions survive recalculation and replay',()=>{
  const row=inventory(show,[entry,{...entry,id:id(8),created_at:159}],[first,late],190)
  assert.equal(row.arrived.size,1)
  assert.equal(row.arrived.get(first.payment),153)
  assert.equal(verifyTicket(row,{id:show.id,secret:id(3)}),first)
  assert.equal(verifyTicket(row,{id:show.id,secret:id(9)}),undefined)
  assert.equal(inventory(show,[entry],[],190).arrived.size,1)
})
test('A05 A06 one account and two references, after close, contradictory hash',()=>{
  const row=inventory({...show,capacity:3},[],[first,late].map(i=>({...i,key:id(9)})),150)
  assert.equal(row.paid.size,1)
  assert.equal(row.review.at(-1).reason,'DUPLICATE')
  assert.equal(inventory(show,[],[{...first,at:201}],210).review[0].reason,'CLOSED')
  const other={...late,payment:first.payment}
  for(const items of [[first,other],[other,first]]){
    const result=inventory(show,[entry],items,160)
    assert.equal(result.paid.size,0)
    assert.equal(result.overflow.length,2)
    assert.equal(result.arrived.size,1)
  }
})
