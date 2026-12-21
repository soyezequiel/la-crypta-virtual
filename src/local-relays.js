export function localRelays() {
  return ['first','second'].map(name => new URL('/relay/'+name,location.origin.replace(/^http/,'ws')).href)
}
