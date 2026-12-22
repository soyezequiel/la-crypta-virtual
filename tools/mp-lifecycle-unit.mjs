import {test} from 'node:test'
import {getEventListeners} from 'node:events'
import {generateSecretKey,finalizeEvent} from 'nostr-tools/pure'
import {authorize,kinds} from '../src/multiplayer/identity.js'
import {mesh} from '../src/multiplayer/mesh.js'
import assert from 'node:assert/strict'
import {createLifecycle} from '../src/multiplayer/core/lifecycle.js'

test('single release, idempotent and independent sessions',()=>{
  const a=createLifecycle(),b=createLifecycle()
  let n=0
  a.add(()=>n++)
  b.add(()=>n++)
  a.dispose()
  a.dispose()
  assert.equal(n,1)
  assert.ok(a.signal.aborted)
  assert.ok(!b.signal.aborted)
  b.dispose()
  assert.equal(n,2)
})

test('LIFO, reentry and ordered restoration, even after a failure',async()=>{
  const reports=[],life=createLifecycle(e=>reports.push(e)),order=[]
  life.add(()=>order.push('people'))
  life.add(()=>order.push('shared'))
  life.after(()=>order.push('restore'))
  life.add(()=>{throw Error('expected')})
  life.add(()=>{order.push('environment');life.dispose()})
  life.after(()=>order.push('night'))
  const done=life.dispose()
  assert.deepEqual(order,['environment','shared','people','restore','night'])
  await done
  assert.equal(life.errors[0].message,'expected')
  assert.deepEqual(reports,life.errors)
})

test('rollback on incomplete initialization preserves original exception',()=>{
  const life=createLifecycle(()=>{})
  const resource=new Set([1,2])
  assert.throws(()=>life.initialize(()=>{
    life.add(()=>resource.delete(1))
    life.add(()=>{throw Error('cleanup')})
    life.add(()=>resource.delete(2))
    throw Error('setup')
  }),/setup/)
  assert.equal(resource.size,0)
  assert.equal(life.errors.length,1)
  assert.throws(()=>life.initialize(()=>assert.fail()),/closed/)
})

test('async release does not delay synchronous cleanup or lose rejections',async()=>{
  const life=createLifecycle(()=>{})
  const {promise,resolve}=Promise.withResolvers()
  let ran=false
  life.add(()=>ran=true)
  life.add(async()=>{await promise;throw Error('async')})
  const closing=life.dispose()
  assert.ok(ran)
  assert.equal(life.dispose(),closing)
  resolve()
  await closing
  assert.equal(life.errors[0].message,'async')
})

test('close during initialization aborts listeners and releases late results immediately',async()=>{
  const life=createLifecycle(),target=new EventTarget(),events=[]
  target.addEventListener('change',()=>events.push('event'),{signal:life.signal})
  const late=Promise.resolve().then(()=>life.add(()=>events.push('late')))
  life.initialize(()=>{
    life.add(()=>events.push('before'))
    life.dispose()
    life.add(()=>events.push('during'))
  })
  target.dispatchEvent(new Event('change'))
  await late
  life.after(()=>events.push('after'))
  assert.deepEqual(events,['before','during','late','after'])
})

test('rollback also covers rejected asynchronous setup',async()=>{
  const life=createLifecycle()
  const released=[]
  await assert.rejects(life.initialize(async()=>{
    life.add(()=>released.push(1))
    await Promise.resolve()
    life.add(()=>released.push(2))
    throw Error('download')
  }),/download/)
  assert.deepEqual(released,[2,1])
})

test('a cancelled extension lookup cannot request a signature later',async()=>{
  const controller=new AbortController()
  const key=Promise.withResolvers()
  let count=0
  const pending=authorize('test',{getPublicKey:()=>key.promise,signEvent:()=>count++},controller.signal)
  controller.abort()
  key.resolve('account')
  await assert.rejects(pending,{name:'AbortError'})
  assert.equal(count,0)
})

test('closing during ICE cancels both timeout and listener, including a relay retry',async t=>{
  const topic='local'
  const identities=await Promise.all([0,1].map(()=>{
    const key=generateSecretKey()
    return authorize(topic,{signEvent:e=>finalizeEvent(e,key)})
  }))
  const [identity,other]=identities.sort((a,b)=>a.session<b.session?-1:1)
  const life=createLifecycle()
  const nativeWS=globalThis.WebSocket,nativePC=globalThis.RTCPeerConnection
  t.after(()=>{
    life.dispose()
    for(const visitor of identities) visitor.close()
    globalThis.WebSocket=nativeWS
    if (nativePC) globalThis.RTCPeerConnection=nativePC
    else delete globalThis.RTCPeerConnection
  })
  const timers=new Map()
  t.mock.method(globalThis,'setTimeout',(fn,ms)=>{timers.set(fn,ms);return fn})
  t.mock.method(globalThis,'clearTimeout',id=>timers.delete(id))
  globalThis.WebSocket=class {
    static OPEN=1
    readyState=1
    bufferedAmount=0
    send(){}
    close(){this.readyState=3}
  }
  globalThis.RTCPeerConnection=class extends EventTarget {
    addTransceiver(){return {sender:{}}}
    createDataChannel(){return {close(){this.closed=true}}}
    async createOffer(){return {type:'offer',sdp:''}}
    async setLocalDescription(sdp){this.localDescription=sdp}
    close(){this.closed=true}
  }
  const lab={lifecycle:life,identity,topic,relays:['one','two'],profile:{name:'test'}}
  const network=mesh(lab,{})
  const [a,b]=network.sockets.values()
  const presence=other.sign(kinds.presence,{grant:other.grant,name:'other'})
  const packet={data:JSON.stringify(['EVENT','live',presence])}
  const deliver=b.onmessage
  deliver(packet)
  await new Promise(resolve=>setImmediate(resolve))
  const {pc,channel,motion}=network.peers.get(other.session)
  a.onclose()
  const ice='icegatheringstatechange'
  assert.equal(getEventListeners(pc,ice).length,1)
  assert.deepEqual([...timers.values()],[3500,1000])
  await life.dispose()
  deliver(packet)
  assert.equal(timers.size,0)
  assert.equal(getEventListeners(pc,ice).length,0)
  assert.ok(pc.closed && channel.closed && motion.closed)
  assert.equal(network.peers.size+network.sockets.size,0)
  assert.equal(b.readyState,3)
  assert.deepEqual(life.errors,[])
})

test('a retained lifecycle releases references to both cleanup queues',{skip:!global.gc},async()=>{
  const life=createLifecycle()
  function attach(){
    const resource={}
    life.add(()=>resource)
    life.after(()=>resource)
    return new WeakRef(resource)
  }
  const ref=attach()
  await life.dispose()
  await new Promise(resolve=>setImmediate(resolve))
  global.gc()
  assert.equal(ref.deref(),undefined)
  assert.ok(life.closed)
})
