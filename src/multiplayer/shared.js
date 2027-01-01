import {journal} from './ledger.js'
import {Quaternion} from 'three'
import {motionInterval,recordMotion,sampleMotion} from './motion.js'

export function finite(list,n,limit=100) {
  return Array.isArray(list) && list.length===n && list.every(x=>Number.isFinite(x) && Math.abs(x)<limit)
}
export function poseOf(body) {
  return {p:body.group.position.toArray(),q:body.group.quaternion.toArray(),mode:body.mode}
}
export function validBody(value) {
  return value && finite(value.p,3) && finite(value.q,4,2) &&
    Math.abs(Math.hypot(...value.q)-1)<.01 && ['free','held','rest','home','stored','broken'].includes(value.mode)
}
export function applyBody(body,value,remote=false) {
  if((body.table||body.food)&&value.mode==='home'){
    body.group.position.copy(body.home)
    body.group.quaternion.copy(body.rotation)
  }else{
    body.group.position.fromArray(value.p)
    body.group.quaternion.fromArray(value.q)
  }
  if(body.chair)body.concealed=value.mode==='stored'&&value.concealed===true
  body.mode = remote ? 'remote' : value.mode
  body.group.visible=!['broken','stored'].includes(value.mode)&&!(body.stowed&&value.mode==='home')
  body.velocity.setScalar(0)
  body.spin.setScalar(0)
  body.area = null
  body.moving = true
}

export function share(lab) {
  const {game,identity,mesh,objects,ids} = lab
  const {doors,bottles,wake,viewer} = game
  const leases = new Map()
  const adapters = new Map()
  const original = new Map()
  // Only a completed simulation frame may renew a moving object's lease.
  // Network timers can keep firing while the entire renderer is suspended.
  let frameNumber=0
  function progress(now=performance.now()) {
    frameNumber++
    let moving=false
    for (const [id,lease] of leases) {
      if (!lease.samples || lease.samples.length<2) continue
      const {from,to,fraction}=sampleMotion(lease.samples,now)
      const p=from.p.map((x,i)=>x+(to.p[i]-x)*fraction)
      const rotation=[]
      Quaternion.slerpFlat(rotation,0,from.q,0,to.q,0,fraction)
      adapters.get(id).write({...to,p,q:rotation},true,null,lease.owner)
      moving=true
    }
    return moving
  }
  const register = (id,adapter) => {
    adapters.set(id,adapter)
    original.set(id,lab.initial?.has(id)?lab.initial.get(id):adapter.read())
  }
  function refresh() {
    viewer.resetView()
    wake()
  }
  for (const door of doors.list) register(ids.get(door),{
    movingDoor:true,
    busy:()=>doors.dragging(door),
    read:()=>doors.dragging(door)?{open:door.open,stop:door.t,at:Date.now()}:door.open,
    valid:(v,_,e)=>typeof v==='boolean' || typeof v?.open==='boolean' &&
      (v.stop===undefined||Number.isFinite(v.stop)&&v.stop>=(door.parts[0].id==='kitchen'?-1:0)&&v.stop<=1) &&
      Number.isSafeInteger(v.at) && (!e||Math.abs(v.at-e.created_at*1000)<2000),
    write(v,_,event){
      if(doors.secondDrag?.door===door)doors.secondDrag=null
      if(doors.drag?.door===door){doors.drag=doors.secondDrag??null;doors.secondDrag=null}
      door.pressTarget=door.coast=0
      door.pushed=false
      // Old grouped events predate leaf IDs. A newer independent event
      // on the other leaf always wins over a legacy group snapshot.
      if(event&&door.legacyId&&!v.leaf&&!log.head(ids.get(door.twin))){
        door.twin.stop=v.stop
        door.twin.open=typeof v==='boolean'?v:v.open
      }
      door.stop=v.stop
      door.open=typeof v==='boolean'?v:v.open
      door.blocked=false
      const now=lab.environment?.peerTime(event?.pubkey)??Date.now()
      door.lastMotion=event?performance.now()-Math.max(0,now-v.at||0):undefined
    }
  })
  for(const control of game.home?.controls??[]){
    const id=ids.get(control)
    register(id,{
      fixedControl:true,motion:!!control.resettable,
      read:()=>control.initial,
      valid:control.valid,
      write:value=>control.apply(value)
    })
    control.commit=value=>log.commit(id,value)
  }
  function addBody(body) {
    register(ids.get(body),{
      motion:true,
      read:()=>({...poseOf(body),volume:body.liquid?.volume,...(body.roast?{roast:body.roast.read()}:{}),...(body.concealed?{concealed:true}:{})}),
      valid:(v,author,event)=>validBody(v) && (v.mode!=='broken'||!!body.parts) &&
        (!v.concealed||body.chair&&v.mode==='stored'&&lab.admin?.canConceal(author,v.avatar,event?.created_at)) &&
        (!body.roast||body.roast.valid(v.roast)) &&
        (!body.liquid || body.mug&&v.volume===undefined || Number.isFinite(v.volume) && v.volume>=0 && v.volume<1),
      write(value,remote,event,author) {
        if (bottles.held === body) bottles.disown()
        if (body.liquid) body.liquid.volume=value.volume
        if (body.mode==='broken' && value.mode!=='broken') body.reassemble?.()
        if (value.mode==='broken' && body.mode!=='broken') {
          body.group.position.fromArray(value.p)
          body.group.quaternion.fromArray(value.q)
          body.onHit?.(9,'stone')
        }
        applyBody(body,value,remote)
        body.roast?.write(value.roast,lab.environment?.peerTime(event?.pubkey??author))
      }
    })
  }
  for (const body of bottles.chairs) addBody(body)
  const life=lab.lifecycle
  life.add(()=>{
    lab.disconnecting=true
    delete doors.onIntent
    delete doors.reserve
    delete doors.canPush
    for(const control of game.home?.controls??[])delete control.commit
    delete bottles.reserve
    lab.ready=lab.resync=lab.message=null
  })
  // mesh.close still calls left. Suppress handoffs until all peers are gone.
  life.after(()=>{
    lab.left=null
    lab.disconnecting=false
    if (lab.shared) restore()
  })
  life.after(()=>{lab.shared=null})
  const log = journal(lab,(id,value,author,event)=>{
    const adapter=adapters.get(id)
    if (!adapter?.valid(value,author,event) || lab.blocked?.(author,event.created_at)) return false
    if (adapter.motion && value.flight!==undefined) return !!lab.flights?.valid(id,value,event)
    if (!adapter.motion) return true
    return adapter.busy ? !adapter.busy(value) : !['free','held'].includes(value.mode)
  },(id,value,event)=>{
    leases.delete(id)
    const adapter=adapters.get(id)
    lab.flights?.cancel(id)
    if (adapter.motion && value.flight) lab.flights.start(id,value,event)
    else if (adapter.applyLocal || value?.landing || event.pubkey !== identity.session || !lab.loaded) adapter.write(value,false,event)
    refresh()
  })
  function begin(id) {
    if (!lab.loaded || lab.incomplete || lab.disconnecting || lab.flights?.has(id)) return false
    if (!adapters.has(id)) return true
    if (leases.has(id)) return leases.get(id).owner===identity.session
    leases.set(id,{owner:identity.session,previous:log.head(id),sequence:0})
    return true
  }
  function push(id,value,reliable=false) {
    const lease = leases.get(id)
    if (lease?.owner !== identity.session || (!reliable && lease.sentFrame===frameNumber)) return
    lease.sentFrame=frameNumber
    lease.sentAt=performance.now()
    const frame = {type:'move',generation:log.generationFor(id),id,previous:lease.previous,sequence:++lease.sequence,
      stamp:lease.sentAt,value}
    mesh.broadcast(frame,!reliable && lease.sequence>1)
    lease.frame = frame
  }
  function finish(id,value) {
    const lease = leases.get(id)
    if (lease?.owner !== identity.session) return false
    leases.delete(id)
    return log.commit(id,value,lease.previous)
  }
  bottles.reserve = body => begin(ids.get(body))
  doors.reserve=door=>begin(ids.get(door))
  doors.canPush=door=>!leases.has(ids.get(door))
  doors.onIntent = door => {
    const id=ids.get(door)
    const value={open:door.open,at:Date.now(),...(door.legacyId?{leaf:true}:{}),...(door.stop==null?{}:{stop:door.stop})}
    door.lastMotion=performance.now()
    return leases.has(id)?finish(id,value):log.commit(id,value)
  }
  function receiveMove(peer,m) {
    const adapter = adapters.get(m.id)
    if(adapter?.fixedControl)return
    if (adapter?.movingDoor && (!Number.isFinite(m.value?.stop)||m.value.mode!==undefined))return
    if ((!adapter?.motion&&!adapter?.movingDoor) || lab.flights?.has(m.id) || m.generation !== log.generationFor(m.id) || m.previous !== log.head(m.id) ||
        !Number.isSafeInteger(m.sequence) || !adapter.valid(m.value,peer.account)) return
    const held = leases.get(m.id)
    if (objects.get(m.id)?.mode==='broken') return
    if (held && (held.owner < peer.id || held.owner === peer.id && held.sequence>=m.sequence)) return
    const lease={owner:peer.id,sequence:m.sequence,last:Date.now(),frame:m}
    leases.set(m.id,lease)
    // Scripted gestures, throws and signed releases have their own timelines.
    if (m.value.mode==='held' && !m.value.action) {
      lease.samples=held?.owner===peer.id && held.samples ? held.samples : []
      recordMotion(lease.samples,m.value,m.stamp)
      if (lease.samples.length>1) {
        wake()
        return
      }
    }
    adapter.write(m.value,true,null,peer.id)
    refresh()
  }
  function releasePeer(peer) {
    for (const [id,lease] of leases) {
      if (lease.owner !== peer.id) continue
      leases.delete(id)
      if (lab.disconnecting)continue
      const adapter=adapters.get(id)
      if(adapter?.movingDoor){
        // A grip preview has no signed release if its owner disconnects.
        // Return to the last confirmed angle, as a late joiner would.
        const event=log.events.get(log.head(id))
        adapter.write(event?JSON.parse(event.content).value:original.get(id),false,event)
        refresh()
        continue
      }
      // One successor resumes simulation. The others keep the last sample
      // until the successor sends its first motion or times out.
      const next=[identity.session,...[...mesh.peers.values()].filter(p=>p.id!==peer.id &&
        p.channel?.readyState==='open').map(p=>p.id)].sort()[0]
      if (next!==identity.session) {
        leases.set(id,{owner:next,last:Date.now(),sequence:0,frame:lease.frame})
        continue
      }
      const body = objects.get(id)
      if (body?.chair || id.startsWith('vessel/')) {
        body.mode='free'
        body.quiet=0
        begin(id)
        refresh()
      } else lab.orphan?.(id,lease)
    }
  }
  function send(peer) {
    lab.sendAdmin?.(peer)
    log.sync(peer)
    for (const lease of leases.values()) {
      if (lease.owner===identity.session && lease.frame && performance.now()-lease.sentAt<1000) mesh.transmit(peer,lease.frame)
    }
  }
  lab.ready = peer => {
    send(peer)
    lab.peerConnected?.(peer)
  }
  lab.resync = () => mesh.broadcast({type:'resync'})
  lab.left = peer=>{releasePeer(peer);lab.peerLeft?.(peer)}
  lab.message = (peer,m)=>{
    if (m.type==='pool-aim') return lab.poolAim?.receive(peer,m)
    if (m.type==='clock' || m.type==='time') return lab.clockMessage?.(peer,m)
    if (m.type === 'resync') return send(peer)
    if (m.type === 'change') {
      try {log.receive(m.event)} catch {return}
    } else if (m.type === 'move') receiveMove(peer,m)
    else lab.other?.(peer,m)
  }
  let nextInspection=0
  const timer = setInterval(()=>{
    const now=performance.now()
    lab.poolAim?.tick(now)
    if (now>=nextInspection) {
      lab.inspectWorld?.()
      nextInspection=now+80
    }
    for (const [id,lease] of leases) {
      if (lease.owner !== identity.session) {
        if (Date.now()-lease.last>5500) releasePeer({id:lease.owner})
        continue
      }
      const adapter = adapters.get(id)
      if (lab.incomplete) continue
      if (lease.sentFrame===frameNumber) {
        if (now-lease.sentAt>=80) wake()
        continue
      }
      // Contact jitter on uneven ground can continually clear the physics
      // sleep counter. Require a full second within the same small volume.
      const body = objects.get(id)
      if (body?.mode==='free' && body.velocity.length()<.28 && body.spin.length()<.45) {
        const p = body.group.position
        if (!lease.anchor || p.distanceTo(lease.anchor)>.017 ||
            body.group.quaternion.angleTo(lease.rotation)>.05) {
          lease.anchor=p.clone()
          lease.rotation=body.group.quaternion.clone()
          lease.since=performance.now()
        } else if (performance.now()-lease.since>1000) {
          body.mode='rest'
          body.velocity.setScalar(0)
          body.spin.setScalar(0)
          body.sync?.()
        }
      } else lease.anchor=null
      if(adapter.movingDoor&&!adapter.busy()){leases.delete(id);continue}
      const value = adapter.read()
      const last=lease.frame?.value
      if (last?.action && last.mode===value.mode) continue
      if (value.mode==='held' && last?.mode==='held' && now-lease.sentAt<500 &&
          value.p.every((x,i)=>x===last.p[i]) && value.q.every((x,i)=>x===last.q[i]) &&
          value.volume===last.volume && value.level===last.level && value.sips===last.sips) continue
      if (adapter.busy ? adapter.busy(value) : ['held','free'].includes(value.mode)) push(id,value)
      else finish(id,value)
    }
  },motionInterval)
  life.add(()=>clearInterval(timer))
  function restore(motionOnly=false) {
    lab.flights?.clear()
    leases.clear()
    if (motionOnly) {
      if (game.walker?.seated) game.walker.stand()
      bottles.cancel?.()
    }
    if (lab.slots) for (const [b,slot] of lab.slots) {
      b.home.copy(slot.home)
      b.tier=slot.tier
      b.unstacking=false
    }
    for (const [id,value] of original) {
      const adapter=adapters.get(id)
      if (motionOnly && !adapter.motion) continue
      const body=objects.get(id)
      if (motionOnly && body.type==='garden' && !value.concealed) {
        adapter.write({...value,mode:game.layout.active?'stored':'home'},false)
        continue
      }
      if (life.closed) life.run(()=>adapter.write(value,false))
      else adapter.write(value,false)
    }
    refresh()
  }
  lab.shared = {register,adapters,begin,push,finish,leases,log,restore,refresh,addBody,progress}
}
