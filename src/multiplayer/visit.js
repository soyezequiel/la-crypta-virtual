import {generateSecretKey,finalizeEvent,getPublicKey} from 'nostr-tools/pure'
import {bytesToHex,hexToBytes} from '@noble/hashes/utils.js'
import {phoneSigner} from '../wall-network.js'
import {authorize,isKey,kinds,now,owner,restoreIdentity} from './identity.js'
import {changeVisit,holdVisit,readVisit} from './visit-state.js'
import './visit.css'
import {startVisit} from './people.js'
import {share} from './shared.js'
import {manage} from './admin.js'
import {appearance} from './appearance.js'
import {social} from './social.js'
import {fixtures} from './fixtures.js'
import {inventory} from './inventory.js'
import {falls} from './falls.js'
import {flights} from './flights.js'
import {pool} from './pool.js'
import {environment} from './environment.js'

export function mount(lab) {
  const button = document.createElement('button')
  button.id = 'join'
  const enter = document.querySelector('#enter')
  document.querySelector('.icons').prepend(button)
  const dialog = document.createElement('dialog')
  dialog.id = 'visit'
  dialog.innerHTML = `<h2>La Crypta compartida</h2>
    <div id="access">
      <button id="extension" class="primary">Entrar con Nostr</button>
      <button id="byPhone">Conectar otra app Nostr</button>
      <input id="alias" placeholder="Nombre de prueba" maxlength="32" aria-label="Nombre de prueba">
      <button id="simulate">Usar cuenta de ensayo</button>
    </div>
    <div id="members" hidden></div>
    <p role="status"></p><a hidden>Conectar con el teléfono</a>
    <button id="logout" hidden>Cerrar sesión</button>
    <button id="back">Volver</button>`
  document.body.append(dialog)
  const find = id => dialog.querySelector(id)
  if (!lab.test) find('#alias').hidden=find('#simulate').hidden=true
  const notice = text => find('p').textContent = text
  const storageKey = `${lab.topic}:visit`
  let attempt, approval, timer, activeVisit, pageLeft = false
  lab.owner = owner
  lab.dialog = dialog
  lab.connect = () => {
    lab.generation='initial'
    startVisit(lab)
    share(lab)
    manage(lab)
    appearance(lab)
    social(lab)
    fixtures(lab)
    inventory(lab)
    falls(lab)
    flights(lab)
    pool(lab)
    environment(lab)
    lab.shared.restore()
  }
  function update() {
    button.textContent = lab.identity ? 'En la casa' : 'Entrar con Nostr'
    enter.querySelector('span').textContent = lab.identity ? 'Continuar' : 'Explorar a solas'
    find('#access').hidden = !!lab.identity
    find('#logout').hidden = find('#members').hidden = !lab.identity
  }
  function disconnect() {
    if (!lab.identity) return
    clearInterval(timer)
    approval?.abort()
    approval = null
    try { lab.disconnect?.() }
    finally {
      lab.identity.close()
      lab.identity = lab.signer = lab.adminSigner = null
      activeVisit.release?.()
      activeVisit = null
      find('#members').replaceChildren()
      update()
    }
  }
  function forget(record) {
    return changeVisit(storageKey,current=>current===record ? null : undefined)
  }
  function logout() {
    if (!activeVisit) return
    const removal = forget(activeVisit.record)
    disconnect()
    notice('Sesión cerrada')
    return removal
  }
  lab.logout = logout
  button.onclick = () => {
    notice(lab.identity ? lab.profile.name : (lab.test?'Ensayo local · ':'')+'Las firmas de juego duran cuatro horas.')
    dialog.showModal()
  }
  dialog.onclose = () => {
    attempt?.abort()
    approval?.abort()
    approval = null
    find('a').hidden = true
    find('a').removeAttribute('href')
  }
  dialog.onkeydown = event => event.stopPropagation()
  find('#back').onclick = () => dialog.close()
  find('#logout').onclick = logout
  function extension() {
    if (!window.nostr?.signEvent) throw Error('Usá una extensión Nostr o conectá otra app.')
    return window.nostr
  }
  function simulated(key) {
    return {getPublicKey:()=>getPublicKey(key),signEvent:event=>finalizeEvent(event,key)}
  }
  function phone(signal,admin=false) {
    return phoneSigner(signal,uri=>{
      const link = find('a')
      link.href = uri
      link.hidden = false
      if (admin) link.scrollIntoView({block:'nearest'})
    },()=>notice(admin?'Confirmá la decisión':'Confirmá la firma en la app'),{
      name:'La Crypta',permission:admin?kinds.admin:kinds.grant,relays:lab.relays
    })
  }
  function connect(identity,saved,record,release,signer) {
    activeVisit = {record,release}
    lab.identity = identity
    lab.signer = signer
    lab.adminSigner = () => {
      if (saved.mode === 'extension') return extension()
      if (saved.mode === 'simulate') return signer
      approval ??= new AbortController()
      return phone(approval.signal,true)
    }
    lab.profile = {name:typeof saved.name === 'string' && saved.name.slice(0,32) || identity.account.slice(0,10)}
    lab.connect()
    timer = setInterval(()=>{ if (now() >= identity.until) logout() },1000)
    update()
  }
  async function login(mode) {
    if (attempt || lab.identity) return
    attempt = new AbortController()
    const {signal} = attempt
    let identity, release
    find('#access').hidden = true
    notice('Esperando la firma…')
    try {
      const guestKey = mode === 'simulate' ? generateSecretKey() : null
      const signer = guestKey ? simulated(guestKey) : mode === 'byPhone' ? phone(signal) : extension()
      identity = await authorize(lab.topic,signer)
      if (signal.aborted) return
      const saved = {mode,identity:identity.remember(),
        name:guestKey ? find('#alias').value.trim() : '',
        guestKey:guestKey ? bytesToHex(guestKey) : undefined}
      const record = JSON.stringify(saved)
      release = await holdVisit(storageKey,identity.session)
      if (signal.aborted) return
      connect(identity,saved,record,release,signer)
      if (release) await changeVisit(storageKey,()=>signal.aborted ? undefined : record)
      if (signal.aborted) {
        if (lab.identity === identity) await logout()
        return
      }
      dialog.close()
      enter.click()
    } catch (e) {
      if (identity && lab.identity === identity) disconnect()
      notice(e.message || 'Se canceló la firma')
    } finally {
      if (identity && lab.identity !== identity) {
        identity.close()
        release?.()
      }
      attempt = null
      find('#access').hidden = !!lab.identity
    }
  }
  async function resume() {
    const record = readVisit(storageKey)
    if (!record) return
    let identity, release
    try {
      const saved = JSON.parse(record)
      identity = restoreIdentity(lab.topic,saved.identity)
      if (!identity) throw Error('Sesión vencida o inválida')
      let signer = saved.mode === 'extension' ? window.nostr : null
      if (lab.test && saved.mode === 'simulate' && isKey(saved.guestKey)) {
        signer = simulated(hexToBytes(saved.guestKey))
        if (signer.getPublicKey() !== identity.account) throw Error('La cuenta cambió')
      } else if (!['extension','byPhone'].includes(saved.mode)) throw Error('Sesión inválida')
      release = await holdVisit(storageKey,identity.session)
      if (!release || pageLeft || attempt || lab.identity || readVisit(storageKey) !== record) return
      if (now() >= identity.until) throw Error('Sesión vencida')
      connect(identity,saved,record,release,signer)
    } catch {
      await forget(record)
      if (identity && lab.identity === identity) disconnect()
    } finally {
      if (identity && lab.identity !== identity) {
        identity.close()
        release?.()
      }
    }
  }
  for (const id of ['extension','byPhone']) find('#'+id).onclick = () => login(id)
  if (lab.test) find('#simulate').onclick=()=>login('simulate')
  update()
  window.addEventListener('pagehide',()=>{
    pageLeft = true
    attempt?.abort()
    disconnect()
  })
  window.addEventListener('pageshow',event=>{
    pageLeft = false
    if (event.persisted) resume()
  })
  return resume()
}
