import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3,Triangle,Group,Quaternion,PerspectiveCamera,Scene} from 'three'
import {grip} from '../src/grip.js'
import {advance,collider} from '../src/bottle-collisions.js'
import {chairBody} from '../src/chairs.js'
import {mugFluid} from '../src/mug-fluid.js'
import {handTouch,propFeedback,touchMaterial} from '../src/tactile.js'
import {effectSamples} from '../src/contact-sounds.js'
import {roast,onGrate,bars,steam} from '../src/asados/roast.js'
import {rim} from '../src/jar-physics.js'

const v=(...p)=>new Vector3(...p)
function hand(side){
  return {side,position:v(),quaternion:new Quaternion(),velocity:v(),spin:v()}
}
function player(){
  const camera=new PerspectiveCamera()
  camera.position.set(0,-.8,1.51)
  return {camera,xrGrip:hand('right'),yaw:0}
}
function mug(){
  const b={mug:true,group:new Group(),velocity:v(),spin:v(),h:.088,r:.04,mass:.3,
    shape:[...rim(-.035,.04,.009),...rim(.035,.04,.009),[0,.04]]}
  b.group.position.set(0,0,.075)
  b.home=b.group.position.clone()
  collider(b)
  return b
}
function table(edge=1){
  const a=v(-1,-1,0),b=v(edge,-1,0),c=v(edge,1,0),d=v(-1,1,0)
  const faces=[new Triangle(a,b,c),new Triangle(a,c,d)]
  for(const t of faces)t.bounds=new Box3().setFromPoints([t.a,t.b,t.c])
  return ()=>faces
}
const silent=()=>{}
test('I03 transfer 10 times each way preserves position, angle and zero impulse',()=>{
  const w=player(),wrist=grip(w,()=>[],silent)
  for(const kind of ['mug','figurine','bottle']){
    const b=mug()
    b.mug=kind==='mug';b.figurine=kind==='figurine'
    const {position:p,quaternion:q}=b.group
    p.set(1,2,3)
    q.setFromAxisAngle(v(0,1,0),.64)
    const pose=q.clone(),start=p.clone()
    for(let i=0;i<20;i++){
      const h=w.xrGrip=hand(i%2?'left':'right')
      h.position.copy(start).add(v(i%2?-.052:.052,.022,-.014))
      h.quaternion.setFromAxisAngle(v(1,1,0).normalize(),i*.35)
      wrist.begin(b,false,true)
      for(let j=0;j<5;j++)wrist.move(b,1/72,[b])
      assert.ok(q.angleTo(pose)<1e-6)
      assert.ok(p.distanceTo(start)<1e-7)
      assert.ok(b.velocity.length()+b.spin.length()<1e-5)
    }
  }
})
test('A01 gentle release requires full support, a level cup and low speed',()=>{
  const w=player(),b=mug()
  for(const [edge,height,speed,angle] of [[.02,.075,0,0],[1,.3,0,0],[1,.075,.8,0],[1,.075,0,.35]]){
    const wrist=grip(w,table(edge),silent)
    b.group.rotation.x=angle
    b.group.position.z=height
    w.xrGrip.velocity.x=speed
    wrist.begin(b)
    assert.equal(wrist.setDown(b,[b],w.xrGrip),false)
  }
  const wrist=grip(w,table(),silent)
  b.group.rotation.set(.08,0,1.4)
  w.xrGrip.velocity.x=.08
  wrist.begin(b)
  assert.equal(wrist.setDown(b,[b],w.xrGrip),true)
  for(let i=0;i<64&&wrist.placing;i++)wrist.move(b,1/72,[b])
  assert.equal(b.mode,'rest')
  assert.ok(Math.abs(b.group.position.z-.045)<.001)
  assert.equal(b.velocity.length(),0)
})
test('A02 coffee levels with gravity, rings down, drains and refills',()=>{
  const b=mug(),drink=mugFluid(b)
  const q=b.group.quaternion,positions=drink.surface.geometry.attributes.position
  const low=()=>v().fromBufferAttribute(positions,positions.count-1).applyQuaternion(q).z
  const high=()=>v().fromBufferAttribute(positions,positions.count-15).applyQuaternion(q).z
  const step=()=>drink.update(1/72,q,b.velocity)
  const mass=b.mass
  q.setFromAxisAngle(v(0,1,0),.23)
  for(let i=0;i<180;i++)step()
  assert.ok(Math.abs(low()-high())<.001)
  b.velocity.x=.6
  step()
  assert.ok(step())
  b.velocity.x=0
  for(let i=0;i<200;i++)step()
  assert.equal(step(),false)
  q.setFromAxisAngle(v(1,0,0),2)
  for(let i=0;i<220;i++)step()
  assert.equal(drink.volume,0)
  assert.equal(drink.surface.visible,false)
  assert.ok(b.mass<mass)
  q.identity()
  drink.reset()
  assert.equal(b.mass,mass)
  drink.volume=.004
  assert.equal(drink.volume,drink.capacity)
})
test('M04 off-centre chair grasp carries weight and settles without launching',()=>{
  const w=player(),floor=table(),wrist=grip(w,floor,silent)
  const b=chairBody(new Group(),'dining')
  collider(b)
  const h=w.xrGrip
  h.position.set(.19,.2,.8)
  wrist.begin(b)
  for(let i=0;i<110;i++){
    if(i<50)h.position.z+=.011
    wrist.move(b,1/72,[b])
    assert.ok(b.velocity.length()<3.9&&b.spin.length()<=4.01)
  }
  assert.ok(b.group.position.z>b.h*.5+.19)
  assert.ok(b.group.quaternion.angleTo(new Quaternion())>.04)
  b.mode='free'
  for(let i=0;i<400&&b.mode==='free';i++)advance(b,1/72,floor,[b],silent)
  assert.equal(b.mode,'rest')
  assert.ok(b.group.position.z>.02)
})
test('A03 mate needs sustained mouth proximity, one sound per approach',()=>{
  const w=player(),b=mug(),sounds=[]
  const feedback=propFeedback({contact:key=>sounds.push(key)})
  w.camera.quaternion.identity()
  b.straw=v(0,0,.1)
  b.group.position.copy(w.camera.position).add(v(0,-.088,-.147))
  w.xrGrip.velocity.x=.8
  for(let i=0;i<16;i++)feedback(b,w,1/72)
  assert.equal(sounds.length,0)
  w.xrGrip.velocity.x=0
  for(let i=0;i<72;i++)feedback(b,w,1/72)
  assert.deepEqual(sounds,['mateSip'])
  b.group.position.z-=.18;feedback(b,w,1/72);b.group.position.z+=.18
  for(let i=0;i<14;i++)feedback(b,w,1/72)
  assert.equal(sounds.length,2)
})
test('A06 impact once on entry and a quiet slide, silence at rest',()=>{
  const h=hand('left'),sounds=[],sound={contact:key=>sounds.push(key)}
  const hit={point:v(),normal:v(0,0,1),object:{name:'Mesa de madera'}}
  h.velocity.z=-.86
  handTouch(sound,h,hit,10)
  handTouch(sound,h,hit,150)
  h.velocity.setScalar(0)
  handTouch(sound,h,hit,240)
  h.velocity.x=.2
  handTouch(sound,h,hit,280)
  assert.deepEqual(sounds,['touch-wood','rub-wood'])
  for(const [name,kind] of [['Espejo','glass'],['Acero','metal'],['Azulejo','ceramic'],['Sofá','cloth']]){
    assert.equal(touchMaterial({object:{name}}),kind)
  }
})
test('A07 shake requires a reversal and ignores tracking jumps and handoff',()=>{
  const w=player(),b=mug(),sounds=[]
  const feedback=propFeedback({contact:key=>sounds.push(key)})
  for(const key of ['coffeeBeans','pinRattle']){
    b.rattle=key
    w.xrGrip=hand('left')
    w.xrGrip.velocity.y=.8
    for(let i=0;i<18;i++)feedback(b,w,1/72)
    w.xrGrip.velocity.y=-.8
    feedback(b,w,1/72)
    w.xrGrip.position.z+=3
    w.xrGrip.velocity.y=.8
    feedback(b,w,1/72)
  }
  assert.deepEqual(sounds,['coffeeBeans','pinRattle'])
})
test('El pasador del matafuego responde a las sacudidas en PC y se calla al parar',()=>{
  const w=player(),b={rattle:'pinRattle',group:new Group(),velocity:v()},sounds=[]
  w.xrGrip=null
  const feedback=propFeedback({contact:key=>sounds.push(key)})
  for(const speed of [.8,-.8,.8,0]){
    b.velocity.x=speed
    for(let i=0;i<20;i++)feedback(b,w,1/72)
  }
  assert.deepEqual(sounds,['pinRattle','pinRattle'])
})

test('A08 original short, bounded sound effects fade to silence',()=>{
  const lengths=new Set()
  for(const key of ['mateSip','teleport','pinRattle','coffeeBeans','sizzle']){
    const samples=effectSamples(key)
    assert.ok(samples.length<24000&&samples.every(s=>Math.abs(s)<=1))
    assert.ok(samples.some(s=>Math.abs(s)>.1))
    assert.ok(samples[0]===0&&samples.at(-1)===0)
    lengths.add(samples.length)
  }
  assert.equal(lengths.size,5)
})
test('A04/A05 heat follows real grate contact, pauses in hand, changes side and survives replay',()=>{
  const origin=[0,0,0],b=mug(),point=v()
  b.shape=[[0,.024]]
  b.mode='home'
  b.group.position.set(0,-bars.first,bars.z+bars.r+.024)
  b.roast=roast(b,origin)
  const state=b.roast
  assert.equal(onGrate(b,origin,point),0)
  state.tick(.01,true,1000)
  state.tick(.01,true,6000)
  const raw=state.read(6000)
  assert.ok(state.valid(raw))
  assert.equal(state.valid({...raw,heat:[NaN,0]}),false)
  assert.ok(raw.heat[0]>.2&&raw.heat[1]===0)
  b.mode='held'
  state.tick(.01,true,6000)
  state.tick(.01,true,9500)
  assert.deepEqual(state.read(9500).heat,raw.heat)
  b.mode='rest';b.group.position.z+=.03
  assert.equal(onGrate(b,origin,point),-1)
  state.tick(.01,true,9500)
  state.tick(.01,true,11000)
  assert.deepEqual(state.read(11000).heat,raw.heat)
  b.group.position.z-=.03;b.group.rotation.x=Math.PI
  state.tick(.01,true,11000);state.tick(.01,true,16000)
  assert.ok(state.heat.y>.2)
  b.group.rotation.x=0
  state.write(raw,16000,22000)
  assert.ok(state.heat.x>.64&&state.heat.y===0)
  state.reset()
  assert.equal(state.read(),null)
})
test('A05 five cuts share a single bounded steam cloud, faded on removal',()=>{
  const origin=[0,0,0],scene=new Scene()
  const food=Array.from({length:5},(_,i)=>{
    const b=mug()
    b.mode='rest';b.shape=[[0,.024]]
    b.group.position.set(.02*i,-bars.first,bars.z+bars.r+.024)
    b.roast=roast(b,origin)
    b.roast.write({heat:[.4,0],at:Date.now(),side:0})
    return b
  })
  const cook=steam(scene,food)
  assert.equal(scene.children.length,1)
  assert.equal(scene.children[0].geometry.attributes.position.count,25)
  cook(.05,true,v())
  assert.equal(scene.children[0].visible,true)
  for(const b of food)b.mode='held'
  for(let i=0;i<60;i++)cook(.04,true,v())
  assert.equal(scene.children[0].visible,false)
})
