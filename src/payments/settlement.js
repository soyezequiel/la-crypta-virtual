import {check,isKey,msats} from './amounts.js'
import {distribution} from './distribution.js'

/**
 * @typedef {Object} SettlementProvider
 * @property {{percentages:boolean,multiple:boolean,byHash:boolean,retention:boolean,reserves:boolean,residuals:boolean,partial:boolean,notifications:boolean}} capabilities
 * @property {function(Object):Promise<Array>} lookup Read only. Forwarding runs at the provider on receipt.
 * @property {function(Object,Object):Promise<boolean>} verify Authenticity of each derived payment.
 */
export function compatible(provider,parts){
  const c=provider?.capabilities
  return c?.percentages&&c.byHash&&c.partial&&c.residuals&&
    (parts.length===1||c.multiple)&&parts.every(p=>(!p.retained||c.retention)&&(!p.reserve||c.reserves))&&
    !!provider.lookup&&!!provider.verify
}
export function plan(intent,hash){
  const parts=distribution(intent.amountMsat,intent.shares)
  const settlementId=intent.intentId+':'+hash
  return {settlementId,hash,provider:intent.settlementProvider,status:'PENDING',
    parts:parts.map((p,i)=>({...p,legId:settlementId+':'+i}))}
}
export async function reconcileParts(settlement,provider){
  const next=structuredClone(settlement)
  if(!compatible(provider,next.parts))return {...next,error:'CONFIGURATION_INCOMPLETE'}
  delete next.error
  let reports
  try{reports=await provider.lookup(structuredClone(next))}
  catch{return {...next,error:'UNAVAILABLE'}}
  for(const report of reports){
    const part=next.parts.find(p=>p.legId===report.legId)
    try{
      check(part&&report.hash===next.hash&&report.address===part.address&&await provider.verify(report,structuredClone(next)))
      if(part.status==='COMPLETED'){
        if(report.status==='COMPLETED')check(report.transferHash===part.transferHash&&report.received===part.received&&report.fee===part.fee)
        continue
      }
      check(['COMPLETED','PENDING','FAILED','UNKNOWN'].includes(report.status))
      if(report.status==='COMPLETED'){
        const {transferHash,received,fee}=report
        check(isKey(transferHash)&&transferHash!==next.hash&&!next.parts.some(p=>p.transferHash===transferHash))
        msats(fee,0,part.pending)
        msats(received,part.minimum,part.pending-fee)
        const residual=part.pending-received-fee
        Object.assign(part,{transferHash,received,sent:received+fee,fee,residual,pending:residual,proof:report})
      }
      part.status=report.status
    }catch{return {...next,status:'REVIEW_REQUIRED',error:'INVALID_REPORT'}}
  }
  const done=next.parts.filter(p=>p.status==='COMPLETED')
  next.status=done.length===next.parts.length?'COMPLETED':done.length?'PARTIAL':'PENDING'
  return next
}
