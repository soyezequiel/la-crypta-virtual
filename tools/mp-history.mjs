import assert from 'node:assert/strict'
import {generateSecretKey,finalizeEvent} from 'nostr-tools/pure'
import {authorize,kinds} from '../src/multiplayer/identity.js'
import {history,journal} from '../src/multiplayer/ledger.js'

const topic = 'test-world'
const accounts = await Promise.all([1,2].map(()=>{
  const key = generateSecretKey()
  return authorize(topic,{signEvent:e=>finalizeEvent(e,key)})
}))
const change = (account,previous,value) => account.sign(kinds.change,{
  generation:'initial',object:'seat',grant:account.grant,previous,value
})
const [left,right] = accounts.map((a,i)=>change(a,null,i)).sort((a,b)=>a.id<b.id?-1:1)
const follow = change(accounts[0],left.id,3)
const dead = change(accounts[1],right.id,4)
function* permutations(events) {
  if (!events.length) yield []
  for (const event of events) {
    for (const rest of permutations(events.filter(e=>e!==event))) yield [event,...rest]
  }
}
for (const events of permutations([left,right,dead,follow])) {
  let result, applications=0
  const lab = {topic,generation:'initial',objects:new Set(['seat'])}
  const log = history(lab,NumberCheck,(_,value)=>{result=value;applications++})
  function NumberCheck(id,value){return Number.isFinite(value)}
  for (const event of events) log.ingest(event)
  const before = applications
  for (const event of events) log.ingest(event)
  assert.equal(before,applications)
  assert.equal(result,3)
  assert.equal(log.head('seat'),follow.id)
  assert(!lab.incomplete)
  log.reset('reset')
  assert(!log.ingest(left))
  assert.equal(log.head('seat'),null)
  log.reset('initial')
  log.ingest(follow)
  assert(lab.incomplete)
  log.ingest(left)
  assert(!lab.incomplete)
}
console.log('24 órdenes con dos ramas, duplicados, dependencias y restauración OK')
globalThis.localStorage = {
  setItem(k,v){this[k]=v},getItem(k){return this[k]},removeItem(k){delete this[k]}
}
const lab = {topic,identity:accounts[0],generation:'initial',objects:new Set(['seat']),
  mesh:{broadcast(){},publish(){}},trace(){},status(){}}
let saved
const open = ()=>journal(lab,()=>true,(_,v)=>saved=v)
let log=open()
lab.synced('first')
assert(log.commit('seat',42))
const [e]=log.events.values()
log.receive(e,'first')
log.receive(e,'first')
assert(lab.pending)
log.close()
saved=null
lab.identity=accounts[1]
log=open()
lab.synced('second')
assert.equal(saved,42)
assert(lab.pending)
log.receive(e,'second')
assert(lab.pending)
log.receive(e,'first')
assert(!lab.pending)
log.close()
assert(!Object.keys(localStorage).some(k=>k.startsWith(topic)))
console.log('Reapertura con cambio pendiente, relectura de dos relés y limpieza OK')

// Only exercise the checkpoint callback. No simulated time needs to elapse
// for signatures or WebSocket traffic.
const realInterval=globalThis.setInterval,realNow=Date.now
const published=[]
let checkpoint
lab.mesh.peers=new Map()
lab.mesh.publish=event=>published.push(event)
try {
  globalThis.setInterval=(fn,ms)=>{
    if (ms===60000) checkpoint=fn
  }
  log=open()
  lab.synced('first')
  for (const value of [5,7]) {
    assert(log.commit('seat',value))
    const event=log.heads.get('seat')
    log.receive(event,'first')
    log.receive(event,'second')
  }
  checkpoint()
  checkpoint()
  const snapshots=published.filter(e=>e.kind===kinds.snapshot)
  assert.equal(snapshots.length,1)
  const [sample]=snapshots
  log.close()
  saved=null
  log=open()
  Date.now=()=>realNow()+86400000
  log.receive({...structuredClone(sample),sig:'0'.repeat(128)})
  assert.equal(saved,null)
  lab.topic='different-map'
  log.receive(structuredClone(sample))
  assert.equal(saved,null)
  lab.topic=topic
  log.receive(structuredClone(sample))
  assert.equal(saved,7)
  assert.equal(log.events.size,2)
  console.log('Instantánea, firma inválida, mapa incompatible y lectura al día siguiente OK')
} finally {
  log.close()
  globalThis.setInterval=realInterval
  Date.now=realNow
}
