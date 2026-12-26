// Offer sign-in once per tab, after restoring any saved visit. Keep the tour usable.
export function inviteToJoin(button) {
  const key = 'crypta.nostr.welcome'
  try { if (sessionStorage.getItem(key)) return } catch {}
  const menu = document.querySelector('#menu')
  const icons = button.parentElement
  const card = document.createElement('aside')
  card.id = 'nostr-welcome'
  card.setAttribute('aria-labelledby','welcome-title')
  card.innerHTML = `<h2 id="welcome-title">
    <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.4"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 5a3.4 3.4 0 0 1 0 6.5M18 14q4 1 4 6"/></svg>
    Recorré la casa en compañía</h2>
    <p>Iniciá sesión con Nostr para ver a otros visitantes y charlar por voz o por chat.</p>
    <div><button type="button" id="welcome-later">Ahora no</button></div>`
  card.lastElementChild.prepend(button)
  menu.querySelector('header').after(card)

  const events = new AbortController()
  const {signal} = events
  const visibility = new MutationObserver(() => { if (menu.hidden) dismiss() })
  visibility.observe(menu, {attributeFilter:['hidden']})
  function dismiss() {
    visibility.disconnect()
    events.abort()
    const focused = card.contains(document.activeElement)
    icons.prepend(button)
    card.remove()
    if (focused) button.focus({preventScroll:true})
    try { sessionStorage.setItem(key, '1') } catch {}
  }
  menu.addEventListener('click', e => {
    if (!card.contains(e.target) || e.target.closest('button')) dismiss()
  }, {signal})
  window.addEventListener('keydown', e => {
    if (e.code === 'Escape') dismiss()
  }, {signal})
  window.addEventListener('pagehide', dismiss, {signal})
}
