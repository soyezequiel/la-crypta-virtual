import {finalizeEvent,generateSecretKey} from 'nostr-tools/pure'
import {contacts} from '../contacts.js'
import {provider} from '../payments/providers/lnurl.js'
import {record,restore,storage} from '../payments/legacy.js'
import {receipt} from '../payments/receipts.js'
import {randomId} from '../payments/amounts.js'
import {nextPage} from '../payments/history.js'
import {relays} from '../ideas/network.js'
import {now} from '../multiplayer/identity.js'
import {decodeRecord,inventory,kinds,request,topic} from './events.js'

export const recipient=contacts[1]
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))

// Require an actual end-of-history message before enabling sales. A timeout
// or a reconnect is not evidence that the remaining inventory is empty.
export function feed(signal,update){
  const records=new Map(),receipts=new Map(),streams=[]
  const consolidated=new Map(),wallets=new Set()
  let info,refreshTimer,expiryTimer
  function refresh(){
    if(refreshTimer||signal.aborted)return
    refreshTimer=setTimeout(()=>{
      refreshTimer=null
      const shows=list()
      if(ready())for(const show of shows){
        let saved=consolidated.get(show.id)
        if(!saved)consolidated.set(show.id,saved=new Set())
        for(const hash of show.paid.keys())if(!saved.has(hash)){
          saved.add(hash)
          storage.write(tx=>tx.put('seat:'+show.id+':'+hash,{id:show.id,hash})).catch(()=>{})
        }
      }
      update(shows,ready(),streams.some(stream=>stream.failed)||!info)
      clearTimeout(expiryTimer)
      const at=now()
      let next=at+3600
      for(const row of records.values()){
        const end=row.until||row.time
        if(end>at)next=Math.min(next,end)
      }
      expiryTimer=setTimeout(refresh,Math.max(100,next*1000-Date.now()+50))
    },40)
  }
  function list(){
    const rows=[...records.values()],payments=[...receipts.values()]
    return rows.filter(r=>r.kind===kinds.asado).sort((a,b)=>a.time-b.time)
      .map(event=>inventory(event,rows,payments,now(),consolidated.get(event.id)))
  }
  function ready(){
    return !signal.aborted&&!!info&&streams.length===relays.length&&streams.every(s=>s.synced)
  }
  async function accept(event,cached=false){
    if(!event||records.has(event.id)||receipts.has(event.id))return
    if(event.kind===9735){
      if(!wallets.has(event.pubkey))return
      const item=receipt(event,recipient,event.pubkey,true)
      if(!item?.booking||signal.aborted)return
      await record(event).catch(()=>{})
      if(signal.aborted||event.pubkey!==info.nostrPubkey)return
      receipts.set(event.id,item)
    }else{
      const row=decodeRecord(event)
      if(!row)return
      records.set(event.id,row)
    }
    // Cache only signed public evidence. Cache reads go back through both
    // validators and never include ephemeral holds or guest ticket secrets.
    if(!cached&&event.kind!==kinds.hold){
      const copy=JSON.parse(JSON.stringify(event))
      await storage.write(tx=>tx.put('asado:'+event.id,copy)).catch(()=>{})
    }
    refresh()
  }

  function follow(url){
    const state={synced:false,failed:false}
    streams.push(state)
    const requests=new Map()
    let socket,retry,timeout
    function disconnect(){
      state.synced=false
      state.failed=true
      clearTimeout(timeout)
      for(const pending of requests.values())pending.reject(Error('Se interrumpió la conexión con Nostr.'))
      requests.clear()
      socket?.close()
      refresh()
      if(!signal.aborted&&!retry)retry=setTimeout(connect,5000)
    }
    function send(...message){socket.send(JSON.stringify(message))}
    function ask(id,message,expected){
      return new Promise((resolve,reject)=>{
        if(socket?.readyState!==WebSocket.OPEN)return reject(Error('Reconectando con Nostr…'))
        const timer=setTimeout(()=>{
          requests.delete(id)
          reject(Error('Nostr no confirmó la operación. Volvé a intentar.'))
        },9000)
        requests.set(id,{
          expected,
          resolve(){clearTimeout(timer);resolve()},
          reject(error){clearTimeout(timer);reject(error)}
        })
        send(...message)
      })
    }
    state.write=event=>ask(event.id,['EVENT',event])
    state.check=async hold=>{
      const id=randomId()
      const filter={kinds:[kinds.hold],'#e':[hold.event],since:now()-86400}
      const pending=ask(id,['REQ',id,filter],hold.id)
      try{await pending}finally{if(socket.readyState===1)send('CLOSE',id)}
    }
    function connect(){
      retry=null
      const ws=socket=new WebSocket(url)
      const subscriptions=new Map()
      const filters=[
        {kinds:Object.values(kinds),'#t':[topic]},
        // Include every receipt since the first release, even for long-running sales.
        {kinds:[9735],authors:[...wallets],'#p':[recipient.key],since:Date.UTC(2026,11,29)/1000}
      ]
      let loaded=0
      function subscribe(filter,live,boundary=false){
        const id=randomId()
        filter={limit:400,...filter}
        subscriptions.set(id,{filter,live,boundary,oldest:Infinity,count:0,queue:[]})
        send('REQ',id,filter)
      }
      timeout=setTimeout(disconnect,20000)
      ws.onopen=()=>{for(const filter of filters)subscribe(filter,true)}
      ws.onclose=()=>{if(ws===socket)disconnect()}
      ws.onmessage=async message=>{
        if(signal.aborted||socket!==ws||typeof message.data!=='string'||message.data.length>65536)return
        let type,id,value,reason
        try{[type,id,value,reason]=JSON.parse(message.data)}catch{return}
        const waiter=requests.get(id)
        if(waiter){
          if(type==='EVENT'&&waiter.expected){
            if(value?.kind===kinds.hold)await accept(value)
            if(value?.id===waiter.expected&&records.has(value.id))waiter.found=true
            return
          }
          if(type==='OK'||type==='EOSE'||type==='CLOSED'){
            requests.delete(id)
            if((type==='OK'&&!waiter.expected&&value)||(type==='EOSE'&&waiter.found))waiter.resolve()
            else waiter.reject(Error(reason||'Nostr no guardó la operación.'))
          }
          return
        }
        const sub=subscriptions.get(id)
        if(!sub)return
        if(type==='CLOSED')return disconnect()
        if(type==='EVENT'){
          if(!Number.isSafeInteger(value?.created_at)||value.created_at>sub.filter.until||
            value.created_at<sub.filter.since)return
          sub.oldest=Math.min(sub.oldest,value.created_at)
          sub.count++
          const job=accept(value)
          if(!sub.loaded)sub.queue.push(job)
        }
        if(type!=='EOSE'||sub.loaded)return
        sub.loaded=true
        await Promise.all(sub.queue)
        sub.queue=[]
        if(socket!==ws||ws.readyState!==1)return
        if(!sub.live){
          send('CLOSE',id)
          subscriptions.delete(id)
        }
        let next
        try{next=nextPage(sub)}catch{return disconnect()}
        if(next)subscribe(next.filter,false,next.boundary)
        else if(++loaded===filters.length){
          clearTimeout(timeout)
          state.failed=false
          state.synced=true
          refresh()
        }
      }
    }
    signal.addEventListener('abort',()=>{clearTimeout(retry);disconnect()},{once:true})
    connect()
  }

  async function start(){
    while(!signal.aborted){
      try{
        const config=await provider(recipient,signal)
        wallets.add(config.nostrPubkey)
        for(const i of await restore('asado').catch(()=>[]))wallets.add(i.info.nostrPubkey)
        for(const {id,hash} of await storage.read(tx=>tx.list('seat:')).catch(()=>[])){
          if(!consolidated.has(id))consolidated.set(id,new Set())
          consolidated.get(id).add(hash)
        }
        if(!config.allowsNostr||!/^([a-f0-9]{64})$/.test(config.nostrPubkey))throw Error()
        if(signal.aborted)return
        info=config
        for(const event of await storage.read(tx=>tx.list('asado:')).catch(()=>[])){
          if(signal.aborted)return
          await accept(event,true)
        }
        if(signal.aborted)return
        for(const url of relays)follow(url)
        return
      }catch{
        refresh()
        await delay(8000)
      }
    }
  }
  signal.addEventListener('abort',()=>{
    clearTimeout(refreshTimer)
    clearTimeout(expiryTimer)
  },{once:true})
  start()

  async function publish(event){
    if(!decodeRecord(event)||!ready())throw Error('Esperá a que termine la sincronización.')
    await Promise.all(streams.map(stream=>stream.write(event)))
    await accept(event)
  }
  async function reserve(event,bill,reference){
    if(!ready()||!list().find(item=>item.id===event)?.open)throw Error('Se agotaron los lugares disponibles.')
    const draft=request(kinds.hold,{event,reference,payment:bill.payment,until:bill.expires})
    draft.tags.push(['expiration',String(bill.expires)])
    const hold=finalizeEvent(draft,generateSecretKey())
    await publish(hold)
    // Let concurrent offers converge before showing a payable invoice.
    await delay(1500)
    signal.throwIfAborted()
    await Promise.all(streams.map(stream=>stream.check({id:hold.id,event})))
    const show=list().find(item=>item.id===event)
    if(!ready()||show?.past||!show?.pending.has(bill.payment))throw Error('El último lugar ya está reservado.')
  }
  return {list,ready,publish,reserve,get info(){return info}}
}
