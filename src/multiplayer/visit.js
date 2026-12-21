import {generateSecretKey,finalizeEvent,getPublicKey} from 'nostr-tools/pure'
import {phoneSigner} from '../wall-network.js'
import {authorize,kinds,now,owner} from './identity.js'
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
  let attempt, timer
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
  function logout() {
    clearInterval(timer)
    if (!lab.identity) return
    lab.disconnect?.()
    lab.identity?.close()
    lab.identity = lab.signer = null
    lab.adminSigner=null
    find('#members').replaceChildren()
    update()
    notice('Sesión cerrada')
  }
  lab.logout = logout
  button.onclick = () => {
    notice(lab.identity ? lab.profile.name : (lab.test?'Ensayo local · ':'')+'Las firmas de juego duran cuatro horas.')
    dialog.showModal()
  }
  dialog.onclose = () => {
    attempt?.abort()
    find('a').hidden = true
    find('a').removeAttribute('href')
  }
  dialog.onkeydown = event => event.stopPropagation()
  find('#back').onclick = () => dialog.close()
  find('#logout').onclick = logout
  async function login(mode) {
    if (attempt) return
    attempt = new AbortController()
    const {signal} = attempt
    find('#access').hidden = true
    notice('Esperando la firma…')
    try {
      let signer = window.nostr
      if (lab.test && mode === 'simulate') {
        const key = generateSecretKey()
        signer = {getPublicKey:()=>getPublicKey(key),signEvent:event=>finalizeEvent(event,key)}
      }
      if (mode === 'byPhone') {
        signer = phoneSigner(signal,uri => {
          find('a').href = uri
          find('a').hidden = false
        },()=>notice('Confirmá la firma en la app'),{
          name:'La Crypta',permission:kinds.grant,relays:lab.relays
        })
      }
      if (!signer?.signEvent) throw Error('Usá una extensión Nostr o conectá otra app.')
      const identity = await authorize(lab.topic,signer)
      if (signal.aborted) return identity.close()
      lab.identity = identity
      lab.signer = signer
      lab.adminSigner=()=>mode!=='byPhone'?signer:phoneSigner(signal,uri=>{
        find('a').href=uri
        find('a').hidden=false
        find('a').scrollIntoView({block:'nearest'})
      },()=>notice('Confirmá la decisión'),{name:'La Crypta',permission:kinds.admin,relays:lab.relays})
      lab.profile = {name:mode === 'simulate' && find('#alias').value.trim() || identity.account.slice(0,10)}
      await lab.connect?.()
      if (signal.aborted) return logout()
      timer = setInterval(()=> {
        if (now() >= identity.until) logout()
      },1000)
      update()
      dialog.close()
      enter.click()
    } catch (e) {
      if (lab.identity) logout()
      notice(e.message || 'Se canceló la firma')
    } finally {
      attempt = null
      find('#access').hidden = !!lab.identity
    }
  }
  for (const id of ['extension','byPhone']) find('#'+id).onclick = () => login(id)
  if (lab.test) find('#simulate').onclick=()=>login('simulate')
  update()
  window.addEventListener('pagehide', logout)
}
