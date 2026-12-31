import {finite} from './shared.js'
import {serving} from '../fluid-physics.js'

export function inventory(lab) {
  const {game,mesh,identity,ids,objects,shared}=lab
  const {bottles,cafe,camera,home,state}=game
  const {addBody,register,leases,begin,adapters,log,finish}=shared
  const cup=cafe.body,cupId=ids.get(cup)
  const inspect=lab.inspectWorld,reserve=bottles.reserve
  const life=lab.lifecycle
  life.add(()=>{
    bottles.reserve=reserve
    lab.inspectWorld=inspect
    delete cup.reserve
    delete cup.schedule
    delete cup.receipt
    lab.orphan=lab.onReset=lab.interact=null
  })
  const broken=new Set()
  let tank=null
  // Only a locally verified receipt can enqueue coffee. Peers may suppress
  // duplicates but never trigger payments, receipts or wallet prompts.
  const orders=new Map(),prepared=new Set()
  let brewing
  cup.receipt=async(sats,payment)=>{
    const data=new TextEncoder().encode(lab.topic+'|'+payment)
    const digest=await crypto.subtle.digest('SHA-256',data)
    if (life.closed) return
    const token=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
    if (prepared.has(token) || orders.has(token)) return
    const rank=[identity.session,...mesh.peers.keys()].sort().indexOf(identity.session)
    orders.set(token,{sats,after:performance.now()+rank*200})
  }
  for (const b of bottles.items){
    addBody(b)
    if(!b.roast)continue
    const id=ids.get(b)
    b.roast.commit=()=>{
      if(!leases.has(id)&&begin(id))finish(id,adapters.get(id).read())
    }
    life.add(()=>{delete b.roast.commit})
  }
  function tankFor(v) { return home.taps[v.station]?.tank }
  // The ledger may apply just the latest cup event when it receives its
  // ancestors last. Recover orders and dispenser balances from that branch.
  let recovered
  function recoverCup(){
    if (!lab.loaded || lab.incomplete || recovered===log.head(cupId)) return
    let event=log.heads.get(cupId)
    const seen=new Set()
    while (event && event.id!==recovered) {
      const {previous,value:v}=JSON.parse(event.content)
      if (typeof v.order==='string' && v.order.length===64) {
        orders.delete(v.order)
        prepared.add(v.order)
      }
      const source=tankFor(v)
      if (v.remaining!==undefined && source && !seen.has(source)) {
        seen.add(source)
        const id=ids.get(source)
        if (v.tankHead===log.head(id) && !leases.has(id) && cafe.state!=='fill') {
          source.liquid.volume=v.remaining
          source.moving=true
        }
      }
      event=log.events.get(previous)
    }
    recovered=log.head(cupId)
  }
  const idle=['empty','rest']
  register(cupId,{
    motion:true,
    busy:v=>!idle.includes(v.mode),
    read(){
      const v=cup.read()
      if (brewing) v.order=brewing
      if (tank) {
        v.remaining=tank.liquid.volume
        v.tankHead=log.head(ids.get(tank))
      }
      return v
    },
    valid(v,_,event){
      if (v?.action) {
        const a=v.action
        if (!Number.isSafeInteger(a.at) || !finite(a.p,3) || !finite(a.q,4,2) ||
            Math.abs(Math.hypot(...a.q)-1)>.01) return false
        if (event) {
          if (v.mode!=='rest' || !['brew','fill','put'].includes(a.kind) ||
              Math.abs(event.created_at*1000-a.at)>2000 ||
              (a.kind==='fill' && !Number.isFinite(v.remaining))) return false
        } else if (!['lift','sip'].includes(a.kind) || a.kind!==v.mode ||
                   !finite(a.to,3) || !finite(a.turn,4,2) || Math.abs(Math.hypot(...a.turn)-1)>.01) return false
      }
      return v && finite(v.p,3) && finite(v.q,4,2) && Math.abs(Math.hypot(...v.q)-1)<.01 &&
        Number.isInteger(v.sips) && v.sips>=0 && v.sips<=3 && Number.isFinite(v.level) &&
        v.level>=0 && v.level<=1 && typeof v.cold==='boolean' &&
        [...idle,'held','sip','brew','fill','put','lift','loose'].includes(v.mode) &&
        Number.isInteger(v.station) && !!tankFor(v) && (v.remaining===undefined ||
          Number.isFinite(v.remaining) && v.remaining>=0 && v.remaining<1)
    },
    write(v,remote,event,author) {
      if (typeof v.order==='string' && v.order.length===64) {
        orders.delete(v.order)
        prepared.add(v.order)
      }
      const source=tankFor(v)
      if (source && v.remaining!==undefined && v.tankHead===log.head(ids.get(source))) {
        source.liquid.volume=v.remaining
        source.moving=true
      }
      const at=lab.environment?.peerTime(event?.pubkey??author)??Date.now()
      const age=v.action?Math.max(0,at-v.action.at):Infinity
      if (v.action?.kind==='fill' && v.tankHead!==log.head(ids.get(source))) cup.write(v,remote)
      else cup.write(v,remote,age)
    }
  })
  cup.schedule=(action,p,volume)=>{
    const value={...adapters.get(cupId).read(),action}
    if (!p) return shared.push(cupId,value,true)
    value.mode='rest'
    value.p=p
    value.q=[0,0,0,1]
    if (action.kind!=='put') {value.sips=3;value.level=1}
    if (action.kind==='fill') value.remaining=Math.max(0,volume-serving)
    if (finish(cupId,value)) tank=brewing=null
  }
  cup.reserve=source=>{
    if (source && leases.has(ids.get(source))) return false
    if (!begin(cupId)) return false
    tank=source||null
    return true
  }
  bottles.reserve=b=>{
    const frame=leases.get(cupId)?.frame?.value
    if (tank===b || cafe.state==='fill' && tankFor(cup.read())===b ||
        frame?.mode==='fill' && tankFor(frame)===b || b.mode==='broken') return false
    return reserve(b)
  }
  lab.orphan=(id,lease)=>{
    if (id===cupId && begin(id)) {
      adapters.get(id).write(lease.frame.value,true)
      cup.fall()
    }
  }
  // An accepted handoff commits one recoverable resting position, including
  // the contents. If the recipient goes away the object still exists.
  const bar=document.querySelector('#talk')
  const give=document.createElement('button'),decline=document.createElement('button')
  give.type=decline.type='button'
  decline.textContent='J · Rechazar'
  give.hidden=decline.hidden=true
  life.add(()=>{give.remove();decline.remove()})
  bar.append(give,decline)
  let outgoing,incoming,waiting,near
  const close=p=>p?.channel?.readyState==='open' && p.pose && camera.position.distanceTo(p.pose)<2.5 &&
    game.doors.visible(p.pose,camera.position.x,camera.position.y,p.pose.x-camera.position.x,p.pose.y-camera.position.y)
  const free=()=>!bottles.carrying && ['empty','rest','remote'].includes(cafe.state)
  const held=()=>bottles.carrying
  function respond(yes) {
    if (!incoming) return
    const {peer,id,nonce}=incoming
    if (yes && free()) waiting=incoming
    mesh.transmit(peer,{type:'answer',id,nonce,yes:!!waiting})
    incoming=null
    give.hidden=decline.hidden=true
  }
  function action() {
    if (incoming) return respond(true)
    if (outgoing || !held() || !near || !close(near)) return
    const nonce=crypto.randomUUID(),id=ids.get(held())
    outgoing={nonce,id,peer:near,until:performance.now()+7000}
    give.textContent='Esperando…'
    mesh.transmit(near,{type:'offer',id,nonce})
  }
  const {group,send}=state.interactions
  life.add(group([
    {id:'handoff',intent:'handoff',
      detect:()=>incoming || (!outgoing && held() && near && close(near)),
      execute:action},
    {id:'decline',intent:'decline',detect:()=>incoming,execute:()=>respond(false)}
  ]))
  give.onclick=()=>send('handoff','ui')
  decline.onclick=()=>send('decline','ui')
  const key=e=>{
    if (!state.active || e.repeat || e.target.matches?.('input') || lab.dialog.open) return
    if (e.code==='KeyH') send('handoff','keyboard')
    if (e.code==='KeyJ') send('decline','keyboard')
  }
  window.addEventListener('keydown',key,{signal:life.signal})
  lab.interact=(peer,m)=>{
    if (!['answer','offer','take'].includes(m.type)) return lab.hitMessage?.(peer,m)
    if (!close(peer) || typeof m.nonce!=='string' || m.nonce.length>50) return
    const {id,nonce}=m
    const matches=current=>current?.nonce===nonce && current.peer===peer && current.id===id
    if (m.type==='offer') {
      if (!free() || incoming || waiting || leases.get(id)?.owner!==peer.id) return
      incoming={id,nonce,peer,until:performance.now()+7000}
    } else if (m.type==='answer' && matches(outgoing)) {
      outgoing=null
      const b=held()
      if (!m.yes || !b || ids.get(b)!==id) return
      const v={...adapters.get(id).read(),mode:'rest',spot:'table'}
      if (!finish(id,v)) return
      adapters.get(id).write(v,false)
      mesh.transmit(peer,{type:'take',id,nonce,head:log.head(id)})
    } else if (m.type==='take' && matches(waiting)) {
      waiting=null
      if (!free() || log.head(id)!==m.head || !begin(id)) return
      if (id===cupId) cup.accept()
      else bottles.take(objects.get(id))
    }
  }
  lab.inspectWorld=()=>{
    inspect()
    recoverCup()
    if (!leases.has(cupId)) {
      tank=brewing=null
      if (lab.loaded && orders.size && idle.includes(cafe.state) && !cafe.sips) {
        const [id,order]=orders.entries().next().value
        if (order.after<=performance.now()) {
          brewing=id
          prepared.add(id)
          orders.delete(id)
          cafe.paid(order.sats)
        }
      }
    }
    for (const b of bottles.items) {
      const id=ids.get(b)
      if (b.mode==='free' && !leases.has(id)) begin(id)
      if (b.mode!=='broken') broken.delete(b)
      else if (!broken.has(b)) {
        broken.add(b)
        if (!leases.has(id) && !log.head(id)) begin(id)
        else if (!leases.has(id) && JSON.parse(log.heads.get(id).content).value.mode!=='broken') begin(id)
      }
    }
    const t=performance.now()
    if (outgoing && (outgoing.until<t || outgoing.id!==ids.get(held()))) outgoing=null
    if (waiting && waiting.until<t) waiting=null
    if (incoming && (!free() || incoming.until<t || !close(incoming.peer))) incoming=null
    near=[...mesh.peers.values()].filter(close).sort((a,b)=>camera.position.distanceTo(a.pose)-camera.position.distanceTo(b.pose))[0]
    give.hidden=!incoming && !(held() && near)
    decline.hidden=!incoming
    give.textContent=incoming?'H · Recibir de '+incoming.peer.name:outgoing?'Esperando…':'H · Dar a '+(near?.name||'')
  }
  lab.onReset=()=>{incoming=outgoing=waiting=tank=brewing=recovered=null;broken.clear()}
}
