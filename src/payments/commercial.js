import {check,isKey,msats,now,randomId} from './amounts.js'
import {commercialRoute,gorila,isCommercialRoute,naranja} from './configuration.js'
import {signedEvent} from './receipts.js'

export const offerKind=28759
const offerDuration=7*24*3600
const topic='crypta-commercial-offer-v1'
const issuers=[naranja.key,gorila]

function details({type,title,amountMsat,route}){
  check(typeof route==='string'&&commercialRoute(type,route),'Oferta comercial desconocida.')
  check(typeof title==='string'&&title.trim()===title&&title.length>0&&title.length<=100&&
    !/[\u0000-\u001f]/u.test(title),'Ingresá un concepto de hasta 100 caracteres.')
  msats(amountMsat,1000,25000000000)
  return {type,title,amountMsat,route}
}

export function offerTemplate({type,title,amountMsat},at=now()){
  const content=details({type,title,amountMsat,route:commercialRoute(type)?.id})
  return {kind:offerKind,created_at:at,tags:[['t',topic],['d',randomId()]],content:JSON.stringify(content)}
}

export function readOffer(raw,at=now(),signers=issuers){
  const event=signedEvent(raw,offerKind)
  check(signers.includes(event.pubkey)&&event.tags[0]?.[1]===topic&&event.tags[0]?.[0]==='t',
    'La oferta requiere la firma de Naranja o Gorila.')
  check(event.created_at<=at+60,'La fecha de la oferta está adelantada.')
  return {...details(JSON.parse(event.content)),id:event.id,createdAt:event.created_at,
    expiresAt:event.created_at+offerDuration}
}

export function commercialOrder(offer,account){
  check(isKey(account),'Identificate con Nostr para pagar.')
  const route=commercialRoute(offer.type,offer.route)
  check(route?.id===offer.route&&route,'Oferta comercial desconocida.')
  return {
    type:offer.type,resourceId:offer.id,resourceVersion:route.id,reference:offer.id,
    amountMsat:offer.amountMsat,payer:{mode:'nostr',pubkey:account},
    recipient:route.recipient,expiresAt:offer.expiresAt,mode:'forwarded',
    settlementProvider:route.id,shares:route.shares,idempotencyKey:offer.id
  }
}

export function authorizeCommercialOrder(intent,offer,account){
  return isCommercialRoute(intent)&&intent.type===offer.type&&intent.resourceId===offer.id&&
    intent.reference===offer.id&&intent.resourceVersion===offer.route&&intent.settlementProvider===offer.route&&
    intent.amountMsat===offer.amountMsat&&intent.payer.mode==='nostr'&&intent.payer.pubkey===account&&
    intent.expiresAt===offer.expiresAt&&intent.createdAt>=offer.createdAt-60&&intent.createdAt<offer.expiresAt&&
    !intent.benefit
}
