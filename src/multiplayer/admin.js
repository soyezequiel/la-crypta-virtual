import {verifyEvent} from 'nostr-tools/pure'
import {kinds,template,signAsAccount,now,isKey} from './identity.js'
import {characters} from './characters.js'
import {builderPanel} from './builder.js'
import {modelPanel} from './model-panel.js'
import {defaultParty} from '../furniture-defaults.js'

const durations=[900,3600,86400,-1]
export function authority(lab) {
  const records=new Map()
  const assignments=new Map()
  const modelFor=key=>assignments.get(key) ?? (key===lab.owner?'tigre':'')
  const validModel=(key,target,value)=>key===lab.owner && isKey(target) &&
    (value==='' || characters.has(value))
  const validPlacement=(key,changes)=>{
    const items=lab.game?.plan?.items
    if(key!==lab.owner||!items||!Array.isArray(changes)||!changes.length||changes.length>items.size)return false
    const seen=new Set()
    for(const row of changes){
      if(!Array.isArray(row)||!items.has(row[0])||seen.has(row[0]))return false
      seen.add(row[0])
      if(row.length===1)continue
      const [,x,y,angle,z,hidden]=row
      // Older layouts carry just x, y and angle on the authored floor.
      if(row.length!==4&&(row.length!==6||!Number.isFinite(z)||z<-.1||z>6.4||typeof hidden!=='boolean'))return false
      if(![x,y,angle].every(Number.isFinite)||x<0||x>10.4||y<0||y>37||Math.abs(angle)>Math.PI)return false
    }
    return true
  }
  const roles=new Map(), bans=[], repairs=new Map(), accepted=new Set()
  const animal=key=>key===lab.owner?'Tigre':roles.get(key)?.name
  const blocked=(key,at=now())=>bans.some(b=>b.target===key && at>=b.start && at<b.end)
  let clock=0
  function rebuild() {
    roles.clear()
    assignments.clear()
    bans.length=0
    accepted.clear()
    repairs.clear()
    const poses=new Map()
    let generation='initial',party=defaultParty
    const ordered=[...records.values()].sort((a,b)=>a.time-b.time || a.data.order-b.data.order ||
      (a.id<b.id?-1:1))
    for (const {data,id,key,time} of ordered) {
      const {op,target,value,role}=data
      if (!animal(key) || blocked(key,time)) continue
      if (key!==lab.owner && role!==roles.get(key)?.id) continue
      if (op==='avatar' && validModel(key,target,value)) {
        // Cosmetic assignments survive house resets and never grant a role.
        assignments.set(target,value)
      } else if (op==='role' && key===lab.owner && isKey(target) && target!==key &&
          typeof value==='string' && value.length<=32) {
        roles.set(target,{id,name:value.trim()})
      } else if (op==='ban' && isKey(target) && target!==lab.owner && target!==key && durations.includes(value)) {
        bans.push({target,start:time,end:value<0?Infinity:time+value})
      } else if (data.generation!==generation) continue
      else if (op==='reset') {
        generation=id
        party=defaultParty
        poses.clear()
        repairs.clear()
      } else if(op==='furniture'&&key===lab.owner){
        for(const [id,...pose] of value){
          if(pose.length)poses.set(id,pose)
          else poses.delete(id)
        }
      } else if (op==='party' && typeof value==='boolean') party=value
      else if (op==='repair' && isKey(value) && lab.objects.get(target)?.reassemble) repairs.set(value,id)
      else continue
      accepted.add(id)
      clock=Math.max(clock,data.order)
    }
    return {generation,party,poses}
  }
  function receive(event) {
    if (records.has(event.id)) return accepted.has(event.id)
    if (event.kind!==kinds.admin || event.tags[0]?.[1]!==lab.topic ||
        event.created_at>now()+30 || !verifyEvent(structuredClone(event))) return false
    let data
    try { data=JSON.parse(event.content) } catch { return false }
    if (!Number.isSafeInteger(data?.order) || data.order<1 || data.order>=2**48) return false
    if (data.op==='furniture' && !validPlacement(event.pubkey,data.value))return false
    if (data.op==='avatar' && !validModel(event.pubkey,data.target,data.value)) return false
    records.set(event.id,{event,id:event.id,key:event.pubkey,time:event.created_at,data})
    lab.reconcile(rebuild())
    return accepted.has(event.id)
  }
  async function act(op,target,value) {
    const identity=lab.identity,key=identity.account,life=lab.lifecycle
    if (!lab.loaded || !animal(key) || blocked(key)) return false
    if (op==='furniture' && (!validPlacement(key,value)||lab.incomplete))return false
    if (op==='avatar' && !validModel(key,target,value)) return false
    const data={op,target,value,generation:lab.generation,role:roles.get(key)?.id,order:++clock}
    const event=await signAsAccount(lab.adminSigner(),template(lab.topic,kinds.admin,data),key)
    if (life?.closed || lab.identity!==identity || !receive(event)) return false
    lab.mesh.broadcast({type:'change',event})
    lab.shared.log.track(event)
    lab.mesh.publish(event)
    return true
  }
  return {act,receive,animal,blocked,records,accepted,repairs,roles,modelFor,assignments}
}

export function manage(lab) {
  const {layout,bottles,plan,viewer}=lab.game
  const {log,restore,refresh}=lab.shared
  const auth=authority(lab)
  const life=lab.lifecycle
  function arrange(poses){
    if(plan?.apply(poses,layout.active))viewer.refreshShadows(true)
  }
  life.add(()=>arrange(new Map()))
  life.add(()=>layout.apply(defaultParty))
  life.add(()=>{
    lab.updateMembers=lab.admin=lab.adminEvent=lab.sendAdmin=lab.blocked=lab.reconcile=null
    delete bottles.repair
    delete bottles.canRepair
    delete layout.intent
  })
  lab.admin=auth
  lab.blocked=auth.blocked
  lab.adminEvent=auth.receive
  lab.sendAdmin=peer=>{
    for (const {event} of auth.records.values()) lab.mesh.transmit(peer,{type:'change',event})
  }
  const key=lab.identity.account
  if(key===lab.owner&&plan)builderPanel(lab,auth)
  const models=key===lab.owner ? modelPanel(lab,auth) : null
  if (models) life.add(models.dispose)
  const panel=document.createElement('section')
  life.add(()=>panel.remove())
  panel.innerHTML=`<strong></strong><select aria-label="Visitante"></select>
    <input placeholder="Clave pública en hexadecimal" aria-label="Clave de la cuenta">
    <div><label>Rol de moderación
    <input placeholder="Animal (vacío para retirar)" maxlength="32" aria-label="Animal"></label>
    <button>Asignar o retirar rol</button></div>
    <select aria-label="Duración"><option value="900">15 minutos</option>
    <option value="3600">Una hora</option><option value="86400">Un día</option>
    <option value="-1">Permanente</option></select><button>Expulsar</button>
    <button>Montaje</button><button>Restaurar la casa</button>`
  lab.dialog.querySelector('#members').append(panel)
  const [title,users,target,roles,duration,ban,party,reset]=panel.children
  const notice=s=>{if (!life.closed) lab.dialog.querySelector('p').textContent=s}
  const roster=()=>{
    models?.refresh()
    panel.hidden=!auth.animal(key)
    roles.hidden=key!==lab.owner
    title.textContent=key===lab.owner?'Moderación · Naranja':auth.animal(key)||''
    const previous=users.value
    users.replaceChildren(new Option('Elegir visitante',''))
    for (const p of lab.mesh.peers.values()) users.add(new Option(p.name+' · '+p.account.slice(0,8),p.account))
    users.value=previous
    party.textContent=layout.active?'Quitar montaje':'Montar evento'
  }
  lab.updateMembers=roster
  lab.reconcile=({generation,party,poses=new Map()})=>{
    if (lab.generation!==generation) {
      log.reset(generation)
      restore()
      lab.onReset?.()
    }
    layout.apply(party)
    arrange(poses)
    log.retryDeferred()
    for (const peer of lab.mesh.peers.values()) if (lab.blocked(peer.account)) lab.mesh.drop(peer)
    lab.refreshCharacters()
    roster()
    refresh()
    if (auth.blocked(key)) queueMicrotask(()=>{
      if (lab.admin===auth && auth.blocked(key)) {
        lab.logout()
        lab.dialog.querySelector('p').textContent='Esta cuenta tiene una expulsión vigente.'
        if (!lab.dialog.open) lab.dialog.showModal()
      }
    })
  }
  async function request(...args) {
    try {
      notice(await auth.act(...args)?'Decisión firmada':'Revisá tus permisos y la cuenta elegida.')
    } catch {notice('No se pudo firmar la decisión.')}
  }
  users.onchange=()=>target.value=users.value
  roles.lastElementChild.onclick=()=>request('role',target.value.trim(),roles.querySelector('input').value)
  ban.onclick=()=>request('ban',target.value.trim(),Number(duration.value))
  party.onclick=()=>request('party',null,!layout.active)
  reset.onclick=()=>{if (confirm('¿Restaurar la casa para todos?')) request('reset')}
  layout.intent=enabled=>request('party',null,enabled)
  bottles.canRepair=()=>!!auth.animal(key)
  bottles.repair=body=>{
    const id=lab.ids.get(body), previous=log.head(id)
    if (!bottles.canRepair() || !previous) return false
    auth.act('repair',id,previous).then(ok=>{
      if (!ok || lab.admin!==auth || log.head(id)!==previous) return
      bottles.reset(body)
      log.commit(id,lab.shared.adapters.get(id).read(),previous)
    }).catch(()=>notice('No se pudo firmar la reposición.'))
    return true
  }
  layout.apply(defaultParty)
  roster()
}
