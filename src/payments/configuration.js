import {decode} from 'nostr-tools/nip19'
import {contacts} from '../contacts.js'

export const [naranja,crypta]=contacts
export const gorila=decode('npub19tv378w29hx4ljy7wgydreg9nu96czrs6clu8wkzr3af8z86rr7sujx4xe').data
export const direct={mode:'direct',providerId:'lnurl'}
export function shares(type,destination=crypta.address){
  const bps={virtual:5000,physical:3500}[type]
  if(!bps)throw Error('Política pendiente de definición.')
  return [{address:naranja.address,bps},{address:destination,bps:10000-bps}]
}
