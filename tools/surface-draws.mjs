import assert from 'node:assert/strict'
import * as T from 'three'
import {surfaceOrder} from '../src/surface-order.js'
import {surfaceProfile} from '../src/surface-profile.js'
import {drawBatches} from '../src/draw-batches.js'

const table=Array.from({length:160},()=>({}))
function profile(y,ids,options={}){
  const vertices=new Uint16Array(ids.length*10)
  ids.forEach((id,k)=>vertices[10*k+3]=id)
  return surfaceProfile({lo:[1,y,1],size:[2,1,1],...options},vertices,table)
}
assert.equal(profile(10,[8,29]),'interior')
assert.equal(profile(12.5,[29]),undefined)
assert.equal(profile(13.16,[29],{size:[1,.01,2]}),undefined)
assert.equal(profile(15,[29],{lo:[12,15,1]}),undefined)
assert.equal(profile(16,[29],{leaf:true}),undefined)
assert.equal(profile(16,[29],{glass:true}),undefined)
assert.equal(profile(16,[26,29,36,59,71]),'foliage')
assert.equal(profile(16,[29,8]),'exterior')
assert.equal(profile(16,[29,71],{lo:[6,16,1]}),'exterior')
assert.equal(profile(18,[29,71],{lo:[6,18,1]}),'foliage')
table[29].tex='oak'
assert.equal(profile(16,[26,29]),'exterior')

// Use the same quantized layout as the house. All share an opaque material,
// including one movable part between two pairs in the depth sort.
const scene=new T.Scene()
const material=new T.ShaderMaterial({uniforms:{night:{value:0}},defines:{INTERIOR:1},side:T.DoubleSide})
function make(z,options={}){
  const g=new T.BufferGeometry()
  const src=new T.InterleavedBuffer(new Uint16Array(30),10)
  src.array[3]=src.array[13]=src.array[23]=8
  src.array[10]=src.array[21]=65535
  g.setAttribute('position',new T.InterleavedBufferAttribute(src,3,0,true))
  g.setAttribute('materialId',new T.InterleavedBufferAttribute(src,1,3))
  g.setIndex([0,1,2])
  g.computeBoundingSphere()
  const m=new T.Mesh(g,material)
  scene.add(m)
  m.position.set(1,1,z)
  m.scale.set(2,2,1)
  m.updateMatrix()
  m.matrixAutoUpdate=false
  const bounds=new T.Box3().setFromObject(m)
  return {m,bounds,center:bounds.getCenter(new T.Vector3()),batchable:true,...options}
}
const [a,b,mid,c,d]=[1,2,3,4,5].map(z=>make(z))
mid.m.userData.furniture='chair'
const ignore=[make(6,{fast:{}}),make(7,{leaf:true}),make(8,{batchable:false}),make(9,{ranges:[]})]
const parts=[a,b,mid,c,d,...ignore]
const batches=drawBatches(scene,parts)
assert.equal(scene.children.length,parts.length+1)
const proxy=scene.children.at(-1)
const {geometry:g,material:[merged]}=proxy
assert(!proxy.visible&&proxy.layers.isEnabled(2))
assert.equal(merged.uniforms.night,material.uniforms.night)
assert.equal(merged.defines.INTERIOR,1)
assert.equal(merged.side,material.side)
assert.equal(merged,material)
assert.deepEqual(Array.from(g.attributes.meshScale.array.slice(0,6)),[2,2,1,1,1,1])
assert.equal(g.attributes.meshOrigin.getZ(9),5)
for(let i=0;i<12;i++)assert.equal(g.attributes.materialId.getX(i),264)
assert.equal(a.m.geometry.attributes.materialId.getX(0),8)
assert.equal(g.attributes.position.normalized,true)
const identity=new T.Matrix4()
batches.select(identity)
assert(proxy.visible&&mid.m.visible&&ignore.every(({m})=>m.visible))
assert([a,b,c,d].every(({m})=>!m.visible))
assert.deepEqual(g.groups.map(r=>[r.start,r.count,r.surfaceDraw.id]),[[0,6,a.m.id],[6,6,c.m.id]])
const item=(m,z,group)=>({id:m.id,z,group,object:m,material:m===proxy?merged:material,materialVariant:0,groupOrder:0,renderOrder:0})
const first=item(proxy,6,g.groups[0]),last=item(proxy,6,g.groups[1]),middle=item(mid.m,3,null)
assert.deepEqual([last,middle,first].sort(surfaceOrder),[first,middle,last])
const version=g.index.version
batches.restore()
assert(!proxy.visible&&parts.every(({m})=>m.visible))
batches.select(identity)
assert.equal(g.index.version,version)
batches.restore()
mid.m.visible=false
b.m.visible=false
batches.select(new T.Matrix4().makeScale(1,1,-1))
assert.equal(g.groups.length,1)
assert.equal(g.groups[0].count,9)
assert.deepEqual(Array.from(g.index.array.slice(0,9)),[9,10,11,6,7,8,0,1,2])
assert(g.index.version>version)
batches.restore()
assert(!b.m.visible&&!mid.m.visible&&!proxy.visible)
c.m.visible=d.m.visible=false
batches.select(identity)
assert(!proxy.visible&&a.m.visible)
batches.restore()
assert.equal(a.m.material,material)
assert.deepEqual(Array.from(a.m.geometry.index.array),[0,1,2])
// Exercise camera turns, depth ties and draws skipped before WebGL has
// consumed the previous update. Neither the scene nor the original index
// streams are allowed to retain a partial selection.
const gpu=new Uint16Array(g.index.array.length)
for(let step=0;step<64;step++){
  const depth=step%3-1
  const projection=new T.Matrix4().makeScale(1,1,depth)
  const sources=[a,b,c,d]
  const wanted=sources.filter(({m},i)=>m.visible=!!(step&(1<<i)))
  if(depth<0)wanted.reverse()
  batches.select(projection)
  if(wanted.length<2){
    assert(!proxy.visible)
    assert(wanted.every(({m})=>m.visible))
  }else{
    assert(proxy.visible)
    assert.equal(g.groups.length,1)
    assert.equal(g.groups[0].surfaceDraw.id,wanted[0].m.id)
    if(step%5!==2){
      for(const {start,count} of g.index.updateRanges)gpu.set(g.index.array.subarray(start,start+count),start)
      g.index.clearUpdateRanges()
      const expected=wanted.flatMap(item=>{
        const start=sources.indexOf(item)*3
        return [start,start+1,start+2]
      })
      assert.deepEqual(Array.from(gpu.subarray(0,g.groups[0].count)),expected)
    }
  }
  batches.restore()
  for(const item of sources)assert.equal(item.m.visible,wanted.includes(item))
}
// Only candidates of this pass may enter a group, even if a mesh was
// visible on another camera. Re-enter a sector, then reverse the order.
for(const {m} of parts)m.visible=true
for(const subset of [[a,b],[],[b,c],[a,b,c,d],[a]]){
  batches.select(identity,subset)
  assert.equal(proxy.visible,subset.length>1)
  if(proxy.visible){
    assert.equal(g.groups.length,1)
    assert.equal(g.groups[0].count,3*subset.length)
    assert.equal(g.groups[0].surfaceDraw.id,subset[0].m.id)
  }
  batches.restore()
  assert(parts.every(({m})=>m.visible))
}
batches.select(new T.Matrix4().makeScale(1,1,-1),[a,b,c,d])
assert.equal(g.groups[0].surfaceDraw.id,d.m.id)
batches.restore()
a.m.visible=false
batches.restore()
assert(!a.m.visible)

// A switch of shader is removable only where the displaced surfaces
// cannot overlap. Keep near ties and movable parts between the two draws.
for(const [distance,moving,combined] of [[1,false,true],[.1,false,false],[1,true,false]]){
  const world=new T.Scene()
  const first=make(0),other=make(1),last=make(1+distance)
  other.m.material=new T.ShaderMaterial()
  other.m.material.userData.surfaceOrder=material.id
  if(moving)other.m.userData.furniture='desk'
  const group=[first,other,last]
  for(const {m} of group)world.add(m)
  const renderer=drawBatches(world,group)
  renderer.select(identity)
  assert.equal(world.children.at(-1).visible,combined)
  assert(other.m.visible)
  const call=record=>({object:record.m,material:record.m.material,id:record.m.id,
    groupOrder:0,renderOrder:0,materialVariant:0,z:record.center.z})
  const sorted=group.map(call).sort(surfaceOrder).map(k=>k.object)
  assert.deepEqual(sorted,combined?[first.m,last.m,other.m]:group.map(r=>r.m))
  renderer.restore()
  assert.deepEqual(group.map(call).sort(surfaceOrder).map(k=>k.object),group.map(r=>r.m))
}
console.log('Surface variants and order-preserving draw groups OK')
