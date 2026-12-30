import {bech32} from '@scure/base'
import {utf8ToBytes} from '@noble/hashes/utils.js'
import {check,isKey,msats} from '../amounts.js'

export function urlFor({address}){
  check(typeof address==='string'&&/^[a-z0-9._+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,63}$/i.test(address),'Destino Lightning inválido.')
  const [name,host]=address.split('@')
  check(name!=='.'&&name!=='..')
  return 'https://'+host+'/.well-known/lnurlp/'+name
}
export const lnurl=person=>bech32.encode('lnurl',bech32.toWords(utf8ToBytes(urlFor(person))),false)
export const zappable=info=>info.allowsNostr===true&&isKey(info.nostrPubkey)
async function json(url,signal){
  const timeout=AbortSignal.timeout(12000)
  const response=await fetch(url,{signal:signal?AbortSignal.any([timeout,signal]):timeout,
    credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
  check(response.ok,'El proveedor Lightning no responde.')
  const text=await response.text()
  check(text.length<=65536)
  const data=JSON.parse(text)
  check(data.status!=='ERROR','El proveedor rechazó la operación.')
  return data
}
export function snapshot(info){
  const {tag,callback,minSendable,maxSendable,allowsNostr,nostrPubkey,metadata}=info
  const url=new URL(callback)
  check(tag==='payRequest'&&url.protocol==='https:'&&!url.username&&!url.password,'Destino Lightning inválido.')
  msats(minSendable,0)
  msats(maxSendable,Math.max(1,minSendable))
  return {tag,callback,minSendable,maxSendable,allowsNostr,nostrPubkey,metadata}
}
export async function provider(person,signal){
  return snapshot(await json(urlFor(person),signal))
}
export const lnurlProvider={
  discover:provider,
  async issue({info,recipient,amountMsat},request,signal){
    const url=new URL(info.callback)
    url.searchParams.set('amount',String(amountMsat))
    if(request){
      url.searchParams.set('nostr',request)
      url.searchParams.set('lnurl',lnurl(recipient))
    }
    return (await json(url,signal)).pr
  }
}
