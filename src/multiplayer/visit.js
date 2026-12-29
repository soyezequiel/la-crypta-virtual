import {generateSecretKey,finalizeEvent,getPublicKey} from 'nostr-tools/pure'
import {bytesToHex,hexToBytes} from '@noble/hashes/utils.js'
import {phoneSigner} from '../wall-network.js'
import {authorize,isKey,kinds,now,owner,restoreIdentity} from './identity.js'
import {changeVisit,holdVisit,readVisit} from './visit-state.js'
import {keySigner} from './key-sign.js'
import './visit.css'
import {inviteToJoin} from './welcome.js'
import {sameAccount} from '../portals/route.js'
import {beginSession} from './session.js'
import {startVisit} from './people.js'
import {share} from './shared.js'
import {manage} from './admin.js'
import {appearance} from './appearance.js'
import {social} from './social.js'
import {soundModel,visitSounds} from './visit-sounds.js'
import {fixtures} from './fixtures.js'
import {inventory} from './inventory.js'
import {falls} from './falls.js'
import {flights} from './flights.js'
import {pool} from './pool.js'
import {gestures} from './gestures.js'
import {environment} from './environment.js'
import {ideaNotifications} from '../ideas/notifications.js'

export function mount(lab) {
  lab.sounds=visitSounds(lab.game.sound)
  const button = document.createElement('button')
  button.id = 'join'
  const enter = document.querySelector('#enter')
  document.querySelector('.icons').prepend(button)
  const dialog = document.createElement('dialog')
  dialog.id = 'visit'
  dialog.innerHTML = `<h2>La Crypta compartida</h2>
    <div id="access">
      <small id="voice-notice"></small>
      <button id="guest" class="primary">Entrar como invitado</button>
      <small>Sin cuenta. Podés jugar y charlar con quienes estén cerca.</small>
      <h3>Con tu cuenta Nostr</h3>
      <button id="extension">Usar extensión Nostr</button>
      <button id="byPhone">Conectar otra app Nostr</button>
      <button id="nsec">Entrar con nsec</button>
      <input id="alias" placeholder="Nombre de prueba" maxlength="32" aria-label="Nombre de prueba">
      <button id="simulate">Usar cuenta de ensayo</button>
    </div>
    <div id="members" hidden></div>
    <p role="status"></p>
    <img id="phone-qr" hidden alt="Código QR de Nostr Connect para iniciar sesión en La Crypta">
    <a id="phone-link" hidden>Abrir en este dispositivo</a>
    <button id="logout" hidden>Cerrar sesión</button>
    <button id="back">Volver</button>`
  document.body.append(dialog)
  const find = id => dialog.querySelector(id)
  const qr = find('#phone-qr'), link = find('#phone-link')
  if (!lab.test) find('#alias').hidden=find('#simulate').hidden=true
  const notice = text => find('p').textContent = text
  const storageKey = `${lab.topic}:visit`
  let attempt, restoring, approval, activeVisit, previousLock, pageLeft = false, chooseAccount = false
  lab.owner = owner
  lab.dialog = dialog
  lab.connect = () => {
    if (!lab.identity || activeVisit?.started) return
    if (activeVisit) activeVisit.started=true
    const life=beginSession(lab)
    const {identity}=lab
    const visit=activeVisit
    life.initialize(()=>{
      try {
        lab.generation='initial'
        for (const start of [startVisit,share,manage,appearance,social,fixtures,inventory,falls,flights,pool,environment,gestures,ideaNotifications]) {
          if (life.closed) return
          start(lab)
        }
        lab.shared.restore()
        const timer=setInterval(()=>{if (now()>=identity.until) logout()},1000)
        life.add(()=>clearInterval(timer))
        life.add(cancelApproval)
        update()
      } finally {
        // Leave is signed during mesh.close. Keep the lock until restoration.
        life.after(identity.close)
        if (visit?.release) life.after(()=>{
          previousLock=visit.release()
          return previousLock
        })
        life.after(()=>{
          lab.identity=lab.signer=lab.adminSigner=lab.profile=null
          delete lab.ideaMode
          activeVisit=null
          find('#members').replaceChildren()
          update()
        })
      }
    })
  }
  function update() {
    button.textContent = lab.identity ? 'En la casa' : 'Entrar en grupo'
    lab.game.state.exploreLabel=lab.identity ? 'Continuar' : 'Explorar a solas'
    enter.querySelector('span').textContent = lab.game.state.exploreLabel
    find('#access').hidden = !!lab.identity
    find('#logout').hidden = find('#members').hidden = !lab.identity
  }
  function cancelApproval() {
    approval?.abort()
    approval=null
  }
  function cancelAttempt() {
    attempt?.abort()
    attempt=null
    clearPhone()
    find('#access').hidden=!!lab.identity
  }
  function disconnect() {
    restoring=null
    cancelAttempt()
    lab.disconnect?.()
  }
  function forget(record) {
    return changeVisit(storageKey,current=>current===record ? null : undefined)
  }
  function logout() {
    if (!activeVisit) return disconnect()
    const model=lab.admin && soundModel(lab.admin,lab.identity.account)
    const removal = forget(activeVisit.record)
    disconnect()
    lab.sounds.play('leave',model)
    notice('Sesión cerrada')
    return removal
  }
  lab.logout = logout
  button.onclick = () => {
    lab.game.state.microphone.stopTest()
    find('#voice-notice').textContent=lab.game.state.microphone.preferred==='open'
      ?'Al jugar en grupo, quienes estén cerca podrán oírte si das permiso. Usá V para silenciarte.':''
    const stored=lab.identity && readVisit(storageKey)===activeVisit?.record
    notice(lab.identity ? lab.profile.name+(stored?'':' · Esta visita no se recuperará al recargar.') :
      chooseAccount?'No se pudo confirmar la cuenta guardada. Elegí con cuál entrar o volvé para explorar a solas.':
      (lab.test?'Ensayo local · ':'')+'La visita dura cuatro horas. Si el navegador permite guardar la sesión, podés retomarla al volver.')
    dialog.showModal()
  }
  dialog.onclose = () => {
    if (dialog.open) return
    cancelAttempt()
    cancelApproval()
  }
  dialog.onkeydown = event => event.stopPropagation()
  find('#back').onclick = () => dialog.close()
  find('#logout').onclick = logout
  function extension() {
    if (!window.nostr?.signEvent) throw Error('Usá una extensión Nostr o conectá otra app.')
    return window.nostr
  }
  function localSigner(key) {
    return {getPublicKey:()=>getPublicKey(key),signEvent:event=>finalizeEvent(event,key)}
  }
  function clearPhone() {
    qr.hidden = link.hidden = true
    qr.removeAttribute('src')
    link.removeAttribute('href')
  }
  async function showQR(uri,signal) {
    const pending = () => !signal.aborted && link.getAttribute('href') === uri
    try {
      const {default:encoder} = await import('qrcode')
      const src = await encoder.toDataURL(uri,{margin:4,scale:8,errorCorrectionLevel:'M'})
      if (!pending()) return
      qr.src = src
      qr.hidden = false
      notice('Escaneá el QR con tu app de firma Nostr y autorizá la conexión desde el celular.')
    } catch {
      if (pending()) notice('No se pudo generar el QR. Abrí la app en este dispositivo o volvé a intentarlo.')
    }
  }
  function phone(signal,admin=false) {
    return phoneSigner(signal,uri=>{
      link.href = uri
      link.hidden = false
      if (admin) link.scrollIntoView({block:'nearest'})
      else showQR(uri,signal)
    },()=>{
      if (signal.aborted) return
      clearPhone()
      notice(admin?'Confirmá la decisión':'App conectada. Confirmá la firma en tu app Nostr.')
    },{
      name:'La Crypta',permission:admin?kinds.admin:kinds.grant,relays:lab.relays
    })
  }
  function connect(identity,saved,record,release,signer) {
    chooseAccount=false
    activeVisit = {record,release}
    lab.identity = identity
    lab.ideaMode = saved.mode
    lab.signer = signer
    lab.adminSigner = () => {
      if (saved.mode === 'extension') return extension()
      if (saved.mode === 'simulate') return signer
      if (saved.mode === 'guest') throw Error('Sin permiso')
      approval ??= new AbortController()
      if (saved.mode === 'nsec') return keySigner(approval.signal,identity.account)
      return phone(approval.signal,true)
    }
    lab.profile = {name:typeof saved.name === 'string' && saved.name.slice(0,32) || identity.account.slice(0,10)}
    lab.connect()
  }
  async function login(mode) {
    if (pageLeft || attempt || lab.identity) return
    restoring=null
    const current=attempt=new AbortController()
    const {signal}=current
    let identity, release, localKey, record, handedOff=false
    find('#access').hidden = true
    notice(mode === 'guest' ? 'Preparando tu visita…' : mode === 'byPhone' ? 'Preparando la conexión con Nostr…' : 'Esperando la firma…')
    try {
      if (mode === 'guest' || mode === 'simulate') localKey=generateSecretKey()
      const signer = localKey ? localSigner(localKey) : mode === 'byPhone' ? phone(signal) :
        mode === 'nsec' ? keySigner(signal) : extension()
      identity = await authorize(lab.topic,signer,signal)
      if (signal.aborted) return
      const saved = {mode,identity:identity.remember(),
        name:mode === 'simulate' ? find('#alias').value.trim() :
          mode === 'guest' ? 'Invitado · '+identity.account.slice(0,6) : '',
        guestKey:mode === 'simulate' ? bytesToHex(localKey) : undefined}
      record = JSON.stringify(saved)
      release = await holdVisit(storageKey,identity.session)
      if (signal.aborted) return
      // A reload can start as soon as the identity is visible. Finish the
      // serialized write first, without replacing a newer visit on rollback.
      if (release) await changeVisit(storageKey,()=>signal.aborted ? undefined : record)
      if (signal.aborted) {
        if (!pageLeft) await forget(record)
        return
      }
      handedOff=true
      connect(identity,saved,record,release,mode === 'guest' || mode === 'nsec' ? null : signer)
      if (lab.identity!==identity) return
      dialog.close()
      enter.click()
    } catch (e) {
      if (!signal.aborted) {
        const timeout = mode === 'byPhone' && (e.name === 'TimeoutError' || /timeout after/.test(e.message))
        notice(timeout ? 'Se agotó el tiempo. Elegí «Conectar otra app Nostr» para generar otro QR.' :
          e.message || 'Se canceló la firma')
      }
      if (identity && lab.identity === identity) disconnect()
      if (record && release) await forget(record)
    } finally {
      if (mode === 'guest') localKey?.fill(0)
      if (!handedOff) {
        identity?.close()
        release?.()
      }
      if (attempt===current) {
        clearPhone()
        attempt=null
        find('#access').hidden=!!lab.identity
      }
    }
  }
  async function resume() {
    const record = readVisit(storageKey)
    if (!record || attempt || restoring || lab.identity) return
    const current=restoring=Symbol()
    let identity, release, handedOff=false
    try {
      const saved = JSON.parse(record)
      identity = restoreIdentity(lab.topic,saved.identity)
      if (!identity) throw Error('Sesión vencida o inválida')
      let signer = saved.mode === 'extension' ? window.nostr : null
      if (lab.test && saved.mode === 'simulate' && isKey(saved.guestKey)) {
        signer = localSigner(hexToBytes(saved.guestKey))
        if (signer.getPublicKey() !== identity.account) throw Error('La cuenta cambió')
      } else if (!['extension','byPhone','guest','nsec'].includes(saved.mode)) throw Error('Sesión inválida')
      if (saved.mode==='extension' && (lab.game.travel?.pending || chooseAccount)) {
        if (lab.game.travel?.pending) document.querySelector('#status').textContent='Confirmando tu cuenta Nostr…'
        const match = await sameAccount(signer,identity.account)
        if (restoring!==current || pageLeft) return
        if (!match) {
          chooseAccount=true
          button.textContent='Elegir cuenta Nostr'
          return
        }
      }
      // A persisted page can return before the lock callback has settled.
      if (previousLock) await previousLock
      if (restoring!==current) return
      release = await holdVisit(storageKey,identity.session)
      if (!release || restoring!==current || pageLeft || lab.identity || readVisit(storageKey)!==record) return
      if (now() >= identity.until) throw Error('Sesión vencida')
      handedOff=true
      connect(identity,saved,record,release,signer)
    } catch {
      if (restoring===current) await forget(record)
    } finally {
      if (restoring===current) restoring=null
      if (!handedOff) {
        identity?.close()
        release?.()
      }
    }
  }
  for (const id of ['extension','byPhone','guest','nsec']) find('#'+id).onclick = () => login(id)
  if (lab.test) find('#simulate').onclick=()=>login('simulate')
  update()
  window.addEventListener('pagehide',()=>{
    pageLeft = true
    disconnect()
  })
  window.addEventListener('pageshow',event=>{
    pageLeft = false
    if (event.persisted) resume()
  })
  return resume().then(() => {
    if (!pageLeft && !lab.identity && !chooseAccount) inviteToJoin(button)
  })
}
