import {randomId,check,now,msats} from './amounts.js'
import {intent,validate,conflict,project,terms,digest} from './intents.js'
import {invoiceFields,commitment} from './invoices.js'
import {signRequest,receipt,matches,signedEvent,tag} from './receipts.js'
import {indexedStorage} from './storage.js'
import {lnurlProvider,snapshot} from './providers/lnurl.js'
import {send,validPreimage} from './providers/webln.js'
import {distribution} from './distribution.js'
import {compatible,plan,reconcileParts} from './settlement.js'
import {isCommercialRoute} from './configuration.js'

const key=id=>'intent:'+id
const paid=a=>a.local||a.evidence
const unresolved=a=>['UNKNOWN','PAYMENT_IN_PROGRESS','INVOICE_PENDING'].includes(a.state)
const clean=value=>JSON.parse(JSON.stringify(value))

/**
 * All clocks are Unix seconds. The store serializes read-modify-write across tabs.
 * @param {Object} deps
 * @param {Object} [deps.storage] read/write(callback), close()
 * @param {Object} [deps.providers] named discover/issue adapters
 * @param {Object} [deps.settlements] named read-only SettlementProviders
 * @param {Object} [deps.transport] follow(intent,onEvent,signal) replays history then follows live
 * @param {function} [deps.authorize] verify immutable commercial terms against trusted conditions
 */
export function createPayments({storage=indexedStorage(),clock=now,providers={lnurl:lnurlProvider},
  settlements={},transport,authorize,scope,channel,wallet,signer,fulfillers={},timeout=90000,locks=globalThis.navigator?.locks}={}){
  function exclusive(id,fn){
    if(!locks)return fn()
    return locks.request('crypta.payments:'+id,{ifAvailable:true},lock=>{
      check(lock,'Operación en curso en otra pestaña.')
      return fn()
    })
  }
  const observers=new Map(),streams=new Map(),issuing=new Map()
  const allowed=i=>scope===undefined||scope===(i.payer.pubkey??null)
  function checked(row){
    const i=validate(row)
    check(allowed(i),'Cuenta distinta.')
    return i
  }
  const getStatus=id=>storage.read(async tx=>checked(await tx.get(key(id))))
  async function getHistory(filters={}){
    const rows=await storage.read(tx=>tx.list('intent:'))
    return rows.filter(i=>{
      try{return allowed(validate(i))&&Object.entries(filters).every(([k,v])=>i[k]===v)}
      catch{return false}
    })
  }
  function notify(id){
    if(observers.has(id))getStatus(id).then(i=>{
      for(const fn of observers.get(id)||[])fn(structuredClone(i))
    }).catch(()=>{})
  }
  if(channel)channel.onmessage=e=>notify(e.data)
  function changed(id){notify(id);channel?.postMessage(id)}
  function observe(id,fn){
    if(!observers.has(id))observers.set(id,new Set())
    const group=observers.get(id)
    group.add(fn)
    return ()=>{group.delete(fn);if(!group.size)observers.delete(id)}
  }
  async function update(id,fn){
    const result=await storage.write(async tx=>{
      const i=checked(await tx.get(key(id)))
      const result=await fn(i,tx)
      project(i)
      await tx.put(key(id),i)
      return result
    })
    changed(id)
    return result
  }
  async function trusted(i){
    if(i.policy==='strict')check(await authorize?.(structuredClone(i)),'Condiciones comerciales no autorizadas.')
  }
  async function createIntent(options,{info,signal}={}){
    const frozen=structuredClone(options)
    const provider=providers[frozen.providerId??'lnurl']
    check(provider,'CONFIGURATION_INCOMPLETE')
    const config=snapshot(info??await provider.discover(frozen.recipient,signal))
    const i=checked(intent(frozen,config,clock,settlements))
    await trusted(i)
    return storage.write(async tx=>{
      if(frozen.idempotencyKey){
        const order='order:'+digest([i.type,i.payer,frozen.idempotencyKey])
        const saved=await tx.get(order)
        if(saved){
          const previous=checked(await tx.get(key(saved)))
          check(previous.termsId===terms({...i,intentId:saved,createdAt:previous.createdAt}),'Condiciones diferentes para el mismo pedido.')
          return saved
        }
        await tx.put(order,i.intentId)
      }
      await tx.put(key(i.intentId),i)
      return i.intentId
    })
  }
  function follow(i){
    if(!transport||streams.has(i.intentId))return
    const abort=new AbortController()
    streams.set(i.intentId,abort)
    transport.follow(structuredClone(i),async event=>{
      if(abort.signal.aborted)return
      const item=await accept(event)
      if(item&&!abort.signal.aborted)await reconcile(i.intentId)
    },abort.signal)
  }
  function validateBill(i,a){
    const fields=invoiceFields(a.pr)
    check(fields.amount===i.amountMsat&&fields.payment===a.payment&&fields.expires===a.expires)
    if(a.request){
      const req=signedEvent(JSON.parse(a.request),9734)
      check(req.id===a.requestId&&(!i.payer.pubkey||req.pubkey===i.payer.pubkey)&&
        tag(req,'p')===i.recipient.key&&tag(req,'amount')===String(i.amountMsat)&&
        tag(req,'nonce')===a.attemptId&&(i.policy!=='strict'||tag(req,'terms')===i.termsId)&&
        commitment(fields,a.request,i.recipient,i.policy),
        'La factura no corresponde al zap firmado.')
    }else check(i.info.metadata&&commitment(fields,i.info.metadata,i.recipient,'strict'))
    return fields
  }
  async function issueInvoice(id,{signer:account=signer,signal,retry=false,resume=false}={}){
    const attemptId=randomId()
    const i=await getStatus(id)
    await trusted(i)
    check(providers[i.providerId]&&!i.error&&(i.mode==='direct'||isCommercialRoute(i)||
      i.mode==='automatic'&&compatible(settlements[i.settlementProvider],i.shares)),'CONFIGURATION_INCOMPLETE')
    const last=i.attempts.at(-1)
    if(resume&&i.state==='AWAITING_PAYMENT'&&last.expires>clock()&&(!i.expiresAt||i.expiresAt>clock())){
      validateBill(i,last)
      follow(i)
      return last
    }
    await update(id,row=>{
      check(row.state!=='CONFLICT'&&!row.attempts.some(a=>paid(a)||unresolved(a))&&
        (!row.expiresAt||row.expiresAt>clock()),'Pago pendiente o ya confirmado.')
      const previous=row.attempts.at(-1)
      check(!previous?.pr||retry||previous.expires<=clock(),'Ya existe una factura vigente.')
      row.attempts.push({attemptId,state:'INVOICE_PENDING',createdAt:clock()})
    })
    try{
      const request=await signRequest(i,attemptId,account,clock())
      signal?.throwIfAborted()
      const requestId=request&&JSON.parse(request).id
      // A relay callback can race the provider's HTTP response. Only buffer
      // signed evidence for requests this engine is currently issuing.
      const early=[]
      if(requestId)issuing.set(attemptId,{i,requestId,early})
      const pr=await providers[i.providerId].issue(structuredClone(i),request,signal)
      const fields=invoiceFields(pr)
      const bill={...fields,pr,intentId:id,attemptId,requestId,recipient:i.recipient.key}
      check(fields.expires>clock()&&fields.created<=clock()+60&&fields.created>=i.createdAt-60,'La factura venció o tiene otra fecha.')
      validateBill(i,{...bill,request})
      const collision=await update(id,async(row,tx)=>{
        const a=row.attempts.find(a=>a.attemptId===attemptId)
        Object.assign(a,bill,{request,state:'AWAITING_PAYMENT'})
        if(row.payer.mode==='nostr'&&!row.payer.pubkey){
          row.payer.pubkey=JSON.parse(request).pubkey
          row.termsId=terms(row)
        }
        const other=await tx.byHash(bill.payment)
        if(other){
          conflict(row,'REUSED_INVOICE',bill.payment)
          if(other.intentId!==id){
            conflict(validate(other),'REUSED_INVOICE',bill.payment)
            await tx.put(key(other.intentId),other)
          }
          return other.intentId
        }
        row.hashes.push(bill.payment)
      })
      if(collision){changed(collision);throw Error('Factura repetida. Requiere revisión.')}
      issuing.delete(attemptId)
      for(const event of early)await accept(event)
      const saved=await getStatus(id)
      check(saved.state==='AWAITING_PAYMENT','Pago registrado o en revisión.')
      follow(saved)
      return bill
    }catch(error){
      issuing.delete(attemptId)
      await update(id,row=>{
        const a=row.attempts.find(a=>a.attemptId===attemptId)
        if(a.state==='INVOICE_PENDING')a.state='FAILED'
      })
      throw error
    }
  }
  async function payWithWebLN({intentId:id,attemptId},extension=wallet,active=()=>true,{retry=false}={}){
    const i=await getStatus(id)
    await trusted(i)
    const bill=i.attempts.find(a=>a.attemptId===attemptId)
    validateBill(i,bill)
    let started=false,timer,valid=false,expired=false
    try{
      const result=send(extension,bill.pr,()=>!expired&&active(),async()=>{
        await update(id,row=>{
          const a=row.attempts.find(a=>a.attemptId===attemptId)
          check(row.state!=='CONFLICT'&&a.pr===bill.pr&&a.expires>clock()&&(!row.expiresAt||row.expiresAt>clock())&&
            !row.attempts.some(paid)&&!row.attempts.some(b=>b!==a&&unresolved(b))&&
            (a.state==='AWAITING_PAYMENT'||retry&&a.state==='UNKNOWN'),'Pago en curso, confirmado o vencido.')
          a.state='PAYMENT_IN_PROGRESS'
          a.sentAt=clock()
          a.sends=(a.sends??0)+1
        })
        started=true
        if(expired)await update(id,row=>{
          const a=row.attempts.find(a=>a.attemptId===attemptId)
          if(!paid(a))a.state='UNKNOWN'
        })
      })
      result.then(response=>{
        if(expired&&validPreimage(response?.preimage,bill.payment))return update(id,row=>{
          const a=row.attempts.find(a=>a.attemptId===attemptId)
          a.local=true
          if(!a.evidence)a.state='CONFIRMED_LOCAL'
        })
      }).catch(()=>{})
      const response=await Promise.race([result,new Promise((_,reject)=>{
        timer=setTimeout(()=>{expired=true;reject(Error('Sin respuesta de WebLN.'))},timeout)
      })])
      valid=validPreimage(response?.preimage,bill.payment)
    }finally{
      clearTimeout(timer)
      if(started)await update(id,row=>{
        const a=row.attempts.find(a=>a.attemptId===attemptId)
        if(valid)a.local=true
        a.state=a.evidence?'CONFIRMED_PROVIDER':a.local?'CONFIRMED_LOCAL':'UNKNOWN'
      })
    }
    return valid&&(await getStatus(id)).state!=='CONFLICT'
  }

  async function accept(event){
    let hash
    try{hash=invoiceFields(event.tags.find(t=>t[0]==='bolt11')[1]).payment}catch{return}
    const i=await storage.read(tx=>tx.byHash(hash))
    if(!i){
      for(const pending of issuing.values()){
        if(pending.i.info.nostrPubkey!==event.pubkey||pending.early.length>=4)continue
        const item=receipt(event,pending.i.recipient,event.pubkey,true,clock())
        if(item?.requestId===pending.requestId)pending.early.push(clean(event))
      }
      return
    }
    if(!allowed(validate(i)))return
    const a=i.attempts.find(a=>a.payment===hash)
    if(!a)return
    const item=receipt(event,i.recipient,i.info.nostrPubkey,true,clock())
    if(!item)return
    if(!matches(item,i,a)){
      if(item.requestId!==a.requestId)await update(i.intentId,row=>conflict(row,'CONTRADICTORY_RECEIPT',hash,clean(event)))
      return
    }
    if(!a.evidence)await update(i.intentId,row=>{
      const attempt=row.attempts.find(b=>b.payment===hash)
      if(attempt.evidence)return
      Object.assign(attempt,{state:'CONFIRMED_PROVIDER',at:item.at,evidence:clean(event),receiptId:item.receiptId})
      if(row.mode==='automatic'&&row.settlement.status==='PLANNED')row.settlement=plan(row,hash)
      if(row.mode==='forwarded'&&row.settlement.status==='PLANNED')row.settlement={status:'EXTERNAL_UNVERIFIED',hash}
    })
    if((await getStatus(i.intentId)).state!=='CONFLICT')return item
  }

  async function confirmed(id){
    const i=await getStatus(id)
    await trusted(i)
    const transfers=i.attempts.filter(paid)
    check(i.state==='CONFIRMED_PROVIDER'&&!i.conflicts.length&&transfers.length===1,'Requiere revisión.')
    const a=transfers[0]
    validateBill(i,a)
    check(matches(receipt(a.evidence,i.recipient,i.info.nostrPubkey,true,clock()),i,a),'Evidencia inválida.')
    return i
  }
  async function fulfill(id){
    const i=await confirmed(id)
    const handler=Object.hasOwn(fulfillers,i.benefit)&&fulfillers[i.benefit]
    if(!handler||i.delivery!=='READY')return i.delivery
    // Atomically materialize a local entitlement. Handler is synchronous and
    // pure. External consumers must also deduplicate by fulfillmentId.
    return update(id,async(row,tx)=>{
      if(row.delivery!=='READY'||row.state!=='CONFIRMED_PROVIDER')return row.delivery
      const k='benefit:'+row.fulfillmentId
      if(!await tx.get(k)){
        const result=handler(structuredClone(i))
        check(result&&!result.then)
        await tx.put(k,{result,account:i.payer.pubkey})
      }
      return row.delivery='FULFILLED'
    })
  }
  async function reviewRefund(id,hash,amountMsat,reason){
    const i=await confirmed(id)
    check(i.attempts.some(a=>a.payment===hash&&a.evidence)&&typeof reason==='string'&&reason.trim()&&reason.length<=200)
    msats(amountMsat,1,i.amountMsat)
    await update(id,row=>{
      check(!row.refund&&row.state==='CONFIRMED_PROVIDER')
      row.refund={hash,amountMsat,reason,administrator:null,evidence:null,state:'REVIEW_REQUIRED'}
      if(row.delivery==='READY')row.delivery='REVIEW_REQUIRED'
    })
  }
  async function reconcile(id){
    const i=await getStatus(id)
    if(locks&&i.attempts.some(a=>['INVOICE_PENDING','PAYMENT_IN_PROGRESS'].includes(a.state))){
      await locks.request('crypta.payments:'+id,{ifAvailable:true},lock=>lock&&update(id,row=>{
        for(const a of row.attempts){
          if(a.state==='INVOICE_PENDING')a.state='FAILED'
          if(a.state==='PAYMENT_IN_PROGRESS')a.state='UNKNOWN'
        }
      }))
    }
    if(i.attempts.some(a=>a.state==='AWAITING_PAYMENT'&&a.expires<=clock()))
      await update(id,row=>{
        for(const a of row.attempts)if(a.state==='AWAITING_PAYMENT'&&a.expires<=clock())a.state='EXPIRED'
      })
    if(i.attempts.some(a=>a.pr&&!a.evidence))follow(i)
    else{
      streams.get(id)?.abort()
      streams.delete(id)
    }
    if(i.delivery==='READY')await fulfill(id)
    if(['PENDING','PARTIAL'].includes(i.settlement.status)){
      await confirmed(id)
      const next=await reconcileParts(i.settlement,settlements[i.settlementProvider])
      await update(id,async(row,tx)=>{
        if(JSON.stringify(row.settlement)!==JSON.stringify(i.settlement))return
        for(const part of next.parts){
          if(!part.transferHash)continue
          const k='transfer:'+part.transferHash
          const previous=await tx.get(k)
          if(previous&&previous!==part.legId){
            row.settlement.status='REVIEW_REQUIRED'
            row.settlement.error='DUPLICATE_TRANSFER'
            return
          }
          await tx.put(k,part.legId)
        }
        row.settlement=next
      })
    }
    return getStatus(id)
  }
  async function restorePending(filters={}){
    const rows=await getHistory(filters)
    return Promise.allSettled(rows.filter(i=>i.state!=='CONFLICT'&&(i.delivery==='READY'||
      i.attempts.some(a=>a.state==='INVOICE_PENDING'||a.pr&&!a.evidence)||['PARTIAL','PENDING'].includes(i.settlement.status)))
      .map(i=>reconcile(i.intentId)))
  }
  async function calculateDistribution(id){
    const i=await getStatus(id)
    return distribution(i.amountMsat,i.shares??[{address:i.recipient.address,bps:10000}])
  }
  function dispose(){
    for(const stream of streams.values())stream.abort()
    streams.clear()
    observers.clear()
    channel?.close()
    return storage.close?.()
  }
  return {createIntent,issueInvoice:(id,opts)=>exclusive(id,()=>issueInvoice(id,opts)),
    payWithWebLN:(bill,...args)=>exclusive(bill.intentId,()=>payWithWebLN(bill,...args)),
    observe,accept,getStatus,getHistory,reconcile,
    restorePending,calculateDistribution,fulfill,reviewRefund,getSettlement:async id=>(await getStatus(id)).settlement,dispose}
}
