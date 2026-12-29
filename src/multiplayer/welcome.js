// Offer sign-in once per tab, after restoring any saved visit. Keep the tour usable.
export function inviteToJoin(button) {
  const key = 'crypta.nostr.welcome'
  try { if (sessionStorage.getItem(key)) return } catch {}
  const menu = document.querySelector('#menu')
  const icons = button.parentElement
  const card = document.createElement('div')
  card.id = 'nostr-welcome'
  card.innerHTML = `<div><span id="welcome-hint">Con Nostr o como invitado</span>
    <button type="button" id="welcome-later" aria-label="Cerrar aviso">×</button></div>`
  button.setAttribute('aria-describedby','welcome-hint')
  card.prepend(button)
  icons.prepend(card)

  const events = new AbortController()
  const {signal} = events
  const visibility = new MutationObserver(() => { if (menu.hidden) dismiss() })
  visibility.observe(menu, {attributeFilter:['hidden']})
  function dismiss() {
    visibility.disconnect()
    events.abort()
    const focused = card.contains(document.activeElement)
    button.removeAttribute('aria-describedby')
    icons.prepend(button)
    card.remove()
    if (focused) button.focus({preventScroll:true})
    try { sessionStorage.setItem(key, '1') } catch {}
  }
  menu.addEventListener('click', e => {
    if (!card.contains(e.target) || e.target.closest('button')) dismiss()
  }, {signal})
  document.querySelector('#use').addEventListener('click',dismiss,{signal})
  window.addEventListener('keydown', e => {
    if (e.code === 'Escape') dismiss()
  }, {signal})
  window.addEventListener('pagehide', dismiss, {signal})
}
