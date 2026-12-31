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
import {visitMenu} from './visit-menu.js'
import {soundModel,visitSounds} from './visit-sounds.js'
import {fixtures} from './fixtures.js'
import {inventory} from './inventory.js'
import {falls} from './falls.js'
import {flights} from './flights.js'
import {pool} from './pool.js'
import {gestures} from './gestures.js'
import {coins} from './coins.js'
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
      <small class="profile-hint">Usá tu nombre y tu foto de Nostr para que tus amigos te reconozcan al acercarse.</small>
      <button id="extension" class="primary">Entrar con Nostr</button>
      <button id="other-nostr" aria-controls="nostr-methods">Otras formas de entrar con Nostr</button>
      <div id="nostr-methods" hidden>
        <button id="byPhone">Conectar otra app Nostr</button>
        <button id="nsec">Entrar con nsec</button>
      </div>
      <h3>¿No tenés Nostr?</h3>
      <button id="guest">Entrar como invitado</button>
      <small>Podés jugar y charlar sin cuenta.</small>
      <small id="voice-notice"></small>
      <input id="alias" placeholder="Nombre de prueba" maxlength="32" aria-label="Nombre de prueba">
      <button id="simulate">Usar cuenta de ensayo</button>
    </div>
    <div id="members" hidden></div>
    <p role="status"></p>
    <button id="cancel-extension" hidden>Elegir otra forma de entrar</button>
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
  // Only offer automatic sign-in once per page, and never after logout.
  let autoExtension = true
  const hasExtension = () => typeof window.nostr?.signEvent === 'function'
  const alternatives = find('#other-nostr'), methods = find('#nostr-methods')
  const cancelExtension = find('#cancel-extension')
  function accessOptions(expanded=false) {
    const available=hasExtension()
    find('#extension').hidden=!available
    alternatives.hidden=expanded
    alternatives.classList.toggle('primary',!available)
    alternatives.textContent=available?'Otras formas de entrar con Nostr':'Entrar con Nostr'
    methods.hidden=!expanded
    find('#byPhone').classList.toggle('primary',!available)
  }
  alternatives.onclick=()=>{
    if (find('#extension').hidden && hasExtension()) return login('extension')
    accessOptions(true)
    find('#byPhone').focus()
  }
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
        for (const start of [startVisit,share,manage,appearance,social,fixtures,inventory,falls,flights,pool,environment,gestures,coins,ideaNotifications]) {
          if (life.closed) return
          start(lab)
        }
        visitMenu(lab)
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
  const entryLabel = enter.querySelector('span')
  const entryPhoto = document.createElement('img')
  entryPhoto.alt = ''
  entryPhoto.referrerPolicy = 'no-referrer'
  entryPhoto.hidden = true
  entryPhoto.onload = () => { entryPhoto.hidden = !entryPhoto.hasAttribute('src') }
  entryPhoto.onerror = () => { entryPhoto.hidden = true }
  entryLabel.before(entryPhoto)
  lab.game.state.refreshEntry = () => {
    const {state} = lab.game
    const {identity, profile, ideaMode} = lab
    let label = 'Explorar a solas'
    let picture = ''
    if (identity) {
      const name = profile.name.trim()
      const knownName = name && name !== identity.account.slice(0,10)
      if (state.introduced || state.atPortal) label = 'Continuar'
      else if (ideaMode === 'guest') label = 'Entrar como invitado'
      else if (knownName) {
        label = 'Entrar como ' + name
        if (ideaMode !== 'simulate') picture = profile.picture || ''
      } else label = 'Entrar en grupo'
    }
    if (picture !== (entryPhoto.getAttribute('src') || '')) {
      entryPhoto.hidden = true
      if (picture) entryPhoto.src = picture
      else entryPhoto.removeAttribute('src')
    }
    if (state.exploreLabel === label) return
    state.exploreLabel = entryLabel.textContent = label
  }
  function update() {
    find('h2').textContent=lab.identity?'La Crypta compartida':'Entrá a La Crypta'
    button.textContent = lab.identity ? 'En la casa' : 'Entrar en grupo'
    lab.game.state.refreshEntry()
    find('#access').hidden = !!lab.identity
    if (!lab.identity) accessOptions()
    find('#logout').hidden = find('#members').hidden = !lab.identity
    find('#back').textContent = lab.identity ? 'Volver al juego' : 'Volver'
  }
  function cancelApproval() {
    approval?.abort()
    approval=null
  }
  function cancelAttempt() {
    attempt?.abort()
    attempt=null
    cancelExtension.hidden=true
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
    autoExtension=false
    const model=lab.admin && soundModel(lab.admin,lab.identity.account)
    const removal = forget(activeVisit.record)
    disconnect()
    lab.sounds.play('leave',model)
    notice('Sesión cerrada')
    return removal
  }
  lab.logout = logout
  button.onclick = () => {
    if (dialog.open || pageLeft) return
    lab.game.state.microphone.stopTest()
    find('#voice-notice').textContent='Entrás con el micrófono apagado. Si lo activás, seguís transmitiendo al cambiar de pestaña.'
    if (!lab.identity) accessOptions()
    const stored=lab.identity && readVisit(storageKey)===activeVisit?.record
    notice(lab.identity ? (stored?'':'Esta visita no se recuperará al recargar.') :
      chooseAccount?'No se pudo confirmar la cuenta guardada. Elegí con cuál entrar o volvé para explorar a solas.':
      lab.test?'Ensayo local':'')
    lab.menu?.open()
    dialog.showModal()
    if (!lab.identity && !chooseAccount && !restoring && autoExtension && hasExtension()) return login('extension')
  }
  dialog.onclose = () => {
    if (dialog.open) return
    cancelAttempt()
    cancelApproval()
  }
  dialog.onkeydown = event => {
    event.stopPropagation()
    lab.menu?.key(event)
  }
  find('#back').onclick = () => {
    cancelAttempt()
    dialog.close()
  }
  dialog.oncancel = event => {
    if (!lab.menu?.back(event)) cancelAttempt()
  }
  function showAlternatives(message) {
    cancelAttempt()
    notice(message)
    accessOptions(true)
    find('#byPhone').focus()
  }
  cancelExtension.onclick = () => showAlternatives('')
  find('#logout').onclick = logout
  function extension() {
    if (!hasExtension()) throw Error('Usá una extensión Nostr o conectá otra app.')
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
      if (admin&&!lab.game.state.immersive) link.scrollIntoView({block:'nearest'})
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
      if (saved.mode === 'nsec'&&!lab.game.state.immersive) return keySigner(approval.signal,identity.account)
      return phone(approval.signal,true)
    }
    lab.profile = {name:typeof saved.name === 'string' && saved.name.slice(0,32) || identity.account.slice(0,10)}
    lab.connect()
  }
  // Share authorization with the browser dialog without opening a modal.
  lab.xrAccess={
    get extension(){return hasExtension()},
    get pending(){return !!(attempt||restoring)},
    get status(){return find('p').textContent},
    get code(){return !qr.hidden&&qr.complete&&qr.naturalWidth?qr:null},
    start(mode){
      if (!lab.game.state.immersive || dialog.open || !['guest','byPhone','extension'].includes(mode)) return
      return login(mode,true)
    },
    cancelApproval(){
      approval?.abort()
      approval=null
      clearPhone()
    },
    cancel(){if (!dialog.open) cancelAttempt()}
  }
  async function login(mode,immersive=false) {
    if (pageLeft || attempt || lab.identity) return
    restoring=null
    const current=attempt=new AbortController()
    const {signal}=current
    let identity, release, localKey, record, extensionTimer, handedOff=false
    find('#access').hidden = true
    if (mode==='extension') {
      autoExtension=false
      notice('Confirmá la visita de 4 horas en tu extensión Nostr. '+find('#voice-notice').textContent)
      cancelExtension.hidden=false
      cancelExtension.focus()
      extensionTimer=setTimeout(()=>{
        if (attempt!==current) return
        showAlternatives('La extensión no respondió. Podés volver a intentarlo.')
      },30000)
      signal.addEventListener('abort',()=>clearTimeout(extensionTimer),{once:true})
    } else notice(mode === 'guest' ? 'Preparando tu visita…' : mode === 'byPhone' ? 'Preparando la conexión con Nostr…' : 'Esperando la firma…')
    try {
      if (mode === 'guest' || mode === 'simulate') localKey=generateSecretKey()
      const signer = localKey ? localSigner(localKey) : mode === 'byPhone' ? phone(signal) :
        mode === 'nsec' ? keySigner(signal) : extension()
      identity = await authorize(lab.topic,signer,signal)
      if (signal.aborted) return
      clearTimeout(extensionTimer)
      cancelExtension.hidden=true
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
      if (!immersive) {dialog.close();enter.click()}
    } catch (e) {
      if (!signal.aborted) {
        if (mode==='extension' && !identity) {
          showAlternatives('No se pudo entrar con la extensión. Podés reintentar o elegir otra opción.')
        } else {
          const timeout = mode === 'byPhone' && (e?.name === 'TimeoutError' || /timeout after/.test(e?.message))
          notice(timeout ? 'Se agotó el tiempo. Elegí «Conectar otra app Nostr» para generar otro QR.' :
            e?.message || 'Se canceló la firma')
        }
      }
      if (identity && lab.identity === identity) disconnect()
      if (record && release) await forget(record)
    } finally {
      clearTimeout(extensionTimer)
      if (mode === 'guest') localKey?.fill(0)
      if (!handedOff) {
        identity?.close()
        release?.()
      }
      if (attempt===current) {
        cancelExtension.hidden=true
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
