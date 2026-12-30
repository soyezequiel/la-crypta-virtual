import {finalizeEvent,generateSecretKey,getPublicKey} from 'nostr-tools/pure'
import {createPayments,crypta} from '../../src/payments/index.js'
import {fixture} from './bolt.mjs'

export function memory(){
  let data=new Map(),queue=Promise.resolve()
  function run(fn){
    const result=queue.then(async()=>{
      const rows=structuredClone(data)
      const result=await fn({
        get:k=>structuredClone(rows.get(k)),
        put:(k,v)=>rows.set(k,structuredClone(v)),
        byHash:h=>[...rows.values()].find(v=>v.hashes?.includes(h)),
        list:p=>[...rows].filter(([k])=>k.startsWith(p)).map(([,v])=>v)
      })
      data=rows
      return result
    })
    queue=result.catch(()=>{})
    return result
  }
  return {read:run,write:run}
}
export function lab(overrides={}){
  const buyer=generateSecretKey(),wallet=generateSecretKey()
  const pubkey=getPublicKey(buyer)
  const info={tag:'payRequest',callback:'https://test.invalid/pay',minSendable:1000,maxSendable:1e9,allowsNostr:true,nostrPubkey:getPublicKey(wallet)}
  const signer={signEvent:e=>finalizeEvent(e,buyer)}
  const state={time:1800000000,bills:[],sent:0,delivered:0}
  const provider={
    discover:()=>info,
    issue:async(i,description)=>{
      const preimage=Buffer.alloc(32,state.bills.length+1)
      const pr=fixture(state.alias?'[["text/plain","sats for jollygecko9"]]':description,state.time,preimage,state.prefix)
      const tags=[['p',i.recipient.key],['description',description],['bolt11',pr]]
      state.bills.push({description,tags,pr,preimage:preimage.toString('hex')})
      return pr
    }
  }
  const deps={storage:memory(),signer,clock:()=>state.time,providers:{lnurl:provider},
    wallet:{enable(){},sendPayment(pr){
      state.sent++
      return {preimage:state.bills.find(b=>b.pr===pr).preimage}
    }},
    authorize:i=>i.amountMsat===21000&&i.resourceId==='item'&&i.payer.pubkey===pubkey,
    fulfillers:{mock:i=>{state.delivered++;return {owner:i.payer.pubkey}}},...overrides}
  const engine=createPayments(deps)
  const options={type:'fixture',resourceId:'item',reference:'order',payer:{mode:'nostr',pubkey},recipient:crypta,amountMsat:21000,benefit:'mock'}
  function event(index=0,modify=()=>{},key=wallet){
    const raw={kind:9735,tags:structuredClone(state.bills[index].tags),created_at:state.time,content:''}
    modify(raw)
    return finalizeEvent(raw,key)
  }
  const create=changes=>engine.createIntent({...options,...changes})
  async function start(changes){
    const id=await create(changes)
    const bill=await engine.issueInvoice(id)
    return {id,bill,status:()=>engine.getStatus(id)}
  }
  return {engine,state,create,start,deps,info,provider,buyer,wallet,options,event,signer}
}
