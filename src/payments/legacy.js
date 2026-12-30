// Compatibility adapter shared by the terminal, tickets and multiplayer.
// Existing relay owners provide live events. No connection per invoice.
import {createPayments} from './engine.js'
import {indexedStorage} from './storage.js'
import {fromSats} from './amounts.js'

export const storage=indexedStorage()
const payments=createPayments({storage})
export async function invoice(person,sats,signer,wall=false,coin=null,booking=null){
  const pubkey=coin?.account??booking?.account??await signer?.getPublicKey?.()
  const id=await payments.createIntent({
    type:coin?'coin':booking?'asado':'postnet',recipient:person,amountMsat:fromSats(sats),
    payer:signer?{mode:'nostr',pubkey}:{mode:'guest'},wall,
    relays:coin?.relays??booking?.relays,resourceId:booking?.event,reference:booking?.reference,
    idempotencyKey:booking&&[booking.event,booking.reference]
  },{info:booking?.info??coin?.info,signal:coin?.signal??booking?.signal})
  return payments.issueInvoice(id,{signer,resume:!!booking,signal:coin?.signal??booking?.signal})
}
export function payExtension(bill,wallet,active){
  // A deliberate click can retry the same invoice after inspecting the wallet.
  return payments.payWithWebLN(bill,wallet,active,{retry:true})
}
export async function restore(type,account){
  const filters={type}
  await payments.restorePending(filters)
  return (await payments.getHistory(filters)).filter(i=>
    (!account||i.payer.pubkey===account)&&i.attempts.some(a=>a.pr&&!a.evidence))
}
export async function record(event){
  return payments.accept(event)
}
