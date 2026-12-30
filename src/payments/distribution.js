import {msats,check} from './amounts.js'

/** Allocate gross msats by largest remainder, stable in policy order. */
export function distribution(gross,shares){
  msats(gross)
  const addresses=new Set()
  let total=0,left=gross
  const parts=shares.map(({address,bps,minimum=1,estimated=0,reserve=estimated,retained=0})=>{
    check(typeof address==='string'&&address.trim()===address&&address.length&&!addresses.has(address.toLowerCase()),'Destinatario inválido o repetido.')
    addresses.add(address.toLowerCase())
    total+=msats(bps,1,10000)
    const product=BigInt(gross)*BigInt(bps)
    const assigned=Number(product/10000n)
    left-=assigned
    return {address,bps,assigned,minimum:msats(minimum),estimated:msats(estimated,0),
      reserve:msats(reserve,0),retained:msats(retained,0),remainder:Number(product%10000n)}
  })
  check(total===10000,'El reparto debe sumar 10000 puntos básicos.')
  for(const part of [...parts].sort((a,b)=>b.remainder-a.remainder).slice(0,left))part.assigned++
  return parts.map(({remainder,...part})=>{
    const {assigned,retained,reserve,minimum}=part
    check(assigned-retained-reserve>=minimum,'Parte inferior al mínimo.')
    return {...part,fee:0,sent:0,received:0,pending:assigned-retained,residual:0,status:'PLANNED'}
  })
}
