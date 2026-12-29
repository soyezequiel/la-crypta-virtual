import {beginSession} from '../src/multiplayer/session.js'
import {generateSecretKey,finalizeEvent} from 'nostr-tools/pure'
import {authorize} from '../src/multiplayer/identity.js'
import {share} from '../src/multiplayer/shared.js'
import {recordPose,samplePose} from '../src/multiplayer/motion.js'
import {Group,Vector3} from 'three'
import assert from 'node:assert/strict'

const poses=[]
const place=(x,stamp,received,relayed=false)=>recordPose(poses,{x,y:0,z:0,stamp},relayed,received)
function position(now) {
  const {from,to,fraction}=samplePose(poses,now)
  return from.x+(to.x-from.x)*fraction
}
place(0,0,10)
place(.1,33,45)
assert.equal(position(45),0)
assert(position(62)>0 && position(62)<.1)
place(.2,66,73)
place(.3,99,73)
let previous=0
for(let t=73;t<245;t+=8){
  const next=position(t)
  assert(next>=previous && next-previous<.1)
  previous=next
}
assert.equal(previous,.3)
place(.9,330,365)
assert.equal(position(365),.3)
assert(position(398)>.3 && position(398)<.9)
assert.equal(position(500),.9)
place(1.5,530,570,true)
assert.equal(position(570),.9)
assert(position(670)>1 && position(670)<1.5)
assert.equal(position(820),1.5)
place(9,560,860)
assert.equal(position(860),9)
console.log('Avatares · ráfagas, pausa de red, conexión limitada y cambio de sala OK')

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
