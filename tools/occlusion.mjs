import assert from 'node:assert/strict'
import {BufferAttribute,BufferGeometry,Mesh,PerspectiveCamera} from 'three'
import {fixtureRuns,occlusion} from '../src/visibility.js'

const camera=new PerspectiveCamera(65,2,.03,120)
const wall={mesh:{visible:true},k:2,u:0,v:1,plane:-1,x:-1,y:-1,X:1,Y:1}
const visibility=occlusion([wall])
const item={},lo=[-.2,-.2,-4],hi=[.2,.2,-3]
function hidden(){
 visibility.prepare(camera)
 return visibility.hidden(item,lo,hi)
}
assert.equal(hidden(),true)
camera.rotateY(.1)
assert.equal(hidden(),true)
wall.mesh.visible=false
assert.equal(hidden(),false)
wall.mesh.visible=true
assert.equal(hidden(),true)
camera.position.x=3
assert.equal(hidden(),false)
camera.position.x=0
assert.equal(hidden(),true)
camera.near=.95
camera.updateProjectionMatrix()
assert.equal(hidden(),false)

// Merged props can contain disjoint visible sections. Clipping must not
// change the full geometry seen by later shadow and interaction passes.
const g=new BufferGeometry(),count=4096*3
const p=new BufferAttribute(new Float32Array(count*3),3)
for(let i=0;i<count;i++)p.setXYZ(i,i<512*3?-2:i<3584*3?0:2,0,-3)
g.setAttribute('position',p)
g.setAttribute('paint',new BufferAttribute(new Float32Array(count*4),4))
const m=new Mesh(g),material=m.material
const prop={m,ranges:fixtureRuns(m)}
for(const n of [2,1,0,2]){
 visibility.trim(prop,{intersectsBox:box=>n>0&&box.max.x<0||n===2&&box.min.x>0},false)
 if(n===1){
   assert.equal(m.material,material)
   assert.equal(g.drawRange.count,512*3)
 }else assert.equal(g.groups.length,n)
 visibility.restore()
 assert.equal(m.material,material)
 assert.equal(g.groups.length,0)
 assert.deepEqual(g.drawRange,{start:0,count:Infinity})
}
console.log('Occlusion, movement, near clipping and geometry restoration OK')
