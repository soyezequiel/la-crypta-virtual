import {secp256k1} from '@noble/curves/secp256k1.js'
import {bech32} from '@scure/base'
import {createHash} from 'node:crypto'

const key=secp256k1.utils.randomSecretKey()
export function signedInvoice(prefix,words){
  const bits=words.map(w=>w.toString(2).padStart(5,'0')).join('')
  const bytes=bits.match(/.{1,8}/g).map(group=>parseInt(group.padEnd(8,'0'),2))
  const data=Buffer.concat([Buffer.from(prefix),Buffer.from(bytes)])
  const sig=secp256k1.sign(data,key,{format:'recovered'})
  return bech32.encode(prefix,[...words,...bech32.toWords(Uint8Array.of(...sig.slice(1),sig[0]))],false)
}
export const digest=s=>createHash('sha256').update(s).digest()
export function fixture(description,at,preimage=Buffer.alloc(32,1),prefix='lnbc210n',extra=[]){
  const field=(type,value)=>[type,1,20,...bech32.toWords(digest(value))]
  const time=Array.from({length:7},(_,i)=>Math.floor(at/32**(6-i))%32)
  return signedInvoice(prefix,[...time,...field(1,preimage),...field(23,description),...extra])
}
