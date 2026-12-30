import {verifyEvent,getEventHash,generateSecretKey,finalizeEvent} from 'nostr-tools/pure'
import {contacts} from '../contacts.js'
import {check,isKey,now,toSats} from './amounts.js'
import {invoiceFields,commitment} from './invoices.js'
import {lnurl,zappable} from './providers/lnurl.js'
import {validPreimage} from './providers/webln.js'

const clients={postnet:'postnet',coin:'moneda',asado:'asado',strict:'payment'}
const client=name=>'la-crypta-recorrido/'+clients[name]+'-v1'
export function tag(event,name){
  const matches=event.tags.filter(t=>t[0]===name)
  check(matches.length<=1)
  return matches[0]?.[1]
}
export function signedEvent(event,kind){
  // Never reuse nostr-tools' cached verification symbol on a mutable object.
  const copy=JSON.parse(JSON.stringify(event))
  check(copy.kind===kind&&Number.isSafeInteger(copy.created_at)&&copy.created_at>0&&
    copy.tags.length<=128&&copy.tags.every(t=>Array.isArray(t)&&t.every(s=>typeof s==='string'))&&
    JSON.stringify(copy).length<=65536&&isKey(copy.id)&&isKey(copy.pubkey)&&verifyEvent(copy))
  return copy
}

export async function signRequest(intent,attemptId,signer,at){
  const {recipient,info,payer,relays,type,amountMsat,resourceId,reference,policy}=intent
  const mode=policy==='strict'?'strict':type
  if(!zappable(info)){
    check(!signer&&mode==='postnet'&&payer.mode==='guest','Esta billetera no admite zaps públicos.')
    return
  }
  check(!!signer===(payer.mode==='nostr'),'Falta la firma de la cuenta.')
  const tags=[['p',recipient.key],['amount',String(amountMsat)],['relays',...relays],
    ['lnurl',lnurl(recipient)],['client',client(mode)],['nonce',attemptId]]
  if(mode==='asado')tags.push(['e',resourceId],['reservation',reference])
  if(mode==='strict')tags.push(['resource',resourceId],['reference',reference],['terms',intent.termsId])
  if(intent.wall)tags.push(['source','muro'])
  if(!signer)tags.push(['anon'])
  const content=({coin:'Moneda de La Crypta',postnet:'Desde el postnet de La Crypta',asado:'Asado de La Crypta'})[mode]
  const template={kind:9734,created_at:at,content:signer&&content||'',tags}
  const signed=signedEvent(signer?await signer.signEvent(structuredClone(template)):
    finalizeEvent(structuredClone(template),generateSecretKey()),9734)
  check(!payer.pubkey||payer.pubkey===signed.pubkey,'La cuenta cambió')
  check(signed.id===getEventHash({...template,pubkey:signed.pubkey}),'Firma de Nostr inválida.')
  return JSON.stringify({...template,pubkey:signed.pubkey,id:signed.id,sig:signed.sig})
}

/** Verify public evidence independently of any local UI or saved state. */
export function receipt(raw,person,wallet,external=false,at=now()){
  try{
    const event=signedEvent(raw,9735)
    if(event.pubkey!==wallet||tag(event,'p')!==person.key||event.created_at>at+60)return
    const description=tag(event,'description'),req=signedEvent(JSON.parse(description),9734)
    if(tag(req,'p')!==person.key||req.created_at>event.created_at+60)return
    const source=tag(req,'client')
    const postnet=source===client('postnet'),coin=source===client('coin'),booking=source===client('asado')
    const strict=source===client('strict')
    if(!postnet&&!external)return
    for(const name of ['amount','lnurl','anon','nonce','relays','e','a','reservation','resource','reference','terms','source'])tag(req,name)
    for(const name of ['e','a','P','preimage','amount'])tag(event,name)
    const pr=tag(event,'bolt11'),bill=invoiceFields(pr)
    if(event.created_at<bill.created-60||bill.created<req.created_at-60)return
    const internal=postnet||coin||booking||strict
    if((internal||tag(req,'amount')!==undefined)&&tag(req,'amount')!==String(bill.amount))return
    if(tag(event,'amount')!==undefined&&tag(event,'amount')!==String(bill.amount))return
    if(tag(event,'P')!==undefined&&tag(event,'P')!==req.pubkey)return
    if(tag(event,'preimage')!==undefined&&!validPreimage(tag(event,'preimage'),bill.payment))return
    const binding=commitment(bill,description,person,strict?'strict':'legacy')
    if(internal&&(tag(req,'lnurl')!==lnurl(person)||!binding||!req.tags.some(t=>t[0]==='relays'&&t[1])))return
    if(booking&&(!isKey(tag(req,'e'))||!isKey(tag(req,'reservation'))))return
    if(tag(event,'e')&&tag(event,'e')!==tag(req,'e'))return
    return {postnet,coin,strict,booking,wallCoffee:postnet&&tag(req,'source')==='muro'&&person.key===contacts[0].key,
      key:req.tags.some(t=>t[0]==='anon')?null:req.pubkey,recipient:person.key,requestId:req.id,
      sats:toSats(bill.amount),amountMsat:bill.amount,payment:bill.payment,at:event.created_at,
      receiptId:event.id,binding,pr,event:booking?tag(req,'e'):tag(req,'resource'),
      reference:tag(req,booking?'reservation':'reference'),termsId:tag(req,'terms')}
  }catch{return}
}

export function matches(item,intent,bill){
  return item&&item.payment===bill.payment&&item.requestId===bill.requestId&&item.amountMsat===intent.amountMsat&&
    item.pr.toLowerCase()===bill.pr.toLowerCase()&&item.recipient===intent.recipient.key&&
    item.key===(intent.payer.pubkey??null)&&item.at>=intent.createdAt-(intent.policy==='legacy'?60:0)&&
    (intent.policy==='strict'?item.strict&&item.binding==='request'&&item.reference===intent.reference&&
      item.event===intent.resourceId&&item.termsId===intent.termsId:
      intent.type==='asado'?item.booking&&item.reference===intent.reference&&item.event===intent.resourceId:item[intent.type])
}
