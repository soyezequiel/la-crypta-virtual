import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {MeshoptDecoder} from 'meshoptimizer'
import * as T from 'three'
import {Doors,pose} from '../src/doors.js'
import {refitDoors} from '../src/refit-doors.js'

registerHooks({
  resolve(id,ctx,next){
    if(id.startsWith('.')&&!/\.[a-z0-9]+(?:\?.*)?$/.test(id))id+='.js'
    return next(id,ctx)
  },
  load(url,ctx,next){
    if(url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')}
    if(/\.(webp|png|jpg)|\?url/.test(url))return {format:'module',shortCircuit:true,source:'export default ""'}
    if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(readFileSync(new URL(url),'utf8'))}
    return next(url,ctx)
  }
})
// Canvas is used only to draw the lettering on signs.
const ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:77}):()=>ctx})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
globalThis.Path2D=class{}
globalThis.matchMedia=()=>({matches:true})
const {fixture}=await import('../src/pieces.js')
const {workshop}=await import('../src/fittings.js')
const {entrance}=await import('../src/entrance.js')
const {hardware}=await import('../src/hardware.js')
const {houseActions}=await import('../src/house-actions.js')
const {streetActions}=await import('../src/street-actions.js')
const {streetHardware}=await import('../src/street-hardware.js')
const {cupboardDepth}=await import('../src/vestibule.js')
const {passage}=await import('../src/passage.js')
const read=file=>readFileSync(new URL('../'+file,import.meta.url))
const house=JSON.parse(read('public/house.json'))
const V=T.Vector3,up=new V(0,0,1)
const eye=new V(1.618,2.71,1.64)
const smooth=x=>T.MathUtils.smoothstep(x,0,1)
const near=(a,b,eps=.0001)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)
const rays=(objects,o,d,far)=>new T.Raycaster(o,d.normalize(),0,far).intersectObjects(objects)
const parts=d=>d.parts[0].meshes.map(c=>c.m)
function rig({details=false,sight=true}={}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  camera.position.copy(eye)
  const home={clusters:[],daylight:{},frames:[],wcs:[],taps:[],controls:[],bottles:[],night:{value:0}}
  const openings=home.openings=structuredClone(house.openings)
  if(details)passage(scene,home,{})
  const closet=openings.find(v=>v[3][0][0]==='cupboard')[3][0]
  closet[1]+=closet[3];closet[2]+=cupboardDepth;closet[3]*=-1;closet[5]=101
  const doors=new Doors(home.clusters,openings,sight?read('public/sight.bin'):null)
  const get=id=>doors.list.find(d=>d.parts[0].id===id)
  if(details){
    doors.handles(scene,home,fixture)
    const kit=workshop(scene,doors,home)
    entrance(kit);hardware(kit)
    kit.finish()
    scene.updateMatrixWorld(true)
  }
  return {scene,camera,home,doors,get}
}
function lever(d,side){
  const p=d.parts[0],a=Math.atan2(p.dy,p.dx)+(smooth(d.t)-p.rest)*p.turn*Math.PI/2
  const along=new V(Math.cos(a),Math.sin(a),0),out=new V(-along.y*side,along.x*side,0)
  const tilt=.47*(d.press||0)
  const len=Math.hypot(p.dx,p.dy)-p.leverInset-.5*p.leverLength*Math.cos(tilt)
  const point=new V(p.x,p.y,d.floor+p.leverHeight-.5*p.leverLength*Math.sin(tilt)).addScaledVector(along,len).addScaledVector(out,p.leverDepth)
  return {point,out}
}
function handAt(d,side){
  const {point,out}=lever(d,side)
  const hand={side:d.parts[0].id,source:{},position:point.clone(),controllerPosition:point.clone(),ray:new T.Ray(point.clone(),out.negate())}
  const p=d.parts[0],pivot=new V(p.x,p.y,0),initial=smooth(d.t)
  hand.to=f=>hand.controllerPosition.copy(point).sub(pivot).applyAxisAngle(up,(f-initial)*p.turn*Math.PI/2).add(pivot)
  return hand
}
for(const first of ['left','right'])for(const releaseFirst of [true,false]){
  test('073 · primero '+first+', soltar '+(releaseFirst?'la primera':'la segunda')+' y volver a cerrar',t=>{
    let now=0
    t.mock.method(performance,'now',()=>now)
    const {doors,camera,get}=rig()
    const a=get(first),b=a.twin,free=releaseFirst?a:b,held=free.twin
    const hands=new Map(),sign=d=>d.parts[0].id==='left'?-1:1
    function grab(d){
      const h=handAt(d,sign(d))
      hands.set(d,h)
      assert.ok(doors.grasp(camera,h))
      assert.equal(doors.dragFor(h).door,d)
    }
    function move(values){
      now+=16
      for(const [d,f] of values){
        const h=hands.get(d)
        h.to(f)
        doors.dragFor(h).move()
      }
      doors.step(.016,eye)
      for(const [d,f] of values)near(smooth(d.t),f)
    }
    grab(a);grab(b)
    for(let i=1;i<=8;i++)move([[a,.02*i],[b,.028*i]])
    for(const d of [a,b]){
      const grip=doors.dragFor(hands.get(d)),p=new V(),u=new V(),n=new V()
      grip.gripPose(p,u,n)
      assert.ok(p.distanceTo(hands.get(d).controllerPosition)<.025)
      assert.ok(grip.speed>0)
      near(u.dot(n),0)
    }
    doors.releaseGrip(true,hands.get(free))
    assert.equal(doors.dragFor(hands.get(free)),null)
    assert.equal(doors.dragFor(hands.get(held)).door,held)
    const start=free.t
    move([[held,.38]])
    assert.ok(free.coast>0&&free.t>start)
    grab(free)
    assert.equal(free.coast,0)
    for(const f of [.24,.11,.04,0])move([[free,f],[held,f]])
    for(const d of [held,free])doors.releaseGrip(true,hands.get(d))
    for(let i=0;i<25;i++)doors.step(.016,eye)
    for(const d of [a,b]){near(d.t,0);near(d.press,0);assert.equal(doors.dragging(d),false)}
    near(doors.light.value[1],0)
  })
}
test('073 · excluir conflictos de manos, hojas, reservas y colisiones',()=>{
  const {doors,camera,get}=rig()
  const a=get('left'),b=a.twin,h=handAt(a,-1),k=handAt(b,1)
  assert.ok(doors.grasp(camera,h))
  assert.equal(doors.grasp(camera,h),false)
  assert.equal(doors.grasp(camera,handAt(a,-1)),false)
  const other=get('streetL')
  camera.position.set(1.6,-6.36,1.64)
  assert.equal(doors.grasp(camera,handAt(other,-1)),false)
  camera.position.copy(eye)
  doors.reserve=d=>d!==b
  assert.equal(doors.grasp(camera,k),false)
  doors.reserve=()=>true
  assert.ok(doors.grasp(camera,k))
  doors.releaseGrip(true,{})
  for(const hand of [h,k]){hand.to(.9);doors.dragFor(hand).move()}
  doors.step(.02,new V(1.14,3.88,1.64))
  assert.ok(a.blocked&&!b.blocked&&a.t<b.t)
  doors.releaseGrip(true,h)
  assert.equal(a.coast,0)
  const stuck=a.t
  doors.releaseGrip(false,k)
  for(let i=0;i<40;i++)doors.step(.02,eye)
  near(a.t,stuck);near(smooth(b.t),.9)
})
test('073 · detener una mano antes de soltar y perder seguimiento de la otra',t=>{
  let now=0
  t.mock.method(performance,'now',()=>now)
  const {doors,camera,get}=rig()
  const a=get('left'),b=a.twin,h=handAt(a,-1),k=handAt(b,1)
  assert.ok(doors.grasp(camera,h)&&doors.grasp(camera,k))
  for(let i=1;i<=6;i++){
    now+=16
    for(const hand of [h,k]){hand.to(i*.04);doors.dragFor(hand).move()}
    doors.step(.016,eye)
  }
  assert.ok(doors.dragFor(k).speed>.16)
  doors.releaseGrip(false,k)
  now+=200
  doors.releaseGrip(true,h)
  for(let i=0;i<80;i++)doors.step(.016,eye)
  for(const d of [a,b]){near(smooth(d.t),.24);near(d.coast,0)}
})

const detail=rig({details:true,sight:false})
function setPose(d,t){
  d.press=0;d.open=t>.5;d.t=t;pose(d)
  for(const m of parts(d))m.updateMatrixWorld(true)
}
test('053 · una palanca real y agarrable por cara, incluso con la hoja a medio abrir',()=>{
  const {doors,camera}=detail
  for(const d of doors.list){
    const p=d.parts[0],knob=p.meshes.filter(m=>m.lever)
    assert.equal(knob.length,1,p.id)
    for(const f of [0,.5,1]){
      setPose(d,f)
      for(const s of [-1,1]){
        const {point,out}=lever(d,s)
        const cast=rays([knob[0].m],point.clone().addScaledVector(out,.04),out.clone().negate(),.08)
        assert.ok(cast.length&&cast[0].distance<.031,p.id+' cara '+s+' giro '+f)
        camera.position.copy(point).addScaledVector(out,.42).z=d.floor+1.64
        const hand=handAt(d,s)
        assert.ok(doors.grasp(camera,hand),p.id)
        const grip=doors.dragFor(hand),contact=new V(),normal=new V()
        assert.equal(grip.door.parts[0].id,p.id)
        grip.gripPose(contact,new V(),normal)
        near(contact.distanceTo(point),0)
        near(out.dot(normal),1)
        doors.releaseGrip(false,hand)
      }
    }
    setPose(d,p.rest)
  }
})

test('068 · encuentro de los cantos al cerrar y durante la apertura simultánea',()=>{
  const {get}=detail,a=get('left'),b=get('right')
  for(const d of [a,b]){
    setPose(d,0)
    const p=d.parts[0]
    // Every point stays on its own side of the centre plane even when
    // the two leaves are at different angles.
    const v=new V()
    for(const m of parts(d)){
      const points=m.geometry.attributes.position
      for(let i=0;i<points.count;i++){
        v.fromBufferAttribute(points,i).applyMatrix4(m.matrixWorld)
        if(v.y<3.344)assert.ok(Math.hypot(v.x-p.x,v.y-p.y)<Math.abs(p.x-1.618))
      }
    }
  }
  for(const t of [0,.08,.12,.16,.2,.24,0]){
    setPose(a,t);setPose(b,t)
    const edge=(d,s)=>rays(parts(d),new V(1.618+.10*s,3.344,.765),new V(-s,0,0),.2)[0]?.point.x
    const l=edge(a,1),r=edge(b,-1)
    if(!t)assert.ok(r-l>0&&r-l<.01)
    if(l&&r)assert.ok(r-l>=0,'giro '+t+', intersección '+((l-r)*1000).toFixed(2)+' mm')
  }
})

test('069 · las dos jambas quedan fuera de la hoja durante el giro completo',()=>{
  const {scene,doors,get}=detail
  const moving=new Set(doors.list.flatMap(parts))
  const wall=scene.children.filter(m=>!moving.has(m))
  const collisions=[]
  for(const s of [-1,1]){
    const d=get(s<0?'left':'right')
    for(const t of [0,.125,.25,.375,.5,.625,.75,.875,1,0]){
      setPose(d,t)
      for(const y of [3.278,3.46])for(const z of [.38,.77,1.53]){
        const o=new V(1.618+s*1.1,y,z),dir=new V(-s,0,0)
        const frame=rays(wall,o,dir,.25)
        const panel=rays(parts(d),o,dir,.36)
        if(!t&&panel.length&&frame.length)assert.ok(frame[0].distance<panel[0].distance)
        if(t&&panel.length&&frame.some(hit=>hit.distance>panel[0].distance&&hit.distance<panel.at(-1).distance))
          collisions.push([s,t,y,z])
      }
    }
  }
  assert.deepEqual(collisions,[])
})

test('071 y 074 · cierres individuales a la altura de los ojos, también con hojas entreabiertas',()=>{
  const {scene,camera,home,doors,get}=rig({details:true})
  const controls=houseActions(scene,home,{camera,doors},{contact(){}})
  const {items,update}=controls.windowsOnGate
  assert.equal(items.length,2)
  function touch(item){
    const hand={side:'right',indexTip:item.point.clone(),position:item.point.clone(),ray:new T.Ray(item.point.clone(),new V(0,-1,0))}
    camera.position.copy(item.point).y+=.3
    assert.ok(controls.target(hand,true)===item,'tocar el pestillo')
    assert.ok(controls.target(hand)===item,'apuntar al pestillo')
    assert.ok(!doors.hit(camera,hand),'pestillo separado de la palanca')
    assert.ok(controls.use(item))
    for(let i=0;i<40;i++)update(1/90)
    scene.updateMatrixWorld(true)
  }
  for(const [i,item] of items.entries()){
    const s=i?1:-1,d=get(i?'right':'left'),other=items[1-i]
    for(const t of [0,.35]){
      setPose(d,t)
      update(0)
      near(item.point.z,1.64,.02)
      near(other.point.z,item.point.z)
      const p=d.parts[0],pivot=new V(p.x,p.y,0),angle=p.turn*smooth(t)*Math.PI/2
      const check=open=>{
        for(const x of [-.08,0,.08])for(const z of [1.63,1.65]){
          const o=new V(1.618+.464*s+x,3.79,z).sub(pivot).applyAxisAngle(up,angle).add(pivot)
          const dir=new V(x,-1,0).applyAxisAngle(up,angle)
          assert.equal(rays(parts(d),o,dir,.7).length===0,open)
        }
      }
      check(false);touch(item);check(true)
      assert.equal(other.open,false)
      near(d.t,t)
      touch(item);check(false)
      near(d.t,t)
    }
    setPose(d,0)
  }
})

test('105 · el frente y el dorso de la placa se trasladan juntos y dejan libre la caliza',async()=>{
  await MeshoptDecoder.ready
  const raw=gunzipSync(read('public/house.bin'))
  let offset=0,front=false,back=false
  for(const c of house.chunks){
    const from=offset
    offset+=c.v+c.i+(c.mask||0)
    const hi=c.lo.map((x,j)=>x+c.size[j])
    if(!c.count||c.leaf||hi[0]<4.65||c.lo[0]>5.53||hi[1]<-.05||c.lo[1]>.01||hi[2]<1.83||c.lo[2]>2.70)continue
    const v=new Uint16Array(c.n*10)
    MeshoptDecoder.decodeVertexBuffer(new Uint8Array(v.buffer),c.n,20,raw.subarray(from,from+c.v))
    const original=v.slice()
    refitDoors(c,hi,v)
    for(let i=0;i<v.length;i+=10){
      if(original[i+3]!==39)continue
      const [x,y,z]=c.lo.map((o,k)=>o+c.size[k]*original[i+k]/65535)
      if(x<4.65||x>5.53||y<-.05||y>.01||z<1.83||z>2.70)continue
      near(c.lo[0]+c.size[0]*v[i]/65535,x-.58,.0002)
      front||=y<-.048
      back||=y>.008
    }
  }
  assert(front&&back)
})

test('053 y 076 · herrajes viejos y encuentro de calle en la malla original y la de movimiento',async()=>{
  await MeshoptDecoder.ready
  const raw=gunzipSync(read('public/house.bin')),motion=gunzipSync(read('src/compact/motion.bin'))
  assert.equal(motion.readUInt32LE(0),house.bytes)
  const {get,doors,camera}=rig()
  const a=get('streetL'),b=a.twin,oldHandles=new Set()
  let offset=0,cursor=4+8*house.chunks.length
  for(const [id,meta] of house.chunks.entries()){
    const from=offset,fast=cursor,count=motion.readUInt32LE(4+id*8),length=motion.readUInt32LE(8+id*8)
    offset+=meta.v+meta.i+(meta.mask||0)
    cursor+=length
    if(!meta.leaf||!meta.count)continue
    const c=structuredClone(meta),d=get(c.leaf)
    const v=new Uint16Array(c.n*10),hi=c.lo.map((x,j)=>x+c.size[j])
    MeshoptDecoder.decodeVertexBuffer(new Uint8Array(v.buffer),c.n,20,raw.subarray(from,from+c.v))
    const filter=refitDoors(c,hi,v)
    for(const moving of [false,true]){
      if(moving&&!length)continue
      const index=new Uint32Array(moving?count:c.count)
      const decode=c.mask&&!moving?MeshoptDecoder.decodeIndexSequence:MeshoptDecoder.decodeIndexBuffer
      decode(new Uint8Array(index.buffer),index.length,4,moving?motion.subarray(fast,cursor):raw.subarray(from+c.v,from+c.v+c.i))
      if(index.some(k=>v[10*k+3]===76))oldHandles.add(c.leaf)
      const out=filter?filter(index):index
      assert.ok(!out.some(k=>v[10*k+3]===76),c.leaf)
      if(!c.leaf.startsWith('street'))continue
      const p=d.parts[0]
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(v,10),3,0,true))
      g.setIndex(new T.BufferAttribute(out,1))
      const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
      m.position.fromArray(c.lo);m.scale.fromArray(c.size);m.updateMatrixWorld()
      const bounds=new T.Box3().setFromObject(m)
      near((d===a?bounds.max:bounds.min).x,p.x+p.dx)
      if(!moving)p.meshes.push({m,lo:c.lo})
    }
  }
  assert.ok(oldHandles.size>3)
  const edge=d=>new T.Box3().setFromObject(parts(d)[0])[d===a?'max':'min'].x
  const gap=()=>edge(b)-edge(a)
  assert.ok(gap()>0&&gap()<.008)
  for(const side of [-1,1])for(const first of [a,b]){
    for(const d of [first,first.twin]){
      const h=handAt(d,d===a?side:-side)
      camera.position.copy(h.position).y+=side*.57
      camera.position.z=1.64
      assert.ok(doors.grasp(camera,h))
      h.to(1);doors.dragFor(h).move()
      doors.step(.016,new V(1.75,-6.43,1.64))
      doors.releaseGrip(false,h)
      near(d.t,1)
    }
    assert.equal(doors.blocks(1.775,-5.78,10),false)
    for(const d of [first,first.twin]){
      assert.ok(doors.operate(d))
      doors.step(1,new V(1.75,-6.43,1.64))
      near(d.t,0)
      setPose(d,0)
    }
    assert.equal(doors.blocks(1.775,-5.78,10),true)
    near(gap(),.004,.001)
  }
})

test('077 · ambas tapas conservan caras opacas en los dos extremos al girar',()=>{
  const camera=new T.PerspectiveCamera(),scene=new T.Scene()
  const actions=streetActions(camera,{enable(){},contact(){}})
  // Preserve the real quarter cylinders and transforms without instancing the street.
  const lids=[]
  let batch=[]
  streetHardware({scene,actions,box(){},pole(){},add(g,p,s){
    if(g.type==='CylinderGeometry'&&g.parameters.thetaLength===Math.PI/2){
      const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
      m.position.fromArray(p);m.scale.fromArray(s)
      batch.push(m)
    }
  },flush(name,lid){
    if(lid){lids.push(lid);lid.add(...batch)}
    batch=[]
  }})
  assert.equal(lids.length,2)
  function check(lid,s){
    lid.updateMatrixWorld(true)
    for(const dir of [-1,1])for(const inside of [true,false])for(const x of [.18,.53,.87]){
      const o=new V(s*x,inside?0:dir*.9,-.23).applyMatrix4(lid.matrixWorld)
      const v=new V(0,dir*(inside?1:-1),0).transformDirection(lid.matrixWorld)
      const hit=rays([lid],o,v,inside?.7:.4)[0]
      assert.ok(hit&&hit.distance>(inside?.6:.2))
      assert.equal(hit.object.material.transparent,false)
    }
  }
  for(const [i,lid] of lids.entries()){
    const s=i?1:-1
    camera.position.copy(lid.position).x+=s*1.44
    const ray=new T.Ray(camera.position.clone(),new V(-s,0,-.37).normalize())
    const item=actions.target({ray})
    assert.ok(item?.pivot===lid)
    check(lid,s)
    for(const end of [1,0]){
      actions.toggle(item)
      for(let j=0;j<24;j++)actions.update(1/30)
      near(item.amount,end)
      near(lids[1-i].rotation.y,0)
      check(lid,s)
    }
  }
})

test('081 · vista a través de la reja del anexo y encastre del arco',()=>{
  const {get}=detail,d=get('side'),p=d.parts[0],pivot=new V(p.x,p.y,0)
  for(const t of [0,.5,1,0]){
    setPose(d,t)
    const angle=p.turn*smooth(t)*Math.PI/2
    for(const s of [-1,1]){
      const hit=(y,z)=>{
        const o=new V(3.05+.27*s,y,z).sub(pivot).applyAxisAngle(up,angle).add(pivot)
        return rays(parts(d),o,new V(-s,0,0).applyAxisAngle(up,angle),.54)
      }
      for(const y of [2.04,2.15,2.26]){
        assert.equal(hit(y,1.65).length,0)
        assert.ok(hit(y,1.53).length)
      }
      for(const y of [1.986,2.095,2.204,2.313])assert.ok(hit(y,1.65).length)
      for(const y of [1.74,1.84,1.94,2.04,2.14,2.24,2.34,2.44,2.54]){
        const h=1.859+.179*Math.sqrt(1-((y-2.15)/.46)**2)
        assert.ok(hit(y,h-.006).length)
        assert.equal(hit(y,h+.006).length,0)
      }
    }
  }
})
