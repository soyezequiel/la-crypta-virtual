import {beginSession} from '../src/multiplayer/session.js'
import assert from 'node:assert/strict'
import {Matrix4} from 'three'
import {generateSecretKey,finalizeEvent} from 'nostr-tools/pure'
import {authorize} from '../src/multiplayer/identity.js'
import {poolTable,rack,settled} from '../src/billiards.js'
import {share} from '../src/multiplayer/shared.js'
import {pool} from '../src/multiplayer/pool.js'
import {advanceMatch,idleLimit,lobby,score,shooter} from '../src/multiplayer/pool-rules.js'

const topic='test-pool'
let time=0
async function client(){
  const key=generateSecretKey()
  const identity=await authorize(topic,{signEvent:event=>finalizeEvent(event,key)})
  const table=poolTable({clock:()=>time})
  table.inverse=new Matrix4()
  table.aim={shot:null,remoteStrike(){}}
  const game={table,doors:{list:[]},bottles:{chairs:[]},viewer:{resetView(){}},wake(){}}
  const messages=[]
  const lab={topic,identity,game,generation:'initial',messages,table,
    mesh:{peers:new Map(),broadcast:m=>messages.push(m),publish(){}},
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

  function command(from,op,side){
    assert(from.table.match.act(op,side))
    const to=from===a?b:a
    to.event(from.messages.at(-1).event)
    assert.deepEqual(to.table.match.game,from.table.match.game)
  }
  command(a,'join',0)
  command(b,'join',1)
  assert(!a.table.shoot(target))
  command(a,'ready')
  command(b,'ready')
  assert.equal(a.table.balls.length,16)
  assert.equal(a.table.balls[8].y,5.638)
  assert(!b.table.shoot(target))
  assert(!b.table.match.act('reset'))
  const peer={id:a.identity.session,account:a.identity.account,channel:{readyState:'open'},
    pose:{x:1.32,y:5.638,z:4.67}}
  b.mesh.peers.set(peer.id,peer)
  const packet={type:'pool-aim',generation:b.generation,head:b.shared.log.head('pool'),
    at:Date.now(),seq:2,power:6,vx:-1.99,vy:0}
  function preview(change={}){
    b.message(peer,{...packet,...change})
    b.poolAim.tick(performance.now())
    return b.table.match.preview
  }
  for(const invalid of [{head:null},{generation:'other'},{power:11},{vx:NaN},{at:0}])
    assert.equal(preview(invalid),undefined)
  peer.account=b.identity.account
  assert.equal(preview(),undefined)
  peer.account=a.identity.account
  assert.equal(preview().author,peer.id)
  assert.equal(preview({seq:1,power:0}).power,6)
  assert.equal(preview({seq:3,power:0}),undefined)
  assert.equal(preview(),undefined)
  assert.equal(preview({seq:4}).power,6)
  b.poolAim.tick(performance.now()+1600)
  assert.equal(b.table.match.preview,undefined)
  assert.equal(preview({seq:5}).power,6)
  peer.pose.x=8
  b.poolAim.tick(performance.now())
  assert.equal(b.table.match.preview,undefined)
  peer.pose.x=1.32
  assert.equal(preview({seq:6}).power,6)
  assert.equal(b.shared.log.head('pool'),packet.head)
  assert(a.table.shoot({x:2.894,y:5.638}))
  b.event(a.messages.at(-1).event)
  assert.equal(b.table.match.preview,undefined)
  for(const l of [a,b])finish(l)
  assert.deepEqual(a.table.match.game,b.table.match.game)
  const late=await client()
  clients.push(late)
  for(const e of [...a.shared.log.events.values()].reverse())late.event(e,'relay')
  finish(late)
  assert.deepEqual(late.table.match.game,a.table.match.game)
  assert(!late.table.shoot(target))
  assert(!late.table.match.act('leave'))
  console.log('Pool · inscripción, saque, bloqueo por turno y partida recuperada en orden inverso OK')
}finally{
  for(const l of clients)l.disconnect()
}

let game=lobby()
for(const [side,key] of [[0,'a'],[1,'b'],[0,'c'],[1,'d']]){
  game=advanceMatch(game,{op:'join',at:1,side,name:key},key)
}
assert(!advanceMatch(game,{op:'join',at:2,side:0,name:'e'},'e'))
for(const key of ['a','b','c','d'])game=advanceMatch(game,{op:'ready',at:3},key)
assert.equal(shooter(game).key,'a')
const miss={op:'shot',vx:0,vy:1.4,at:4}
assert(!advanceMatch(game,miss,'c'))
const firstMiss=advanceMatch(game,miss,'a')
assert.equal(shooter(firstMiss).key,'b')
assert(!advanceMatch(firstMiss,miss,'b'))
const secondMiss=advanceMatch(firstMiss,{...miss,at:8000},'b')
assert.equal(shooter(secondMiss).key,'c')
assert.equal(advanceMatch(game,{op:'leave',at:4},'c').winner,1)
assert.equal(advanceMatch(game,{op:'reset',at:3+idleLimit},'e').phase,'open')

// Straight shots into the middle pocket isolate scoring from the opening break.
function pot(number,cleared=false){
  const balls=structuredClone(game.balls)
  if(cleared)for(let i=1;i<=7;i++)balls[i].fall=.35
  Object.assign(balls[0],{x:3.418,y:5.65})
  if(number)Object.assign(balls[number],{x:3.418,y:6.04})
  return advanceMatch({...game,balls},miss,'a')
}
const repeat=pot(1)
assert.equal(score(repeat.balls,0),1)
assert.equal(shooter(repeat).key,'a')
assert.equal(pot(9).turn,1)
assert.equal(pot(8).winner,1)
assert.equal(pot(8,true).winner,0)
const scratch=pot(0)
assert.equal(scratch.balls[0].fall,0)
assert.equal(scratch.turn,1)
console.log('Pool · parejas, faltas, blanca repuesta, bola 8 y liberación por inactividad OK')
