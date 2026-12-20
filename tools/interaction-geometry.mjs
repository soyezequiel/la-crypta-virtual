import assert from 'node:assert/strict'
import * as T from 'three'
import {firstHit} from '../src/interaction-geometry.js'

// Like the house, use interleaved normalized positions, nonuniform scale
// and extra indices outside the normal draw range.
const geometry=new T.BoxGeometry(1,1,1,8,8,8).translate(.5,.5,.5)
const positions=geometry.attributes.position
const packed=new T.InterleavedBuffer(new Uint16Array(positions.count*4),4)
const attr=new T.InterleavedBufferAttribute(packed,3,1,true)
for(let i=0;i<positions.count;i++)attr.setXYZ(i,positions.getX(i),positions.getY(i),positions.getZ(i))
geometry.setAttribute('position',attr)
const indices=geometry.index.array
geometry.setIndex([...indices,...indices])
geometry.setDrawRange(indices.length,indices.length)
const m=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}))
m.position.set(-1,-.4,-.5)
m.scale.set(2,.8,1.2)
const door=new T.Mesh(new T.BoxGeometry(.2,1,1).toNonIndexed(),new T.MeshBasicMaterial({transparent:true}))
const scene=[{m,bounds:new T.Box3().setFromObject(m)},{m:door,leaf:true}]
const ray=new T.Raycaster()
let hits=0
for(let i=0;i<300;i++){
 door.position.x=Math.sin(i*.1)
 door.rotation.z=i*.02
 door.updateMatrixWorld()
 m.userData.stored=i%7===0
 ray.ray.origin.set(Math.sin(i)*1.6,Math.cos(i)*.6,.3)
 ray.ray.direction.set(Math.cos(i*.1),Math.sin(i),-.15).normalize()
 ray.far=i%2?1.95:.14
 const far=ray.far
 for(const opaque of [false,true]){
   const selected=scene.filter(({m})=>!m.userData.stored&&!(opaque&&m.material.transparent))
   const reference=ray.intersectObjects(selected.map(o=>o.m),false)[0]
   const result=firstHit(ray,scene,opaque)
   assert.equal(Boolean(result),Boolean(reference))
   if(result&&!opaque){
     hits++
     assert.equal(result.object,reference.object)
     assert.equal(result.faceIndex,reference.faceIndex)
     assert.equal(result.distance,reference.distance)
   }
   assert.equal(ray.far,far)
   assert.deepEqual(geometry.drawRange,{start:indices.length,count:indices.length})
   assert.deepEqual(door.geometry.drawRange,{start:0,count:Infinity})
 }
}
assert(hits>20)
console.log('Interaction rays match Three.js, including moving doors and short reach')
