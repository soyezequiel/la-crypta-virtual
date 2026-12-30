import {bytesToHex} from '@noble/hashes/utils.js'
import {getEventHash,verifyEvent} from 'nostr-tools/pure'
import {now,isKey,signAsAccount} from '../multiplayer/identity.js'
import {reference,date} from './events.js'
import {invoiceFields} from '../payments/invoices.js'

const storageKey=(id,account)=>'asado.v1.'+id+(account?'.'+account:'')
export function localBooking(id,account){
  try{
    const data=JSON.parse(localStorage.getItem(storageKey(id,account)))
    if(isKey(data?.secret))return data
  }catch{}
}
// A restored QR must still match the hash in the signed hold.
const parsed=new Map()
export function validBooking(booking,show,account){
  if(!booking?.pr||booking.expires<=now()||booking.account&&booking.account!==account)return false
  const hold=show.pending.get(booking.payment)
  if(!hold||hold.reference!==reference(booking.secret))return false
  try{
    let bill=parsed.get(booking.pr)
    if(!bill){
      bill=invoiceFields(booking.pr)
      if(parsed.size>=32)parsed.clear()
      parsed.set(booking.pr,bill)
    }
    return bill.payment===booking.payment&&bill.expires===booking.expires&&bill.amount===show.price*1000
  }catch{return false}
}
export function remember(id,booking){
  localStorage.setItem(storageKey(id,booking.account),JSON.stringify(booking))
}
export function newBooking(id,account){
  const saved={account,secret:bytesToHex(crypto.getRandomValues(new Uint8Array(32)))}
  remember(id,saved)
  return saved
}
export function ticketUrl(id,proof){
  const url=new URL('entradas.html',location.href)
  url.hash=id+'.'+proof
  return url.href
}
export function parseTicket(text){
  const parts=text.split('#').pop().split('.')
  if(!isKey(parts[0])||!isKey(parts[1]))throw Error('Entrada desconocida.')
  const [id,secret,time,sig]=parts
  if(parts.length===2)return {id,secret}
  if(parts.length!==4||!/^\d{10}$/.test(time)||!/^[a-f0-9]{128}$/.test(sig))
    throw Error('Código de entrada inválido.')
  return {id,payment:secret,created_at:Number(time),sig}
}
function ticketRequest(id,payment,created_at){
  return {kind:28756,tags:[['e',id],['payment',payment]],created_at,content:'Entrada al asado de La Crypta'}
}
export async function recover(show,item,signer){
  const event=await signAsAccount(signer,ticketRequest(show.id,item.payment,now()),item.key)
  return ticketUrl(show.id,[item.payment,event.created_at,event.sig].join('.'))
}
export function verifyTicket(show,proof){
  if(proof.id!==show.id)throw Error('Esta entrada corresponde a otro asado.')
  if(proof.secret){
    const ref=reference(proof.secret)
    return [...show.paid.values()].find(item=>item.reference===ref)
  }
  const item=show.paid.get(proof.payment)
  if(!item?.key)return
  const event={...ticketRequest(show.id,item.payment,proof.created_at),pubkey:item.key,sig:proof.sig}
  event.id=getEventHash(event)
  if(verifyEvent(event))return item
}

// A private, self-contained ticket link works even in clients without file previews.
export async function sendTicket(show,url,key,signal){
  if(!window.nostr?.nip44?.encrypt)throw Error('Necesitás una extensión Nostr con cifrado NIP-44.')
  const [{SimplePool},{createWrap},{relays}]=await Promise.all([import('nostr-tools/pool'),import('nostr-tools/nip59'),import('../ideas/network.js')])
  const pool=new SimplePool()
  try{
    const inbox=await pool.get(relays,{kinds:[10050],authors:[key]},{maxWait:5000})
    const targets=inbox?.tags.filter(([name,url])=>name==='relay'&&/^wss:\/\//.test(url)).map(tag=>tag[1])||[]
    if(!targets.length)throw Error('Configurá los relés de mensajes en tu app Nostr.')
    signal.throwIfAborted()
    const rumor={kind:14,pubkey:key,created_at:now(),tags:[['p',key]],
      content:['Asado de La Crypta',date.format(show.time*1000),show.place,'Abrir mi QR',url].join('\n')}
    rumor.id=getEventHash(rumor)
    const content=await window.nostr.nip44.encrypt(key,JSON.stringify(rumor))
    const seal=await signAsAccount(window.nostr,{kind:13,created_at:now()-Math.floor(Math.random()*172800),tags:[],content},key)
    signal.throwIfAborted()
    await Promise.any(pool.publish(targets,createWrap(seal,key),{maxWait:7000,abort:signal}))
  }finally{pool.destroy()}
}
