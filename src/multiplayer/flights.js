import {advance} from '../bottle-collisions.js'
import {finite} from './shared.js'
import {remember,rewind,historyFrames,hz} from './flight-history.js'

// One fixed clock for the physics of a release. The renderer may miss frames.
// The signed rest pose reconciles differences in moving doors and other props.
const wallTime=performance.now.bind(performance)
const frameAt=ms=>Math.floor(ms*hz/1000)
const silent=()=>{}
const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0
export function flights(lab,clock=()=>performance.now()) {
  const {game,objects,ids,identity,shared}=lab
  const {bottles}=game
  const {adapters,leases,log}=shared
  const active=new Map()
  let epoch,rewindTo=Infinity,catchingUp=false,lastUpdate
  const has=id=>active.has(id)
  function valid(id,value,event) {
    const f=value.flight, b=objects.get(id)
    return f?.v===1 && b?.shape && value.mode===(b.cup?'loose':'free') &&
      Number.isSafeInteger(f.at) && Math.abs(f.at-event.created_at*1000)<2000 &&
      (f.clock===undefined || (typeof f.clock==='string' && /^[a-f0-9]{64}$/.test(f.clock) &&
        Number.isSafeInteger(f.offset) && Math.abs(f.offset)<=60000)) &&
      finite(f.p,3) && finite(f.velocity,3,36) && finite(f.spin,3,36) &&
      Math.hypot(...f.velocity)<=35 && Math.hypot(...f.spin)<=35 &&
      typeof f.thrown==='boolean'
  }
  bottles.released=(b,thrown)=>{
    const id=ids.get(b), lease=leases.get(id)
    if (lease?.owner!==identity.session) return false
    const value=adapters.get(id).read()
    value.flight={v:1,at:Date.now(),p:b.group.position.toArray(),velocity:b.velocity.toArray(),
      spin:b.spin.toArray(),thrown}
    const reference=lab.environment?.flightClock?.()
    if (reference) Object.assign(value.flight,reference)
    return log.commit(id,value,lease.previous)
  }
  function start(id,value,event) {
    const b=objects.get(id), f=value.flight
    adapters.get(id).write(value,false,event)
    b.group.position.fromArray(f.p)
    b.group.quaternion.fromArray(value.q).normalize()
    b.velocity.fromArray(f.velocity)
    b.spin.fromArray(f.spin)
    b.mode='free'
    b.area=null
    b.quiet=b.delay=0
    const wall=Date.now()
    // A signed offset puts simultaneous throws on the same timeline even
    // when viewers have different round-trip times to the throwers.
    const origin=f.clock??event.pubkey
    const at=f.at+(f.clock?f.offset:0)
    const local=clock()
    const age=Math.max(-50,(lab.environment?.peerTime(origin)??wall)-at)
    if (!active.size) {
      epoch={origin,base:at+age-local}
      lastUpdate=local
      catchingUp=false
      rewindTo=Infinity
    }
    const present=epoch.base+local
    const aligned=origin===epoch.origin || !f.clock && Math.abs(present-at-age)<50
    const frame=frameAt(aligned && at<=present+100?at:present-age)
    const group={frame,leader:event,excluded:new Set(),live:lab.loaded && !lab.incomplete}
    // Spread a late live collision across display frames. Loading history
    // or returning after a long pause should simply catch up to the present.
    if (active.size && age>350 && age<=2000 && group.live && !globalThis.document?.hidden)
      catchingUp=true
    rewindTo=Math.min(rewindTo,frame)
    active.set(id,{b,id,event,previous:event.id,group,tick:0,thrown:f.thrown,history:[]})
    game.wake()
  }

  function join(group,other) {
    if (group===other) return
    if (other.leader.id<group.leader.id) group.leader=other.leader
    for (const id of other.excluded) group.excluded.add(id)
    for (const run of active.values()) if (run.group===other || run.group===group) {
      run.group=group
      run.history=null
      run.stopped=undefined
    }
  }
  function step(run,present,queue) {
    const {b,group,event}=run
    remember(run)
    const targets=bottles.containers.filter(o=>{
      const id=ids.get(o)
      const flight=active.get(id)
      return !leases.has(id) && (flight?flight.group.frame===group.frame:!group.excluded.has(id))
    })
    const speed=b.velocity.length()
    const repeating=group.frame<run.replayedUntil
    const test=!repeating && group.live && run.thrown && speed>=3.6 && run.tick<hz*1.8 && event.pubkey!==identity.session &&
      present-group.frame<hz*.35
    const from=test && b.group.position.toArray()
    const contact=advance(b,1/hz,bottles.nearby,targets,repeating?silent:bottles.impact,null,other=>{
      const id=ids.get(other)
      if (has(id)) return join(group,active.get(id).group)
      run.history=null
      const child={b:other,id,event,previous:log.head(id),group,tick:0,thrown:run.thrown}
      active.set(id,child)
      queue.push(child)
    })
    // Static ground and wall bounces are reversible. Never replay breakage
    // or an interaction that has already moved a third object.
    if (b.mode==='broken' || (contact && b.onHit)) run.history=null
    if (test) lab.impact?.(lab.mesh.peers.get(event.pubkey),{
      id:run.id,throwId:event.id,from,speed,value:{p:b.group.position.toArray()}
    })
    run.tick++
    if (b.group.position.z< -2 && !b.cup) bottles.reset(b)
    if (b.mode==='free') {
      // Stop contact jitter on uneven surfaces, using physics time only.
      if (b.velocity.lengthSq()>.28**2 || b.spin.lengthSq()>.45**2) run.anchor=null
      else if (!run.anchor || run.anchor.distanceToSquared(b.group.position)>.017**2 ||
          run.rotation.angleTo(b.group.quaternion)>.05) {
        run.anchor=b.group.position.clone()
        run.rotation=b.group.quaternion.clone()
        run.since=run.tick
      } else if (run.tick-run.since>=hz) b.mode='rest'
      if (run.tick>=hz*12) b.mode='rest'
      if (b.mode==='rest') {b.velocity.setScalar(0);b.spin.setScalar(0)}
    }
    if (b.cup) b.sync()
    b.moving=true
  }
  function finish(run,now) {
    if (!lab.loaded || lab.incomplete || lab.disconnecting) return
    // The same browser confirms both halves of a collision. Keep each
    // object's own signed predecessor even when the other throw wins.
    run.stopped??=now
    const author=run.group.leader.pubkey
    if (author!==identity.session) {
      const rank=[...lab.mesh.peers.keys()].filter(id=>id<identity.session && id!==author).length
      if (now-run.stopped<450+rank*180) return
    }
    const value=adapters.get(run.id).read()
    value.landing=run.event.id
    log.commit(run.id,value,run.previous)
  }
  function update() {
    if (!active.size) return false
    if (!lab.loaded || lab.incomplete) return false
    const now=clock(),present=frameAt(epoch.base+now)
    if (rewindTo!==Infinity) {
      for (const run of active.values()) rewind(run,rewindTo)
      rewindTo=Infinity
    }
    // Use object order, not arrival order. Only compare bodies at the same
    // instant. Older launches catch up before the next launch joins them.
    const queue=[...active.values()]
    let frame=Math.min(...queue.map(r=>r.group.frame))
    const elapsed=now-lastUpdate
    lastUpdate=now
    if (elapsed>350 || present-frame>historyFrames) catchingUp=false
    const budget=catchingUp?Math.max(6,Math.ceil(elapsed*hz/1000)+5):hz
    const until=Math.min(frame+budget,present)
    // A single step may need to load all the floor triangles under both
    // bodies. Yield between complete steps, never in the middle of a pair.
    const deadline=catchingUp?wallTime()+2:Infinity
    for (;frame<until;frame++) {
      queue.sort(byId)
      for (const run of queue) {
        if (run.group.frame===frame && run.b.mode==='free') step(run,present,queue)
      }
      for (const run of queue) if (run.group.frame===frame) run.group.frame++
      if (catchingUp && wallTime()>=deadline) {frame++;break}
    }
    if (frame>=present) catchingUp=false
    const moving=new Set()
    for (const run of active.values()) if (run.b.mode==='free') moving.add(run.group)
    for (const run of [...active.values()].reverse()) if (!moving.has(run.group)) finish(run,now)
    return true
  }
  function cancel(id) {
    for (const run of active.values()) run.group.excluded.add(id)
    active.delete(id)
  }
  lab.flights=bottles.flights={valid,start,has,active:b=>has(ids.get(b)),update,
    cancel,clear:()=>active.clear()}
  const disconnect=lab.disconnect
  lab.disconnect=()=>{
    active.clear()
    delete bottles.released
    delete bottles.flights
    delete lab.flights
    disconnect()
  }
}
