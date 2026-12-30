export function check(ok,message='Factura Lightning inválida'){
  if(!ok)throw Error(message)
}
export function msats(value,min=1,max=Number.MAX_SAFE_INTEGER){
  check([value,min,max].every(Number.isSafeInteger)&&min>=0&&value>=min&&value<=max,'Importe fuera de rango.')
  return value
}
export const fromSats=sats=>msats(msats(sats)*1000)
export const toSats=value=>msats(value)/1000
export const now=()=>Math.floor(Date.now()/1000)
export const isKey=value=>typeof value==='string'&&/^[0-9a-f]{64}$/.test(value)

// randomUUID is unavailable on some local HTTP origins used by the phone.
export function randomId(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
}
