import {preview} from '../src/multiplayer/appearance-preview.js'
import {mirrorPlayer} from '../src/multiplayer/mirror-player.js'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {validateDefinition,validateMesh} from '../src/multiplayer/avatars/core/validator.js'
import {acquireModel} from '../src/multiplayer/avatars/core/resources.js'
import {voiceMeter} from '../src/multiplayer/voice-meter.js'
import {createCatalog} from '../src/multiplayer/avatars/core/registry.js'
import fixture from './avatar-fixture.js'
import {characters} from '../src/multiplayer/characters.js'
import {authority} from '../src/multiplayer/admin.js'
import {generateSecretKey,getPublicKey,finalizeEvent} from 'nostr-tools/pure'
import {kinds,template} from '../src/multiplayer/identity.js'

// The geometry, joints and embedded image bytes are real. Only bitmap decoding
// is stubbed in Node. avatar-bench exercises the browser decoder and shaders.
globalThis.self=globalThis
globalThis.createImageBitmap=async blob=>{
  assert(blob.size>0)
  return {closed:false,close(){assert(!this.closed);this.closed=true}}
}
let reads=0,fail=false
GLTFLoader.prototype.loadAsync=async function(url) {
  reads++
  if(fail) throw Error('offline')
  const bytes=await readFile(new URL(url))
  return this.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
}

// Distance-based gait and cloth at 17 ms steps. Round transforms to 1e-9.
const fingerprints={
  "tigre": [
    "3ee1e574de3bb6728f027e001e7fae242bfbfa73445c91fcb8692732ece80b14",
    "2020e5e63544ec70b63e457dbf1b3a5b7f822bb5f2a522edc77528d802af744c"
  ],
  "gorila": [
    "28178aa302c047b60174810ae31ee446dffe8dfb41358118204ebd3c031980e7",
    "1ed2fd7378525d6d694adbf2d7f26020d18044c39051ecb33f116bc9f8100c3a"
  ],
  "pantera": [
    "db7c98d9c50f9b7fb8812d7dca8930eb07382939a8d6e93db43488d5ced8db55",
    "ffc401da549d06d9ebe36a086f820a9ea830c5bb7db7c4331572e3bbdfebfb6f"
  ],
  "avestruz": [
    "b858c0e0b4758a2cd7de5135996e0225a9047d29396a1d217fb8e6ded7a287d1",
    "23d2f0c66cf814134bac16b220543ca317620f03596ad728bde6e6a465c8827b"
  ],
  "oso": [
    "431b598235059aada2c4108afcb4fba4203d5d7101c5de13964a7089a6aa0045",
    "4326f0ae62f8a2a8071f094fee2be7aaff1c7ab44f75be56e5e16dc43d1295a9"
  ]
}
const original={
  tigre:['Tigre',42,1.58,1.78],
  gorila:['Gorila',33,1.664,1.835],
  pantera:['Pantera',42,1.624,1.764],
  avestruz:['Avestruz',33,1.674,1.802],
  oso:['Oso',34,1.651,1.817]
}
assert.deepEqual([...characters.keys()].filter(id=>Object.hasOwn(original,id)),Object.keys(original))
assert(!characters.has('') && !characters.has('basic'))
const owner=generateSecretKey(),guest=generateSecretKey(),target=getPublicKey(guest)
const lab={topic:'history',owner:getPublicKey(owner),reconcile(){}}
// Fixed wire fixture signed with a discarded test key. Independent of template().
const archived={
  "kind": 8745,
  "created_at": 1700000000,
  "tags": [
    [
      "t",
      "history"
    ]
  ],
  "content": "{\"order\":1,\"op\":\"avatar\",\"target\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\",\"value\":\"avestruz\",\"generation\":\"initial\"}",
  "pubkey": "fa35d5697260d17a77d6a285dd1a397c9252cbdb9519b32eeb742307cb3022bd",
  "id": "d13f22dae2fd21195a26f291b7e79fa6c914038d45111090e8e19badf037e882",
  "sig": "fc6d4a705946eb44668504ff2b415f89e7211bc2ec086ada51ec622ad21b3c3eec2766f0ee164640565410a41a3756ce84b42d3216451d75b8b64cbaad0767b6"
}
const restored=authority({...lab,owner:archived.pubkey})
assert(restored.receive(archived))
assert.equal(restored.modelFor('a'.repeat(64)),'avestruz')
assert(!restored.animal('a'.repeat(64)))

const history=authority(lab)
assert.equal(history.modelFor(target),'')
const event=(key,value,order)=>finalizeEvent(template(lab.topic,kinds.admin,
  {order,op:'avatar',target,value,generation:'initial'}),key)
let order=0
for(const id of characters.keys()) {
  const set=event(owner,id,++order)
  assert(!history.receive(event(guest,id,++order)))
  assert(history.receive(JSON.parse(JSON.stringify(set))))
  assert.equal(history.modelFor(target),id)
  assert(!history.animal(target))
  const replay=authority(lab)
  const remove=event(owner,'',++order)
  for(const change of [remove,set,remove]) assert(replay.receive(change))
  assert.equal(replay.modelFor(target),'')
}

let amplitude=0,connected
const analyser={getFloatTimeDomainData(samples){samples.fill(amplitude)}}
const meter=voiceMeter({
  context:{createAnalyser:()=>analyser},
  connect(node){connected=node},
  disconnect(node){assert.equal(node,connected);connected=null}
})
assert.equal(connected,analyser)
assert.equal(meter(),0)
amplitude=.005
assert.equal(meter(),0)
amplitude=.08
assert(Math.abs(meter()-Math.sqrt((amplitude-.007)*8))<1e-6)
amplitude=1
assert.equal(meter(),1)
meter.dispose()
assert.equal(connected,null)

const camera=new PerspectiveCamera(55,1,.01,60)
camera.up.set(0,0,1)
camera.position.set(.7,4,1.47)
camera.lookAt(0,0,1)
camera.updateMatrixWorld()
const game={camera,state:{active:true},viewer:{}}
const root=new Group()
const audio={level:()=>.83,gain:{gain:{value:1}}}
const tint=mesh=>{
  mesh.onBeforeRender()
  return mesh.material.uniforms.shirt.value.toArray()
}
function disposals(resource) {
  let n=0
  resource.addEventListener('dispose',()=>n++)
  return ()=>n
}

async function check(id,entry) {
  const expected=Object.hasOwn(original,id) && original[id]
  validateDefinition(entry)
  const model=entry.model
  if(expected) {
    assert.equal(entry.name,expected[0])
    assert.equal(model,expected[0])
    assert.deepEqual(entry.dimensions,{eyes:expected[2],height:expected[3]})
    assert(entry.portrait.endsWith('/'+id+'.webp') && entry.asset.endsWith('/'+id+'.glb'))
  }
  const portrait=await readFile(new URL(entry.portrait))
  assert.equal(portrait.toString('ascii',8,12),'WEBP')
  const before=reads
  const [a,b]=await Promise.all([entry.load(),entry.load()])
  assert.equal(reads,before+1)
  const first=a.body.getObjectByName(model),second=b.body.getObjectByName(model)
  assert(first.isSkinnedMesh && second.isSkinnedMesh)
  validateMesh(entry,first)
  if(entry.clothing.dye) {
    // A logo may split the UVs, but never the cloth or its deformation.
    const {position,uv1,clothUV}=first.geometry.attributes
    const {dye,torso}=entry.clothing
    assert.equal(first.material.defines.SHIRT_CONTOUR,1)
    const seam=new Map()
    let chest=0
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      const weight=uv1.getX(i)
      assert(weight>=0 && weight<=1)
      if(y<dye.hem || y>dye.collar) assert(weight<.5,id+' dye outside garment')
      if(clothUV.getX(i)) assert(weight>=.5)
      if(y<dye.hem || y>dye.collar) continue
      const key=x+','+y+','+z
      if(seam.has(key)) assert.equal(weight,seam.get(key),id+' split dye seam')
      else seam.set(key,weight)
      if(Math.abs(x)<torso.rx && z>0 && z<torso.rz*1.5 &&
         y>dye.hem+.05 && y<torso.top-.02) {
        assert(weight>.516,id+' gap in chest mask')
        chest++
      }
    }
    assert(chest>50,id+' missing torso')
  }
  if(expected) assert.equal(first.skeleton.bones.length,expected[1])
  assert.equal(first.geometry,second.geometry)
  assert.equal(first.material,second.material)
  assert.notEqual(first.skeleton,second.skeleton)
  const jaw=second.skeleton.getBoneByName('Jaw')
  assert.notEqual(jaw,first.skeleton.getBoneByName('Jaw'))
  const rest=jaw.quaternion.clone()
  a.setClothing('#ff0000')
  b.setClothing('#00ff00')
  assert.deepEqual(tint(first),[1,0,0,1])
  const drape=first.material.uniforms.drape.value
  assert.deepEqual(tint(second),[0,1,0,1])
  const other=second.material.uniforms.drape.value
  assert.notEqual(other,drape)
  root.position.set(0,0,0)
  let seed=123
  const random=Math.random
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const pose=createHash('sha256'),fabric=createHash('sha256')
  fabric.update(first.geometry.attributes.clothUV.array)
  let blink=false
  const lid=first.skeleton.getBoneByName('LidL'),open=lid.quaternion.clone()
  for(let i=0;i<420;i++) {
    const down=i>=60 && i<95 ? .75 : 0
    root.rotation.x=-down*1.5
    root.position.x=.12*Math.sin(i/25)
    audio.gain.gain.value=i<44?1:0
    const changed=a.update(root,i>=115 && i<144?12:4,i<50,down,.35,1000+i*17,game,audio)
    if(i===20) assert(first.skeleton.getBoneByName('Jaw').quaternion.angleTo(rest)>.1)
    if(i===41) assert(drape.image.data.some(v=>v!==128))
    if(lid.quaternion.angleTo(open)>Math.min(.2,entry.capabilities.facial.lidAngle*.85)) blink=true
    pose.update(String(changed))
    if(!changed) continue
    for(const bone of first.skeleton.bones) {
      const values=[...bone.position,...bone.quaternion]
      assert(values.every(Number.isFinite))
      pose.update(values.map(v=>Math.round(v*1e9)).join(',')+'|')
    }
    fabric.update(drape.image.data)
  }
  Math.random=random
  assert(blink)
  for(let i=0;i<(entry.capabilities.trunkBones??0);i++){
    const name='Trunk'+i
    const moving=first.skeleton.getBoneByName(name),idle=second.skeleton.getBoneByName(name)
    assert.equal(moving.parent.name,i?'Trunk'+(i-1):'Head')
    assert(moving.quaternion.angleTo(idle.quaternion)>.001,name+' should move independently')
  }
  if(entry.capabilities.locomotion.pincers) {
    for(const side of ['L','R']) {
      const finger='Fingers'+side
      const moving=first.skeleton.getBoneByName(finger)
      const idle=second.skeleton.getBoneByName(finger)
      assert(moving.quaternion.angleTo(idle.quaternion)>.001, finger+' should move independently')
    }
  }
  if(entry.capabilities.wings) {
    for(const name of ['WingL','WingR','WingTipL','WingTipR']) {
      const wing=first.skeleton.getBoneByName(name),idle=second.skeleton.getBoneByName(name)
      assert(wing.quaternion.angleTo(idle.quaternion)>.001,name+' should move independently')
    }
  }
  if(id===fixture.id) {
    const rotationChanged=name=>!first.skeleton.getBoneByName(name).quaternion.equals(second.skeleton.getBoneByName(name).quaternion)
    assert(rotationChanged('Neck') && rotationChanged('Tail2'))
    assert(!rotationChanged('Tail3') && !rotationChanged('EarL'))
  }
  assert(other.image.data.every(v=>v===128) && jaw.quaternion.equals(rest))
  const samples=[pose.digest('hex'),fabric.digest('hex')]
  if(expected) assert.deepEqual(samples,fingerprints[id],id+' pose or cloth changed')
  const point=name=>second.skeleton.getBoneByName(name).getWorldPosition(new Vector3())
  root.position.set(0,0,0)
  b.update(root,4,false,0,0,9000,game)
  const ankle=point('FootL'),head=point('Head')
  let now=9000
  for (const amount of [.25,.5,1,.5,0]) {
    root.crouch=amount
    assert(b.update(root,12,false,0,0,now+=50,game))
    assert(point('FootL').distanceTo(ankle)<.002,id+' foot slid')
    const drop=head.z-point('Head').z
    assert(drop>=.37*amount-.005 && drop<=.56*amount+.005,id+' head height')
  }
  // Seated hands should move in from the elbows and forward over the lap.
  root.sitting=true
  game.viewer.u={night:{value:1}}
  b.update(root,3,false,0,0,now+100,game)
  if(expected)for(const side of ['L','R']){
    const hand=point('Hand'+side),elbow=point('Forearm'+side)
    assert(Math.abs(hand.x)<Math.abs(elbow.x) && hand.y>elbow.y,id+' seated '+side)
  }
  second.onBeforeRender()
  assert.equal(second.material.uniforms.night.value,1)
  first.onBeforeRender()
  assert.equal(first.material.uniforms.night.value,0)
  delete game.viewer.u
  delete root.sitting
  root.position.set(0,7,0)
  a.update(root,3,false,0,0,9000,game)
  assert(!a.body.visible)
  game.viewer.mirrors={intersects:()=>true}
  assert(a.update(root,3,false,0,0,9100,game))
  assert(a.body.visible)
  assert(!a.update(root,3,false,0,0,9110,game))
  a.update(root,33,true,0,0,9200,game)
  assert(!a.body.visible)
  delete game.viewer.mirrors
  const atlas=first.material.uniforms.atlas.value
  const shared=[first.geometry,first.material,atlas].map(disposals)
  first.skeleton.computeBoneTexture()
  const local=[first.skeleton.boneTexture,drape].map(disposals)
  a.dispose()
  a.dispose()
  assert(local.every(n=>n()===1) && shared.every(n=>!n()))
  assert(!atlas.image.closed)
  assert.deepEqual(tint(second),[0,1,0,1])
  b.dispose()
  assert(shared.every(n=>n()===1) && atlas.image.closed)
}

const tiger=characters.get('tigre')
fail=true
await assert.rejects(Promise.all([tiger.load(),tiger.load()]),/offline/)
assert.equal(reads,1)
fail=false
assert(!characters.has(fixture.id))
const extended=createCatalog([...characters.values(),fixture])
for(const [id,entry] of extended) await check(id,entry)
assert(!characters.has(fixture.id))
assert.throws(()=>createCatalog([fixture,fixture]),/Duplicate/)
const variant=overrides=>({...fixture,capabilities:{...fixture.capabilities,...overrides}})
for(const invalid of [
  {...fixture,id:''},{...fixture,id:'basic'},{...fixture,id:'../oso'},
  {...fixture,asset:'https://example.invalid/remote.glb'},variant({unknown:true}),
  {...fixture,portrait:''},{...fixture,asset:null},{...fixture,model:''},
  {...fixture,dimensions:{height:1,eyes:2}},{...fixture,clothing:{}},
  {...fixture,clothing:{...fixture.clothing,type:'hoodie'}},
  variant({tailBones:-1}),variant({tailBones:1.5}),variant({locomotion:{armSwing:NaN}}),
  variant({raisedTail:true,tailBones:0}),variant({tailLift:NaN}),variant({tailLift:.4,raisedTail:true}),
  variant({locomotion:{armSwing:.35,pincers:1}}),
  variant({locomotion:{armSwing:.35,armRest:-1}}),
  variant({trunkBones:0}),variant({trunkBones:2.5}),
  variant({wings:{amplitude:NaN}}),variant({wings:null}),
  variant({neck:{type:'partial',pitch:1.1,yaw:.1}}),variant({neck:{type:'fixed',pitch:.5}}),
  variant({facial:{...fixture.capabilities.facial,lids:'unknown'}})
]) assert.throws(()=>createCatalog([invalid]),/Avatar/)
const missing=new URL('./missing.glb',import.meta.url).href
await assert.rejects(check(fixture.id,{...fixture,portrait:missing}),/ENOENT/)
const loadVariant=d=>createCatalog([d]).get(d.id).load()
await assert.rejects(loadVariant({...fixture,asset:missing}),/ENOENT/)
await assert.rejects(loadVariant({...fixture,model:'Missing'}),/mesh Missing/)
await assert.rejects(loadVariant(variant({tailBones:10})),/Tail9/)
await assert.rejects(loadVariant(variant({trunkBones:4})),/Trunk0/)
await assert.rejects(loadVariant(variant({wings:{amplitude:.3}})),/WingL/)
await assert.rejects(loadVariant(variant({neck:{type:'segmented'}})),/Nape/)
// A bad capability must not poison the compatible template another caller awaits.
const [invalid,valid]=await Promise.allSettled([loadVariant(variant({tailBones:10})),tiger.load()])
assert.match(invalid.reason.message,/Tail9/)
assert.equal(valid.status,'fulfilled')
valid.value.dispose()
const [base,extra]=await Promise.all([tiger.load(),extended.get(fixture.id).load()])
assert.equal(base.body.getObjectByName('Tigre').geometry,extra.body.getObjectByName('Tigre').geometry)
base.dispose()
extra.dispose()
// Reacquire while the only current user exits in the same JS turn.
const first=await acquireModel(tiger)
const freed=disposals(first.mesh.geometry)
const pending=acquireModel(tiger)
first.release()
assert.equal(freed(),0)
const next=await pending
assert.equal(first.mesh.geometry,next.mesh.geometry)
next.release()
assert.equal(freed(),1)

// Aborting a fitting while the room waits must leave the room's resources live.
const count=reads,controller=new AbortController()
const fitting=preview(null,tiger,controller.signal,null)
const room=tiger.load()
controller.abort()
assert.equal(await fitting,undefined)
const live=await room
assert.equal(reads,count+1)
const atlas=live.body.getObjectByName(tiger.model).material.uniforms.atlas.value
assert(!atlas.image.closed)
live.dispose()
assert(atlas.image.closed)

// Delay the real GLB to reverse completion order in the mirror.
const scene=new Group(),walker={velocity:root.position.set(0,0,0),yaw:0,pitch:0}
const player=mirrorPlayer({...game,scene,walker,wake(){},viewer:{resetView(){}}},camera,scene)
const show=model=>player.update({appearance:{packet:{model}}},1000,{intersectsSphere:()=>true})
const start=Promise.withResolvers(),resume=Promise.withResolvers(),released=Promise.withResolvers()
const load=GLTFLoader.prototype.loadAsync
GLTFLoader.prototype.loadAsync=async function(url) {
  if(url!==tiger.asset) return load.call(this,url)
  start.resolve()
  await resume.promise
  const gltf=await load.call(this,url)
  gltf.scene.getObjectByName('Tigre').geometry.addEventListener('dispose',released.resolve)
  return gltf
}
show('tigre')
await start.promise
show('gorila')
const added=Promise.withResolvers()
player.group.addEventListener('childadded',added.resolve)
await added.promise
assert(player.group.getObjectByName('Gorila'))
resume.resolve()
await released.promise
assert(!player.group.getObjectByName('Tigre') && player.group.getObjectByName('Gorila'))
player.dispose()
assert.equal(scene.children.length,0)
console.log('OK · catálogo, historial, poses, tela, colores, visibilidad y liberación')
