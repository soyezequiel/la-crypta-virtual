import assert from 'node:assert/strict'
import {generateSecretKey,finalizeEvent,getPublicKey} from 'nostr-tools/pure'
import {authority} from '../src/multiplayer/admin.js'
import {kinds,template} from '../src/multiplayer/identity.js'
const topic='admin-test'
const [owner,cat,user]=Array.from({length:3},()=>generateSecretKey())
const key=getPublicKey(cat),visitor=getPublicKey(user)
const lab={topic,owner:getPublicKey(owner),objects:new Map(),reconcile(s){Object.assign(this,s)}}
let order=0
const sign=(secret,op,extra={})=>finalizeEvent(template(topic,kinds.admin,
  {order:++order,op,generation:'initial',...extra}),secret)
const add=sign(owner,'role',{target:key,value:'Gato'})
const role=add.id
const mount=sign(cat,'party',{role,value:true})
const reset=sign(cat,'reset',{role})
const revoke=sign(owner,'role',{target:key,value:''})
const auth=authority(lab)
assert(!auth.receive(sign(user,'role',{target:key,value:'Gato'})))
assert(!auth.receive(sign(user,'reset')))
assert(auth.receive(add))
assert.equal(auth.animal(key),'Gato')
assert(auth.receive(mount))
assert(lab.party)
assert(auth.receive(reset))
assert.equal(lab.generation,reset.id)
assert(!lab.party)
assert(auth.receive(revoke))
assert(!auth.animal(key))
assert(!auth.receive(sign(cat,'reset',{generation:reset.id,role})))
assert(!auth.receive({...reset,id:'bad'}))
for(const value of [900,3600,86400,-1]){
  const ban=sign(cat,'ban',{target:visitor,role,value})
  for(const events of [[add,ban],[ban,add]]){
    const x=authority(lab)
    for(const e of events)x.receive(e)
    assert(x.blocked(visitor,ban.created_at))
    assert(x.blocked(visitor,ban.created_at+(value<0?31536000:value-1)))
    if(value>0)assert(!x.blocked(visitor,ban.created_at+value))
    assert(!x.blocked(key))
  }
}
console.log('Asignación, revocación, suplantación, montaje, restauración y cuatro expulsiones OK')
