// Only deployment settings can override these URLs. The fragment carries no destination.
export function skyDestination(here, sky, home) {
  if (here.protocol === 'http:' && ['127.0.0.1','localhost'].includes(here.hostname)) {
    const port = {'35187':'35175','5187':'5174'}[here.port]
    if (port) return 'http://'+here.hostname+':'+port+'/app/'
  }
  const source = home?.trim() || 'https://lacrypta.vercel.app/'
  if (here.protocol !== 'https:' || here.origin+here.pathname !== source) return null
  const target = sky?.trim() || 'https://sky.obelisk.ar/app'
  if (!URL.canParse(target)) return null
  const url = new URL(target)
  return url.protocol === 'https:' && url.origin+url.pathname === target && url.origin !== here.origin ? target : null
}

export function readArrival(url, history) {
  const route = new URLSearchParams(url.hash.slice(1))
  if (!route.has('portal')) return false
  history.replaceState(history.state, '', url.pathname + url.search)
  return route.size === 3 && route.get('portal') === '1' &&
    route.get('from') === 'obelisk-sky' && route.get('spawn') === 'obelisco'
}

// An extension can change accounts while the visitor is away. A failed check
// must not be treated like an invalid delegation and erase the saved visit.
export async function sameAccount(extension, account, timeout = 8000) {
  let timer
  try {
    const key = await Promise.race([
      extension?.getPublicKey(),
      new Promise(resolve => { timer = setTimeout(resolve, timeout) })
    ])
    return key === account
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}
