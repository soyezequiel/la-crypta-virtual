import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {characters} from '../src/multiplayer/characters.js'
import {visitor} from '../src/multiplayer/avatars/visitor.js'
import {armView} from '../src/multiplayer/arm-view.js'
import {bindHands} from '../src/multiplayer/avatars/capabilities/hands.js'

globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({close(){}})
const point=node=>node.getWorldPosition(new Vector3())
for(const def of [...characters.values(),visitor]){
  const bytes=await readFile(new URL(def.asset))
  const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  const skeleton=scene.getObjectByName(def.model).skeleton
  const apply=bindHands(scene,skeleton)
  const rest=skeleton.bones.map(b=>b.quaternion.clone())
  const reset=()=>skeleton.bones.forEach((b,i)=>b.quaternion.copy(rest[i]))
  const origin=new Vector3(0,0,0)
  const right=skeleton.getBoneByName('HandR')
  apply({kind:'wave',start:0},690,origin,0)
  assert(point(right).y>1.25,def.model+' did not raise its hand')
  for(const left of [false,true]){
    const palm=skeleton.getBoneByName(left?'HandL':'HandR')
    const sign=left?1:-1
    for(const t of [0,200,490,740,1010,1330,1530]){
      reset()
      apply({kind:'five',start:0,x:-sign*.066,y:.45,z:1.31,nx:0,ny:-1,left},t,origin,0)
      for(const b of skeleton.bones)assert(Math.abs(b.quaternion.length()-1)<1e-5)
      if(t===740){
        const error=point(palm).distanceTo(new Vector3(sign*.066,1.31,.364))
        assert(error<.035,def.model+' missed by '+error)
      }
    }
    assert(point(palm).y<1.05)
  }
  reset()
  const tracked={kind:'xr',pitch:.17,roll:-.2,left:[.32,1.41,.32,0,1,0],right:[-.29,1.26,.35,0,0,1]}
  apply(tracked,0,origin,0,true)
  for(const [side,name] of [['left','HandL'],['right','HandR']]){
    const error=point(skeleton.getBoneByName(name)).distanceTo(new Vector3().fromArray(tracked[side]))
    assert(error<.04,def.model+' '+side+' XR missed by '+error)
  }
  const mesh=scene.getObjectByName(def.model)
  const full=mesh.geometry
  const only=armView(mesh,skeleton)
  for(const left of [false,true]){
    only(left)
    const {index,attributes,drawRange}=mesh.geometry
    assert(drawRange.count>=30 && drawRange.count%3===0)
    const palm=skeleton.bones.indexOf(skeleton.getBoneByName(left?'HandL':'HandR'))
    let hasPalm=false
    for(let k=drawRange.start;k<drawRange.start+drawRange.count;k++){
      const vertex=index.getX(k)
      assert(vertex<attributes.position.count)
      if(attributes.skinIndex.getX(vertex)===palm)hasPalm=true
    }
    assert(hasPalm,def.model+' missing palm')
  }
  assert(mesh.geometry.attributes.position.count<full.attributes.position.count)
  only(true,true)
  assert.equal(mesh.geometry.drawRange.count,mesh.geometry.index.count)
  console.log(def.model,'OK')
}
