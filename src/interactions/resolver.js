const none=Object.freeze({status:'none'})
const blocked=Object.freeze({status:'blocked'})

/** Resolution is read-only. Dispatch always resolves again, never accepts a preview. */
export function resolver(list){
  function resolve(ctx){
    if(ctx.modal)return blocked
    const route=list.route(ctx.intent)
    for(let i=0;i<route.length;i++){
      const {rule,enabled}=route[i]
      if(!enabled)continue
      const target=rule.detect?rule.detect(ctx):true
      if(!target)continue
      const allowed=!rule.available||rule.available(ctx,target)
      return {status:allowed?'available':'blocked',definition:rule,target}
    }
    return none
  }
  function dispatch(ctx){
    // Even a caller reusing a preview context must re-test live geometry.
    if(ctx.sample)ctx={...ctx,sample:null}
    const selected=resolve(ctx)
    if(selected.status!=='available')return selected.status
    const result=selected.definition.execute(ctx,selected.target)
    if(result===false)return 'rejected'
    return result==='consumed'?'consumed':'executed'
  }
  return {resolve,dispatch}
}
