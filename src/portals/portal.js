import {readArrival,skyDestination} from './route.js'
import './portal.css'

export function portal() {
  const here = new URL(location.href)
  const sky = skyDestination(here, import.meta.env.VITE_OBELISK_PORTAL_URL, import.meta.env.VITE_CRYPTA_PORTAL_URL)
  const arriving = readArrival(here, history) && !!sky
  const button = document.createElement('button')
  button.id = 'sky-portal'
  button.hidden = true
  button.setAttribute('aria-keyshortcuts','P')
  button.innerHTML = '<b>P</b>Viajar a Obelisk Sky'
  if (sky) document.querySelector('#use').after(button)
  let leaving = false, pending = arriving
  const loading = document.querySelector('#loading')
  if (arriving) loading.classList.add('portal-arrival')
  const clear = () => {
    leaving = pending = false
    document.querySelector('#sky-crossing')?.remove()
  }
  window.addEventListener('pagehide', clear)
  return {
    button,
    get enabled() { return !!sky && !leaving },
    get pending() { return pending },
    finish() { pending = false },
    leave() {
      if (!sky || leaving) return false
      if (!window.confirm('Vas a salir de La Crypta para ir a Obelisk Sky. ¿Querés continuar?')) return false
      leaving = true
      const crossing = document.createElement('div')
      crossing.id = 'sky-crossing'
      crossing.setAttribute('role','status')
      crossing.textContent = 'Viajando a Obelisk Sky…'
      document.body.append(crossing)
      const link = document.createElement('a')
      link.href = sky + '#portal=1&from=lacrypta&spawn=lacrypta'
      link.rel = 'noopener noreferrer'
      link.referrerPolicy = 'no-referrer'
      setTimeout(() => {
        if (!leaving) return
        link.click()
        // Also recover if the user cancels a browser navigation.
        setTimeout(clear, 5000)
      }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 240)
    }
  }
}
