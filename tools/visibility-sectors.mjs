import {worldEntity} from '../src/world-entity.js'
import assert from 'node:assert/strict'
import {Box3,Frustum,Matrix4,Mesh,PerspectiveCamera,Scene,Vector3} from 'three'
import {visibilitySectors} from '../src/visibility-sectors.js'
import {visibilityBudget} from '../src/visibility-budget.js'
import {occlusion,runs} from '../src/visibility.js'
import {portalVisibility} from '../src/portal-visibility.js'
import {sceneVisibility,VisibilityFrustum} from '../src/scene-visibility.js'
import {fireEffects} from '../src/fire-effects.js'

// Match the library's exact plane test, including edge-on boxes and
// points on clip planes, over both landscape and portrait projections.
{
  const reference=new Frustum(),fast=new VisibilityFrustum()
  const matrix=new Matrix4(),box=new Box3()
  const eye=new PerspectiveCamera(65,1,.03,120)
  for(let i=0;i<64;i++){
    eye.aspect=i%2?16/9:9/16
    eye.updateProjectionMatrix()
    eye.position.set(3*Math.cos(i),2*Math.sin(i),i/12)
    eye.rotation.set(i/17,i/13,i/7)
    eye.updateMatrixWorld()
    matrix.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
    reference.setFromProjectionMatrix(matrix)
    fast.setFromProjectionMatrix(matrix)
    for(let j=0;j<120;j++){
      box.min.set(8*Math.sin(j*5),9*Math.cos(j*3),j/6-10)
      box.max.copy(box.min).addScalar(j%4)
      assert.equal(fast.intersectsBox(box),reference.intersectsBox(box))
    }
    for(const plane of reference.planes){
      plane.coplanarPoint(box.min)
      box.max.copy(box.min)
      assert.equal(fast.intersectsBox(box),reference.intersectsBox(box))
    }
  }
}

const budget=visibilityBudget()
const slow=()=>budget(.08,true,false,5)
assert.deepEqual(Array.from({length:7},slow),[0,0,1,1,1,2,2])
assert.equal(budget(.08,true,false,50),1)
assert.equal(budget(.08,true,false,50),0)
for(const args of [[.08,true,true],[.08,false,false],[1/60,true,false]]){
  Array.from({length:7},slow)
  assert.equal(budget(...args,1),0)
}

const variable=visibilityBudget()
for(let i=0;i<10;i++)assert(variable(.045,true,false,5)<=1)
for(let i=0;i<6;i++)variable(.06,true,false,5)
for(const dt of [.045,.05,1/30,.045])assert.equal(variable(dt,true,false,5),2)
assert.equal(variable(.045,true,false,30),1)
assert.equal(variable(1/60,true,false,5),0)

// A narrow real opening must survive, even if both adjacent walls are
// large. Moving either wall behind the target must also open the view.
const camera=new PerspectiveCamera(65,2,.03,120)
const panel={mesh:{visible:true},k:2,u:0,v:1,plane:-1,y:-2,Y:2}
for(const [gap,plane,expected] of [[.001,-1,false],[-.1,-1,true],[-.1,-6,false]]){
  const v=occlusion([{...panel,x:-2,X:-gap},{...panel,x:gap,X:2,plane}])
  const sector={lo:[-1,-.05,-5],hi:[1,.05,-4]}
  v.prepare(camera,2)
  assert.equal(v.hidden(sector,sector.lo,sector.hi),false)
  assert.equal(v.blocked(sector),expected)
}
// A portal can appear sealed from the centre of a camera cell but
// open near one of its edges. A large near plane also bypasses the set.
{
  const wall={...panel,x:-.25,X:.25}
  const target={lo:[-.02,-.02,-8],hi:[.02,.02,-7.9]}
  const test=portalVisibility([wall],[target])
  const first=test.region(camera)
  assert(!first.blockers[0])
  const open=occlusion([wall])
  open.prepare(camera,2,first)
  assert(open.hidden(target,target.lo,target.hi))
  camera.position.x=.49
  assert.equal(test.region(camera),first)
  open.prepare(camera,2,first)
  assert(!open.hidden(target,target.lo,target.hi))
  camera.position.x=.51
  assert.notEqual(test.region(camera),first)
  camera.position.x=0
  assert.equal(test.region(camera),first)
  const solid={...panel,x:-1,X:1}
  const full=portalVisibility([solid],[target]).region(camera)
  assert.equal(full.blockers[0],solid.mesh)
  camera.near=1.9
  camera.updateProjectionMatrix()
  assert(!open.prepare(camera,2,full))
  camera.near=.03
  camera.updateProjectionMatrix()
}
// A blocker is valid for a whole cell only while it is submitted. A
// movable record may cross the opening within that very same camera cell.
{
  const wall={...panel,mesh:{visible:true},x:-1,X:1}
  const box={lo:[-.05,-.05,-5],hi:[.05,.05,-4]}
  const cache=portalVisibility([wall],[box])
  const v=occlusion([wall])
  const cell=cache.region(camera)
  const visible=()=>!v.hidden(box,box.lo,box.hi)
  assert.equal(v.prepare(camera,2,cell)[0],wall.mesh)
  assert(!visible())
  wall.mesh.visible=false
  camera.position.x=.1
  v.prepare(camera,2,cache.region(camera))
  assert(visible())
  wall.mesh.visible=true
  camera.position.x=.2
  v.prepare(camera,2,cache.region(camera))
  assert(!visible())
  box.occlusionRevision=-1
  assert(!v.hidden(box,[8,-.05,-5],[8.1,.05,-4],true))
  // Visit enough other cells to evict the first one. Re-entering the
  // original cell rebuilds the same conservative potential visibility set.
  for(let x=0;x<10;x++)for(let y=1;y<6;y++){
    camera.position.set(x,y,1)
    cache.region(camera)
  }
  camera.position.set(80,80,0)
  assert.equal(cache.region(camera),undefined)
  camera.position.set(0,0,0)
  const again=cache.region(camera)
  assert.notEqual(again,cell)
  assert.equal(again.blockers[0],wall.mesh)
}
// Outdoor XR cells must not reuse a different floor's indoor blockers.
{
  const wall={...panel,x:-1,X:1,y:35,Y:37}
  const cache=portalVisibility([wall],[])
  const eye=new PerspectiveCamera()
  eye.position.set(0,4,1.5)
  const indoor=cache.region(eye)
  eye.position.set(0,36,1)
  assert.equal(cache.region(eye),undefined)
  const garden=cache.region(eye,true)
  assert.notEqual(garden.key,indoor.key)
  assert.deepEqual(garden.stereoPanels,[wall])
  assert.equal(garden.blockers,undefined)
  assert.equal(cache.region(eye),undefined)
  eye.position.set(4,-9,1.5)
  assert.deepEqual(cache.region(eye,true).stereoPanels,[])
  eye.position.set(4,-30,1.5)
  assert.equal(cache.region(eye,true),undefined)
}
// Independently trace all corner rays through every precomputed blocker.
// Exercise both directions on each axis and all four triangle orientations.
function corners(lo,hi){
  return Array.from({length:8},(_,n)=>lo.map((x,i)=>n&(1<<i)?hi[i]:x))
}
const eyes=corners([-.5,-.5,-.25],[.5,.5,.25])
for(let k=0;k<3;k++)for(const sign of [-1,1]){
  const u=(k+1)%3,v=(k+2)%3,plane=sign*2
  const sectors=[]
  for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){
    const center=[]
    center[k]=sign*5
    center[u]=i*.46
    center[v]=j*.45
    sectors.push({lo:center.map(n=>n-.1),hi:center.map(n=>n+.1)})
  }
  for(const [nx,ny] of [[0,0],[1,1],[1,-1],[-1,1],[-1,-1]]){
    const w={mesh:{visible:true},k,u,v,plane,x:-1.45,X:1.25,y:-1.25,Y:1.35,nx:nx/2.7,ny:ny/2.6}
    const {blockers}=portalVisibility([w],sectors).region(camera)
    assert(blockers.some(Boolean)&&blockers.some(b=>!b))
    for(let i=0;i<sectors.length;i++){
      if(!blockers[i])continue
      assert.equal(blockers[i],w.mesh)
      const {lo,hi}=sectors[i]
      for(const p of corners(lo,hi))for(const e of eyes){
        const t=(plane-e[k])/(p[k]-e[k])
        const x=e[u]+t*(p[u]-e[u]),y=e[v]+t*(p[v]-e[v])
        assert(t>0&&t<1&&x>w.x&&x<w.X&&y>w.y&&y<w.Y)
        assert(w.nx*(x-(nx<0?w.X:w.x))+w.ny*(y-(ny<0?w.Y:w.y))<1)
      }
    }
  }
}
// The fine pass skips only fully hidden spans. A shadow pass must still
// see the original mesh even if it follows a slow frame at the same eye.
const vertices=new Uint16Array(20)
vertices[10]=65535
const indices=Uint16Array.from({length:4096*3},(_,i)=>Math.floor(i/(512*3))%2)
const ranges=runs({lo:[-2,0,-4],size:[4,1,1]},vertices,indices,0,indices.length)
const target={m:new Mesh(),ranges}
const all={intersectsBox:()=>true}
const test=occlusion([{...panel,x:.2,X:2}])
const original=target.m.material
for(const [level,shadow,count] of [[0,false,4096],[1,false,4096],[2,false,2048],[2,true,4096],[0,false,4096]]){
  test.prepare(camera,level)
  test.trim(target,all,false,shadow)
  const g=target.m.geometry
  const draws=g.groups.length?g.groups:[g.drawRange]
  assert.equal(draws.reduce((sum,r)=>sum+r.count/3,0),count)
  if(count===2048)assert.deepEqual(draws.map(r=>r.start/3),[0,1024,2048,3072])
  test.restore()
  assert.equal(target.m.material,original)
  assert.equal(g.groups.length,0)
  assert.equal(g.drawRange.count,Infinity)
}

function cluster(x){
  const m=new Mesh(),center=new Vector3(x,0,-4)
  const bounds=new Box3().setFromCenterAndSize(center,new Vector3(.1,.1,.1))
  const lo=bounds.min.toArray(),hi=bounds.max.toArray()
  return {m,center,bounds,lo,hi,min:lo,max:hi}
}
// A change of room must not erase the skyline behind the coffee machine.
// The stairwell can also expose a different floor, in either direction.
{
  const eye=new PerspectiveCamera(65,16/9,.03,120)
  eye.up.set(0,0,1)
  for(const [z,y,targetZ] of [[4.8,52,8],[1.9,17,7],[7.4,18,1.6],[4.8,90,8]]){
    const item=cluster(3)
    item.center.set(3,y,targetZ)
    item.bounds.setFromCenterAndSize(item.center,new Vector3(1,1,1))
    item.bounds.min.toArray(item.lo)
    item.bounds.max.toArray(item.hi)
    const scene=sceneVisibility(eye,[item],[],{revision:0})
    for(const depth of [12.4,12.94,12.96,13.1]){
      eye.position.set(3,depth,z)
      eye.lookAt(item.center)
      scene.update()
      scene.select('high',false,2)
      assert(item.m.visible,'missing visible geometry at '+[depth,z,y,targetZ])
      scene.visibility.restore()
    }
  }
}
// At the balcony the plume should stay visible even when no extra
// animation frames are requested. Moving or storing it still takes effect.
{
  const eye=new PerspectiveCamera(60,16/9,.03,120)
  const previous=globalThis.matchMedia
  globalThis.matchMedia=()=>({matches:false})
  try{
    const fire=fireEffects(new Scene(),eye,{value:1},()=>.5)
    const move=new Matrix4().makeRotationZ(-Math.PI/2).setPosition(-21.26,31.6,0)
    fire.move(move,-Math.PI/2,false)
    for(const y of [16,19,20,24]){
      eye.position.set(5.31,y,3)
      eye.lookAt(fire.target)
      eye.updateMatrixWorld()
      fire.update(y*100)
      assert(fire.fire.visible)
      assert.equal(fire.animating,y>=20)
    }
    fire.move(move,-Math.PI/2,true)
    fire.update(3000)
    assert(!fire.fire.visible)
    fire.move(move,-Math.PI/2,false)
    fire.update(3100,false)
    assert(!fire.fire.visible)
  }finally{
    if(previous===undefined)delete globalThis.matchMedia
    else globalThis.matchMedia=previous
  }
}
const items=[.1,.2,.3,.4,.5,.6].map(cluster)
items[3].m.userData.furniture='chair'
items[4].leaf=true
const wall={...panel,mesh:items[5].m,x:-2,X:2}
const {independent,sectors}=visibilitySectors(items,[wall])
assert.deepEqual(independent,items.slice(3))
assert.equal(sectors.length,1)
for(const c of items.slice(0,3))assert(sectors[0].box.containsBox(c.bounds))
const view=sceneVisibility(camera,items.slice(0,4),[],{revision:0})
const levels=[]
const prepare=view.visibility.prepare
view.visibility.prepare=(eye,level,cell)=>{
  levels.push(level)
  return prepare(eye,level,cell)
}
function select(){
  view.update()
  view.select('high',false,2)
  view.visibility.restore()
}
select()
assert.equal(levels.at(-1),1)
camera.position.set(3,8,4)
select()
assert.equal(levels.at(-1),2)
camera.position.set(0,0,0)
select()
assert(items[0].m.visible)
items[0].m.userData.stored=true
select()
assert(!items[0].m.visible)
camera.rotateY(Math.PI)
select()
assert(items.slice(0,4).every(c=>!c.m.visible))
camera.rotateY(Math.PI)
items[0].m.userData.stored=false
select()
assert(items.slice(0,4).every(c=>c.m.visible))
// During a builder edit a static eye may retain the same wall projection.
// Move a previously hidden piece into view, then return it to its origin.
const record=cluster(0)
record.m.userData.furniture='desk'
const desk=worldEntity(new Scene(),'desk','Desk',[record])
const cover=occlusion([{...panel,x:-.2,X:.2}])
function deskHidden(){
  cover.prepare(camera,2)
  return cover.hidden(record,record.min,record.max)
}
assert(deskHidden())
assert(deskHidden())
assert(deskHidden())
desk.set([2,0,0])
assert.equal(deskHidden(),false)
desk.set(desk.origin)
assert(deskHidden())
console.log('Visibility budget, sector membership, portal edges and camera turns OK')
