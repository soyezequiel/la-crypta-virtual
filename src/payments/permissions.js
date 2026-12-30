import {getEventHash} from 'nostr-tools/pure'
import {gorila,naranja} from './configuration.js'
import {randomId,check,now} from './amounts.js'
import {signedEvent} from './receipts.js'

export const capabilities=Object.freeze(['recipients','percentages','read','conflicts','approve','refund'])
export const initialRoles=()=>new Map([naranja.key,gorila].map(key=>[key,new Set(capabilities)]))

// Private challenge, never broadcast. A verifier must supply the expected
// action and payload itself. Recheck the live grant after the signing prompt.
export function permissions({storage,roles=initialRoles(),clock=now}){
  return async function authorize(account,signer,action,payload){
    const allowed=()=>capabilities.includes(action)&&roles.get(account)?.has(action)
    check(allowed(),'Sin permiso')
    const template={kind:28758,created_at:clock(),tags:[['t','crypta-payments-v1'],
      ['action',action],['challenge',randomId()]],content:JSON.stringify(payload)}
    const event=signedEvent(await signer.signEvent(structuredClone(template)),template.kind)
    check(event.pubkey===account&&event.id===getEventHash({...template,pubkey:account})&&
      clock()>=event.created_at&&clock()-event.created_at<=60&&allowed(),'Autorización inválida.')
    await storage.write(async tx=>{
      check(allowed()&&!await tx.get('auth:'+event.id),'Autorización usada.')
      await tx.put('auth:'+event.id,event.created_at)
    })
    return event
  }
}
