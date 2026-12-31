import {verifyEvent} from 'nostr-tools/pure'
import {contacts} from './contacts.js'
import {publicRelays as relays,zapProfileRelay} from './local-relays.js'
import {now,randomId} from './payments/amounts.js'
import {provider,zappable} from './payments/providers/lnurl.js'
import {tag,receipt} from './payments/receipts.js'
import {restore,record} from './payments/legacy.js'
import {nextPage} from './payments/history.js'
export {contacts,provider,receipt}
export {invoiceFields} from './payments/invoices.js'
export {invoice,payExtension} from './payments/legacy.js'

// Naranja's earlier postnet receipts came from Wallet of Satoshi.
const historicalWallets=new Map([[contacts[0].key,'be1d89794bf92de5dd64c1e60f6a2c70c140abac9932418fee30c5c637fe9479']])

export function standings(payments,since,recipient){
 const sums=new Map()
 for(const {key,sats,at,recipient:to} of payments.values())if(key&&to===recipient&&at>=since)sums.set(key,(sums.get(key)||0)+sats)
 return Array.from(sums,([key,sats])=>({key,sats})).sort((a,b)=>b.sats-a.sats).slice(0,5)
}


// Public receipts drive the sky. Only postnet receipts count on the board.
export function listen(show,onReceipt,onZap=()=>{}){
 const started=now(),seen=new Map(),disputed=new Set(),pinned=new Map(),retries=new Set()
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
  const filter={kinds:[9735],'#p':[...new Set([...wallets.keys(),...pinned.values(),...historicalWallets.keys()])],
    authors:[...new Set([...wallets.values(),...pinned.keys(),...historicalWallets.values()])],
    since:Math.min(since(),ws.earliest||Infinity),limit:400}
  ws.page={id:'tips',filter,count:0,oldest:Infinity}
  send(ws,'REQ','tips',filter)
 }
 function connect(url,profilesOnly=false){
  if(closed)return
  const ws=new WebSocket(url)
  ws.earliest=earliest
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
    const page=ws.page
    if(page&&sub===page.id&&type==='EOSE'){
     if(sub!=='tips')send(ws,'CLOSE',sub)
     const next=nextPage(page)
     ws.page=null
     if(next){
      const id=randomId()
      ws.page={...next,id,count:0,oldest:Infinity}
      send(ws,'REQ',id,next.filter)
     }
     return
    }
    if(type!=='EVENT'||!Number.isSafeInteger(e.created_at)||e.created_at>now()+300)return
    if(sub==='profiles')return profile(e)
    if(profilesOnly)return
    if(sub!=='tips'&&sub!=='live-tips'&&sub!==page?.id)return
    const recipient=tag(e,'p'),person=contacts.find(c=>c.key===recipient)
    const trusted=wallets.get(recipient)===e.pubkey||pinned.get(e.pubkey)===recipient
    if(!person||!trusted&&(sub==='live-tips'||historicalWallets.get(recipient)!==e.pubkey))return
    if(page&&sub===page.id&&e.created_at>=page.filter.since&&e.created_at<=(page.filter.until??Infinity)){
     page.count++
     page.oldest=Math.min(page.oldest,e.created_at)
    }
    const live=e.created_at>=started&&e.created_at>=now()-180&&e.created_at<=now()+30
    const item=receipt(e,person,e.pubkey,trusted&&live)
    if(closed||!item||disputed.has(item.payment))return
    const previous=seen.get(item.payment)
    if(previous===item.requestId)return
    if(previous){
     disputed.add(item.payment)
     payments.delete(item.payment)
     redraw()
    }
    seen.set(item.payment,item.requestId)
    if(item.postnet&&trusted){
     const confirmed=await record(e).catch(()=>null)
     if(confirmed&&!closed&&!disputed.has(item.payment))onReceipt(confirmed)
    }
    if(closed||disputed.has(item.payment)||e.created_at<since())return
    if(live&&sub==='live-tips')onZap(item)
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
   if(!closed){
    redraw()
    const timer=setTimeout(()=>{retries.delete(timer);connect(url,profilesOnly)},30000)
    retries.add(timer)
   }
  }
 }
 let earliest,connected=false
 async function start(){
  const previous=wallets.size
  if(!connected){
   for(const i of await restore('postnet').catch(()=>[])){
    if(!zappable(i.info))continue
    pinned.set(i.info.nostrPubkey,i.recipient.key)
    earliest=Math.min(earliest??Infinity,i.createdAt-60)
   }
  }
  await Promise.allSettled(contacts.filter(c=>!wallets.has(c.key)).map(async c=>{
   const info=await provider(c)
   if(zappable(info))wallets.set(c.key,info.nostrPubkey)
  }))
  if(closed)return
  if(wallets.size<contacts.length)retry=setTimeout(start,30000)
  if(!connected){
   connected=true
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
  for(const timer of retries)clearTimeout(timer)
  clearInterval(refresh)
  for(const ws of sockets)ws.close()
  profileSocket?.close()
 }
}
