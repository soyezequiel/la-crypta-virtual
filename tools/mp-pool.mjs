import {beginSession} from '../src/multiplayer/session.js'
import assert from 'node:assert/strict'
import {generateSecretKey,finalizeEvent} from 'nostr-tools/pure'
import {authorize} from '../src/multiplayer/identity.js'
import {poolTable,rack,settled} from '../src/billiards.js'
import {share} from '../src/multiplayer/shared.js'
import {pool} from '../src/multiplayer/pool.js'

const topic='test-pool'
let time=0
async function client(){
  const key=generateSecretKey()
  const identity=await authorize(topic,{signEvent:event=>finalizeEvent(event,key)})
  const table=poolTable({clock:()=>time})
  const game={table,doors:{list:[]},bottles:{chairs:[]},viewer:{resetView(){}},wake(){}}
  const messages=[]
  const lab={topic,identity,game,generation:'initial',messages,table,
    mesh:{broadcast:m=>messages.push(m),publish(){}},
    ids:new Map(),objects:new Map([['pool',table]]),status(){},trace(){}}
  beginSession(lab)
  share(lab)
  pool(lab)
  lab.synced('first')
  return lab
}

const clients=await Promise.all([client(),client(),client()])
const [a,b,c]=clients
const finish=l=>{time+=8000;l.table.update();assert(!l.table.moving)}
const target={x:2.77,y:5.76}
try{
  const original=rack()
  original[1].x-=.1
  assert(a.shared.log.commit('pool',{moving:false,balls:original}))
  const base=a.messages[0].event
  b.event(base)
  assert(a.table.shoot(target))
  assert(!a.table.shoot(target))
  assert.equal(a.messages.length,2)
  const first=a.messages[1].event
  const {value}=JSON.parse(first.content)
  assert.deepEqual(Object.keys(value).sort(),['at','v','vx','vy'])
  b.event(first)
  assert(b.table.moving)
  time+=200
  b.table.update()
  const mid=structuredClone(b.table.balls)
  b.event(first,'relay')
  b.message({id:a.identity.session},{type:'move',generation:'initial',id:'pool',
    previous:first.id,sequence:2,value:{moving:true,balls:rack()}})
  assert.deepEqual(b.table.balls,mid)
  assert(!b.shared.leases.has('pool'))
  finish(b)
  assert.deepEqual(b.table.balls,settled(original,value))
  // The first player has not rendered a single frame, even as the next player shoots.
  assert(a.table.moving)
  assert(b.table.shoot({x:4,y:5.52}))
  const second=b.messages[0].event
  assert.equal(JSON.parse(second.content).previous,first.id)
  finish(b)
  a.event(second)
  finish(a)
  assert.deepEqual(a.table.balls,b.table.balls)

  c.event(second)
  c.event(first)
  assert(c.incomplete)
  assert(!c.table.shoot(target))
  c.event(base)
  assert(!c.incomplete)
  finish(c)
  assert.deepEqual(c.table.balls,b.table.balls)
  for(const change of [{vx:3},{vy:null},{v:2},{at:0},{rack:true}]){
    assert.equal(c.shared.log.commit('pool',{...value,...change}),false)
  }
  assert(!c.shared.log.commit('pool',{moving:true,balls:rack()}))
  assert.deepEqual(c.table.balls,b.table.balls)

  // Two browsers can click before either has received the other impulse.
  assert(a.table.shoot({x:4,y:5.2}))
  assert(b.table.shoot({x:2.7,y:6}))
  const left=a.messages.at(-1).event,right=b.messages.at(-1).event
  a.event(right)
  b.event(left)
  for(const l of [a,b])finish(l)
  assert.equal(a.shared.log.head('pool'),b.shared.log.head('pool'))
  assert.deepEqual(a.table.balls,b.table.balls)

  const pocketed=settled(rack(),{vx:1.328,vy:-1.536})
  assert(a.shared.log.commit('pool',{moving:false,balls:pocketed}))
  b.event(a.messages.at(-1).event)
  assert(b.table.reset && b.table.shoot())
  a.event(b.messages.at(-1).event)
  assert.deepEqual(a.table.balls,rack())
  assert.deepEqual(b.table.balls,rack())
  console.log('Billar · firma única, duplicados, turnos, historial invertido, límites, simultaneidad y rearme OK')
}finally{
  for(const l of clients)l.disconnect()
}
