import {SimplePool} from 'nostr-tools/pool'
import {contacts} from '../contacts.js'
import {publicRelays} from '../local-relays.js'
import {readProfile} from './identity.js'
import {npubEncode} from 'nostr-tools/nip19'
import {accountKey,characters} from './characters.js'
import {visitor} from './avatars/visitor.js'

const label=id=>characters.get(id)?.name ?? visitor.name
function shortKey(key) {
  const npub=npubEncode(key)
  return npub.slice(0,11)+'…'+npub.slice(-6)
}

export function modelPanel(lab,auth) {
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
    <label for="model-accounts">Cuenta de Nostr</label>
    <select id="model-accounts"></select>
    <input id="model-key" aria-label="Clave pública de Nostr" autocomplete="off"
      autocapitalize="none" spellcheck="false" placeholder="O pegá un npub, nprofile o clave hex">
    <div id="model-current" aria-live="polite">
      <span id="model-photo" aria-hidden="true" hidden></span>
      <div><strong id="model-name" dir="auto" hidden></strong><span id="model-detail"></span></div>
    </div>
    <fieldset><legend>Elegí el avatar</legend><div id="model-options"></div></fieldset>
    <small>Todos ven el cambio. La cuenta conserva sus permisos.</small>
    <button type="submit" class="primary" disabled>Guardar modelo</button>
    <div role="status"></div>`
  const accounts=panel.querySelector('select')
  const field=panel.querySelector('#model-key')
  const photo=panel.querySelector('#model-photo')
  const name=panel.querySelector('#model-name')
  const detail=panel.querySelector('#model-detail')
  const save=panel.querySelector('[type=submit]')
  const notice=panel.querySelector('[role=status]')
  const options=new Map()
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
    tile.append(radio,image,name)
    grid.append(tile)
    options.set(id,radio)
    radio.onchange=()=>{notice.textContent='';render()}
  }
  let target,saved,busy=false,signature='',applied=false
  // Only request the selected account. Public relays never receive the assignment.
  const relays=import.meta.env.MODE==='multiplayer-local' ? [...lab.relays,...publicRelays] : lab.relays
  const profiles=new Map()
  const pool=new SimplePool({maxWaitForConnection:3500})
  let lookup,photoKey,photoURL,initial
  function stopLookup() {
    const previous=lookup
    lookup=null
    if (previous?.sub) {
      const stop=()=>previous.sub.close()
      if (lab.lifecycle) lab.lifecycle.run(stop)
      else stop().catch(console.error)
    }
  }
  function lookupProfile(key) {
    stopLookup()
    if (!key) return
    const request=lookup={}
    request.sub=pool.subscribeEose(relays,{authors:[key],kinds:[0],limit:1},{
      maxWait:4500,
      onevent(event) {
        if (lookup!==request || event.pubkey!==key || profiles.get(key)?.profileAt>=event.created_at) return
        const profile=readProfile(event)
        if (!profile) return
        profiles.set(key,{...profile,profileAt:event.created_at})
        refresh()
      },
      onclose() {
        if (lookup!==request) return
        lookup=null
        refresh()
      }
    })
  }
  function accountInfo(key,member) {
    const local=contacts.find(c=>c.key===key)
    const cached=profiles.get(key)
    const profile=member?.profileAt && (!cached || member.profileAt>cached.profileAt) ? member : cached
    const display=[profile?.name,local?.name,member?.name].find(n=>n && n!==key.slice(0,10) && n!==member?.id?.slice(0,10))
    return {name:display || (key===lab.owner?'Naranja':''),picture:profile?.picture || local?.picture || member?.picture}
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
    const member=key===lab.owner?lab.profile:[...lab.mesh.peers.values()].find(p=>p.account===key)
    const info=key && accountInfo(key,member)
    showProfile(key,info)
    accounts.value=key && [...accounts.options].some(o=>o.value===key) ? key : ''
    accounts.options[0].text=key && !accounts.value ? info.name || 'Cuenta ingresada' : 'Elegir una cuenta…'
    const invalid=!key && !!field.value.trim()
    field.setAttribute('aria-invalid',String(invalid))
    detail.textContent=invalid ? 'Ingresá un npub, un nprofile o una clave pública de 64 dígitos hexadecimales.'
      : key ? shortKey(key)+' · Actual: '+label(saved) : 'Podés asignar un modelo aunque la cuenta esté desconectada.'
    accounts.disabled=field.disabled=busy
    panel.querySelector('fieldset').disabled=busy || !key
    const selected=panel.elements.avatar.value
    if (selected!==saved) applied=false
    if (applied) notice.textContent=lab.pending ? 'Cambio firmado. Sincronización pendiente…'
      : label(saved)+' asignado a '+(info?.name || shortKey(key))+'.'
    save.disabled=busy || !key || saved===selected || !lab.loaded
    save.textContent=busy ? 'Esperando la firma…' : !lab.loaded ? 'Sincronizando…'
      : !key || saved===selected ? 'Guardar modelo' : selected ? 'Asignar '+label(selected) : 'Volver al avatar básico'
  }
  function refresh() {
    if (panel.hidden) return
    const known=new Map([[lab.owner,lab.profile]])
    for (const p of lab.mesh.peers.values()) if (p.account!==lab.owner) known.set(p.account,p)
    for (const [key,id] of auth.assignments) if (id && !known.has(key)) known.set(key,null)
    const rows=Array.from(known,([key,member])=>{
      const {name}=accountInfo(key,member)
      const title=key===lab.owner?name+' (tu cuenta)':name || 'Sin conexión'
      return [key,title+' · '+shortKey(key)+' · '+label(auth.modelFor(key))]
    })
    const next=JSON.stringify(rows)
    if (next!==signature) {
      signature=next
      accounts.replaceChildren(new Option('Elegir una cuenta…',''),...rows.map(([id,text])=>new Option(text,id)))
    }
    render()
  }
  accounts.onchange=()=>{
    field.value=accounts.value ? npubEncode(accounts.value) : ''
    render()
  }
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
