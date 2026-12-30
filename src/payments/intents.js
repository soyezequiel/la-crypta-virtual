import {sha256} from '@noble/hashes/sha2.js'
import {bytesToHex,utf8ToBytes} from '@noble/hashes/utils.js'
import {publicRelays} from '../local-relays.js'
import {randomId,check,isKey,msats} from './amounts.js'
import {distribution} from './distribution.js'
import {compatible} from './settlement.js'
import {commercialType,direct,isCommercialAddress,isCommercialRoute} from './configuration.js'
import {urlFor} from './providers/lnurl.js'

export const digest=value=>bytesToHex(sha256(utf8ToBytes(JSON.stringify(value))))
export function terms(i){
  return digest([i.intentId,i.type,i.resourceId,i.resourceVersion,i.reference,i.amountMsat,
    i.recipient,i.payer,i.policy,i.providerId,i.info,i.createdAt,i.expiresAt,i.shares,
    i.mode,i.settlementProvider,i.benefit,i.metadata])
}

export function intent(options,info,clock,settlements){
  const {type,amountMsat,recipient,payer={mode:'guest'},resourceId,resourceVersion,reference,
    providerId=direct.providerId,mode=direct.mode,settlementProvider,shares,benefit,expiresAt,
    metadata={},wall=false,relays=publicRelays}=structuredClone(options)
  const policy=['coin','postnet','asado'].includes(type)?'legacy':'strict'
  check(typeof type==='string'&&type.length&&isKey(recipient.key))
  urlFor(recipient)
  check(payer.mode==='guest'&&!payer.pubkey||payer.mode==='nostr'&&(isKey(payer.pubkey)||type==='postnet'&&!payer.pubkey))
  check(type!=='coin'||payer.mode==='nostr')
  check(type!=='asado'||isKey(resourceId)&&isKey(reference))
  check(policy==='legacy'?mode==='direct'&&!benefit:[resourceId,reference].every(v=>typeof v==='string'&&v.length))
  const forwarded=mode==='forwarded'
  check(forwarded||mode==='automatic'||mode==='direct'&&!shares&&!settlementProvider)
  if(forwarded||commercialType(type)||isCommercialAddress(recipient.address))
    check(isCommercialRoute({type,mode,providerId,settlementProvider,recipient,info,shares}),
    'La ruta de cobro comercial no coincide con la billetera configurada.')
  check(expiresAt===undefined||Number.isSafeInteger(expiresAt)&&expiresAt>clock())
  msats(amountMsat,Math.max(1,info.minSendable),info.maxSendable)
  const automatic=mode==='automatic'
  const configured=!automatic||shares?.length&&compatible(settlements[settlementProvider],distribution(amountMsat,shares))
  const i={version:1,intentId:randomId(),createdAt:clock(),type,resourceId,resourceVersion,
    reference,providerId,recipient:{address:recipient.address,key:recipient.key},info,payer,policy,relays,wall,amountMsat,
    mode,settlementProvider,shares,benefit,metadata,expiresAt,attempts:[],hashes:[],conflicts:[],
    state:'CREATED',delivery:benefit?'PENDING':'NOT_APPLICABLE',
    settlement:{status:automatic||forwarded?'PLANNED':'DISABLED'}}
  if(!configured)i.error='CONFIGURATION_INCOMPLETE'
  i.termsId=terms(i)
  i.fulfillmentId=i.intentId+':benefit'
  return i
}

export function validate(i){
  check(i?.version===1&&Array.isArray(i.attempts)&&Array.isArray(i.hashes)&&Array.isArray(i.conflicts)&&
    i.policy===(['coin','postnet','asado'].includes(i.type)?'legacy':'strict')&&i.termsId===terms(i),'Registro de pago dañado.')
  return i
}
export function conflict(i,reason,hash,event){
  if(!i.conflicts.some(c=>c.hash===hash&&c.reason===reason&&c.event?.id===event?.id))
    i.conflicts.push({reason,hash,event})
  if(reason!=='EXCESS')i.state='CONFLICT'
  if(i.benefit&&i.delivery!=='FULFILLED')i.delivery='REVIEW_REQUIRED'
  if(i.mode==='automatic'||i.mode==='forwarded')i.settlement.status='REVIEW_REQUIRED'
}
export function project(i){
  if(i.state==='CONFLICT')return
  const transfers=i.attempts.filter(a=>a.local||a.evidence)
  const providers=transfers.filter(a=>a.evidence)
  i.state=providers.length?'CONFIRMED_PROVIDER':transfers.length?'CONFIRMED_LOCAL':i.attempts.at(-1)?.state??'CREATED'
  if(transfers.length>1){
    for(const a of transfers)conflict(i,'EXCESS',a.payment)
  }else if(providers.length){
    if(i.delivery==='PENDING')i.delivery=i.expiresAt&&providers[0].at>i.expiresAt?'REVIEW_REQUIRED':'READY'
  }
}
