import {SimplePool} from 'nostr-tools/pool'
import {contacts} from '../contacts.js'
import {publicRelays,zapProfileRelay} from '../local-relays.js'
import {isKey,readProfile} from './identity.js'
import {npubEncode} from 'nostr-tools/nip19'
import {accountKey,characters} from './characters.js'
import {visitor} from './avatars/visitor.js'

const label=id=>characters.get(id)?.name ?? visitor.name
function shortKey(key) {
  const npub=npubEncode(key)
  return npub.slice(0,11)+'…'+npub.slice(-6)
}

export function modelPanel(lab,auth) {
  const self=lab.identity?.account??lab.owner
  const dialog=lab.dialog
  const open=document.createElement('button')
  open.id='open-models'
  open.textContent='Modelos 3D'
  const panel=document.createElement('form')
  panel.id='model-panel'
  panel.hidden=true
  panel.innerHTML=`
    <button type="button" id="model-back">‹ &nbsp; En la casa</button>
    <h2>Modelos 3D</h2>
    <details id="model-assignments">
      <summary>Asignaciones vigentes <span></span></summary>
      <fieldset aria-label="Asignaciones vigentes">
        <ul></ul>
        <div class="empty"></div>
      </fieldset>
    </details>
    <label for="model-accounts">Cuenta de Nostr</label>
    <select id="model-accounts"></select>
    <input id="model-key" aria-label="Clave pública de Nostr" autocomplete="off"
      autocapitalize="none" spellcheck="false" placeholder="O pegá un npub, nprofile o clave hex">
    <div id="model-current" aria-live="polite">
      <span id="model-photo" aria-hidden="true" hidden></span>
      <div><strong id="model-name" dir="auto" hidden></strong><span id="model-detail"></span></div>
    </div>
    <fieldset id="model-picker"><legend>Elegí el avatar</legend><div id="model-options"></div></fieldset>
    <small>Todos ven el cambio. Con un animal, la cuenta puede construir y restablecer objetos.</small>
    <button type="submit" class="primary" disabled>Guardar modelo</button>
    <div role="status"></div>`
  const accounts=panel.querySelector('select')
  const field=panel.querySelector('#model-key')
  const photo=panel.querySelector('#model-photo')
  const name=panel.querySelector('#model-name')
  const detail=panel.querySelector('#model-detail')
  const save=panel.querySelector('[type=submit]')
  const notice=panel.querySelector('[role=status]')
  const assignments=panel.querySelector('#model-assignments')
  const assignmentCount=assignments.querySelector('summary span')
  const assignmentEntries=assignments.querySelector('fieldset')
  const assignmentList=assignments.querySelector('ul')
  const assignmentEmpty=assignments.querySelector('.empty')
  const options=new Map()
  const counts=new Map()
  const grid=panel.querySelector('#model-options')
  grid.style.setProperty('--model-count',characters.size+1)
  for (const {id,name:label,portrait} of [...characters.values(),visitor]) {
    const tile=document.createElement('label')
    const radio=document.createElement('input')
    radio.type='radio'
    radio.name='avatar'
    radio.value=id
    const image=new Image()
    image.alt=''
    image.src=portrait
    const name=document.createElement('span')
    name.textContent=label
    const count=document.createElement('span')
    count.className='model-count'
    if (id) counts.set(id,count)
    else count.textContent='Por defecto'
    tile.append(radio,image,name,count)
    grid.append(tile)
    options.set(id,radio)
    radio.onchange=()=>{notice.textContent='';render()}
  }
  let target,saved,busy=false,signature='',assignmentSignature='',applied=false
  // Public relays only receive profile lookups, without room or avatar data.
  const relays=import.meta.env.MODE==='multiplayer-test' || !lab.relays.length
    ? lab.relays : [...new Set([...lab.relays,...publicRelays,zapProfileRelay])]
  const profiles=new Map()
  const profileAttempts=new Map()
  // Presence is ephemeral. Keep only account keys and display names, never sessions.
  const storageKey=lab.topic+':model-visitors:'+self
  const visits=new Map()
  const maxVisits=200
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey))
    if (Array.isArray(saved)) for (const entry of saved.slice(-maxVisits)) {
      if (Array.isArray(entry) && isKey(entry[0]) && typeof entry[1]==='string')
        visits.set(entry[0],entry[1].slice(0,32))
    }
  } catch { /* A private browser can still keep this visit in memory. */ }
  let online=new Map()
  function updateVisits() {
    const current=new Map()
    let changed=false
    for (const peer of lab.mesh.peers.values()) {
      const key=peer.account
      if (key===self || !isKey(key)) continue
      if ((current.get(key)?.profileAt ?? -1) >= (peer.profileAt ?? 0)) continue
      current.set(key,peer)
    }
    for (const [key,member] of current) {
      const {name}=accountInfo(key,member)
      if (online.has(key) && visits.get(key)===name) continue
      visits.delete(key)
      visits.set(key,name)
      changed=true
    }
    online=current
    if (changed) saveVisits()
  }
  function saveVisits() {
    while (visits.size>maxVisits) visits.delete(visits.keys().next().value)
    try { localStorage.setItem(storageKey,JSON.stringify([...visits])) } catch {}
  }
  const pool=new SimplePool({maxWaitForConnection:3500})
  let lookup,rosterLookup,photoKey,photoURL,initial
  function closeRequest(request) {
    if (!request?.sub) return
    const stop=()=>request.sub.close()
    if (lab.lifecycle) lab.lifecycle.run(stop)
    else stop().catch(console.error)
  }
  function stopLookup() {
    const previous=lookup
    lookup=null
    closeRequest(previous)
  }
  function rememberProfile(event) {
    const key=event.pubkey
    if (profiles.get(key)?.profileAt>=event.created_at) return false
    const profile=readProfile(event)
    if (!profile) return false
    profiles.set(key,{...profile,profileAt:event.created_at})
    if (visits.has(key) && profile.name!==key.slice(0,10) && visits.get(key)!==profile.name) {
      visits.set(key,profile.name)
      saveVisits()
    }
    return true
  }
  function lookupProfile(key) {
    stopLookup()
    if (!key) return
    const request=lookup={}
    request.sub=pool.subscribeEose(relays,{authors:[key],kinds:[0],limit:1},{
      maxWait:4500,
      onevent(event) {
        if (lookup===request && event.pubkey===key && rememberProfile(event)) refresh()
      },
      onclose() {
        if (lookup!==request) return
        lookup=null
        refresh()
      }
    })
  }
  function lookupRoster(rows) {
    if (rosterLookup || !relays.length) return
    // An EOSE can arrive with only part of the batch. Retry missing names once per opening.
    const authors=rows.filter(({key,name})=>{
      const attempts=profileAttempts.get(key) ?? 0
      return attempts<2 && (!name || (attempts===0 && !profiles.has(key)))
    })
      .sort((a,b)=>(profileAttempts.get(a.key) ?? 0)-(profileAttempts.get(b.key) ?? 0)
        || Number(Boolean(b.id))-Number(Boolean(a.id)))
      .slice(0,32).map(({key})=>key)
    if (!authors.length) return
    const included=new Set(authors)
    for (const key of included) profileAttempts.set(key,(profileAttempts.get(key) ?? 0)+1)
    const request=rosterLookup={}
    request.sub=pool.subscribeEose(relays,{authors,kinds:[0]},{
      maxWait:4500,
      onevent(event) {
        if (rosterLookup===request && included.has(event.pubkey)) rememberProfile(event)
      },
      onclose() {
        if (rosterLookup!==request) return
        rosterLookup=null
        refresh()
      }
    })
  }
  function accountInfo(key,member) {
    const local=contacts.find(c=>c.key===key)
    const cached=profiles.get(key)
    const profile=member?.profileAt && (!cached || member.profileAt>cached.profileAt) ? member : cached
    const display=[profile?.name,local?.name,member?.name].find(n=>n && n!==key.slice(0,10) && n!==member?.id?.slice(0,10))
    return {name:display || (key===lab.owner?'Naranja':visits.get(key) || ''),picture:profile?.picture || local?.picture || member?.picture}
  }
  function showProfile(key,info) {
    photo.hidden=name.hidden=!key
    const title=info?.name || (lookup?'Buscando perfil…':'Sin datos de perfil')
    if (name.textContent!==title) name.textContent=title
    const letter=info?.name ? Array.from(info.name)[0].toUpperCase() : '?'
    if (key===photoKey && info?.picture===photoURL && initial===letter) return
    photoKey=key
    photoURL=info?.picture
    initial=letter
    photo.textContent=letter
    if (!photoURL) return
    const img=new Image()
    img.alt=''
    img.referrerPolicy='no-referrer'
    img.hidden=true
    img.onload=()=>{img.hidden=false}
    img.onerror=()=>img.remove()
    img.src=photoURL
    photo.append(img)
  }
  function render() {
    const key=accountKey(field.value)
    const value=key && auth.modelFor(key)
    if (key!==target) lookupProfile(key)
    if (key!==target || value!==saved) {
      target=key
      saved=value
      applied=false
      notice.textContent=''
      for (const [id,input] of options) input.checked=id===saved
    }
    const member=key===self?lab.profile:online.get(key)
    const info=key && accountInfo(key,member)
    showProfile(key,info)
    accounts.value=key && [...accounts.options].some(o=>o.value===key) ? key : ''
    accounts.options[0].text=key && !accounts.value ? info.name || 'Cuenta ingresada' : 'Elegir una cuenta…'
    const protectedAccount=key && auth.canAssign && !auth.canAssign(self,key)
    const invalid=!key && !!field.value.trim()
    field.setAttribute('aria-invalid',String(invalid))
    detail.textContent=protectedAccount?'Solo Naranja puede cambiar este modelo.':invalid ? 'Ingresá un npub, un nprofile o una clave pública de 64 dígitos hexadecimales.'
      : key ? (member?'En línea · ':'Sin conexión · ')+shortKey(key)+' · Actual: '+label(saved)
      : 'Podés asignar un modelo aunque la cuenta esté desconectada.'
    accounts.disabled=field.disabled=assignmentEntries.disabled=busy
    panel.querySelector('#model-picker').disabled=busy || !key
    const selected=panel.elements.avatar.value
    if (selected!==saved) applied=false
    if (applied) notice.textContent=lab.pending ? 'Cambio firmado. Sincronización pendiente…'
      : label(saved)+' asignado a '+(info?.name || shortKey(key))+'.'
    save.disabled=busy || !key || protectedAccount || saved===selected || !lab.loaded
    save.textContent=busy ? 'Esperando la firma…' : !lab.loaded ? 'Sincronizando…'
      : !key || saved===selected ? 'Guardar modelo' : selected ? 'Asignar '+label(selected) : 'Volver al avatar básico'
  }
  function refresh() {
    updateVisits()
    if (panel.hidden) return
    const known=new Map()
    function add(key,group,member) {
      if (known.has(key)) return
      const {name}=accountInfo(key,member)
      const title=key===self?name+' (tu cuenta)':name || 'Sin nombre'
      known.set(key,{key,group,name,title,npub:shortKey(key),model:label(auth.modelFor(key)),id:auth.assignments.get(key)})
    }
    add(self,'',lab.profile)
    for (const [key,member] of online) add(key,'En línea',member)
    for (const key of [...visits.keys()].reverse()) add(key,'Visitas anteriores')
    // The house also replays signed changes from visitors we may have missed.
    for (const {author,applied} of lab.actions?.values() ?? []) {
      if (applied!=null && isKey(author)) add(author,'Visitas anteriores')
    }
    for (const [key,id] of auth.assignments) if (id) add(key,'Otras cuentas con modelo')
    const rows=[...known.values()]
    const next=JSON.stringify(rows)
    if (next!==signature) {
      signature=next
      accounts.replaceChildren(new Option('Elegir una cuenta…',''))
      let parent=accounts
      for (const {key,group,title,npub,model} of rows) {
        if (group && parent.label!==group) {
          parent=document.createElement('optgroup')
          parent.label=group
          accounts.append(parent)
        }
        parent.append(new Option(title+' · '+npub+' · '+model,key))
      }
    }
    refreshAssignments(rows.filter(({id})=>id))
    render()
    lookupRoster(rows)
  }
  function selectAccount(key) {
    field.value=key ? npubEncode(key) : ''
    render()
  }
  function refreshAssignments(rows) {
    const totals=new Map()
    for (const {id} of rows) totals.set(id,(totals.get(id) ?? 0)+1)
    for (const [id,count] of counts) {
      const total=totals.get(id) ?? 0
      const text=lab.loaded ? total+(total===1 ? ' usuario' : ' usuarios') : '…'
      if (count.textContent!==text) count.textContent=text
      count.classList.toggle('assigned',total>0)
    }
    assignmentCount.textContent=lab.loaded || rows.length ? String(rows.length) : ''
    assignmentEmpty.hidden=rows.length>0
    assignmentEmpty.textContent=lab.loaded
      ? 'Todavía no hay modelos asignados.' : 'Recuperando asignaciones…'
    const next=JSON.stringify(rows)
    if (next===assignmentSignature) return
    assignmentSignature=next
    assignmentList.replaceChildren(...rows.map(({key,title,npub,model,id})=>{
      const item=document.createElement('li')
      const button=document.createElement('button')
      const portrait=new Image()
      const account=document.createElement('span')
      const name=document.createElement('strong')
      const identifier=document.createElement('span')
      const avatar=document.createElement('span')
      button.type='button'
      portrait.alt=''
      portrait.loading='lazy'
      portrait.src=characters.get(id).portrait
      name.dir='auto'
      name.textContent=title
      identifier.textContent=npub
      avatar.textContent=model
      account.append(name,identifier)
      button.append(portrait,account,avatar)
      button.onclick=()=>{
        selectAccount(key)
        assignments.open=false
        accounts.focus()
      }
      item.append(button)
      return item
    }))
  }
  accounts.onchange=()=>selectAccount(accounts.value)
  field.oninput=()=>{
    notice.textContent=''
    if (/^(nostr:)?nsec1/i.test(field.value.trim())) {
      field.value=''
      render()
      notice.textContent='Usá solo la clave pública. No pegues una clave privada.'
    } else render()
  }
  panel.onsubmit=async e=>{
    e.preventDefault()
    if (busy || save.disabled) return
    const key=target,id=panel.elements.avatar.value
    busy=true
    notice.textContent=''
    render()
    try {
      const ok=await auth.act('avatar',key,id)
      if (!ok || auth.modelFor(key)!==id) notice.textContent='No se aplicó el cambio. Revisá la cuenta y volvé a intentar.'
      else applied=true
    } catch { notice.textContent='No se pudo firmar el cambio.' }
    finally {
      busy=false
      if (lab.admin===auth) {
        refresh()
        const link=dialog.querySelector('a')
        link.hidden=true
        link.removeAttribute('href')
      }
    }
  }
  function close() {
    panel.hidden=true
    stopLookup()
    const previous=rosterLookup
    rosterLookup=null
    profileAttempts.clear()
    closeRequest(previous)
    pool.destroy()
    dialog.classList.remove('models-open')
  }
  open.onclick=()=>{
    dialog.classList.add('models-open')
    panel.hidden=false
    if (target) lookupProfile(target)
    refresh()
    dialog.scrollTop=0
    accounts.focus({preventScroll:true})
  }
  panel.querySelector('#model-back').onclick=()=>{close();open.focus()}
  dialog.querySelector('#members').before(open,panel)
  dialog.addEventListener('close',close)
  return {refresh,dispose(){
    dialog.removeEventListener('close',close)
    open.remove()
    panel.remove()
    close()
  }}
}
