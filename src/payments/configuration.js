import {decode} from 'nostr-tools/nip19'
import {contacts} from '../contacts.js'
import {check} from './amounts.js'

export const [naranja,crypta]=contacts
export const gorila=decode('npub19tv378w29hx4ljy7wgydreg9nu96czrs6clu8wkzr3af8z86rr7sujx4xe').data
export const direct={mode:'direct',providerId:'lnurl'}
const defaults={virtual:5000,physical:3500}

// Each dedicated vault has one forwarding policy for all incoming payments.
function rizfulRoute(id,username,receiptKey,naranjaBps){
  return Object.freeze({
    id,receiptKey,
    callback:`https://rizful.com/lnurl_two/${username}/get_invoice`,
    recipient:Object.freeze({address:`${username}@rizful.com`,key:crypta.key}),
    shares:Object.freeze([
      Object.freeze({address:'naranja@walletofsatoshi.com',bps:naranjaBps}),
      Object.freeze({address:crypta.address,bps:10000-naranjaBps})
    ])
  })
}

const saleRoute=rizfulRoute('rizful-lawallet-50-50-v1','lacryptavirtual',
  '7ca4752c67741f0e54d083cbc40213f722a3d5021e3d472d81d8ebe538a08fe8',5000)
const sponsorshipRoute=rizfulRoute('rizful-lawallet-banderas-35-65-v1','lacryptabanderas',
  'db73fa1d967731dc71ebada3218a278140c7ac8ae1b39682bb5f332c69ccc8dd',3500)
const routes=new Map([['sale',saleRoute],['sponsorship',sponsorshipRoute]])
const commercialAddresses=new Set([saleRoute.recipient.address,sponsorshipRoute.recipient.address])
export const commercialType=type=>routes.has(type)
export const isCommercialAddress=address=>commercialAddresses.has(address.toLowerCase())

export function commercialRoute(type,id=routes.get(type)?.id){
  // Keep older signed sponsorship links bound to their original vault.
  if(type==='sponsorship'&&id===saleRoute.id)return saleRoute
  const selected=routes.get(type)
  if(selected?.id===id)return selected
}

export function isCommercialRoute({type,mode,providerId,settlementProvider,recipient,info,shares}){
  const route=commercialRoute(type,settlementProvider)
  return !!route&&settlementProvider===route.id&&mode==='forwarded'&&providerId===direct.providerId&&
    recipient.address===route.recipient.address&&recipient.key===route.recipient.key&&
    info.allowsNostr===true&&info.nostrPubkey===route.receiptKey&&info.callback===route.callback&&
    Array.isArray(shares)&&shares.length===route.shares.length&&route.shares.every((part,index)=>{
      const saved=shares[index]
      return saved?.address===part.address&&saved.bps===part.bps&&Object.keys(saved).length===2
    })
}

export function shares(type,destination=crypta.address,naranjaBps=defaults[type]){
  check(Object.hasOwn(defaults,type),'Política pendiente de definición.')
  check(Number.isSafeInteger(naranjaBps)&&naranjaBps>=0&&naranjaBps<=10000,'Porcentaje de Naranja fuera de rango.')
  return [
    {address:naranja.address,bps:naranjaBps},
    {address:destination,bps:10000-naranjaBps}
  ].filter(part=>part.bps>0)
}
