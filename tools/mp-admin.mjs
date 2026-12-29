import assert from 'node:assert/strict'
import {generateSecretKey,finalizeEvent,getPublicKey} from 'nostr-tools/pure'
import {authority} from '../src/multiplayer/admin.js'
import {kinds,template} from '../src/multiplayer/identity.js'
import {npubEncode,nprofileEncode} from 'nostr-tools/nip19'
import {accountKey,characters} from '../src/multiplayer/characters.js'
const topic='admin-test'
const [owner,cat,user]=Array.from({length:3},()=>generateSecretKey())
const key=getPublicKey(cat),visitor=getPublicKey(user)
const lab={topic,owner:getPublicKey(owner),objects:new Map(),reconcile(s){Object.assign(this,s)}}
let order=0
const sign=(secret,op,extra={})=>finalizeEvent(template(topic,kinds.admin,
  {order:++order,op,generation:'initial',...extra}),secret)
const add=sign(owner,'role',{target:key,value:'Gato'})
const role=add.id
const unmount=sign(cat,'party',{role,value:false})
const reset=sign(cat,'reset',{role})
const revoke=sign(owner,'role',{target:key,value:''})
const auth=authority(lab)
assert(!auth.receive(sign(user,'role',{target:key,value:'Gato'})))
assert(!auth.receive(sign(user,'reset')))
assert(auth.receive(add))
assert.equal(auth.animal(key),'Gato')
assert(lab.party)
assert(auth.receive(unmount))
assert(!lab.party)
assert(auth.receive(reset))
assert.equal(lab.generation,reset.id)
assert(lab.party)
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
const npub=npubEncode(visitor)
for (const input of [visitor,visitor.toUpperCase(),npub,' nostr:'+npub+' ',nprofileEncode({pubkey:visitor,relays:[]})])
  assert.equal(accountKey(input),visitor)
for (const input of ['',npub.slice(0,-1),'nsec1test','Naranja','xyz','0'.repeat(63)])
  assert.equal(accountKey(input),undefined)
const set=sign(owner,'avatar',{target:visitor,value:'tigre'})
const remove=sign(owner,'avatar',{target:visitor,value:''})
const models=authority(lab)
assert.equal(models.modelFor(lab.owner),'tigre')
assert.equal(models.modelFor(visitor),'')
assert(models.receive(add))
assert(!models.receive(sign(cat,'avatar',{role,target:visitor,value:'tigre'})))
assert(!models.receive(sign(user,'avatar',{target:visitor,value:'tigre'})))
for (const value of ['no-existe','https://example.com/avatar.glb','constructor',{},null,true]) {
  assert(!models.receive(sign(owner,'avatar',{target:visitor,value})))
}
assert(!models.receive(sign(owner,'avatar',{target:npub,value:'tigre'})))
assert(!models.receive({...set,sig:'0'.repeat(128)}))
assert(models.receive(set))
assert(!models.animal(visitor))
assert.equal(models.modelFor(visitor),'tigre')
assert(models.receive(reset))
assert.equal(models.modelFor(visitor),'tigre')
assert(models.receive(remove))
assert.equal(models.modelFor(visitor),'')
assert(models.receive(sign(owner,'avatar',{target:lab.owner,value:''})))
assert.equal(models.modelFor(lab.owner),'')
assert(models.animal(lab.owner))
const replay=authority(lab)
for(const event of [remove,set,remove]) assert(replay.receive(event))
assert.equal(replay.modelFor(visitor),'')
console.log('Modelos 3D · claves, catálogo, permisos, firma, restauración y reordenamiento OK')

const tidy=authority(lab)
assert(!tidy.canRestore(visitor))
assert(!tidy.receive(sign(user,'objects')))
assert(tidy.receive(add))
assert(tidy.receive(sign(cat,'objects',{role})))
for (const model of characters.keys()) {
  const grant=sign(owner,'avatar',{target:visitor,value:model})
  assert(tidy.receive(grant))
  assert(tidy.canRestore(visitor))
  const avatar=grant.id
  const restore=sign(user,'objects',{avatar})
  assert(tidy.receive(restore))
  assert.equal(lab.objectGeneration,restore.id)
  assert.equal(lab.generation,'initial')
  for (const op of ['reset','party','ban']) {
    assert(!tidy.receive(sign(user,op,{avatar,target:key,value:op==='party'?false:900})))
  }
  assert(tidy.receive(sign(owner,'avatar',{target:visitor,value:''})))
  assert(!tidy.canRestore(visitor))
  assert(!tidy.receive(sign(user,'objects',{avatar})))
  const late=authority(lab)
  assert(!late.receive(restore))
  assert(late.receive(grant))
  assert.equal(lab.objectGeneration,restore.id)
}
console.log('Restablecer objetos · todos los animales, sin moderación, revocación y llegada tardía OK')

lab.game={plan:{items:new Map([['pool',{}],['bench',{}]])}}
const placement=authority(lab)
const move=sign(owner,'furniture',{value:[['pool',4,5,.4],['bench',2,9,0]]})
const restorePool=sign(owner,'furniture',{value:[['pool']]})
assert(placement.receive(add))
assert(!placement.receive(sign(cat,'furniture',{role,value:[['pool',3,5,0]]})))
for(const value of [null,[],[['unknown']], [['pool',0,0]], [['pool',-1,5,0]],
  [['pool',4,4,7]], [['pool',4,4,0,3.4]], [['pool',4,4,0,12,true]], [['pool',4,4,0,3.4,'hidden']], [['pool'],['pool']], [['pool',5,5,'x']]]){
  assert(!placement.receive(sign(owner,'furniture',{value})))
}
assert(placement.receive(restorePool))
assert(placement.receive(move))
assert.deepEqual([...lab.poses],[['bench',[2,9,0]]])
assert(placement.receive(sign(owner,'furniture',{value:[['bench',5,23,0,1.35,true]]})))
assert.deepEqual(lab.poses.get('bench'),[5,23,0,1.35,true])
assert(placement.receive(sign(owner,'reset')))
assert.equal(lab.poses.size,0)
console.log('Constructor · permisos, distribución, reordenamiento y reinicio OK')

const manager=accountKey('npub19tv378w29hx4ljy7wgydreg9nu96czrs6clu8wkzr3af8z86rr7sujx4xe')
assert(auth.canAssign(manager,visitor))
assert(!auth.canAssign(manager,lab.owner))
assert(!auth.canAssign(manager,manager))
assert(!auth.canBuild(manager))
// Substitute an ephemeral signer for the configured public account.
const delegated=authority(lab,key)
const grant=sign(cat,'avatar',{target:visitor,value:'gorila'})
const edit=sign(user,'furniture',{avatar:grant.id,value:[['bench',4,7,0]]})
assert(!delegated.receive(edit))
assert(delegated.receive(grant))
assert(delegated.canBuild(visitor))
assert(delegated.canConceal(visitor,grant.id,grant.created_at))
assert(!delegated.canConceal(key,grant.id,grant.created_at))
assert.deepEqual(lab.poses.get('bench'),[4,7,0])
assert(!delegated.receive(sign(user,'avatar',{target:key,value:'oso'})))
assert(!delegated.receive(sign(cat,'avatar',{target:lab.owner,value:'oso'})))
assert(!delegated.receive(sign(cat,'reset')))
assert(!delegated.receive(sign(cat,'role',{target:visitor,value:'Gorila'})))
assert(!delegated.receive(sign(user,'reset',{avatar:grant.id})))
assert(delegated.receive(sign(cat,'avatar',{target:visitor,value:''})))
assert(!delegated.canBuild(visitor))
assert(!delegated.canConceal(visitor,grant.id,Math.floor(Date.now()/1000)+1))
assert(delegated.receive(sign(owner,'avatar',{target:visitor,value:'oso'})))
assert(!delegated.receive(sign(user,'furniture',{avatar:grant.id,value:[['bench']]})))
assert.deepEqual(lab.poses.get('bench'),[4,7,0])
console.log('Gorila por cuenta, constructor por asignación y revocación OK')
