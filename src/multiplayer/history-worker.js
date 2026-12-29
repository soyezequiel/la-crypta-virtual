import {verifyEvent} from 'nostr-tools/pure'
import {kinds,validGrant} from './identity.js'

// Relays repeat the same changes individually and inside signed checkpoints.
// Cache only exact copies, including the signature, within this visit.
const verified=new Set()
let lastGrant,grantKey
function validate(event,topic) {
  if (event.tags?.[0]?.[1]!==topic) return
  const key=event.kind===kinds.change && event.content?.length<4096 && JSON.stringify(event)
  if (key && verified.has(key)) return true
  if (!verifyEvent(event)) return
  const data=JSON.parse(event.content)
  const {grant}=data
  const serialized=JSON.stringify(grant)
  // nostr-tools remembers the signature result on the original object.
  // validGrant still checks the topic and time of each individual change.
  const original=serialized===grantKey ? lastGrant : grant
  if (validGrant(original,topic,event.created_at)?.session!==event.pubkey) return
  lastGrant=original
  grantKey=serialized
  if (key && key.length<=4096) {
    if (verified.size>=2048) verified.delete(verified.values().next().value)
    verified.add(key)
  }
  return data
}

self.onmessage=({data:{event,topic}})=>{
  if (!event) return self.postMessage(null)
  const result=[]
  try {
    let changes=[event]
    if (event.kind===kinds.snapshot) {
      changes=validate(event,topic)?.changes
      if (!Array.isArray(changes) || changes.length>200) return self.postMessage(result)
    }
    for (const change of changes) {
      if (change?.kind===kinds.change && validate(change,topic)) result.push(change)
    }
  } catch { /* Ignore malformed relay data. */ }
  self.postMessage(result)
}
