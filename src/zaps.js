import {verifyEvent,getEventHash,generateSecretKey,finalizeEvent} from 'nostr-tools/pure'
import {sha256} from '@noble/hashes/sha2.js'
import {bech32} from '@scure/base'

import {contacts} from './contacts.js'
import {zapProfileRelay} from './local-relays.js'
export {contacts}
const relays=['wss://relay.primal.net','wss://nos.lol']
const client='la-crypta-recorrido/postnet-v1'
const coinClient='la-crypta-recorrido/moneda-v1'
const asadoClient='la-crypta-recorrido/asado-v1'
const now=()=>Math.floor(Date.now()/1000)
const bytes=s=>new TextEncoder().encode(s)
const hex=v=>Array.from(v,b=>b.toString(16).padStart(2,'0')).join('')
const hash=async s=>hex(sha256(bytes(s)))
const tag=(event,name)=>{
 const matches=event.tags.filter(t=>t[0]===name)
 return matches.length===1?matches[0][1]:null
}
function requireValid(test,message='Factura Lightning inválida'){
 if(!test)throw new Error(message)
}
function urlFor({address}){
 const [name,host]=address.split('@')
 return 'https://'+host+'/.well-known/lnurlp/'+name
}
function lnurl(person){return bech32.encode('lnurl',bech32.toWords(bytes(urlFor(person))),false)}
async function json(url){
 const response=await fetch(url,{signal:AbortSignal.timeout(12000),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
 requireValid(response.ok,'El proveedor Lightning no responde.')
 const data=await response.json()
 requireValid(data.status!=='ERROR','El proveedor rechazó la operación.')
 return data
}
export async function provider(person){
 const info=await json(urlFor(person))
 requireValid(info.tag==='payRequest'&&new URL(info.callback).protocol==='https:','Destino Lightning inválido.')
 return info
}
const zappable=info=>info.allowsNostr===true&&/^[a-f0-9]{64}$/.test(info.nostrPubkey)

// Read the mainnet BOLT11 amount, payment hash, description commitment and expiry.
// The wallet verifies the invoice signature on payment. Ranking requires a signed receipt.
export function invoiceFields(pr){
 requireValid(typeof pr==='string'&&pr.length<6000)
 const {prefix,words}=bech32.decode(pr,6000)
 const parts=/^lnbc([1-9][0-9]*)([munp]?)$/.exec(prefix)
 requireValid(parts&&words.length>=111)
 const amount=Number(parts[1])*({'':1e11,m:1e8,u:1e5,n:100,p:.1})[parts[2]]
 const number=w=>w.reduce((v,k)=>v*32+k,0)
 const created=number(words.slice(0,7)),end=words.length-104
 const fields={}
 for(let i=7;i<end;){
  const type=words[i],len=number(words.slice(i+1,i+3))
  i+=3
  requireValid(i+len<=end)
  if([1,23,6].includes(type)){
   requireValid(!(type in fields))
   const data=words.slice(i,i+len)
   fields[type]=type===6?number(data):hex(bech32.fromWords(data))
  }
  i+=len
 }
 requireValid(Number.isSafeInteger(amount)&&fields[1]?.length===64)
 return {amount,payment:fields[1],description:fields[23],expires:created+(fields[6]??3600)}
}
async function committed(bill,request,person){
 if(bill.description===await hash(request))return true
 // Primal uses the recipient's LNURL alias as the invoice description even
 // for signed callbacks. Accept only that exact commitment for this profile.
 return person.key===contacts[1].key&&bill.description===await hash('[["text/plain","sats for jollygecko9"]]')
}
export async function invoice(person,sats,signer,wall=false,coin=null,booking=null){
 const amount=sats*1000
 requireValid(Number.isSafeInteger(sats)&&sats>0&&Number.isSafeInteger(amount),'Ingresá un monto entero en sats.')
 const info=booking?.info??coin?.info??await provider(person)
 requireValid(amount>=info.minSendable&&amount<=info.maxSendable,'El rango es de '+Math.ceil(info.minSendable/1000)+' a '+Math.floor(info.maxSendable/1000)+' sats.')
 const callback=new URL(info.callback)
 callback.searchParams.set('amount',String(amount))
 let request
 if(booking||signer||zappable(info)){
  requireValid(zappable(info),'Esta billetera no admite zaps públicos.')
  const template={kind:9734,created_at:now(),content:coin?'Moneda de La Crypta':'Desde el postnet de La Crypta',
   tags:[['p',person.key],['amount',String(amount)],['relays',...(coin?.relays??relays)],['lnurl',lnurl(person)],['client',coin?coinClient:client]]}
  if(coin)template.tags.push(['nonce',crypto.randomUUID()])
  if(booking){
   template.content='Asado de La Crypta'
   template.tags=template.tags.filter(([name])=>name!=='client'&&name!=='relays')
   template.tags.push(['client',asadoClient],['relays',...booking.relays],
    ['e',booking.event],['reservation',booking.reference])
  }
  if(wall)template.tags.push(['source','muro'])
  // Guest invoices also receive a receipt without exposing a persistent identity.
  if(!signer){
   template.tags.push(['anon'])
   template.content=''
  }
  const signed=signer?JSON.parse(JSON.stringify(await signer.signEvent(structuredClone(template)))):
   finalizeEvent(structuredClone(template),generateSecretKey())
  requireValid(verifyEvent(signed)&&signed.id===getEventHash({...template,pubkey:signed.pubkey}),'Firma de Nostr inválida.')
  request=JSON.stringify(signed)
  callback.searchParams.set('nostr',request)
  callback.searchParams.set('lnurl',lnurl(person))
 }
 coin?.signal.throwIfAborted()
 const {pr}=await json(callback)
 const bill=invoiceFields(pr)
 requireValid(bill.amount===amount&&bill.expires>now(),'La factura venció o tiene otro monto.')
 if(request)requireValid(await committed(bill,request,person),'La factura no corresponde al zap firmado.')
 return {...bill,pr,recipient:person.key,requestId:request&&JSON.parse(request).id}
}

// A wallet response alone is not proof of payment.
export async function payExtension(bill,wallet,active){
 requireValid(wallet?.enable&&wallet?.sendPayment,'Activá Alby o una extensión WebLN y volvé a intentar.')
 await wallet.enable()
 if(!active())return false
 requireValid(bill.expires>now(),'La factura venció.')
 const result=await wallet.sendPayment(bill.pr)
 if(!/^[a-f0-9]{64}$/i.test(result?.preimage))return false
 const preimage=Uint8Array.from(result.preimage.match(/../g),pair=>parseInt(pair,16))
 return hex(sha256(preimage))===bill.payment
}

export async function receipt(event,person,wallet,external=false){
 try{
  if(event.kind!==9735||event.pubkey!==wallet||tag(event,'p')!==person.key||!verifyEvent(event))return
  const description=tag(event,'description'),req=JSON.parse(description)
  if(req.kind!==9734||tag(req,'p')!==person.key||!verifyEvent(req))return
  const postnet=tag(req,'client')===client,coin=tag(req,'client')===coinClient
  const booking=tag(req,'client')===asadoClient
  if(!postnet&&!external)return
  const bill=invoiceFields(tag(event,'bolt11'))
  if((postnet||coin||req.tags.some(t=>t[0]==='amount'))&&tag(req,'amount')!==String(bill.amount))return
  if((postnet||coin||booking)&&(tag(req,'lnurl')!==lnurl(person)||!await committed(bill,description,person)))return
  if(!Number.isSafeInteger(event.created_at)||bill.amount<=0)return
  const result={postnet,coin,wallCoffee:postnet&&tag(req,'source')==='muro'&&person.key===contacts[0].key,key:req.tags.some(t=>t[0]==='anon')?null:req.pubkey,recipient:person.key,requestId:req.id,sats:bill.amount/1000,payment:bill.payment,at:event.created_at}
  if(booking){
   result.event=tag(req,'e')
   result.reference=tag(req,'reservation')
  }
  return result
 }catch{ /* Discard malformed relay data. */ }
}
export function standings(payments,since,recipient){
 const sums=new Map()
 for(const {key,sats,at,recipient:to} of payments.values())if(key&&to===recipient&&at>=since)sums.set(key,(sums.get(key)||0)+sats)
 return Array.from(sums,([key,sats])=>({key,sats})).sort((a,b)=>b.sats-a.sats).slice(0,5)
}


// Public receipts drive the sky. Only postnet receipts count on the board.
export function listen(show,onReceipt,onZap=()=>{}){
 const started=now(),seen=new Set()
 const wallets=new Map(),payments=new Map(),profiles=new Map(),sockets=new Set()
 const since=()=>now()-30*86400
 let closed=false,online=0,retry,refresh,profileSocket
 const send=(ws,...data)=>{if(ws.readyState===1)ws.send(JSON.stringify(data))}
 function redraw(){
  if(closed)return
  const tops=contacts.map(person=>standings(payments,since(),person.key).map(row=>({...row,...profiles.get(row.key)})))
  show(tops,online>0?true:sockets.size?null:false)
  const authors=[...new Set(tops.flat().map(r=>r.key).filter(key=>!profiles.has(key)))]
  if(authors.length){
   const filter={kinds:[0],authors}
   for(const ws of sockets)send(ws,'REQ','profiles',filter)
   if(profileSocket)send(profileSocket,'REQ','profiles',filter)
  }
 }
 function profile(e){
  if(e.kind!==0||e.created_at<=(profiles.get(e.pubkey)?.date||0)||
     !contacts.some(person=>standings(payments,since(),person.key).some(r=>r.key===e.pubkey))||!verifyEvent(e))return
  const data=JSON.parse(e.content)
  const name=[data.display_name,data.name].find(s=>typeof s==='string'&&s.trim())
  const user={date:e.created_at,name:name?.slice(0,26)}
  profiles.set(e.pubkey,user)
  if(typeof data.picture==='string'&&/^https:\/\//i.test(data.picture)){
   const img=new Image()
   img.crossOrigin='anonymous';img.referrerPolicy='no-referrer'
   img.onload=()=>{user.image=img;redraw()}
   img.src=data.picture
  }
  redraw()
 }
 function subscribe(ws){
  send(ws,'REQ','live-tips',{kinds:[9735],'#p':[...wallets.keys()],authors:[...wallets.values()],since:Math.max(started,now()-180)})
  send(ws,'REQ','tips',{kinds:[9735],'#p':[...wallets.keys()],authors:[...wallets.values()],since:since()})
 }
 function connect(url,profilesOnly=false){
  if(closed)return
  const ws=new WebSocket(url)
  if(profilesOnly)profileSocket=ws
  else sockets.add(ws)
  let ready=false
  const timeout=setTimeout(()=>ws.close(),13000)
  ws.onopen=()=>{
   clearTimeout(timeout)
   if(!profilesOnly){
    ready=true;online++
    subscribe(ws)
   }
   redraw()
  }
  ws.onmessage=async ({data})=>{
   if(closed||typeof data!=='string'||data.length>65536)return
   try{
    const [type,sub,e]=JSON.parse(data)
    if(type!=='EVENT'||e.created_at>now()+300)return
    if(sub==='profiles')return profile(e)
    if(profilesOnly)return
    const person=contacts.find(c=>c.key===tag(e,'p'))
    if(!person||!wallets.has(person.key)||e.created_at<since())return
    if(sub!=='tips'&&sub!=='live-tips')return
    const live=e.created_at>=started&&e.created_at>=now()-180&&e.created_at<=now()+30
    const item=await receipt(e,person,wallets.get(person.key),live)
    if(closed||!item||seen.has(item.payment))return
    seen.add(item.payment)
    if(item.postnet)onReceipt(item)
    if(live)onZap(item)
    if(!item.postnet)return
    payments.set(item.payment,item)
    if(!item.key)return
    redraw()
   }catch{ /* Ignore invalid frames from public relays. */ }
  }
  ws.onclose=()=>{
   clearTimeout(timeout)
   if(profilesOnly)profileSocket=null
   else sockets.delete(ws)
   if(ready)online--
   if(!closed){redraw();setTimeout(()=>connect(url,profilesOnly),30000)}
  }
 }
 async function start(){
  const previous=wallets.size
  await Promise.allSettled(contacts.filter(c=>!wallets.has(c.key)).map(async c=>{
   const info=await provider(c)
   if(zappable(info))wallets.set(c.key,info.nostrPubkey)
  }))
  if(closed)return
  if(wallets.size<contacts.length)retry=setTimeout(start,30000)
  if(!wallets.size)redraw()
  else if(!previous){
   for(const url of relays)connect(url)
   connect(zapProfileRelay,true)
  }
  else if(wallets.size>previous)for(const ws of sockets)subscribe(ws)
 }
 start()
 refresh=setInterval(redraw,60000)
 return ()=>{
  closed=true
  clearTimeout(retry)
  clearInterval(refresh)
  for(const ws of sockets)ws.close()
  profileSocket?.close()
 }
}
