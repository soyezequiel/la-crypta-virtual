import {beginSession} from '../src/multiplayer/session.js'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {generateSecretKey,finalizeEvent} from 'nostr-tools/pure'
import {authorize} from '../src/multiplayer/identity.js'
import {share,poseOf} from '../src/multiplayer/shared.js'
import {floor} from './mp-floor.js'

const epoch=Date.now(),wall=Date.now
let now=0,skew=0
Date.now=()=>epoch+now+skew
const topic='cross'
async function client(){
  const key=generateSecretKey()
  const identity=await authorize(topic,{signEvent:e=>finalizeEvent(e,key)})
  const chair={chair:true,group:new Group(),mode:'home',velocity:new Vector3(),spin:new Vector3()}
  const game={doors:{list:[]},bottles:{chairs:[chair]},viewer:{resetView(){}},wake(){}}
  const events=[]
  const lab={identity,topic,game,chair,events,objects:new Map([['chair',chair]]),ids:new Map([[chair,'chair']]),
    generation:'initial',mesh:{peers:new Map(),publish:e=>events.push(e),broadcast(){}},trace(){},status(){}}
  beginSession(lab)
  share(lab)
  lab.synced('first')
  floor(lab,()=>now)
  lab.pair()
  return lab
}
const sample=c=>c.game.bottles.containers.map(b=>({...poseOf(b),v:b.velocity.toArray(),w:b.spin.toArray()}))
async function trial({offset=0,delay=0,lag=0,contact=true,clockGap=0}={}){
  now=0
  const clients=await Promise.all([client(),client(),client()])
  const [a,b,c]=clients
  try{
    if(clockGap)for(const peer of clients)peer.environment={
      flightClock:()=>({clock:a.identity.session,offset:peer===b?-clockGap:0}),
      peerTime:()=>epoch+now
    }
    a.fire('chair',[-1,0,2],[4,0,0])
    now=lag
    skew=clockGap
    b.fire('right',[1,offset,2],[-4,0,0])
    skew=0
    const [left,right]=[a.events[0],b.events[0]]
    c.event(right)
    now+=delay
    for(const peer of clients)peer.flights.update()
    a.event(right);b.event(left);c.event(left);c.event(right)
    let previous=delay+lag
    for(const t of [300,400,500]){
      for(const [i,peer] of clients.entries()){
        for(let n=previous;n<t;n+=[7,31,66][i]){
          now=n
          peer.flights.update()
        }
        now=t
        peer.flights.update()
      }
      const state=sample(a)
      previous=t
      assert.deepEqual(sample(b),state,'Los lanzadores difieren en vuelo a los '+t+' ms')
      assert.deepEqual(sample(c),state,'El observador difiere en vuelo a los '+t+' ms')
      if(t===400){
        const [l,r]=state
        console.log('desvío',offset,'demora',delay,'desfase',lag,'relojes',clockGap,'ms · velocidad x',l.v[0],r.v[0])
        if(contact)assert(l.v[0]<0 && r.v[0]>0 && l.p[0]<r.p[0],'Se atravesaron sin rebotar')
        else assert(l.v[0]>0 && r.v[0]<0 && l.p[0]>r.p[0])
      }
    }
    // Withhold the signed rest events until every client has independently
    // simulated the landing. Compare the whole pose before any correction.
    for(now=510;now<12000;now+=10){
      for(const [i,peer] of clients.entries()) if(now%[10,30,50][i]===0)peer.flights.update()
      if(clients.every(peer=>peer.game.bottles.containers.every(o=>o.mode==='rest')))break
    }
    assert(now<12000)
    assert.deepEqual(sample(a),sample(b))
    assert.deepEqual(sample(a),sample(c))
    const ends=clients.flatMap(c=>c.events).filter(e=>JSON.parse(e.content).value.landing)
    assert.equal(ends.length,2)
    assert.equal(new Set(ends.map(e=>e.pubkey)).size,contact?1:2)
    for(const end of ends){
      const {object,previous,value}=JSON.parse(end.content)
      assert.equal(previous,object==='chair'?left.id:right.id)
      assert.equal(value.landing,previous)
      for(const peer of clients)peer.event(end)
    }
    for(const peer of clients)assert(!peer.flights.has('chair')&&!peer.flights.has('right'))
  } finally {clients.forEach(c=>c.disconnect())}
}
async function lateObserver(delay,height){
  now=0
  const clients=await Promise.all([client(),client(),client()])
  const [a,b,c]=clients
  try{
    a.fire('chair',[-1,0,height],[4,0,0])
    b.fire('right',[1,0,height],[-4,0,0])
    a.event(b.events[0]);b.event(a.events[0]);c.event(a.events[0])
    for(now=0;now<delay;now+=20){
      for(const peer of clients)peer.flights.update()
    }
    for(const peer of clients)peer.flights.update()
    assert.deepEqual(sample(a),sample(b))
    assert(a.chair.group.position.x<0 && c.chair.group.position.x>0)
    c.event(b.events[0])
    c.flights.update()
    const distance=()=>c.objects.get('right').group.position.x-c.chair.group.position.x
    const visible=[distance()]
    let matched=false
    const sent=new Set()
    for(;now<15000;now+=20){
      for(const peer of clients)peer.flights.update()
      if(now<delay+350)visible.push(distance())
      if(!sent.size && now>=delay+(delay===800?360:900) && !matched){
        assert.deepEqual(sample(a),sample(c),'La corrección debe coincidir antes del resultado firmado')
        matched=true
      }
      if(!matched)continue
      for(const peer of clients)for(const end of peer.events.slice(1)){
        if(sent.has(end.id))continue
        sent.add(end.id)
        for(const client of clients)client.event(end)
      }
      if(clients.every(c=>!c.flights.has('chair')&&!c.flights.has('right')))break
    }
    assert(matched && now<15000)
    assert.deepEqual(sample(a),sample(b))
    assert.deepEqual(sample(a),sample(c))
    assert(a.chair.group.position.x<0 && a.objects.get('right').group.position.x>0)
    assert(Math.min(...visible)<.4 && visible[0]>.6 && visible.at(-1)>.7,visible.join(','))
    console.log('Demora',delay,'ms · rebote visible, física y resultado idénticos antes de la confirmación')
  }finally{clients.forEach(c=>c.disconnect())}
}
try{
  await trial()
  await trial({offset:.04,delay:85})
  await trial({delay:270})
  await trial({lag:25,delay:160})
  await trial({lag:25,delay:265})
  await trial({lag:25,delay:265,clockGap:4000})
  await trial({offset:.42,contact:false})
  await lateObserver(800,2)
  await lateObserver(2000,24)
}finally{Date.now=wall}
