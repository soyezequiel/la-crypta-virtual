import {SimplePool} from 'nostr-tools/pool'
import {readProfile,signAsAccount,now,isKey} from './identity.js'
import {accountSigner} from '../ideas/sign.js'
import {publicRelays,zapProfileRelay} from '../local-relays.js'
import {provider} from '../payments/providers/lnurl.js'
import {receipt} from '../payments/receipts.js'
import {invoice,record,restore} from '../payments/legacy.js'

// Only signed account metadata can choose the Lightning address. A nickname,
// avatar assignment or data-channel message never supplies a payment URL.
export function coinPayments(lab){
  const {identity,lifecycle,relays}=lab
  const profiles=lab.test?relays:[...publicRelays,zapProfileRelay]
  const pool=new SimplePool({enableReconnect:true,maxWaitForConnection:4200})
  lifecycle.add(()=>pool.destroy())

  // Only reconcile historical evidence for this account. Never replay a toss.
  if(lab.ideaMode!=='guest')restore('coin',identity.account).then(rows=>{
    if(lifecycle.closed||!rows.length)return
    const filter={kinds:[9735],authors:[...new Set(rows.map(i=>i.info.nostrPubkey))],
      '#p':[...new Set(rows.map(i=>i.recipient.key))],since:Math.min(...rows.map(i=>i.createdAt))-60}
    const sub=pool.subscribe(relays,filter,{abort:lifecycle.signal,onevent(event){
      if(!lifecycle.closed)record(event).catch(()=>{})
    }})
    lifecycle.add(()=>sub.close())
  }).catch(()=>{})

  async function destination(key,signal){
    const event=await pool.get(profiles,{authors:[key],kinds:[0]},{maxWait:4600})
    signal.throwIfAborted()
    const profile=event?.pubkey===key&&readProfile(event)
    if(!profile)throw Error('No encontré el perfil firmado de esta cuenta.')
    const {lud16}=JSON.parse(event.content)
    const address=typeof lud16==='string'?lud16.trim():''
    if(!/^[a-z0-9._+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,63}$/i.test(address))
      throw Error('Este perfil necesita una dirección Lightning para recibir zaps.')
    const person={key,address,...profile}
    const info=await provider(person,signal)
    signal.throwIfAborted()
    if(info.allowsNostr!==true||!isKey(info.nostrPubkey))
      throw Error('La billetera de este perfil no admite zaps de Nostr.')
    return {person,info}
  }

  async function prepare(target,sats,signal){
    const {person,info}=target
    const signer=accountSigner(lab.ideaMode,identity.account,9734,signal,'La Crypta · Moneda')
    const pinned={signEvent:request=>signAsAccount(signer,request,identity.account)}
    const bill=await invoice(person,sats,pinned,false,{info,relays,signal,account:identity.account})
    signal.throwIfAborted()
    return bill
  }

  // The receiver verifies the same zap independently, including after a
  // missed broadcast. Session messages alone cannot confirm a transfer.
  function watch(target,sender,bill,signal,confirmed){
    const {person,info}=target
    const filter={kinds:[9735],authors:[info.nostrPubkey],'#p':[person.key],since:now()-300}
    let done=false
    const sub=pool.subscribe(relays,filter,{
      abort:signal,
      async onevent(event){
        if(done||signal.aborted||event.created_at>now()+60)return
        const item=await receipt(event,person,info.nostrPubkey,true)
        if(done||signal.aborted||!item?.coin||item.key!==sender||item.requestId!==bill.requestId||
           item.payment!==bill.payment||item.amountMsat!==bill.amount)return
        if(bill.intentId&&!await record(event).catch(()=>null))return
        if(done||signal.aborted)return
        done=true
        sub.close()
        confirmed(item)
      }
    })
    signal.addEventListener('abort',()=>sub.close(),{once:true})
  }
  return {destination,prepare,watch}
}
