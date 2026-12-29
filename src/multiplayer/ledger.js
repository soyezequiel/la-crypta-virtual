import {verifyEvent} from 'nostr-tools/pure'
import {kinds,validGrant,now,isKey} from './identity.js'

// Never take a verification flag from an event or persist it on a mutable
// object. Only the worker response path has access to this token.
const verifiedByWorker=Symbol()

function relayInbox(topic,receive,synced) {
  const queue=[]
  let worker,disabled=typeof Worker==='undefined',closed=false
  function close() {
    closed=true
    worker?.terminate()
    queue.length=0
  }
  function fallback() {
    worker?.terminate()
    worker=null
    disabled=true
    // The original envelopes are retained until verification completes.
    for (const {event,url} of queue.splice(0)) enqueue(event,url)
  }
  function deliver({data}) {
    if (closed || !worker) return
    const {event,url}=queue.shift()
    if (!event) return synced(url)
    try {
      if (event.kind===kinds.admin) return receive(event,url)
      for (const change of data) receive(change,url,verifiedByWorker)
    } catch { /* Ignore malformed relay data. */ }
  }
  function enqueue(event,url) {
    if (closed) return
    // Administrative decisions and end-of-history markers must not overtake
    // earlier changes, even when multiple relays are streaming concurrently.
    const verify=event?.kind===kinds.change || event?.kind===kinds.snapshot
    if (disabled || (!verify && !queue.length)) {
      if (!event) return synced(url)
      try {receive(event,url)} catch { /* Invalid payload. */ }
      return
    }
    queue.push({event,url})
    try {
      if (!worker) {
        worker=new Worker(new URL('./history-worker.js',import.meta.url),{type:'module'})
        worker.onmessage=deliver
        worker.onerror=worker.onmessageerror=fallback
      }
      worker.postMessage({topic,event:verify ? event : null})
    } catch { fallback() }
  }
  return {enqueue,close}
}

// Each object has its own chain. Resolve forks at their common parent,
// independent of relay delivery order or clock skew.
export function history(lab, accept, apply) {
  const branches = new Map()
  const heads = new Map()
  const events = new Map()
  const broken = new Set()
  const missing = new Set()
  const head = object => heads.get(object)?.id ?? null
  // A signed tidy-up starts new chains for throwable objects only. Keep
  // doors, lights and games on their existing house generation.
  let objectGeneration=lab.generation
  const movable=object=>!!lab.shared?.adapters.get(object)?.motion
  const generationFor=object=>movable(object)?objectGeneration:lab.generation
  function reset(generation,objects=generation,motionOnly=false) {
    lab.generation = generation
    objectGeneration=objects
    missing.clear()
    if (motionOnly) {
      for (const id of branches.keys()) if (movable(id)) {
        branches.delete(id)
        heads.delete(id)
      }
      for (const [id,event] of events) if (movable(JSON.parse(event.content).object)) {
        events.delete(id)
        broken.delete(id)
      }
      for (const event of events.values()) {
        const {previous}=JSON.parse(event.content)
        if (previous && !events.has(previous)) missing.add(previous)
      }
    } else {
      branches.clear()
      heads.clear()
      events.clear()
      broken.clear()
    }
    lab.incomplete=!!missing.size
  }
  function ingest(event,verification) {
    if (events.has(event.id)) return false
    const checked=verification===verifiedByWorker
    if (event.kind !== kinds.change || event.tags[0]?.[1] !== lab.topic ||
        event.created_at > now()+60 || (!checked && !verifyEvent(structuredClone(event)))) return false
    const data = JSON.parse(event.content)
    const {grant,object,value,previous,generation} = data
    if (generation !== generationFor(object) || !lab.objects.has(object) ||
        (previous !== null && !isKey(previous)) ||
        (!checked && validGrant(grant,lab.topic,event.created_at)?.session !== event.pubkey) ||
        !accept(object,value,grant.pubkey,event)) return false
    events.set(event.id,event)
    if (value?.mode==='broken') broken.add(event.id)
    if (previous && !events.has(previous)) missing.add(previous)
    missing.delete(event.id)
    if (lab.incomplete!==!!missing.size) {
      lab.incomplete=!!missing.size
      if (!lab.incomplete) lab.game?.wake?.()
      lab.status?.()
    }
    if (!branches.has(object)) branches.set(object,new Map())
    const children = branches.get(object)
    const old = children.get(previous)
    if (old && old.id < event.id) return true
    children.set(previous,event)
    return resolve(object,previous)
  }
  function resolve(object,previous) {
    const children=branches.get(object)
    // Appending to the current head needs no replay of the entire chain.
    let winner = previous && previous===head(object) ? heads.get(object) : children.get(null)
    if (!winner) return true
    while (children.has(winner.id)) {
      if (broken.has(winner.id) && !lab.admin?.repairs.has(winner.id)) break
      winner = children.get(winner.id)
    }
    if (winner.id === head(object)) return true
    heads.set(object,winner)
    apply(object,JSON.parse(winner.content).value,winner)
    return true
  }
  return {head,heads,events,reset,ingest,missing,resolve,generationFor,movable,
    objectGeneration:()=>objectGeneration}
}

export function journal(lab,accept,apply) {
  const log = history(lab,accept,apply)
  const inbox=relayInbox(lab.topic,receive,synced)
  let retry,checkpoint,closed=false
  function close() {
    if (closed) return
    closed=true
    inbox.close()
    clearInterval(retry)
    clearInterval(checkpoint)
    lab.event=lab.ack=lab.synced=null
    lab.loaded=lab.pending=lab.incomplete=false
  }
  lab.lifecycle?.add(close)
  const pending = new Map()
  const reads = new Map()
  const prefix = lab.topic + ':outbox:'
  const batch = new Map()
  const deferred = new Map()
  function retryDeferred() {
    for (const id of log.heads.keys()) log.resolve(id)
    for (const [id,{event,verification}] of [...deferred]) {
      const {generation,object}=JSON.parse(event.content)
      if (generation!==log.generationFor(object)) continue
      deferred.delete(id)
      receive(event,undefined,verification)
    }
  }
  let nextRetry = 0, delay = 1000, changed = false
  let nextRecovery=0,recoveryDelay=1000,recoveryOffset=0
  function resetRecovery() {
    nextRecovery=recoveryOffset=0
    recoveryDelay=1000
  }
  function recover(time) {
    if (!log.missing.size || time<nextRecovery) return
    const ids=[...log.missing]
    if (recoveryOffset>=ids.length) recoveryOffset=0
    const page=ids.slice(recoveryOffset,recoveryOffset+32)
    lab.mesh.recover?.(page)
    recoveryOffset=(recoveryOffset+page.length)%ids.length
    nextRecovery=time+recoveryDelay
    recoveryDelay=Math.min(30000,recoveryDelay*2)
  }
  function track(event) {
    pending.set(event.id,event)
    lab.pending = true
    lab.status()
    try { localStorage.setItem(prefix+event.id,JSON.stringify(event)) } catch {}
  }
  function clear(id) {
    pending.delete(id)
    reads.delete(id)
    try { localStorage.removeItem(prefix+id) } catch {}
    lab.pending = pending.size > 0
    lab.status()
  }
  function trace(phase,e) {
    const {object,previous,grant} = JSON.parse(e.content)
    lab.trace(phase,{id:e.id,author:grant.pubkey,object,previous})
  }
  function receive(event,url,verification) {
    if (closed) return
    const admin = event.kind === kinds.admin
    if (admin && !lab.adminEvent?.(event)) return
    if (event.kind === kinds.snapshot) {
      if (!verifyEvent(event) || event.tags[0]?.[1] !== lab.topic) return
      const {grant,changes} = JSON.parse(event.content)
      if (validGrant(grant,lab.topic,event.created_at)?.session !== event.pubkey ||
          !Array.isArray(changes) || changes.length > 200) return
      for (const change of changes) if (change.kind===kinds.change) receive(change,url)
      return
    }
    if (!admin && !log.events.has(event.id)) {
      const {generation,object,previous,value}=JSON.parse(event.content)
      const parent=log.events.get(previous)
      if ((generation!==log.generationFor(object) && isKey(generation)) ||
          (value?.concealed && isKey(value.avatar) && !lab.admin?.records.has(value.avatar)) ||
          (parent && JSON.parse(parent.content).value?.mode==='broken' && !lab.admin?.repairs.has(previous))) {
        if (deferred.size<2000 && (verification===verifiedByWorker || verifyEvent(event)))
          deferred.set(event.id,{event,verification})
        return
      }
    }
    const recovered=log.missing.has(event.id)
    if (!admin && log.ingest(event,verification)) {
      if (!log.missing.size) resetRecovery()
      else if (recovered) {
        // A recovered change can reveal its own missing predecessor.
        nextRecovery=0
        recoveryDelay=1000
      }
      trace('applied',event)
      if (lab.loaded) {
        changed = true
        batch.set(event.id,event)
        if (!url && lab.mesh.sockets?.size<2 && event.pubkey!==lab.identity.session) track(event)
      }
    }
    if (url && pending.has(event.id) && (admin || log.events.has(event.id))) {
      if (!reads.has(event.id)) reads.set(event.id,new Set())
      reads.get(event.id).add(url)
      if (reads.get(event.id).size >= 2) {
        if (!admin) trace('saved',event)
        clear(event.id)
      }
    }
  }
  function commit(object,value,previous=log.head(object)) {
    if (closed || previous !== log.head(object) || !lab.loaded || lab.incomplete) return false
    const event = lab.identity.sign(kinds.change,{
      grant:lab.identity.grant,generation:log.generationFor(object),object,previous,value
    })
    receive(event)
    if (!log.events.has(event.id)) return false
    track(event)
    trace('sent',event)
    lab.mesh.broadcast({type:'change',event})
    lab.mesh.publish(event)
    nextRetry = Date.now()+1500
    return true
  }
  function replay() {
    let keys
    try { keys = Object.keys(localStorage).filter(k=>k.startsWith(prefix)) } catch {return}
    for (const key of keys) {
      try {
        const event = JSON.parse(localStorage.getItem(key))
        receive(event)
        if (log.events.has(event.id) || lab.admin?.accepted.has(event.id)) track(event)
        else {
          const {generation,object}=JSON.parse(event.content)
          if (generation!==log.generationFor(object)) localStorage.removeItem(key)
        }
      } catch { /* A partial local entry cannot replace verified data. */ }
    }
  }
  function sync(peer) {
    for (const event of log.events.values()) lab.mesh.transmit(peer,{type:'change',event})
  }
  lab.event = (event,url)=>inbox.enqueue(event,url)
  lab.ack = (id,ok,url,ws) => {
    if (!ok || !pending.has(id)) return
    const sub = 'read-'+id.slice(0,24)
    ws.send(JSON.stringify(['REQ',sub,{ids:[id]}]))
    ws.send(JSON.stringify(['CLOSE',sub]))
  }
  lab.synced = url => inbox.enqueue(null,url)
  function synced(url) {
    if (closed) return
    if (!lab.loaded) replay()
    lab.loaded = true
    lab.game?.wake?.()
    if (log.missing.size) {
      lab.resync?.()
      nextRecovery=0
    }
    delay = 1000
    nextRetry = 0
    lab.status()
  }
  retry = setInterval(()=>{
    if (!lab.loaded) return
    const time=Date.now()
    recover(time)
    if (!pending.size || time<nextRetry) return
    const sockets=[...lab.mesh.sockets.values()]
    if (!sockets.some(ws=>ws.caughtUp) || sockets.some(ws=>!ws.caughtUp)) return
    const self=lab.identity.session
    const online=[self,...[...lab.mesh.peers.values()].filter(p=>p.channel?.readyState==='open').map(p=>p.id)]
    for (const event of pending.values()) {
      const sender=online.includes(event.pubkey)?event.pubkey:online.sort()[0]
      if (sender===self || event.kind===kinds.admin) lab.mesh.publish(event)
    }
    nextRetry = time+delay
    delay = Math.min(30000,delay*2)
  },500)
  checkpoint = setInterval(()=>{
    if (!changed || pending.size || !log.events.size || now()>=lab.identity.until) return
    if ([...lab.mesh.peers.keys()].some(id=>id<lab.identity.session)) return
    // Incremental checkpoints retain the original signatures, never trajectories.
    let changes = [], bytes = 0
    function flush() {
      lab.mesh.publish(lab.identity.sign(kinds.snapshot,{grant:lab.identity.grant,changes}))
      changes = []
      bytes = 0
    }
    for (const event of batch.values()) {
      if (bytes+event.content.length>48000) flush()
      changes.push(event)
      bytes += event.content.length+512
    }
    flush()
    batch.clear()
    changed = false
  },60000)
  function reset(generation,objects=generation,motionOnly=false) {
    const affected=e=>!motionOnly || log.movable(JSON.parse(e.content).object)
    for (const [id,e] of pending) if (e.kind!==kinds.admin && affected(e)) clear(id)
    for (const [id,e] of batch) if (affected(e)) batch.delete(id)
    changed = !!batch.size
    resetRecovery()
    log.reset(generation,objects,motionOnly)
  }
  return {...log,commit,sync,receive,reset,pending,track,retryDeferred,close}
}
