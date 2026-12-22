import {beginSession} from '../src/multiplayer/session.js'
import {generateSecretKey,finalizeEvent} from 'nostr-tools/pure'
import {authorize} from '../src/multiplayer/identity.js'
import {share} from '../src/multiplayer/shared.js'
import {Group,Vector3} from 'three'
import assert from 'node:assert/strict'

const topic='test',id='seat'
const create=async()=>{
  const key=generateSecretKey()
  const identity=await authorize(topic,{signEvent:e=>finalizeEvent(e,key)})
  const chair={mode:'home',group:new Group(),velocity:new Vector3(),spin:new Vector3(),chair:true}
  const game={doors:{list:[]},bottles:{chairs:[chair]},viewer:{resetView(){}},wake(){}}
  const lab={topic,identity,game,chair,generation:'initial',mesh:{broadcast(){},publish(){}},
    ids:new Map([[chair,id]]),objects:new Map([[id,chair]]),status(){},trace(){}}
  beginSession(lab)
  share(lab)
  lab.synced('first')
  return lab
}
const clients=await Promise.all([create(),create()])
try {
  for (const [i,l] of clients.entries()) {
    assert(l.game.bottles.reserve(l.chair))
    l.chair.group.position.x=i+1
    l.chair.mode='held'
    l.shared.push(id,l.shared.adapters.get(id).read())
  }
  const send=clients.map(l=>l.shared.leases.get(id).frame)
  for (const [i,l] of clients.entries()) {
    const peer=clients[1-i].identity
    l.message({id:peer.session,account:peer.account},send[1-i])
  }
  const owner=clients.map(l=>l.identity.session).sort()[0]
  for (const l of clients) assert.equal(l.shared.leases.get(id).owner,owner)
  const active=clients.find(l=>l.identity.session===owner)
  const sendAgain=()=>active.shared.push(id,active.shared.adapters.get(id).read())
  sendAgain()
  assert.equal(active.shared.leases.get(id).sequence,1)
  active.shared.progress()
  sendAgain()
  assert.equal(active.shared.leases.get(id).sequence,2)
  assert.equal(clients[0].chair.group.position.x,clients[1].chair.group.position.x)
  console.log('Reserva simultánea de silla OK')

  const observer=clients.find(l=>l!==active)
  const peer={id:owner,account:active.identity.account}
  const first=observer.shared.leases.get(id).frame
  const start=first.value.p[0]
  const next={...first,sequence:3,stamp:first.stamp+66,
    value:{...first.value,p:[start+1,0,0],q:[0,0,1,0]}}
  observer.message(peer,next)
  observer.message(peer,{...first,sequence:2})
  const samples=observer.shared.leases.get(id).samples
  const halfway=next.stamp+samples.at(-1).base+50-33
  assert(observer.shared.progress(halfway))
  assert(Math.abs(observer.chair.group.position.x-start-.5)<1e-6)
  assert(Math.abs(observer.chair.group.quaternion.z-Math.SQRT1_2)<1e-6)
  observer.shared.progress(halfway+100)
  assert.equal(observer.chair.group.position.x,start+1)
  assert(!observer.shared.progress(halfway+200))
  console.log('Movimiento y giro interpolados con una muestra fuera de orden OK')
} finally { clients.forEach(l=>l.disconnect()) }
