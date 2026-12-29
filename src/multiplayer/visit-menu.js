import {characters} from './characters.js'
import {visitor} from './avatars/visitor.js'
import './visit-menu.css'

const titles = {home:'La Crypta', voice:'Voz por proximidad', house:'Casa y objetos', moderation:'Moderación'}

export function visitMenu(lab) {
  const {dialog, lifecycle, identity, admin} = lab
  const find = selector => dialog.querySelector(selector)
  const members = find('#members')
  const input = lab.game.state.microphone
  const avatar = find('#open-appearance')
  const models = find('#open-models')
  const house = find('#house-tools')
  const moderation = find('#moderation')
  const voicePanel = find('#voice-panel')
  const navigation = document.createElement('div')
  navigation.id = 'visit-navigation'
  navigation.innerHTML = `
    <header>
      <button type="button" id="visit-up" aria-label="Volver">←</button>
      <h2 id="visit-title" tabindex="-1">La Crypta</h2>
      <button type="button" id="visit-close" aria-label="Volver al juego">×</button>
    </header>
    <div id="visit-profile">
      <img alt="" referrerpolicy="no-referrer">
      <div><strong></strong><small>En línea</small></div>
    </div>
    <div id="visit-mic">
      <button type="button" id="mic-toggle">
        <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="13" rx="3"/>
          <path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3"/><path class="slash" d="M2 2l20 20"/></svg>
        <span><strong></strong><small></small></span>
      </button>
      <button type="button" id="voice-options" aria-label="Ajustes de voz por proximidad"></button>
    </div>
    <div id="visit-tools">
      <strong>Administración</strong>
      <button type="button" id="house-options">Casa y objetos<small>Modo constructor, eventos y restauración</small></button>
      <button type="button" id="moderation-options">Moderación<small>Gestionar roles y expulsiones</small></button>
    </div>`
  members.append(navigation)
  const tools = find('#visit-tools')
  const photo = find('#visit-profile img')
  const toggle = find('#mic-toggle')
  const settings = find('#voice-options')
  const up = find('#visit-up')
  const heading = find('#visit-title')
  const intro = find('#visit-profile strong')
  const houseLink = find('#house-options')
  const moderationLink = find('#moderation-options')
  const panels = {voice:voicePanel, house, moderation}
  const links = {voice:settings, house:houseLink, moderation:moderationLink}
  find('#visit-profile').append(avatar)
  if (models) {
    models.insertAdjacentHTML('beforeend','<small>Asignar avatares a visitantes</small>')
    moderationLink.before(models)
  }
  settings.append(document.querySelector('#settings svg').cloneNode(true))
  find('#visit-close').onclick = () => dialog.close()
  up.onclick = () => show('home')
  for (const [page, link] of Object.entries(links)) link.onclick = () => show(page)
  function show(page) {
    if (panels[page]?.hidden) return
    const previous = members.dataset.page
    members.dataset.page = page
    heading.textContent = titles[page]
    if (!dialog.open) return
    dialog.scrollTop = 0
    const focus = page === 'home' && links[previous]?.hidden === false ? links[previous] : heading
    focus.focus({preventScroll:true})
  }
  function permissions() {
    houseLink.hidden = house.hidden
    moderationLink.hidden = moderation.hidden
    tools.hidden = house.hidden && moderation.hidden && !models
    if (panels[members.dataset.page]?.hidden) show('home')
    const description = houseLink.querySelector('small')
    const summary = moderation.hidden ? 'Modo constructor y restauración de objetos' :
      'Modo constructor, eventos y restauración'
    if (description.textContent !== summary) description.textContent = summary
  }
  function voice() {
    const live = input.mode === 'open'
    const push = input.mode === 'push'
    const action = live ? 'Silenciar' : 'Activar'
    const label = input.error ? 'Revisá el micrófono' : live && !input.track ? 'Esperando acceso…' :
      find('#voice').selectedOptions[0].text.split(' · ')[0]
    toggle.classList.toggle('live', live && !!input.track)
    toggle.querySelector('strong').textContent = label
    toggle.querySelector('small').textContent = input.error ? 'Ver ajustes' : push ? 'V · Mantené para hablar' :
      input.mode === 'off' ? 'Activar' : 'V · '+action
    toggle.setAttribute('aria-label', push || input.error ? 'Ajustes de voz' : action+' micrófono')
  }
  toggle.onclick = () => {
    if (input.mode === 'push' || input.error) show('voice')
    else input.toggleMute()
  }
  function open() {
    const {name, picture} = lab.profile
    const owner = identity.account === lab.owner
    intro.textContent = owner && name === identity.account.slice(0,10) ? 'Naranja' : name
    const fallback = owner ? new URL('naranja.jpg',document.baseURI).href :
      (characters.get(admin.modelFor(identity.account)) ?? visitor).portrait
    photo.onerror = () => {
      photo.onerror = null
      photo.src = fallback
    }
    const source = picture || fallback
    if (photo.src !== source) photo.src = source
    voice()
    show('home')
  }
  lab.menu = {
    open, show, permissions, voice,
    key(event) {
      if (members.dataset.page !== 'home' || event.code !== 'KeyV' || event.repeat ||
          event.ctrlKey || event.metaKey || event.altKey || input.mode === 'push' || input.error ||
          dialog.matches('.building,.appearance-open,.models-open')) return
      event.preventDefault()
      input.toggleMute()
    },
    back(event) {
      if (members.dataset.page === 'home' || dialog.matches('.building,.appearance-open,.models-open')) return false
      event.preventDefault()
      show('home')
      return true
    }
  }
  lifecycle.add(() => {
    delete lab.menu
    navigation.remove()
    delete members.dataset.page
  })
  permissions()
  open()
}
