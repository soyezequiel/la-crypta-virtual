import {decode} from 'nostr-tools/nip19'
import {isKey} from './identity.js'

// IDs are part of the signed history. Only the local catalog can load assets.
export const characters = new Map([
  ['tigre', {
    name: 'Tigre',
    asset: new URL('./tigre.glb',import.meta.url).href,
    portrait: new URL('./tigre.webp',import.meta.url).href,
    load: async () => (await import('./tiger.js')).loadTiger()
  }]
])

export function accountKey(input) {
  const value=input.trim().replace(/^nostr:/i,'')
  if (isKey(value.toLowerCase())) return value.toLowerCase()
  if (!/^(npub|nprofile)1/i.test(value)) return
  try {
    const {type,data}=decode(value)
    const key=type==='nprofile' ? data.pubkey : type==='npub' ? data : null
    if (isKey(key)) return key
  } catch { /* Incomplete or invalid public identifier. */ }
}
