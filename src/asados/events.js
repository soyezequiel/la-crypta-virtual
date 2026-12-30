import {verifyEvent} from 'nostr-tools/pure'
import {decode} from 'nostr-tools/nip19'
import {sha256} from '@noble/hashes/sha2.js'
import {bytesToHex,hexToBytes} from '@noble/hashes/utils.js'
import {now,owner,isKey,template} from '../multiplayer/identity.js'

export const hosts=[owner,decode('npub19tv378w29hx4ljy7wgydreg9nu96czrs6clu8wkzr3af8z86rr7sujx4xe').data]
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

// Receipts may precede the event or arrive repeatedly through different relays.
// Sort by the provider's time, never by the order observed in this browser.
export function inventory(asado,records,receipts,at=now()){
  const sorted=receipts.filter(item=>item.event===asado.id&&item.sats===asado.price&&
    item.at>=asado.created_at&&item.at<=at+30&&isKey(item.payment)&&isKey(item.reference))
    .sort((a,b)=>a.at-b.at||a.payment.localeCompare(b.payment))
  const paid=new Map(),overflow=[],seen=new Set(),references=new Set()
  for(const item of sorted){
    if(seen.has(item.payment))continue
    seen.add(item.payment)
    if(paid.size>=asado.capacity||references.has(item.reference))overflow.push(item)
    else{
      paid.set(item.payment,item)
      references.add(item.reference)
    }
  }
  const pending=new Map(),arrived=new Map()
  for(const record of records.filter(r=>r.event===asado.id).sort(order)){
    if(record.kind===kinds.entry&&paid.has(record.payment)&&!arrived.has(record.payment))
      arrived.set(record.payment,record.created_at)
    if(record.kind===kinds.hold&&record.until>at&&record.created_at>=asado.created_at&&
      !seen.has(record.payment)&&!pending.has(record.payment)&&!references.has(record.reference)&&paid.size+pending.size<asado.capacity){
      pending.set(record.payment,record)
      references.add(record.reference)
    }
  }
  const full=paid.size>=asado.capacity
  const past=asado.time<=at
  const left=asado.capacity-paid.size-pending.size
  const status=full?'Cupo completo':past?'Inscripción cerrada':left===0?'Esperando pago':
    left===1?'Último lugar disponible':left+' lugares disponibles'
  return {...asado,paid,arrived,overflow,pending,full,past,left,status,open:!past&&left>0}
}
