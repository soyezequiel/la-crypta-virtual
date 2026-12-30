import {bech32} from '@scure/base'
import {secp256k1} from '@noble/curves/secp256k1.js'
import {sha256} from '@noble/hashes/sha2.js'
import {bytesToHex,concatBytes,utf8ToBytes} from '@noble/hashes/utils.js'
import {check,msats} from './amounts.js'
import {contacts} from '../contacts.js'

const hash=s=>bytesToHex(sha256(utf8ToBytes(s)))
const number=words=>words.reduce((v,k)=>v*32+k,0)
function signedBytes(prefix,words){
  // BOLT11 pads the last group with zero bits on the right.
  const data=new Uint8Array(Math.ceil(words.length*5/8))
  let bits=0,n=0,i=0
  for(const word of words){
    bits=(bits<<5)|word
    n+=5
    if(n>=8)data[i++]=bits>>>(n-=8)
  }
  if(n)data[i]=bits<<(8-n)
  return concatBytes(utf8ToBytes(prefix),data)
}

export function invoiceFields(pr){
  check(typeof pr==='string'&&pr.length<6000)
  const {prefix,words}=bech32.decode(pr,6000)
  const parts=/^lnbc([1-9][0-9]{0,17})([munp]?)$/.exec(prefix)
  check(parts&&words.length>=111)
  const pico=BigInt(parts[1])*({'':1000000000000n,m:1000000000n,u:1000000n,n:1000n,p:1n})[parts[2]]
  check(pico%10n===0n)
  const amount=msats(Number(pico/10n))
  const created=number(words.slice(0,7)),end=words.length-104
  const fields={}
  for(let i=7;i<end;){
    check(i+3<=end)
    const type=words[i],len=number(words.slice(i+1,i+3))
    i+=3
    check(i+len<=end)
    if([1,23,13,6,19].includes(type)){
      check(!(type in fields))
      const data=words.slice(i,i+len)
      fields[type]=type===6?number(data):bytesToHex(bech32.fromWords(data))
    }
    i+=len
  }
  const expires=created+(fields[6]??3600)
  check(Number.isSafeInteger(expires)&&fields[1]?.length===64&&
    (fields[23]===undefined?fields[13]!==undefined:fields[23].length===64&&fields[13]===undefined))
  const signature=bech32.fromWords(words.slice(end))
  const data=signedBytes(prefix,words.slice(0,end))
  const recovered=secp256k1.recoverPublicKey(Uint8Array.of(signature[64],...signature.slice(0,64)),data)
  if(fields[19]!==undefined)check(fields[19]===bytesToHex(recovered)&&secp256k1.verify(signature.slice(0,64),data,recovered))
  return {amount,payment:fields[1],description:fields[23],created,expires}
}

export function commitment(bill,request,person,policy){
  if(bill.description===hash(request))return 'request'
  if(policy==='legacy'&&person.key===contacts[1].key&&person.address===contacts[1].address&&
     bill.description===hash('[["text/plain","sats for jollygecko9"]]'))return 'alias'
}
