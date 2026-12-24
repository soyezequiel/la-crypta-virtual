import assert from 'node:assert/strict'
import {Box3,BoxGeometry,Mesh,OrthographicCamera,Scene,WebGLRenderTarget} from 'three'
import {shadowRegions} from '../src/shadow-regions.js'
import {occlusion} from '../src/visibility.js'

// Exercise invalidation independently of GPU precision and timing.
const scene=new Scene(),target=new WebGLRenderTarget(256,256)
const camera=new OrthographicCamera(-8,8,8,-8,.1,20)
camera.position.z=10
const draws=[]
let fail=false
const renderer={
  setRenderTarget(rt){assert.equal(rt,target)},
  render(){
    draws.push({partial:target.scissorTest,rect:target.scissor.toArray(),visible:scene.children.filter(m=>m.visible)})
    if(fail)throw Error('interrupted')
  }
}
const regions=shadowRegions(renderer,scene,[{target,camera}],occlusion([]))
const mesh=x=>{
  const m=new Mesh(new BoxGeometry())
  m.position.x=x
  scene.add(m)
  return m
}
const moving=mesh(0),far=mesh(-6),near=mesh(3)
const register=m=>regions.register({m,bounds:new Box3().setFromObject(m)})
register(moving)
register(far)
register(near)
// First refresh after movement: the registered box is already stale.
moving.position.x=3
regions.update()
assert.equal(draws[0].partial,false)
regions.update()
assert.equal(draws.length,1)
moving.position.x=4
regions.update()
assert.equal(draws[1].partial,true)
assert.deepEqual(draws[1].visible,[moving,near])
assert.deepEqual(draws[1].rect,[166,118,36,20])
scene.remove(moving)
regions.update()
assert.deepEqual(draws[2].rect,[182,118,20,20])
near.morphTargetInfluences=[0]
regions.update()
assert.equal(draws.at(-1).partial,false)
delete near.morphTargetInfluences
regions.update()
assert.equal(draws.at(-1).partial,false)
near.visible=false
fail=true
assert.throws(()=>regions.update(),/interrupted/)
assert.equal(far.visible,true)
assert.equal(near.visible,false)
assert.equal(target.scissorTest,false)
assert.deepEqual(target.scissor.toArray(),[0,0,256,256])
fail=false
regions.update()
assert.equal(draws.at(-1).partial,false)
regions.reset()
regions.update()
assert.equal(draws.at(-1).partial,false)
console.log('Shadow movement, removal, animation, failure recovery and reset OK')
