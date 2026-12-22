/**
 * @typedef {import('./context.js').Context} Context
 * @typedef {object} Interaction
 * @property {string} id Unique across intents.
 * @property {string} [intent] Defaults to interact.
 * @property {number} [priority] Lower first, registration order breaks ties.
 * @property {(context:Context)=>any} [detect] Truthy target. Omit for commands.
 * @property {(context:Context,target:any)=>boolean} [available] False blocks the input.
 * @property {(context:Context,target:any)=>string|object} [describe] Omit for a dedicated HUD.
 * @property {(context:Context,target:any)=>void|boolean|string} execute Synchronous owner command.
 * @property {()=>void} [cancel] Abort transient input.
 * @property {()=>void} [dispose] Release resources on removal.
 */

export function registry(invalidate){
  const ids=new Map(),routes=new Map()
  const empty=Object.freeze([])
  function remove(slot){
    const rule=slot.rule
    if(!rule)return
    ids.delete(slot.id)
    const route=routes.get(slot.intent)
    route.splice(route.indexOf(slot),1)
    if(!route.length)routes.delete(slot.intent)
    slot.rule=null
    if(slot.intent==='interact')invalidate?.()
    try{if(slot.enabled)rule.cancel?.()}
    finally{rule.dispose?.()}
  }
  /** @param {Interaction} rule */
  function register(rule){
    const {id,intent='interact',priority=0}=rule
    if(!id||typeof id!=='string'||!Number.isFinite(priority)||typeof rule.execute!=='function')
      throw Error('Invalid interaction: '+id)
    if(ids.has(id))throw Error('Duplicate interaction: '+id)
    const slot={id,rule,intent,priority,enabled:true}
    const route=routes.get(intent)||[]
    const index=route.findIndex(other=>other.priority>priority)
    route.splice(index<0?route.length:index,0,slot)
    routes.set(intent,route)
    ids.set(id,slot)
    if(intent==='interact')invalidate?.()
    return ()=>remove(slot)
  }
  function removeAll(slots){
    const errors=[]
    while(slots.length){
      try{remove(slots.pop())}
      catch(error){errors.push(error)}
    }
    if(errors.length)throw new AggregateError(errors,'Interaction cleanup')
  }
  /** @param {Interaction[]} rules */
  function group(rules){
    const seen=new Set()
    for(const {id} of rules){
      if(ids.has(id)||seen.has(id))throw Error('Duplicate interaction: '+id)
      seen.add(id)
    }
    const slots=[]
    const release=()=>removeAll(slots)
    try{
      for(const rule of rules){
        register(rule)
        slots.push(ids.get(rule.id))
      }
    }
    catch(error){release();throw error}
    return release
  }
  function enable(id,on=true){
    const slot=ids.get(id)
    if(!slot||slot.enabled===on)return
    slot.enabled=on
    if(slot.intent==='interact')invalidate?.()
    if(!on)slot.rule.cancel?.()
  }
  return {register,group,enable,
    route:intent=>routes.get(intent)||empty,
    cancel(){for(const slot of ids.values())if(slot.enabled)slot.rule.cancel?.()},
    clear(){removeAll([...ids.values()])}}
}
