import assert from 'node:assert/strict'
import {BufferAttribute,BufferGeometry,Mesh,PerspectiveCamera,InstancedMesh,Matrix4,InstancedBufferAttribute} from 'three'
import {spatialIndex,filterIndices} from '../src/visible-indices.js'
import {fixtureRuns,occlusion,panels,runs,streetTree} from '../src/visibility.js'
import {buildIndices} from '../src/warm-materials.js'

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

// Reusing a visible result can cost an extra draw, but a previous hit
// must never hide an edge revealed by a small shift of the head.
{
 const view=new PerspectiveCamera(80,1,.03,100)
 const panel={...wall,mesh:{visible:true}}
 const v=occlusion([panel]),target={}
 const test=x=>{
   view.position.x=x
   v.prepare(view,2,null,true)
   return !!v.hidden(target,[2.79,-.01,-3.01],[2.8,.01,-3])
 }
 assert.equal(test(0),true)
 assert.equal(test(.15),false)
 assert.equal(test(.05),false)
 for(let i=0;i<16;i++)test(.05+i*.001)
 assert.equal(test(.05),true)
 assert.equal(test(.15),false)
 assert.equal(test(-.22),true)
 panel.mesh.visible=false
 assert.equal(test(-.21),false)
}

// Two different walls can cover an entire view together. A gap, a missing
// wall or a wall behind the object must leave it in the draw list.
for(const sign of [-1,1]){
 const view=new PerspectiveCamera(80,1,.03,100)
 const left={mesh:{visible:true},k:1,u:2,v:0,plane:2*sign,x:-.6,X:.6,y:-1,Y:.16}
 const right={...left,mesh:{visible:true},plane:2.5*sign,y:-.16,Y:1}
 const lo=[-.9,sign*4-.05,-.35],hi=[.9,sign*4+.05,.35]
 const check=(a,b,stereo=true)=>{
   const v=occlusion([a,b]),item={m:{}}
   v.prepare(view,2,null,stereo)
   return !!v.hidden(item,lo,hi)
 }
 assert.equal(check(left,right),true)
 assert.equal(check(left,right,false),false)
 assert.equal(check({...left,Y:-.001},{...right,y:.001}),false)
 assert.equal(check({...left,Y:.01},{...right,y:-.01}),false)
 assert.equal(check(left,{...right,plane:sign*4.2}),false)
 assert.equal(check(left,{...right,mesh:{visible:false}}),false)
 assert.equal(check(left,{...right,nx:1,ny:1}),false)
 const v=occlusion([left,right]),item={m:{}}
 v.prepare(view,2,null,true)
 assert.ok(!v.hidden({count:3},lo,hi))
 assert.ok(v.hidden(item,lo,hi))
 right.mesh.visible=false
 assert.ok(!v.hidden(item,lo,hi))
 right.mesh.visible=true
 // The center ray clears the near plane, but an eye can clip the wall.
 view.near=1.26
 view.updateProjectionMatrix()
 assert.equal(check(left,right),false)
}

// A translated street tree has one instance. Test against world coordinates
// and restore the unindexed geometry after a partial and an empty view.
{
 const g=new BufferGeometry(),points=new Float32Array(9000*9)
 for(let i=0;i<points.length;i+=3)points[i]=Math.floor(i/27000)*5
 g.setAttribute('position',new BufferAttribute(points,3))
 g.setAttribute('surface',new InstancedBufferAttribute(new Float32Array([9]),1))
 const m=new InstancedMesh(g,undefined,1)
 m.position.x=10
 m.setMatrixAt(0,new Matrix4().makeTranslation(5,0,0))
 m.userData.street=true
 const cluster={m,tree:streetTree(m)},v=occlusion([])
 v.prepare(camera,2,null,true)
 for(const [x,count] of [[16,9000],[14,0],[21,18000],[16,9000]]){
   v.trim(cluster,{intersectsBox:b=>b.min.x<x},false)
   assert.equal(g.drawRange.count,count)
   v.restore()
   assert.equal(g.index,null)
   assert.equal(g.drawRange.count,Infinity)
 }
}

// #099: the street sits behind the house when seen from the garden.
{
 const eye=new PerspectiveCamera(100,1,.03,120)
 eye.position.set(7,25,3)
 const rear={mesh:{visible:true},k:1,u:2,v:0,plane:10,x:1,y:5,X:5,Y:9}
 const v=occlusion([rear])
 const covered=x=>!!v.hidden({},[x,-5.01,3],[x+.002,-5,3.01])
 v.prepare(eye,2,null,true)
 assert.equal(covered(7),true)
 assert.equal(covered(10.97),false,'retain near-edge details visible to the right eye')
 assert.equal(covered(11.2),false)
 rear.mesh.visible=false
 eye.position.y+=.1
 v.prepare(eye,2,null,true)
 assert.equal(covered(7),false)
}

// #099: a side wall seen from the garden can be split at its diagonal.
// A point just behind the seam may still be visible from the other eye.
{
 const eye=new PerspectiveCamera(100,1,.03,120)
 eye.position.set(7,25,3)
 const side={mesh:{visible:true},k:0,u:1,v:2,plane:-6,x:23,y:1,X:27,Y:5,nx:.25,ny:.25}
 const v=occlusion([side])
 const covered=y=>!!v.hidden({},[-19,y,3],[-18.999,y+.001,3.001])
 v.prepare(eye,2,null,true)
 assert.equal(covered(23),true)
 assert.equal(covered(24.95),false)
 assert.equal(covered(26),false)
 v.prepare(eye,2,null,false)
 assert.equal(covered(23),false)
}

// A wall split between chunks must leave its missing half open. Exercise
// all four orientations, including rays outside the central slope bins.
const corners=new Uint16Array(40)
for(let i=0;i<4;i++){
  corners[i*10]=(i&1)*65535
  corners[i*10+1]=(i>>1)*65535
}
camera.near=.03
camera.updateProjectionMatrix()
for(let missing=0;missing<4;missing++){
  const triangles=[0,1,2,3].filter(i=>i!==missing),rectangles=[]
  panels({lo:[-5,-5,-1],size:[10,10,1]},corners,triangles,wall.mesh,rectangles)
  const partial=occlusion(rectangles)
  partial.prepare(camera)
  for(const i of [missing,3-missing]){
    const x=i&1?12:-12,y=i&2?12:-12
    assert.equal(partial.hidden({},[x-.01,y-.01,-3.01],[x+.01,y+.01,-3]),i!==missing)
  }
  assert.equal(partial.hidden({},lo,hi),false)
}

// For a wall at unit depth, the projected centre and both opposite
// corners must stay in the wall. Exercise steep rays, both signs and the
// boundaries between angular bins while the eye translates.
{
 for(const slope of [-12,-7,-3,-1,-1/3,0,1/3,1,3,7,12]){
   // Keep the wall large enough to pass the solid angle threshold.
   const panel={...wall,x:slope-1,X:slope+1,y:-18,Y:18}
   const test=occlusion([panel])
   for(const eye of [-.1,0,.1]){
     camera.position.x=eye
     test.prepare(camera)
     for(const d of [-1.1,-.95,0,.95,1.1]){
       const x=eye+3*(slope+d-eye)
       assert.equal(test.hidden({},[x-.01,-.01,-3],[x+.01,.01,-3]),Math.abs(d)<1)
     }
   }
 }
 camera.position.x=0
}

// The two clusters of leaves are hidden by different walls. The gap
// between them is open, so the coarse bounds alone cannot be rejected.
const foliage=new Uint16Array(60)
for(let i=0;i<6;i++){
  foliage[i*10]=(i<3?0:65000)+(i%3)*100
  foliage[i*10+1]=i%3===1?100:0
  foliage[i*10+3]=59
}
const start=12,length=4096*3
const indices=Uint16Array.from({length:start+length},(_,i)=>i%6)
const chunk={lo:[-3,14,-3],size:[6,1,1]}
const leaves=new Mesh(new BufferGeometry())
const range=runs(chunk,foliage,indices,start,length)
// A GPU wait can end before all jobs run. Shadows already have their
// coarse ranges, and the final drain must reproduce all camera detail.
const jobs=[]
const delayed=runs(chunk,foliage,indices,start,length,jobs)
assert.equal(delayed.detail,undefined)
assert.equal(delayed.length,range.length)
assert.equal(jobs.length,1)
await buildIndices(jobs,()=>true)
assert.equal(jobs.length,1)
await buildIndices(jobs)
assert.equal(jobs.length,0)
assert.deepEqual(delayed,range)
const other={visible:true}
const gardenWall={...wall,y:13,Y:15}
const view=occlusion([{...gardenWall,x:-1.3,X:-.7},{...gardenWall,mesh:other,x:.7,X:1.3}])
const all={intersectsBox:()=>true}
camera.position.y=14
const plant={m:leaves,fast:{ranges:range,start,count:length}}
for(const [slow,visible,shadow,culled] of [[false,true,false,false],[true,true,false,true],
  [true,false,false,false],[true,true,true,false],[true,true,false,true]]){
  other.visible=visible
  view.prepare(camera,slow)
  view.trim(plant,all,true,shadow)
  if(culled){
    assert(Array.isArray(leaves.material))
    assert.equal(leaves.geometry.groups.length,0)
  }else{
    assert(!Array.isArray(leaves.material))
    assert.deepEqual(leaves.geometry.drawRange,{start,count:length})
  }
  view.restore()
  assert.deepEqual(leaves.geometry.drawRange,{start:0,count:Infinity})
}
camera.position.y=0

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
// The compressed movement stream starts after the full-detail indices.
// Displaced grass, paths and flags can enter the frustum from a rest cell.
{
 const verts=new Uint16Array(9*10)
 for(let i=0;i<9;i++){
   verts[10*i]=Math.floor(i/3)*25000
   verts[10*i+3]=[29,153,2][Math.floor(i/3)]
 }
 const n=8193*3
 const ix=Uint16Array.from({length:start+n},(_,i)=>i<start?0:(i-start)%9)
 const garden={lo:[0,18,2],size:[6,1,1]}
 const packed=runs(garden,verts,ix,start,n,jobs)
 assert.equal(packed.spatial,undefined)
 await buildIndices(jobs)
 assert.deepEqual(packed,runs(garden,verts,ix,start,n))
 const geo=new BufferGeometry().setIndex(new BufferAttribute(ix,1))
 const full=geo.index
 const scene=occlusion([]),part={m:new Mesh(geo),fast:{start,count:n,ranges:packed}}
 for(const [vertex,inside] of [[0,b=>b.min.z<1.35],[3,b=>b.min.x>2&&b.min.z<1.992&&b.min.z>1.98],[6,b=>b.max.z>2.4]]){
   scene.prepare(camera,2)
   scene.trim(part,{intersectsBox:inside},true)
   assert.equal(geo.drawRange.count,n/3)
   assert.deepEqual(Array.from(geo.index.array.slice(0,3)),[vertex,vertex+1,vertex+2])
   scene.restore()
   assert.equal(geo.index,full)
 }
}
// Reject only pure grass beyond its fade. Resolution changes while standing
// still must bring it back, and mixed cells must always survive.
{
 const pos=new Uint16Array(90),n=8193*3
 for(let i=0;i<9;i++){
   pos[i*10]=Math.floor(i/3)*25000
   pos[i*10+3]=i===8?102:29
 }
 const ix=Uint16Array.from({length:n},(_,i)=>i%9)
 const ranges=runs({lo:[0,19,1.35],size:[6,1,1]},pos,ix,0,n)
 const geo=new BufferGeometry().setIndex(new BufferAttribute(ix,1))
 const scene=occlusion([]),part={m:new Mesh(geo),ranges}
 const head=new PerspectiveCamera(65,2,.03,120)
 head.position.set(0,19,1.6)
 geo.setDrawRange(0,n)
 for(const focal of [120,600,120,0]){
   scene.prepare(head,2,null,!!focal,focal)
   scene.trim(part,{intersectsBox:()=>true},false)
   assert.equal(geo.drawRange.count,focal===120?n*2/3:n)
   if(focal===120)assert.deepEqual(Array.from(geo.index.array.slice(0,6)),[0,1,2,6,7,8])
   scene.restore()
   assert.equal(geo.drawRange.count,n)
 }
}
// Even interleaved triangles must keep their order, with or without an
// original index. Include a prefix outside the active draw range.
for(const indexed of [false,true]){
 const n=8192*3,offset=3
 const dense=new BufferGeometry()
 const pos=new BufferAttribute(new Float32Array((n+offset)*3),3)
 for(let j=0;j<n;j++)pos.setXYZ(j+offset,2*(Math.floor(j/3)%4)-3,0,-4)
 dense.setAttribute('position',pos)
 dense.setAttribute('pigment',new BufferAttribute(new Float32Array(n+offset),1))
 if(indexed)dense.setIndex(Array.from({length:n+offset},(_,i)=>i<offset?i:n+offset-1-(i-offset)))
 dense.setDrawRange(offset,n)
 const original=dense.index,mesh=new Mesh(dense),material=mesh.material
 const ranges=fixtureRuns(mesh),part={m:mesh,ranges}
 const check=occlusion([])
 let version
 for(const side of [1,1,0,-1,2,1]){
   check.prepare(camera,2)
   check.trim(part,{intersectsBox:b=>side===0||side===1&&b.min.x>0||side===-1&&b.max.x<0},false)
   if(side===0)assert.equal(dense.index,original)
   else if(side===2)assert.equal(dense.drawRange.count,0)
   else{
     const expected=[]
     for(let i=offset;i<offset+n;i++){
       const k=indexed?original.array[i]:i
       if(pos.getX(k)*side>0)expected.push(k)
     }
     assert.equal(dense.drawRange.count,expected.length)
     assert.deepEqual(Array.from(dense.index.array.subarray(0,expected.length)),expected)
     if(side===1&&version!==undefined)assert.equal(dense.index.version,version)
     version=side===1?dense.index.version:undefined
   }
   check.restore()
   assert.equal(dense.index,original)
   assert.equal(mesh.material,material)
   assert.deepEqual(dense.drawRange,{start:offset,count:n})
 }
 check.trim(part,{intersectsBox:b=>b.min.x>0},false,true)
 assert.equal(dense.index,original)
 check.restore()
}
// A late change can leave earlier GPU indices untouched. Reproduce a
// skipped draw too: the next upload still has to include the pending edit.
{
 const n=3*10000,positions=new Float32Array(3*n)
 const slots=[0,1,2,3,4,5,6,7,8,9]
 for(let i=0;i<n;i++)positions[i*3]=slots[Math.floor(i/3000)]
 const plan=spatialIndex(positions,null,0,n)
 const geo=new BufferGeometry().setAttribute('position',new BufferAttribute(positions,3))
 const gpu=new Uint16Array(n)
 function update(visible,offset,upload=true){
   geo.setIndex(null)
   const test={intersectsBox:b=>visible.includes(Math.round(b.min.x))}
   const filtered=filterIndices(plan,geo,test,()=>false)
   assert.equal(filtered,visible.length<=5)
   if(!filtered||!visible.length)return
   const buffer=geo.index
   assert.deepEqual(buffer.updateRanges,offset===null?[]:[{start:offset,count:geo.drawRange.count-offset}])
   if(!upload)return
   for(const {start,count} of buffer.updateRanges)gpu.set(buffer.array.subarray(start,start+count),start)
   buffer.clearUpdateRanges()
   const expected=slots.filter(i=>visible.includes(i)).flatMap(i=>Array.from({length:3000},(_,j)=>i*3000+j))
   assert.deepEqual(Array.from(gpu.subarray(0,geo.drawRange.count)),expected)
 }
 update([1,2,4,7],0)
 update([1,2,4,9],9000)
 update([1,2,4],null)
 update([1,3,4],3000,false)
 update([1,3,4,6],3000)
 update(slots,null)
 update([1,3,4,6],0)
 update([],null)
 update([1,4],0)
}
// Inheriting a region's clip mask must leave per-cell occlusion intact.
{
 const cells=Array.from({length:4},(_,id)=>({id,first:id,count:3,box:{id}}))
 const regions=[0,2].map(i=>({box:{id:i},cells:cells.slice(i,i+2),count:6}))
 const plan={cells,regions,start:0,count:12,ids:[0,1,2,3],ends:[3,6,9,12],mask:new Uint8Array(4)}
 const geo=new BufferGeometry().setAttribute('position',new BufferAttribute(new Float32Array(36),3))
 let clip=0,blocked=-1
 const view={regionMask:box=>box.id===2?-1:clip,intersectsCell:box=>box.id===1}
 const hidden=item=>item.id===blocked
 const draw=()=>{
   geo.setIndex(null)
   assert(filterIndices(plan,geo,view,hidden,true))
   return Array.from(geo.index.array.slice(0,geo.drawRange.count))
 }
 assert.deepEqual(draw(),[0,1,2,3,4,5])
 blocked=1
 assert.deepEqual(draw(),[0,1,2])
 blocked=-1
 clip=1
 assert.deepEqual(draw(),[3,4,5])
 clip=0
 assert.deepEqual(draw(),[0,1,2,3,4,5])
}
// Alternate sparse, dense and empty selections over thousands of interleaved
// spans, including spans on opposite sides of a 32-bit word boundary.
for(const Type of [null,Uint16Array,Uint32Array]){
 const start=15,n=3*8193
 const pos=new Float32Array(3*(start+n)),ix=Type&&new Type(start+n)
 let random=573
 const pick=k=>((random=(Math.imul(1664525,random)+1013904223)>>>0)>>>8)%k
 for(let i=0;i<start+n;i+=3){
   const x=pick(47)
   for(let j=i;j<i+3;j++){
     pos[j*3]=x
     if(ix)ix[j]=i+2-(j-i)
   }
 }
 const plan=spatialIndex(pos,ix,start,n)
 const source=ix&&new BufferAttribute(ix,1)
 const geo=new BufferGeometry().setAttribute('position',new BufferAttribute(pos,3))
 const gpu=new Uint32Array(n),visible=new Uint8Array(47)
 for(let f=0;f<120;f++){
   if(f%14===0)visible.fill(1)
   else if(f%14===1)visible.fill(0)
   else for(let j=0;j<8;j++)visible[pick(47)]^=1
   geo.setIndex(source)
   const test={intersectsBox:b=>visible[Math.round(b.min.x)]}
   const filtered=filterIndices(plan,geo,test,()=>false)
   let count=0
   for(let i=start;i<start+n;i+=3)if(visible[pos[i*3]])count+=3
   assert.equal(filtered,count<=n*.55)
   if(!filtered)continue
   assert.equal(geo.drawRange.count,count)
   if(!count||f%5===3)continue
   const {index}=geo
   for(const {start,count} of index.updateRanges)gpu.set(index.array.subarray(start,start+count),start)
   index.clearUpdateRanges()
   let dst=0
   for(let i=start;i<start+n;i++)if(visible[pos[i*3]])assert.equal(gpu[dst++],ix?ix[i]:i)
   assert.equal(dst,count)
 }
}
console.log('Occlusion, movement, near clipping and geometry restoration OK')
