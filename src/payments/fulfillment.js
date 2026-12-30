import {check,isKey,msats} from './amounts.js'
import {signedEvent} from './receipts.js'

/** A consumer supplies its trusted issuer policy, never a key from the proof.
 * Local-only contract for signed decisions. No publishing or financial authority.
 */
export function verifyDecision(raw,{account,authorized,at}){
  const event=signedEvent(raw,28757)
  check(event.created_at<=at+30&&event.tags.length===1&&event.tags[0].length===2&&
    event.tags[0][0]==='p'&&event.tags[0][1]===account&&isKey(account)&&
    authorized(event.pubkey,'approve',event.created_at)===true,'Decisión no autorizada.')
  const data=JSON.parse(event.content)
  check(data.version===1&&isKey(data.termsId)&&isKey(data.paymentHash)&&
    typeof data.fulfillmentId==='string'&&data.fulfillmentId.length>0&&
    ['READY','REVIEW_REQUIRED','REJECTED','FULFILLED'].includes(data.state))
  msats(data.revision)
  return {...data,id:event.id,issuer:event.pubkey,account}
}

export async function recoverDecision(storage,raw,policy){
  const decision=verifyDecision(raw,policy)
  return storage.write(async tx=>{
    const key='decision:'+policy.account+':'+decision.fulfillmentId
    const current=await tx.get(key)
    if(current){
      const prior=verifyDecision(current,policy)
      check(prior.paymentHash===decision.paymentHash&&prior.termsId===decision.termsId,'Pago contradictorio.')
      if(prior.revision>decision.revision||prior.id===decision.id)return prior
      check(prior.revision!==decision.revision,'Revisión contradictoria.')
    }
    await tx.put(key,JSON.parse(JSON.stringify(raw)))
    return decision
  })
}
