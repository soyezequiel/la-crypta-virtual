// The two clients only agree on a route. Neither side can supply a URL or identity.
export function skyDestination(here, home) {
  if (here.protocol === 'http:' && ['127.0.0.1','localhost'].includes(here.hostname)) {
    const port = {'35187':'35175','5187':'5174'}[here.port]
    if (port) return 'http://'+here.hostname+':'+port+'/app/'
  }
  if (home && here.protocol === 'https:' && here.origin+here.pathname === home)
    return 'https://sky.obelisk.ar/app'
  return null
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
