import {decode} from 'nostr-tools/nip19'
import {isKey} from './identity.js'

function animal(name,asset,portrait,eyes,height) {
  return {
    name,asset,portrait,
    load: async () => (await import('./animal.js')).loadAnimal(name,asset,eyes,height)
  }
}

// IDs are part of the signed history. Only the local catalog can load assets.
export const characters = new Map([
  ['tigre',animal('Tigre',new URL('./tigre.glb',import.meta.url).href,
    new URL('./tigre.webp',import.meta.url).href,1.58,1.78)],
  ['gorila',animal('Gorila',new URL('./gorila.glb',import.meta.url).href,
    new URL('./gorila.webp',import.meta.url).href,1.664,1.835)],
  ['pantera',animal('Pantera',new URL('./pantera.glb',import.meta.url).href,
    new URL('./pantera.webp',import.meta.url).href,1.624,1.764)],
  ['avestruz',animal('Avestruz',new URL('./avestruz.glb',import.meta.url).href,
    new URL('./avestruz.webp',import.meta.url).href,1.674,1.802)],
  ['oso',animal('Oso',new URL('./oso.glb',import.meta.url).href,
    new URL('./oso.webp',import.meta.url).href,1.651,1.817)]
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
