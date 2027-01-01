import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {yardInteractions} from '../src/yard-actions.js'
import {worldEntity} from '../src/world-entity.js'
import {furnitureSeats} from '../src/seats.js'
import {furnitureDefaults} from '../src/furniture-defaults.js'
import {workshop} from '../src/fittings.js'
import {flows} from '../src/plumbing.js'
import {advance,collider,surroundings} from '../src/bottle-collisions.js'

registerHooks({
  resolve(id,ctx,next){
    if(id.startsWith('.')&&!/\.[a-z0-9]+(?:\?.*)?$/.test(id))id+='.js'
    return next(id,ctx)
  },
  load(url,ctx,next){
    if(url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')}
    if(/\.(webp|png|jpg)/.test(url))return {format:'module',shortCircuit:true,source:'export default ""'}
    if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(readFileSync(new URL(url),'utf8'))}
    return next(url,ctx)
  }
})
const {lounge}=await import('../src/lounge.js')
const {pickupLight}=await import('../src/pieces.js')
const {laundry}=await import('../src/laundry.js')
const {potPlants}=await import('../src/planters.js')
const {portable,coffeeProps}=await import('../src/loose-props.js')
const {grill}=await import('../src/asados/patio.js')
const {brazier}=await import('../src/brazier.js')
const {garden}=await import('../src/garden.js')
const {woodpile}=await import('../src/woodpile.js')
const {seed}=await import('../src/artwork.js')
const {lowerCourt}=await import('../src/lower-court.js')
const {outside}=await import('../src/exteriors.js')
const {Doors}=await import('../src/doors.js')
const {firstHit}=await import('../src/interaction-geometry.js')
const V=T.Vector3
const ctx=new Proxy({},{get(_,key){return key==='measureText'?()=>({width:77}):()=>ctx}})
globalThis.Path2D=class{}
globalThis.document={createElement:()=>({getContext:()=>ctx})}
globalThis.matchMedia=()=>({matches:true})

function setup(){
  const scene=new T.Scene(),home={clusters:[],bottles:[],chairs:[],party:{value:1},night:{value:0},daylight:{}}
  const smoke={target:new V(2.56,26.57,2.06),calls:0,stoke(){this.calls++}}
  const sound={contact(){},coffee(){},stoke(){},washing:false,washTime:0,laundry(){this.washing=!this.washing}}
  const doors={revision:0,addBarrier(){}}
  return {scene,home,doors,smoke,sound,items:new Map(),walker:{}}
}
function body(surface,x,y,z){
  const group=new T.Group()
  group.position.set(x,y,z)
  pickupLight(group)
  const b={group,surface,mode:'free',mass:.12,h:.074,r:.037,stable:true,shape:[[0,.037]],quiet:0,velocity:new V(),spin:new V()}
  collider(b)
  return b
}

test('a closed lid protects the coals and cold cuts stop cooking until relit',()=>{
  const {home,scene,doors}=setup()
  const {lid,burner}=grill(scene,home,doors)
  assert(!burner.accessible())
  lid.rotation.x=-1.46
  assert(burner.accessible())
  const cut=home.portables[0].roast
  cut.tick(.01,true,1000)
  assert(cut.tick(.01,true,6000)>0)
  const heat=cut.read(6000).heat
  assert(burner.set(false))
  assert.equal(cut.tick(.01,true,6100),0)
  assert.equal(cut.read(200000).side,-1)
  assert.deepEqual(cut.read(200000).heat,heat)
  assert(burner.set(true))
  cut.tick(.01,true,202000)
  assert.deepEqual(cut.read(202000).heat,heat)
  assert(cut.read(203000).heat[0]>heat[0])
})

test('cuts settle, cook for ten seconds and can be nudged again',()=>{
  const {home,scene,doors}=setup()
  grill(scene,home,doors)
  const nearby=surroundings(home.clusters,doors),cuts=home.portables
  assert(cuts.some(b=>b.name==='Bife')&&cuts.some(b=>b.name==='Chorizo'))
  for(const b of cuts){
    collider(b)
    b.mode='free';b.quiet=0
    b.group.position.z+=.017
  }
  // Let the first two sausages touch, leaving the third one free.
  cuts[1].group.position.y+=.017
  function step(i){
    for(const b of cuts){
      if(b.mode==='free')advance(b,1/72,nearby,cuts,()=>{})
      b.roast.tick(1/72,true,i*1000/72)
    }
  }
  for(let i=0;i<144;i++)step(i)
  const initial=cuts.map(b=>[b.group.position.clone(),b.group.quaternion.clone()])
  for(let i=144;i<=864;i++)step(i)
  for(const [i,b] of cuts.entries()){
    assert.equal(b.mode,'rest')
    assert(b.group.position.equals(initial[i][0])&&b.group.quaternion.equals(initial[i][1]))
    assert(b.roast.heat.x>.40)
  }
  cuts[0].mode='free';cuts[0].quiet=0;cuts[0].velocity.y=-.35
  step(865)
  assert(!cuts[0].group.position.equals(initial[0][0]))
})

test('a loose pot shares geometry but keeps independent pose and focus, and rests on the balcony bracket',()=>{
  const {home,scene,doors}=setup()
  potPlants(scene,home,portable)
  const pots=home.portables
  assert.equal(pots.length,20)
  const meshes=pots.map(b=>b.group.children[0])
  assert.equal(new Set(meshes.map(m=>m.geometry)).size,4)
  assert.equal(new Set(meshes.map(m=>m.material)).size,4)
  const a=pots.at(-1),b=pots.at(-2)
  const focus=pickupLight(a.group)
  pickupLight(b.group)
  focus.value=1
  for(const [plant,level] of [[a,1],[b,0]]){
    const mesh=plant.group.children[0]
    mesh.onBeforeRender()
    assert.equal(mesh.material.uniforms.pickupFocus.value,level)
    assert.equal(mesh.material.uniforms.thermal.value,plant.group.userData.thermal)
  }
  collider(a)
  a.mode='free';a.quiet=0
  a.group.position.z+=.02
  const nearby=surroundings(home.clusters,doors)
  for(let i=0;i<144&&a.mode==='free';i++)advance(a,1/72,nearby,[a],()=>{})
  assert.equal(a.mode,'rest')
  assert(Math.abs(a.group.position.z-a.h/2-6.338)<.003)
  assert(b.group.position.equals(b.home))
})

test('real rim supports a throw and lit embers heat metal but consume only fuel',()=>{
  const game=setup(),{scene,home,doors,smoke,sound}=game
  const kit=workshop(scene,doors,home)
  brazier(kit,seed(419),{wood:new T.Texture(),brazier:new T.Texture()})
  const nearby=surroundings(kit.finish(),doors)
  const wood=body('wood',2.56,26.57,2.39),metal=body('metal',2.68,26.59,2.11)
  const outside=body('paper',3.025,26.57,2.04)
  home.bottles=[wood,metal,outside]
  home.resetBurnt=b=>{b.mode='home'}
  yardInteractions(game)
  for(let i=0;i<144;i++){
    if(wood.mode==='free')advance(wood,1/72,nearby,[wood],()=>{})
    home.updateYard(1/72,sound)
  }
  assert.equal(wood.mode,'rest')
  assert(wood.group.position.z>1.95&&wood.group.position.z<2.24)
  const w=wood.group.userData.thermal,m=metal.group.userData.thermal
  assert(w.x>0&&w.y>0&&m.x>0&&m.y===0&&smoke.calls>0)
  assert.equal(outside.group.userData.thermal.lengthSq(),0)
  const char=w.y,calls=smoke.calls,origin=wood.group.position.clone()
  smoke.burner={lit:false}
  for(let i=0;i<300;i++)home.updateYard(1/72,sound)
  assert.equal(wood.mode,'rest')
  assert.equal(w.x,0);assert.equal(w.y,char);assert.equal(m.x,0)
  assert.equal(smoke.calls,calls)
  smoke.burner.lit=true
  wood.group.position.x+=1
  for(let i=0;i<300;i++)home.updateYard(1/72,sound)
  assert.equal(w.x,0);assert.equal(w.y,char);assert.equal(smoke.calls,calls)
  wood.group.position.copy(origin)
  for(let i=0;i<1440;i++)home.updateYard(1/72,sound)
  assert.equal(wood.mode,'home')
  assert.equal(m.y,0)
  home.party.value=0
  for(let i=0;i<300;i++)home.updateYard(1/72,sound)
  assert.equal(m.x,0)
})

test('a burning garden candle is consumed even while rocking on the logs at 90 Hz',()=>{
  const game=setup(),{scene,home,doors,smoke,sound}=game
  const kit=workshop(scene,doors,home),target=smoke.target.clone()
  brazier(kit,seed(419),{wood:new T.Texture(),brazier:new T.Texture()})
  const records=kit.finish()
  const fire=worldEntity(scene,'brazier','Brasero',records,{components:[{
    move(matrix){smoke.target.copy(target).applyMatrix4(matrix)}
  }]})
  fire.set(furnitureDefaults.get('brazier'))
  const nearby=surroundings(records,doors)
  coffeeProps(scene,home)
  const candle=home.portables.find(b=>b.surface==='wax')
  collider(candle)
  pickupLight(candle.group)
  home.bottles=[candle]
  home.resetBurnt=b=>{b.mode='home'}
  yardInteractions(game)
  candle.group.position.copy(smoke.target).add(new V(.135,-.18,.35))
  candle.velocity.z=-.3
  candle.mode='free'
  candle.quiet=0
  let fading=false
  for(let i=0;i<9*90&&candle.mode!=='home';i++){
    if(candle.mode==='free')advance(candle,1/90,nearby,[candle],()=>{})
    home.updateYard(1/90,sound)
    if(candle.group.userData.thermal.z>0)fading=true
  }
  assert(fading)
  assert.equal(candle.mode,'home')
  assert.equal(candle.group.userData.thermal.lengthSq(),0)
})

test('the fence blocks the body and both hands but leaves room to walk alongside it',()=>{
  const {scene,home}=setup(),doors=new Doors()
  outside(workshop(scene,doors,home),[])
  for(const y of [17.62,18.33,19.185,20.205]){
    for(const [side,level] of [[-1,44],[1,10]]){
      assert(doors.blocks(6.515+.13*side,y,level))
      assert(!doors.blocks(6.515+.46*side,y,level))
    }
  }
  lowerCourt(scene,home,workshop(scene,doors,home),{ivy:new T.Texture()})
  const fence=home.clusters.filter(r=>r.m.name==='Reja del patio bajo')
  for(const side of [-1,1])for(const y of [17.62,18.33,19.185,20.205])for(const z of [1.49,2.21,3.12]){
    const ray=new T.Raycaster(new V(6.515+.25*side,y,z),new V(-side,0,0),0,.45)
    assert(firstHit(ray,fence,true))
  }
})

test('113 · sealed bottles float upright or tilted, follow the water and wake on draining',async()=>{
  const {laundryBottles}=await import('../src/vessels.js')
  for(const hz of [30,90,144]){
    const {scene,home,sound}=setup()
    laundryBottles(scene,home)
    laundry(scene,home)
    const [tap,other]=home.faucets
    const [b,held]=home.bottles
    b.group.position.set(7.06,14.52,.584+b.h/2)
    b.group.rotation.x=hz===90?Math.PI/2:0
    b.mode='rest'
    held.mode='held'
    held.group.position.set(7.14,14.7,.72)
    home.laundry.floaters.push(b,held)
    b.buoyancy=home.laundry.buoyancy
    collider(b)
    tap.basin.update(1,10)
    assert.equal(b.mode,'free')
    assert.equal(held.mode,'held')
    const step=()=>{if(b.mode==='free')advance(b,1/hz,()=>[],[],()=>{})}
    for(let i=0;i<hz*4;i++)step()
    const height=hz===90?2*b.r:b.h
    const target=tap.basin.level+(.5-b.floatRatio)*height
    assert(Math.abs(b.group.position.z-target)<.003)
    assert.equal(b.mode,'rest')
    other.basin.update(1,10)
    assert.equal(b.mode,'rest')
    tap.basin.activate(sound)
    for(let i=0;i<hz;i++){tap.basin.update(0,1/hz);step()}
    assert(b.group.position.z<target-.03)
    const glass=body('glass',7.19,14.6,.8)
    for(let i=0;i<hz/5;i++)advance(glass,1/hz,()=>[],[],()=>{})
    assert(glass.group.position.z<.66)
  }
})

test('sink flow and discharge are independent, the washer loads and keeps the object inside while spinning',()=>{
  const game=setup(),{home,scene,sound,doors}=game
  laundry(scene,home)
  const item=body('wood',7.135,13.64,1.035)
  home.bottles=[item]
  yardInteractions(game)
  const [a,b]=home.faucets
  a.valves[0].control.set(1)
  flows(home,2,sound)
  assert(a.basin.level>b.basin.level&&!b.stream.visible)
  b.valves[0].control.set(.5)
  flows(home,1,sound)
  const level=a.basin.level
  a.valves[0].control.set(0)
  a.basin.activate(sound)
  flows(home,1,sound)
  assert(a.basin.level<level&&!a.stream.visible&&b.basin.level>b.bottom)
  assert(Math.abs(b.stream.scale.z+b.basin.level-b.outlet.z)<1e-9)
  const hit=point=>home.laundry.hit((p,r)=>p.distanceTo(point)<r,true)
  const toggle=hit(new V(7.309,13.64,.885)),start=hit(new V(6.85,13.625,.92))
  assert(toggle.activate(sound))
  home.updateYard(.45,sound)
  assert(!start.activate(sound))
  const nearby=surroundings(home.clusters,doors)
  for(let i=0;i<144&&item.mode==='free';i++)advance(item,1/72,nearby,[item],()=>{})
  assert.equal(item.mode,'rest')
  assert(item.group.position.z>.51&&item.group.position.z<.56)
  assert(toggle.activate(sound))
  home.updateYard(.45,sound)
  assert(home.laundry.covered(item.group.position)&&start.activate(sound))
  const p=item.group.position.clone()
  sound.washTime=10
  home.updateYard(.1,sound)
  assert(item.group.position.distanceTo(p)>.02)
  assert(!toggle.activate(sound))
  assert(start.activate(sound))
  assert(toggle.activate(sound))
  home.updateYard(.45,sound)
  assert(!home.laundry.covered(item.group.position))
})

test('two hands move the real rattan back, seat and collider without crossing the table',()=>{
  const game=setup(),{home,scene,items}=game
  lounge(scene,home)
  for(const [index,r] of home.clusters.entries()){
    const id=index<3?'rattan'+(index+1):'rattanTable'
    const piece=worldEntity(scene,id,id,[r])
    piece.set(furnitureDefaults.get(id))
    items.set(id,piece)
  }
  const seats=game.seats=furnitureSeats(items),yard=yardInteractions(game)
  const sofa=items.get('rattan1'),table=items.get('rattanTable'),seat=seats.all.get('seat/rattan1/0')
  const [x,y,a,z]=sofa.pose,initial=seat.group.position.clone()
  const hand=sign=>({position:new V(x-.34,y+.22*sign,z+.59),source:{},visible:true})
  const left=hand(-1),right=hand(1),pressed=new Set([left.source])
  const grip=yard.grabSofa(left,right,()=>pressed)
  assert(grip)
  grip.move(0)
  pressed.add(right.source)
  grip.move(16)
  assert.equal(sofa.pose[0],x)
  for(const h of [left,right])h.position.x-=.17
  left.position.x+=.047
  for(let i=2;i<60;i++)grip.move(i*16)
  assert(sofa.pose[0]<x-.085&&sofa.pose[2]>a+.025)
  assert(seat.group.position.distanceTo(initial)>.047)
  assert(sofa.blocks(sofa.pose[0],y,z))
  for(const h of [left,right])h.position.x+=1
  for(let i=60;i<220;i++)grip.move(i*16)
  assert(sofa.pose[0]>x+.22&&sofa.pose[0]+sofa.w/2<=table.pose[0]-table.w/2)
  const end=sofa.pose
  pressed.delete(right.source)
  left.position.x-=.3
  grip.move(3520)
  grip.release()
  assert.equal(sofa.pose,end)
})

test('hedge shader uniforms act on each hand, decay after release and skip distant hands',()=>{
  const game=setup(),{scene,home,doors,sound}=game
  const kit=workshop(scene,doors,home)
  const textures={wood:new T.Texture(),ivy:new T.Texture(),soil:new T.Texture()}
  garden(kit,textures)
  woodpile(kit,seed(419),textures,28.92,[])
  const objects=kit.finish(),yard=yardInteractions(game)
  // The original garden mark and a second spot by the neon sign exercise
  // the two independent plant batches that share the hand uniforms.
  function leafAt(eye,point){
    const ray=new T.Raycaster(eye,point.clone().sub(eye).normalize(),0,1.55)
    const hit=firstHit(ray,objects)
    assert.ok(hit&&hit.point.distanceTo(point)<.02)
    assert.equal(hit.object.material.uniforms.touchCenter,home.leafTouch.touchCenter)
    return hit.point
  }
  const marked=leafAt(new V(8.73,31.7,2.99),new V(9.59,31.39,2.02))
  const ivy=leafAt(new V(8.81,28.67,3.04),new V(9.89,27.71,2.65))
  const [left,right]=home.leafTouch.touchCenter.value
  const hand={visible:true,indexTip:marked},far={visible:true,indexTip:new V(4,31,2)}
  yard.touchGarden(hand,far,30)
  home.updateYard(1/72,sound)
  assert(left.w>0&&right.w===0)
  hand.indexTip.y+=.02
  yard.touchGarden(hand,{visible:true,indexTip:ivy},45)
  home.updateYard(1/72,sound)
  assert(right.w>0&&home.leafTouch.touchBend.value[0].y>0)
  yard.leaves.enabled=false
  for(let i=0;i<60;i++)home.updateYard(1/72,sound)
  assert.equal(left.w+right.w,0)
})
