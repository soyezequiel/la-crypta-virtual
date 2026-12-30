import {verifyEvent} from 'nostr-tools/pure'
import {gorila} from '../payments/configuration.js'
import {sha256} from '@noble/hashes/sha2.js'
import {bytesToHex,hexToBytes} from '@noble/hashes/utils.js'
import {now,owner,isKey,template} from '../multiplayer/identity.js'

export const hosts=[owner,gorila]
export const topic='la-crypta-asados-v1'
export const kinds={asado:8755,hold:8756,entry:8757}
export const reference=secret=>bytesToHex(sha256(hexToBytes(secret)))
export const order=(a,b)=>a.created_at-b.created_at||a.id.localeCompare(b.id)
export const date=new Intl.DateTimeFormat('es-AR',{timeZone:'America/Argentina/Buenos_Aires',
  weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})

export function request(kind,data){
  const event=template(topic,kind,data)
  if(data.event)event.tags.push(['e',data.event])
  return event
}

export function decodeRecord(event){
  try{
    const {kind,pubkey,created_at,id,tags,content}=event
    if(!Object.values(kinds).includes(kind)||!isKey(id)||!isKey(pubkey)||content.length>1400||
      tags[0][0]!=='t'||tags[0][1]!==topic||!Number.isSafeInteger(created_at)||
      created_at<1||created_at>now()+30||!verifyEvent(event))return
    const data=JSON.parse(content)
    if(kind===kinds.asado){
      const {time,place,price,capacity}=data
      if(!hosts.includes(pubkey)||!Number.isSafeInteger(time)||time<=created_at||
        time>8640000000000||typeof place!=='string'||!place.trim()||place.length>100||
        !Number.isSafeInteger(price)||price<1||price>2100000000000000/1000||
        !Number.isSafeInteger(capacity)||capacity<1)return
      return {id,kind,pubkey,created_at,time,place,price,capacity}
    }
    if(!isKey(data.event)||tags[1][0]!=='e'||tags[1][1]!==data.event||!isKey(data.payment))return
    const record={id,kind,pubkey,created_at,event:data.event,payment:data.payment}
    if(kind===kinds.entry)return hosts.includes(pubkey)?record:undefined
    if(!isKey(data.reference)||!Number.isSafeInteger(data.until)||data.until<=created_at||
      data.until>created_at+86400)return
    return {...record,reference:data.reference,until:data.until}
  }catch{return}
}

// A signed admission takes precedence over a local decision. Cached decisions
// only order independently verified receipts. Holds can disappear by expiration.
export function inventory(asado,records,receipts,at=now(),consolidated=new Set()){
  const rows=records.filter(r=>r.event===asado.id).sort(order)
  const pending=new Map(),arrived=new Map(),paid=new Map(),overflow=[],review=[]
  const references=new Set(),accounts=new Set(),seen=new Set(),disputed=new Set(),claims=new Map()
  for(const row of rows)if(row.kind===kinds.entry&&!arrived.has(row.payment))arrived.set(row.payment,row.created_at)
  for(const item of receipts){
    const claim=JSON.stringify([item.event,item.reference,item.key,item.sats,item.requestId])
    if(claims.has(item.payment)&&claims.get(item.payment)!==claim)disputed.add(item.payment)
    claims.set(item.payment,claim)
  }
  let count=arrived.size
  const holds=new Map(rows.filter(r=>r.kind===kinds.hold).map(r=>[r.payment+r.reference,r]))
  const priority=item=>arrived.has(item.payment)?0:consolidated.has(item.payment)?1:2
  const sorted=receipts.filter(item=>item.event===asado.id&&isKey(item.payment)&&isKey(item.reference))
    .sort((a,b)=>priority(a)-priority(b)||a.at-b.at||a.payment.localeCompare(b.payment))
  for(const item of sorted){
    const hash=item.payment
    if(disputed.has(hash)){
      review.push({item,reason:'CONFLICT'})
      overflow.push(item)
      seen.add(hash)
      continue
    }
    if(seen.has(hash))continue
    seen.add(hash)
    const hold=holds.get(hash+item.reference)
    const reason=item.sats!==asado.price?'PRICE':item.at<asado.created_at||item.at>at+30?'TIME':
      item.at>asado.time?'CLOSED':
      references.has(item.reference)||item.key&&accounts.has(item.key)?'DUPLICATE':
      paid.size>=asado.capacity||!arrived.has(hash)&&count>=asado.capacity?'CAPACITY':null
    if(reason){
      review.push({item,reason})
      overflow.push(item)
      continue
    }
    if(!hold||hold.until<item.at)review.push({item,reason:hold?'EXPIRED_HOLD':'MISSING_HOLD'})
    if(!arrived.has(hash))count++
    paid.set(hash,item)
    references.add(item.reference)
    if(item.key)accounts.add(item.key)
  }
  for(const record of rows){
    if(record.kind===kinds.hold&&record.until>at&&record.created_at>=asado.created_at&&
      !seen.has(record.payment)&&!pending.has(record.payment)&&!references.has(record.reference)&&count+pending.size<asado.capacity){
      pending.set(record.payment,record)
      references.add(record.reference)
    }
  }
  const full=count>=asado.capacity
  const past=asado.time<=at
  const left=Math.max(0,asado.capacity-count-pending.size)
  const status=full?'Cupo completo':past?'Inscripción cerrada':left===0?'Esperando pago':
    left===1?'Último lugar disponible':left+' lugares disponibles'
  return {...asado,paid,arrived,overflow,review,pending,full,past,left,status,open:!past&&left>0}
}
