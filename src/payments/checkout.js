import {SimplePool} from 'nostr-tools/pool'
import {publicRelays} from '../local-relays.js'
import {accountSigner} from '../ideas/sign.js'
import {signAsAccount} from '../multiplayer/identity.js'
import {fromSats,now,randomId} from './amounts.js'
import {createPayments} from './engine.js'
import {commercialRoute} from './configuration.js'
import {authorizeCommercialOrder,commercialOrder,offerTemplate,readOffer} from './commercial.js'
import {matches,receipt} from './receipts.js'
import '../asados/asados.css'
import './checkout.css'

const find=id=>document.getElementById(id)
const notice=find('notice'),status=find('payment-status'),invoice=find('invoice')
const life=new AbortController()
const pool=new SimplePool({enableReconnect:true,maxWaitForConnection:6000})
const params=new URLSearchParams(location.hash.slice(1))
const currency=new Intl.NumberFormat('es-AR')
let engine,busy=false,renderVersion=0,visibleInvoice

async function act(callback){
  if(busy)return
  busy=true
  find('create').inert=find('login').inert=true
  notice.textContent=''
  try{await callback()}
  catch(error){notice.textContent=error.message||'No se pudo completar el cobro.'}
  finally{
    busy=false
    find('create').inert=find('login').inert=false
  }
}

function signer(method,kind,account){
  return accountSigner(method,account,kind,life.signal,'La Crypta · Cobros')
}

function compose(){
  find('create').hidden=false
  find('offer').onsubmit=event=>{
    event.preventDefault()
    find('share').hidden=true
    const fields=new FormData(event.currentTarget)
    const method=event.submitter?.value??'extension'
    act(async()=>{
      const template=offerTemplate({type:fields.get('type'),title:fields.get('title').trim(),
        amountMsat:fromSats(Number(fields.get('sats')))})
      const signed=await signAsAccount(signer(method,template.kind),template)
      readOffer(signed)
      const link=new URL('cobros.html',location.href)
      link.hash=new URLSearchParams({oferta:JSON.stringify(signed)}).toString()
      find('offer-url').value=link.href
      find('share').hidden=false
    })
  }
  find('copy-url').onclick=()=>act(async()=>{
    const input=find('offer-url')
    input.select()
    await navigator.clipboard.writeText(input.value)
    notice.textContent='Enlace copiado.'
  })
}

function transport(offer,account){
  const route=commercialRoute(offer.type,offer.route)
  const filter={kinds:[9735],authors:[route.receiptKey],'#p':[route.recipient.key],since:offer.createdAt-60}
  return {
    paid(event){
      const paid=receipt(event,route.recipient,route.receiptKey,true)
      return paid?.strict&&paid.event===offer.id&&paid.reference===offer.id&&paid.key===account&&
        paid.amountMsat===offer.amountMsat?paid:undefined
    },
    recent:()=>pool.querySync(publicRelays,filter,{maxWait:6000}),
    follow(_,accept,signal){
      const sub=pool.subscribe(publicRelays,filter,{abort:signal,onevent:event=>accept(event).catch(()=>{})})
      signal.addEventListener('abort',()=>sub.close(),{once:true})
    }
  }
}

async function render(row){
  const generation=++renderVersion
  visibleInvoice=undefined
  invoice.hidden=true
  if(row.state==='CONFLICT'||row.conflicts.length){
    status.textContent='El cobro requiere revisión.'
    return
  }
  if(row.state==='CONFIRMED_PROVIDER'){
    const paid=row.attempts.filter(attempt=>attempt.evidence)
    const proof=paid.length===1&&receipt(paid[0].evidence,row.recipient,row.info.nostrPubkey,true)
    if(!matches(proof,row,paid[0])){
      status.textContent='El recibo guardado requiere revisión.'
      return
    }
    status.textContent=proof.at>row.expiresAt
      ?'Se recibió un pago después del vencimiento. Consultá con La Crypta.'
      :'Cobro confirmado. LaWallet procesa el reparto.'
    return
  }
  const bill=row.attempts.at(-1)
  if(bill?.state!=='AWAITING_PAYMENT'||Math.min(bill.expires,row.expiresAt)<=now()){
    status.textContent='El cobro está pendiente o vencido.'
    return
  }
  status.textContent='Escaneá la factura o abrila en tu billetera.'
  const {default:qr}=await import('qrcode')
  const image=await qr.toDataURL(bill.pr.toUpperCase(),{width:310,margin:2})
  if(generation!==renderVersion||life.signal.aborted)return
  visibleInvoice=bill.pr
  find('qr').src=image
  find('wallet-link').href='lightning:'+bill.pr
  invoice.hidden=false
}

async function openCheckout(offer,method){
  const template={kind:28755,created_at:now(),content:'Acceder a los cobros de La Crypta',
    tags:[['origin',location.origin],['challenge',randomId()]]}
  const {pubkey}=await signAsAccount(signer(method,template.kind),template)
  life.signal.throwIfAborted()
  const network=transport(offer,pubkey)
  const observe=row=>render(row).catch(error=>{notice.textContent=error.message})
  engine?.dispose()
  engine=createPayments({scope:pubkey,transport:network,signer:signer(method,9734,pubkey),
    authorize:intent=>authorizeCommercialOrder(intent,offer,pubkey),
    channel:typeof BroadcastChannel==='function'?new BroadcastChannel('crypta.commercial'):undefined})
  const [stored]=await engine.getHistory({type:offer.type,reference:offer.id})
  if(stored&&!authorizeCommercialOrder(stored,offer,pubkey))throw Error('El cobro guardado no coincide con la oferta.')
  if(stored?.state==='CONFIRMED_PROVIDER'||stored?.state==='CONFLICT'||stored?.conflicts.length){
    find('login').hidden=true
    await render(stored)
    return
  }
  const recent=await network.recent()
  life.signal.throwIfAborted()
  for(const event of recent){
    const paid=network.paid(event)
    if(!paid)continue
    if(stored)await engine.accept(event)
    find('login').hidden=true
    status.textContent=paid.at>offer.expiresAt
      ?'Se recibió un pago después del vencimiento. Consultá con La Crypta.'
      :'Ya hay un recibo para este enlace y tu cuenta.'
    return
  }
  if(offer.expiresAt<=now()){
    find('login').hidden=true
    status.textContent='El enlace de cobro venció.'
    return
  }
  const id=stored?.intentId??await engine.createIntent(commercialOrder(offer,pubkey),{signal:life.signal})
  engine.observe(id,observe)
  await engine.issueInvoice(id,{resume:true,signal:life.signal})
  find('login').hidden=true
  await render(await engine.getStatus(id))
}

function checkout(raw){
  const offer=readOffer(JSON.parse(raw))
  find('title').textContent=offer.title
  find('type').textContent=offer.type==='sale'?'Venta':'Patrocinio de bandera'
  find('amount').textContent=currency.format(offer.amountMsat/1000)+' sats'
  find('checkout').hidden=false
  for(const button of find('login').querySelectorAll('button')){
    button.onclick=()=>act(()=>openCheckout(offer,button.value))
  }
  find('copy-invoice').onclick=()=>act(async()=>{
    if(!visibleInvoice)return
    await navigator.clipboard.writeText(visibleInvoice)
    notice.textContent='Factura copiada.'
  })
}

addEventListener('pagehide',()=>{
  life.abort()
  engine?.dispose()
  pool.destroy()
},{once:true})
addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
try{
  if(params.has('oferta'))checkout(params.get('oferta'))
  else compose()
}catch(error){notice.textContent=error.message||'Enlace de cobro inválido.'}
