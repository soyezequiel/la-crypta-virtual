export const publicRelays=['wss://nos.lol','wss://relay.primal.net']
export const zapProfileRelay='wss://purplepag.es'

export function localRelays() {
  return ['first','second'].map(name => new URL('/relay/'+name,location.origin.replace(/^http/,'ws')).href)
}
