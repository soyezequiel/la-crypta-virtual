import {SimplePool} from 'nostr-tools/pool'
import {generateSecretKey,getPublicKey,finalizeEvent,getEventHash} from 'nostr-tools/pure'
import {npubEncode} from 'nostr-tools/nip19'
import {decode,pages,kind,topic,template} from './wall-event'
import {localRelays,publicRelays} from './local-relays.js'
export {npubEncode}
const localGame=import.meta.env.MODE==='multiplayer-local'
const relays=localGame?localRelays():publicRelays
const readRelays=localGame?[...relays,...publicRelays]:relays
const pool=new SimplePool({enableReconnect:true,maxWaitForConnection:6000})
const tunnel=location.hostname.endsWith('.trycloudflare.com')
const discovery=import.meta.env.MODE==='director'||!tunnel&&!/^(localhost|127\.0\.0\.1|192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(location.hostname)?null:fetch('./wall/info',{cache:'no-store',signal:AbortSignal.timeout(30000)})
 .then(async r=>r.ok&&r.headers.get('content-type')?.includes('application/json')?await r.json():null)
 .catch(()=>null)
const local=()=>['127.0.0.1','localhost','[::1]'].includes(location.hostname)
function stored(k,fallback=[]){
 try{return JSON.parse(localStorage.getItem(k))??fallback}catch{return fallback}
}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
export function wallNetwork(onChange){
 const records=new Map(),hidden=new Set(stored(topic+'-hidden'))
 let server=false,stream
 const groups=()=>pages([...records.values()],hidden)
 function receive(event,source){
  if(records.has(event?.id)||records.size>=4096)return
  const entry=decode(event)
  if(!entry)return
  records.set(event.id,entry)
  if(source!=='cache'){
   save(topic+'-cache',[...records.values()].slice(-128).map(r=>r.event))
   if(source==='relay'&&server&&local())archive(event).catch(()=>{})
   onChange(entry)
  }
  return entry
 }
 for(const e of stored(topic+'-cache'))receive(e,'cache')
 async function archive(e){
  const res=await fetch('./wall/sign',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(e),signal:AbortSignal.timeout(5000)})
  if(!res.ok||(await res.json()).id!==e.id)throw Error('El archivo local rechazó la firma.')
 }
 const ready=(async()=>{
  let share=''
  try{
   const info=await discovery
   if(info&&typeof info.share==='string'){
    share=info.share
    server=true
    if(tunnel){
     // Quick Tunnels do not carry SSE. Relay subscriptions still deliver live events.
     let cursor=0
     async function sync(){
      try{
       const r=await fetch('./wall/since/'+cursor,{cache:'no-store',signal:AbortSignal.timeout(7000)})
       if(r.ok)for(const e of await r.json()){receive(e,'server');cursor++}
      }catch{}
      setTimeout(sync,document.hidden?30000:4000)
     }
     sync()
    }else{
     stream=new EventSource('./wall/live')
     stream.onmessage=({data})=>{try{receive(JSON.parse(data),'server')}catch{}}
    }

   }
  }catch{}
  const base=local()?share:location.href
  if(base)return new URL('firma.html',base).href
 })()
 if(import.meta.env.MODE!=='director')pool.subscribe(readRelays,{kinds:[kind],'#t':[topic],limit:4096},{
  id:'muro',onevent:e=>receive(e,'relay')
 })
 async function publish(data,signer,{signal,onSending}={}){
  const request=template(data)
  const e=JSON.parse(JSON.stringify(await signer.signEvent(structuredClone(request))))
  if(signal?.aborted)throw signal.reason
  if(!decode(e)||e.id!==getEventHash({...request,pubkey:e.pubkey}))throw Error('Firma inválida o sin permiso de moderación.')
  await ready
  if(signal?.aborted)throw signal.reason
  if(!data.hide&&[...records.values()].some(r=>!r.hide&&r.event.pubkey===e.pubkey))throw Error('Esta identidad ya firmó el muro.')
  onSending?.()
  const sends=pool.publish(relays,e,{maxWait:7000})
  if(server)sends.push(archive(e))
  try{await Promise.any(sends)}catch{throw Error('Sin confirmación del muro. Revisá la conexión y volvé a intentar.')}
  receive(e,'own')
  return e
 }
 return {ready,groups,publish,hide(id){hidden.add(id);save(topic+'-hidden',[...hidden]);onChange({hide:id})},
   get live(){return stream?.readyState===1||[...pool.listConnectionStatus().values()].some(Boolean)}}
}
export function guest(){
 const k=topic+'-guest'
 let bytes=stored(k)
 if(bytes.length!==32){bytes=Array.from(generateSecretKey());save(k,bytes)}
 const key=Uint8Array.from(bytes)
 return {signEvent:e=>finalizeEvent(e,key)}
}
// NIP-46 normally listens only for live replies (limit: 0). A fresh client key
// per attempt lets us also recover replies missed while the browser was asleep.
class PhonePool extends SimplePool{
 subscribe(urls,filter,params){
  const sub=super.subscribe(urls,{...filter,limit:10},params)
  this.unsubscribe=()=>sub.close()
  return sub
 }
 async finish(){
  // Let nostr-tools flush CLOSE before closing the sockets. This also
  // rejects pending signer requests if the user cancelled mid-signature.
  try{await this.unsubscribe?.()}finally{this.destroy()}
 }
}
export function phoneSigner(signal,link,connected,{relays:targets=relays,name='La Crypta · Muro',permission=kind}={}){
 return {async signEvent(request){
  const {BunkerSigner,createNostrConnectURI}=await import('nostr-tools/nip46')
  if(signal.aborted)throw signal.reason
  const secret=generateSecretKey()
  const uri=createNostrConnectURI({clientPubkey:getPublicKey(secret),relays:targets,
   secret:Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join(''),
   perms:['get_public_key','sign_event:'+permission],name,url:new URL('./',location.href).href})
  const session=new PhonePool({enableReconnect:true,maxWaitForConnection:10000})
  let timer,abort
  // Close all relay subscriptions together, even if one socket is still opening.
  const stop=new Promise((_,reject)=>{
   abort=()=>reject(signal.reason)
   signal.addEventListener('abort',abort,{once:true})
   timer=setTimeout(()=>reject(new DOMException('Nostr Connect','TimeoutError')),180000)
  })
  try{
   const connection=BunkerSigner.fromURI(secret,uri,{pool:session,skipSwitchRelays:true,timeout:120000})
   link(uri)
   const remote=await Promise.race([connection,stop])
   clearTimeout(timer)
   connected()
   const pubkey=await Promise.race([remote.getPublicKey(),stop])
   if(!/^[0-9a-f]{64}$/.test(pubkey))throw Error('Firma inválida. Revisá la cuenta en tu app.')
   const signed=await Promise.race([remote.signEvent({...request,pubkey}),stop])
   if(signed.pubkey!==pubkey)throw Error('Firma inválida. La cuenta cambió durante la firma.')
   return signed
  }finally{
   clearTimeout(timer)
   signal.removeEventListener('abort',abort)
   // A slow relay may still be opening. Don't block the retry button on it.
   session.finish()
  }
 }}
}
