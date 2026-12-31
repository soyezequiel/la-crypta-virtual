import {SimplePool} from 'nostr-tools/pool'
import {localRelays,publicRelays} from '../local-relays.js'
import {owner,readProfile,signAsAccount} from '../multiplayer/identity.js'
import {collect,decode,kinds,privateAction,topic} from './events.js'

const local=['multiplayer-test','multiplayer-local'].includes(import.meta.env.MODE)
export const relays=local?localRelays():publicRelays

export function notebook(signal,render){
  const pool=new SimplePool({maxWaitForConnection:5000,enableReconnect:true})
  const records=new Map(),profiles=new Map(),requested=new Set()
  const ready=new Set(),failed=new Set()
  const subscriptions=[]
  let redraw,lookup
  function update(){
    if(signal.aborted||redraw)return
    redraw=setTimeout(()=>{
      redraw=null
      const complete=relays.filter(url=>Object.values(kinds).every(kind=>ready.has(url+kind)&&!failed.has(url+kind)))
      const pending=ready.size<relays.length*Object.keys(kinds).length
      render(collect([...records.values()]),profiles,pending?'loading':complete.length===relays.length?'synced':complete.length?'partial':'offline')
      if(!lookup)lookup=setTimeout(loadProfiles,100)
    },35)
  }
  async function loadProfiles(){
    const authors=[]
    for(const {author} of records.values()){
      if(requested.has(author))continue
      requested.add(author)
      authors.push(author)
      if(authors.length===32)break
    }
    if(authors.length){
      const events=await pool.querySync(relays,{authors,kinds:[0]},{maxWait:4500})
      if(signal.aborted)return
      for(const event of events){
        if(!authors.includes(event.pubkey)||profiles.get(event.pubkey)?.time>=event.created_at)continue
        const profile=readProfile(event)
        if(profile)profiles.set(event.pubkey,{...profile,time:event.created_at})
      }
      update()
    }
    lookup=null
  }
  function receive(event){
    if(signal.aborted||records.has(event.id))return
    const row=decode(event)
    if(!row)return
    records.set(event.id,row)
    update()
  }
  // Keep live subscriptions open while paging each relay and kind separately.
  // Even a short page may have hit a relay's own limit.
  function follow(url,kind){
    const filter={kinds:[kind],'#t':[topic],limit:250}
    if(privateAction(kind))filter.authors=[owner]
    const key=url+kind
    let oldest=Infinity
    subscriptions.push(pool.subscribe([url],filter,{
      abort:signal,maxWait:6500,
      onevent(event){
        oldest=Math.min(oldest,event.created_at)
        receive(event)
      },
      async oneose(){
        let until=oldest-1
        while(Number.isFinite(until)&&until>=0&&!signal.aborted){
          const page=await pool.querySync([url],{...filter,until},{maxWait:5000})
          if(!page.length||signal.aborted)break
          for(const event of page)receive(event)
          const next=Math.min(...page.map(event=>event.created_at))-1
          if(next>=until)break
          until=next
        }
        ready.add(key)
        update()
      },
      onclose(){failed.add(key);update()}
    }))
  }
  for(const url of relays)for(const kind of Object.values(kinds))follow(url,kind)
  signal.addEventListener('abort',()=>{
    clearTimeout(redraw)
    clearTimeout(lookup)
    // The relay sends CLOSE on its connection promise. Let every
    // subscription finish before closing the underlying sockets.
    Promise.allSettled(subscriptions.map(sub=>sub.close())).then(()=>pool.destroy())
  },{once:true})

  let retry
  return async function publish(request,signer,account){
    const fingerprint=JSON.stringify([account,request.kind,request.tags,request.content])
    const event=retry?.fingerprint===fingerprint?retry.event:await signAsAccount(signer,request,account)
    signal.throwIfAborted()
    if(!decode(event))throw Error('Firma o contenido inválido.')
    retry={fingerprint,event}
    const writes=pool.publish(relays,event,{maxWait:7000,abort:signal})
    try{
      // A live echo can arrive before storage. Read the exact signed event
      // through a fresh history query before clearing the author's draft.
      await Promise.any(writes.map(async(write,index)=>{
        await write
        signal.throwIfAborted()
        const saved=await pool.get([relays[index]],{ids:[event.id]},{maxWait:5000})
        if(saved?.id!==event.id)throw Error('Evento pendiente')
      }))
    }catch{
      throw Error('Sin confirmación de Nostr. Volvé a intentar para reenviar la misma firma.')
    }
    signal.throwIfAborted()
    retry=null
    receive(event)
    return event.id
  }
}
