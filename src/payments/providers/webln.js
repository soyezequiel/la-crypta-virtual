import {sha256} from '@noble/hashes/sha2.js'
import {bytesToHex,hexToBytes} from '@noble/hashes/utils.js'
import {check,isKey} from '../amounts.js'

export function validPreimage(value,payment){
  return typeof value==='string'&&isKey(value.toLowerCase())&&bytesToHex(sha256(hexToBytes(value)))===payment
}
export async function send(wallet,pr,active,beforeSend){
  check(wallet?.enable&&wallet?.sendPayment,'Activá Alby o una extensión WebLN y volvé a intentar.')
  await wallet.enable()
  check(active(),'Operación cancelada.')
  await beforeSend()
  check(active(),'Operación cancelada.')
  return wallet.sendPayment(pr)
}
