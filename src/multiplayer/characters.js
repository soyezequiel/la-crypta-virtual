import {decode} from 'nostr-tools/nip19'
import {isKey} from './identity.js'

import {createCatalog} from './avatars/core/registry.js'
import tigre from './avatars/characters/tigre.js'
import gorila from './avatars/characters/gorila.js'
import pantera from './avatars/characters/pantera.js'
import avestruz from './avatars/characters/avestruz.js'
import oso from './avatars/characters/oso.js'
import cisne from './avatars/characters/cisne.js'
import ardilla from './avatars/characters/ardilla.js'
import colibri from './avatars/characters/colibri.js'

// IDs belong to signed history. This local allowlist also sets the panel order.
export const characters=createCatalog([tigre,gorila,pantera,avestruz,oso,cisne,ardilla,colibri])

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
