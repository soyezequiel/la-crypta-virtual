import {beginSession} from '../src/multiplayer/session.js'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {generateSecretKey,finalizeEvent} from 'nostr-tools/pure'
import {authorize} from '../src/multiplayer/identity.js'
import {share,poseOf} from '../src/multiplayer/shared.js'
import {floor} from './mp-floor.js'
async function run(hz,chain=false){
  const key=generateSecretKey(),topic='flights'
  const identity=await authorize(topic,{signEvent:e=>finalizeEvent(e,key)})
  const chair={chair:true,group:new Group(),mode:'home',velocity:new Vector3(),spin:new Vector3()}
  const game={doors:{list:[]},bottles:{chairs:[chair]},viewer:{resetView(){}},wake(){}}
  const events=[]
  const lab={identity,topic,game,chair,objects:new Map([['chair',chair]]),ids:new Map([[chair,'chair']]),
    generation:'initial',mesh:{peers:new Map(),publish:e=>events.push(e),broadcast(){}},trace(){},status(){}}
  let now=0
  beginSession(lab)
  share(lab)
  lab.synced('first')
  floor(lab,()=>now)
  try{
    if(chain)lab.chain()
    lab.throwChair(chain?8:3)
    assert(!lab.shared.begin('chair'))
    for(let i=1;i<15*hz && lab.flights.has('chair');i++){
      now=i*1000/hz
      lab.flights.update()
    }
    if(chain){
      assert.equal(events.length,4)
      assert.equal(lab.objects.get('vessel/candle').mode,'broken')
      return [...lab.objects.values()].map(poseOf)
    }
    assert.equal(events.length,2)
    const first=JSON.parse(events[0].content)
    assert.deepEqual(first.value.flight.velocity,[3,0,1.1])
    assert.equal(JSON.parse(events[1].content).previous,events[0].id)
    assert.equal(chair.mode,'rest')
    assert(chair.group.position.x>1)
    const end=poseOf(chair)
    lab.shared.log.reset('initial')
    lab.shared.restore()
    lab.event(events[1])
    assert(lab.incomplete)
    lab.event(events[0])
    assert(!lab.flights.has('chair'))
    assert.deepEqual(poseOf(chair),end)
    lab.shared.log.reset('initial')
    lab.shared.restore()
    lab.event(events[0])
    assert(lab.flights.has('chair'))
    now+=500
    lab.flights.update()
    assert(chair.group.position.x>0)
    lab.event(events[1])
    assert.deepEqual(poseOf(chair),end)
    assert(!lab.flights.has('chair'))
    first.value.flight.velocity=[100,0,0]
    assert(!lab.shared.log.commit('chair',first.value))
    const result=poseOf(chair)
    lab.throwChair()
    const stale=events.at(-1)
    assert(lab.flights.has('chair'))
    const {log}=lab.shared
    const generation='a'.repeat(64)
    log.reset('initial',generation,true)
    lab.shared.restore(true)
    lab.event(stale)
    lab.event(events[1])
    assert(!lab.flights.has('chair'))
    assert(!lab.incomplete)
    assert.equal(log.head('chair'),null)
    assert.equal(chair.mode,'home')
    assert.equal(chair.velocity.lengthSq()+chair.spin.lengthSq(),0)
    lab.throwChair()
    const next=events.at(-1)
    assert.equal(JSON.parse(next.content).generation,generation)
    assert.equal(JSON.parse(next.content).previous,null)
    // On a late join the new throw can arrive before the signed reset.
    log.reset('initial')
    lab.shared.restore()
    lab.event(next)
    assert(!lab.flights.has('chair'))
    log.reset('initial',generation,true)
    log.retryDeferred()
    assert(lab.flights.has('chair'))
    return result
  }finally{lab.disconnect()}
}
const expected=await run(60)
for(const hz of [5,24,30,90,144,240])assert.deepEqual(await run(hz),expected)
console.log('Vuelo · mismo reposo y giro de 5 a 240 Hz, impulso inválido rechazado OK')
const chain=await run(60,true)
for(const hz of [5,24,90,144])assert.deepEqual(await run(hz,true),chain)
console.log('Silla, botella y vela · mismos impactos y rotura de 5 a 144 Hz OK')
