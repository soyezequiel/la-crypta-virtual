import {generateSecretKey,getPublicKey,finalizeEvent,verifyEvent,getEventHash} from 'nostr-tools/pure'
import {encrypt,decrypt,getConversationKey} from 'nostr-tools/nip44'
import {bytesToHex,hexToBytes} from '@noble/hashes/utils.js'
import {contacts} from '../contacts.js'

export const owner = contacts[0].key
export const now = () => Math.floor(Date.now()/1000)
export const kinds = {grant:28741, presence:28742, direct:28743, change:8744, admin:8745, snapshot:8746}
export const isKey = key => typeof key === 'string' && /^[a-f0-9]{64}$/.test(key)
const duration = 4*3600

export function template(topic,kind,data) {
  return {kind,created_at:now(),tags:[['t',topic]],content:JSON.stringify(data)}
}
export async function signAsAccount(signer,request,expected) {
  const signed = JSON.parse(JSON.stringify(await signer.signEvent(structuredClone(request))))
  if (expected && expected !== signed.pubkey) throw Error('La cuenta cambió')
  if (!verifyEvent(signed) || signed.id !== getEventHash({...request,pubkey:signed.pubkey})) throw Error('Firma inválida')
  return signed
}
export function validGrant(event,topic,at=now()) {
  try {
    const data = JSON.parse(event.content)
    return event.kind === kinds.grant && event.tags[0][1] === topic &&
      event.created_at <= at+30 && data.until === event.created_at+duration &&
      at < data.until && isKey(data.session) && verifyEvent(event) && data
  } catch { return false }
}
export async function authorize(topic,signer,signal) {
  const secret = generateSecretKey()
  try {
    const session = getPublicKey(secret)
    const account = await signer.getPublicKey?.()
    signal?.throwIfAborted()
    const request = template(topic,kinds.grant,{})
    const until = request.created_at + duration
    request.content = JSON.stringify({session,until})
    const grant = await signAsAccount(signer,request,account)
    signal?.throwIfAborted()
    return playIdentity(topic,secret,grant,{session,until})
  } catch (error) {
    secret.fill(0)
    throw error
  }
}

export function restoreIdentity(topic,saved) {
  const data = validGrant(saved?.grant,topic)
  if (!data || !isKey(saved.secret)) return null
  const secret = hexToBytes(saved.secret)
  try {
    if (getPublicKey(secret) === data.session) return playIdentity(topic,secret,saved.grant,data)
  } catch { /* The saved key is invalid. */ }
  secret.fill(0)
  return null
}

function playIdentity(topic,secret,grant,{session,until}) {
  let closed = false
  function check() {
    if (closed || now() >= until) throw Error('Sesión vencida')
  }
  return {
    session, grant, account:grant.pubkey, until,
    remember() {
      check()
      return {secret:bytesToHex(secret),grant}
    },
    sign(kind,data) {
      check()
      if (![kinds.presence,kinds.direct,kinds.change,kinds.snapshot].includes(kind)) throw Error('Sin permiso')
      return finalizeEvent(template(topic,kind,data),secret)
    },
    seal(peer,value) {
      check()
      return encrypt(JSON.stringify(value),getConversationKey(secret,peer))
    },
    open(peer,value) {
      check()
      return JSON.parse(decrypt(value,getConversationKey(secret,peer)))
    },
    close() { closed = true; secret.fill(0) }
  }
}
export function readProfile(event) {
  if (event.kind !== 0 || !verifyEvent(event)) return
  try {
    const {display_name,name,picture} = JSON.parse(event.content)
    const label = [display_name,name].find(v=>typeof v === 'string' && v.trim())
    return {name:label?.trim().slice(0,32) || event.pubkey.slice(0,10),
      picture: typeof picture === 'string' && /^https:\/\//.test(picture) ? picture : ''}
  } catch { return }
}
