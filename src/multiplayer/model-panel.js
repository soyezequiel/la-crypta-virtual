import {npubEncode} from 'nostr-tools/nip19'
import {accountKey,characters} from './characters.js'

const basic={name:'Avatar básico',portrait:new URL('./basic.webp',import.meta.url).href}
const label=id=>characters.get(id)?.name ?? basic.name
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
    <div id="model-current" aria-live="polite"></div>
    <fieldset><legend>Elegí el avatar</legend><div id="model-options"></div></fieldset>
    <small>Todos ven el cambio. La cuenta conserva sus permisos.</small>
    <button type="submit" class="primary" disabled>Guardar modelo</button>
    <div role="status"></div>`
  dialog.querySelector('#members').before(open,panel)
  const accounts=panel.querySelector('select')
  const field=panel.querySelector('#model-key')
  const current=panel.querySelector('#model-current')
  const save=panel.querySelector('[type=submit]')
  const notice=panel.querySelector('[role=status]')
  const options=new Map()
  for (const [id,model] of [...characters,['',basic]]) {
    const tile=document.createElement('label')
    const radio=document.createElement('input')
    radio.type='radio'
    radio.name='avatar'
    radio.value=id
    const image=new Image()
    image.alt=''
    image.src=model.portrait
    const name=document.createElement('span')
    name.textContent=model.name
    tile.append(radio,image,name)
    panel.querySelector('#model-options').append(tile)
    options.set(id,radio)
    radio.onchange=()=>{notice.textContent='';render()}
  }
  let target,saved,busy=false,signature='',applied=false
  function render() {
    const key=accountKey(field.value)
    const value=key && auth.modelFor(key)
    if (key!==target || value!==saved) {
      target=key
      saved=value
      applied=false
      notice.textContent=''
      for (const [id,input] of options) input.checked=id===saved
    }
    accounts.value=key && [...accounts.options].some(o=>o.value===key) ? key : ''
    accounts.options[0].text=key && !accounts.value ? 'Cuenta ingresada' : 'Elegir una cuenta…'
    const invalid=!key && !!field.value.trim()
    field.setAttribute('aria-invalid',String(invalid))
    current.textContent=invalid ? 'Ingresá un npub, un nprofile o una clave pública de 64 dígitos hexadecimales.'
      : key ? shortKey(key)+' · Actual: '+label(saved) : 'Podés asignar un modelo aunque la cuenta esté desconectada.'
    accounts.disabled=field.disabled=busy
    panel.querySelector('fieldset').disabled=busy || !key
    const selected=panel.elements.avatar.value
    if (selected!==saved) applied=false
    if (applied) notice.textContent=lab.pending ? 'Cambio firmado. Sincronización pendiente…'
      : label(saved)+' asignado a '+shortKey(key)+'.'
    save.disabled=busy || !key || saved===selected || !lab.loaded
    save.textContent=busy ? 'Esperando la firma…' : !lab.loaded ? 'Sincronizando…'
      : !key || saved===selected ? 'Guardar modelo' : selected ? 'Asignar '+label(selected) : 'Volver al avatar básico'
  }
  function refresh() {
    if (panel.hidden) return
    const known=new Map([[lab.owner,'Naranja (tu cuenta)']])
    for (const p of lab.mesh.peers.values()) if (p.account!==lab.owner) known.set(p.account,p.name)
    for (const [key,id] of auth.assignments) if (id && !known.has(key)) known.set(key,'')
    const rows=Array.from(known,([key,name])=>[key,(name || 'Sin conexión')+' · '+shortKey(key)+' · '+label(auth.modelFor(key))])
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
      refresh()
      if (lab.admin===auth) {
        const link=dialog.querySelector('a')
        link.hidden=true
        link.removeAttribute('href')
      }
    }
  }
  function close() {
    panel.hidden=true
    dialog.classList.remove('models-open')
  }
  open.onclick=()=>{
    dialog.classList.add('models-open')
    panel.hidden=false
    refresh()
    dialog.scrollTop=0
    accounts.focus({preventScroll:true})
  }
  panel.querySelector('#model-back').onclick=()=>{close();open.focus()}
  dialog.addEventListener('close',close)
  return {refresh,dispose(){
    close()
    dialog.removeEventListener('close',close)
    open.remove()
    panel.remove()
  }}
}
