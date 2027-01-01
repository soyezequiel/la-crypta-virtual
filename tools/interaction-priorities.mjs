import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {BoxGeometry,Matrix3,Mesh,PerspectiveCamera,Quaternion,Ray,Scene,Vector3} from 'three'
import {Doors} from '../src/doors.js'
import {handMotion} from '../src/xr/tracking.js'
import {playthings} from '../src/playthings.js'
import {registry} from '../src/interactions/registry.js'
import {resolver} from '../src/interactions/resolver.js'
import {context} from '../src/interactions/context.js'
import {sceneActions} from '../src/interactions/scene.js'
import {coffeeActions} from '../src/interactions/coffee.js'
import {handActions} from '../src/interactions/hand.js'

function fixture(){
 const calls=[]
 const record=id=>()=>{calls.push(id)}
 const targets=new Set()
 const hit=id=>()=>targets.has(id)
 const doors={nearby:hit('doors'),hit:hit('doors'),operate:record('doors')}
 const cafe={target:()=>targets.has('coffee')&&'panel',consult:record('coffee'),act:action=>calls.push(action)}
 const bottles={
  get carrying(){return this.held||cafe.state==='held'},
  get held(){return targets.has('held')},
  release:record('held'),beginCharge:record('charge'),
  aim:hit('pickup'),pickTarget:record('pickup')
 }
 const pay={target:hit('postnet'),open:record('postnet')}
 const play={target:hit('play'),execute:record('play')}
 const pc={nearby:hit('laptop'),hit:hit('laptop'),toggle:record('laptop')}
 const world={house:{target:()=>false},state:{immersive:null},pay,play,pc,bottles,travel:{enabled:true,button:{hidden:false},leave:record('travel')},walker:{doors},viewer:{resetView(){}},tip(){},pause(){},close(){},
  wall:{target:hit('wall'),open:record('wall')},
  ideas:{target:hit('ideas'),open:record('ideas')},pauseForWall(){},
  asados:{target:hit('asados'),open:record('asados')},
  board:{target:hit('pool-board'),use:record('pool-board')},
  wallInput:{hold:record('wall-hold'),open:record('wall-bar')},
  monument:{nearby:hit('obelisk'),hit:hit('obelisk'),toggle:record('obelisk')},
  sound:{atStage:hit('stage'),toggleStage:record('stage'),enable(){}}}
 const list=registry()
 list.group([...sceneActions(world),...handActions(bottles),...coffeeActions(cafe)])
 return {world,cafe,bottles,targets,calls,...resolver(list)}
}

test('the pool board opens the immersive group menu from a controller',()=>{
 const {world,calls,dispatch}=fixture()
 world.state.immersive={join:()=>calls.push('join-xr')}
 world.board.target=()=>({op:'login'})
 assert.equal(dispatch(context('interact','xr',true,false,{})),'executed')
 assert.deepEqual(calls,['join-xr'])
})

test('VR keeps the postnet and grill in world and blocks Sky even with a keyboard',()=>{
 const {world,targets,calls,dispatch}=fixture()
 world.state.immersive={visible:false}
 world.pay.xr=()=>calls.push('screen')
 world.asados.toggle=()=>calls.push('grill')
 targets.add('obelisk')
 for(const input of ['keyboard','xr','ui'])assert.equal(dispatch(context('travel',input,true,false)),'none')
 for(const id of ['postnet','asados']){
   targets.add(id)
   assert.equal(dispatch(context('interact','xr',true,false,{})),'executed')
   targets.delete(id)
 }
 assert.deepEqual(calls,['screen','grill'])
})

test('El cuaderno 3D recibe los toques antes que el mueble sin pausar la visita',()=>{
 const {world,targets,calls,dispatch}=fixture()
 world.state.immersive={}
 world.ideas.openXR=()=>calls.push('book')
 world.ideas.pageXR=()=>targets.has('page')
 world.ideas.actXR=()=>calls.push('turn')
 targets.add('ideas')
 const pointer=context('interact','xr',true,false,{})
 assert.equal(dispatch(pointer),'executed')
 targets.add('page')
 targets.add('pickup')
 assert.equal(dispatch(pointer),'executed')
 targets.delete('pickup')
 assert.equal(dispatch(context('interact','keyboard',true,false)),'executed')
 world.state.immersive=null
 assert.equal(dispatch(context('interact','keyboard',true,false)),'executed')
 assert.deepEqual(calls,['book','turn','book','ideas'])
})

test('house fixtures give priority to pickup and precede the obelisk',()=>{
 const {world,targets,calls,dispatch}=fixture()
 world.house.target=()=>({label:'Tirar la cadena'})
 world.house.use=item=>calls.push(item.label)
 targets.add('obelisk')
 targets.add('pickup')
 const ctx=context('interact','keyboard',true,false)
 assert.equal(dispatch(ctx),'executed')
 targets.delete('pickup')
 assert.equal(dispatch(ctx),'executed')
 assert.deepEqual(calls,['pickup','Tirar la cadena'])
})

test('the personal portal rechecks the miniature, hand and modal without touching the shared switch',()=>{
 const {world,targets,calls,resolve,dispatch}=fixture()
 const ctx=context('travel','keyboard',true,false)
 targets.add('obelisk')
 assert.equal(resolve(ctx).definition.id,'sky-portal')
 assert.deepEqual(calls,[])
 targets.delete('obelisk')
 assert.equal(dispatch(ctx),'none')
 targets.add('obelisk')
 targets.add('held')
 assert.equal(dispatch(ctx),'none')
 targets.delete('held')
 assert.equal(dispatch({...ctx,modal:true}),'blocked')
 assert.equal(dispatch(ctx),'executed')
 assert.equal(dispatch(context('travel','ui',false,false)),'executed')
 world.travel.enabled=false
 assert.equal(dispatch(ctx),'none')
 assert.equal(dispatch(context('interact','keyboard',true,false)),'executed')
 assert.deepEqual(calls,['travel','travel','obelisk'])
})

test('Q uses the seat action without overriding pickup, including touch and paused input',()=>{
 const {bottles,targets,calls,dispatch}=fixture()
 targets.add('pickup')
 bottles.seatTarget=b=>b
 bottles.toggleSeat=()=>calls.push('seat')
 for(const source of ['keyboard','ui']){
   assert.equal(dispatch(context('sit',source,false,false)),'none')
   assert.equal(dispatch(context('sit',source,true,false)),'executed')
   assert.equal(dispatch(context('interact',source,true,false)),'executed')
 }
 assert.deepEqual(calls,['seat','pickup','seat','pickup'])
})

test('8,192 combinations per mode, first match only, including consumed taps',()=>{
 const {targets,calls,resolve,dispatch}=fixture()
 const order=['held','pickup','wall','coffee','postnet','ideas','asados','pool-board','play','obelisk','stage','laptop','doors']
 for(const pointer of [null,{clientX:130,clientY:54}]){
  const ctx=context('interact',pointer?'touch':'keyboard',true,false,pointer)
  for(let mask=0;mask<1<<order.length;mask++){
   targets.clear()
   calls.length=0
   for(const [i,id] of order.entries())if(mask&(1<<i))targets.add(id)
   const expected=order.find(id=>targets.has(id))
   const selection=resolve(ctx)
   assert.equal(selection.definition?.id,expected)
   assert.deepEqual(calls,[])
    const consumed=expected==='held'&&pointer||expected==='wall'
    assert.equal(dispatch(ctx),!expected?'none':consumed?'consumed':'executed')
    if(expected==='wall'&&!pointer)assert.deepEqual(calls,['wall-hold'])
    else assert.deepEqual(calls,expected&&!consumed?[expected]:[])
  }
 }
})

test('Conflicting labels follow E, including the former panel before wall case',()=>{
 const {targets,calls,resolve,dispatch}=fixture()
 const ctx=context('interact','keyboard',true,false)
 for(const id of ['wall','coffee','postnet','play'])targets.add(id)
 const {definition,target}=resolve(ctx)
 assert.equal(definition.describe(ctx,target),'Mantené para interactuar con el muro')
 dispatch(ctx)
 assert.deepEqual(calls,['wall-hold'])
 targets.delete('wall')
 targets.delete('coffee')
 const selected=resolve(ctx)
 assert.equal(selected.definition.describe(ctx,selected.target),'Usar postnet')
 dispatch(ctx)
 assert.deepEqual(calls,['wall-hold','postnet'])
})

test('Only the explicit wall control opens the toolbar; taps and clicks never reach the object behind it',()=>{
 const {targets,calls,resolve,dispatch}=fixture()
 targets.add('wall')
 targets.add('postnet')
 for(const type of ['mouse','touch','pen']){
   assert.equal(dispatch(context('interact',type,true,false,{clientX:8,clientY:10})),'consumed')
 }
 assert.equal(dispatch(context('interact','mouse',true,false)),'consumed')
 assert.equal(dispatch(context('interact','mouse',false,false,{clientX:8,clientY:10})),'consumed')
 assert.deepEqual(calls,[])
 const ctx=context('interact','touch',true,false)
 assert.equal(resolve(ctx).definition.describe(ctx),'Interactuar con el muro')
 assert.equal(dispatch(context('interact','ui',true,false)),'executed')
 assert.deepEqual(calls,['wall-bar'])
})

test('A rejected cup reservation cannot open another object. Muted stage consumes the action',()=>{
 const {targets,calls,world,cafe,dispatch}=fixture()
 const ctx=context('interact','keyboard',true,false)
 targets.add('laptop')
 targets.add('stage')
 world.sound.muted=true
 assert.equal(dispatch(ctx),'consumed')
 cafe.target=()=> 'grab'
 cafe.act=()=>false
 assert.equal(dispatch(ctx),'rejected')
 assert.deepEqual(calls,[])
})

test('Cup and prop shortcuts use one owner, with throw reserved for pointer or prop',()=>{
 const {targets,calls,cafe,dispatch}=fixture()
 const key=context('charge','keyboard',true,false,null,'key')
 const mouse=context('charge','mouse',true,false,null,'mouse')
 const drop=context('drop','keyboard',true,false)
 cafe.state='held'
 dispatch(key)
 dispatch(mouse)
 dispatch(drop)
 cafe.state='rest'
 targets.add('held')
 dispatch(key)
 dispatch(drop)
 assert.deepEqual(calls,['sip','charge','put','charge','held'])
})

test('Calling through replaced hooks and respecting the menu and precise hit tests',()=>{
 const {world,targets,calls,dispatch}=fixture()
 const menu=context('interact','keyboard',false,false)
 targets.add('doors')
 assert.equal(dispatch(menu),'none')
 targets.add('laptop')
 world.pc.hit=()=>false
 world.pc.toggle=()=>calls.push('shared')
 dispatch(menu)
 assert.equal(dispatch(context('interact','touch',false,false,{clientX:5,clientY:6})),'none')
 assert.deepEqual(calls,['shared'])
})

test('Pool distinguishes assisted centre from a direct tap and rechecks rolling balls',()=>{
 const camera=new PerspectiveCamera(65,1,.03,120)
 const table={balls:[{},new Vector3(3.5,5.3,3.885)],shoot:()=>shots++}
 const play=playthings(camera,table,{}, {},{}, {enable(){}},{resetView(){}},()=>{},{state:'empty'})
 let shots=0
 camera.up.set(0,0,1)
 camera.position.set(3.5,7,4.6)
 camera.lookAt(3.5,5.3,4.6)
 const list=registry()
 list.group(sceneActions({walker:{},wall:{target(){}},pay:{target(){}},play,
   monument:{nearby(){},hit(){}},sound:{atStage(){}},pc:{nearby(){},hit(){}}}))
 const actions=resolver(list)
 const center=context('interact','keyboard',false,false)
 globalThis.innerWidth=globalThis.innerHeight=400
 try{
  const tap=context('interact','touch',false,false,{clientX:200,clientY:200})
  assert.equal(actions.resolve(center).target.precise,false)
  assert.equal(actions.resolve(tap).status,'none')
  camera.lookAt(3.5,5.3,3.885)
  assert.equal(actions.resolve(tap).target.precise,true)
  table.moving=true
  assert.equal(actions.dispatch(tap),'none')
  assert.equal(shots,0)
  table.moving=false
  actions.dispatch(tap)
  assert.equal(shots,1)
  table.reset=true
  assert.equal(actions.resolve(tap).target.label,'Rearmar la mesa')
 }finally{
  delete globalThis.innerWidth
  delete globalThis.innerHeight
 }
})

test('Shared sky is removed without rebuilding play or retaining its action',()=>{
 const camera=new PerspectiveCamera()
 const play=playthings(camera,{}, {},{},{},{enable(){}},{resetView(){}},()=>{},{})
 let hits=0
 play.sky={label:'Hacer de noche · 15 min',target(){return this},use(){hits++}}
 assert.equal(play.target().label,play.sky.label)
 assert.equal(hits,0)
 assert.equal(play.use(),true)
 delete play.sky
 assert.equal(play.use(),false)
 assert.equal(hits,1)
})

test('XR grip prioritizes loose props, then the cup, then a door and respects modal UI',()=>{
  const {world,targets,calls,dispatch,cafe}=fixture()
  world.walker.doors.grasp=()=>{calls.push('drag')}
  cafe.target=()=>targets.has('cup')&&'grab'
  const ctx=context('pickup','xr',true,false,{ray:new Ray()})
  for(const name of ['cup','pickup','doors'])targets.add(name)
  assert.equal(dispatch({...ctx,modal:true}),'blocked')
  dispatch(ctx)
  targets.delete('pickup')
  dispatch(ctx)
  targets.delete('cup')
  dispatch(ctx)
  assert.deepEqual(calls,['pickup','grab','drag'])
})

test('XR door follows its hinge, parks halfway and can be pulled closed',()=>{
  const doors=new Doors()
  const door=doors.list[1],part=door.parts[0]
  const mesh=new Mesh(new BoxGeometry(.926,.04,2))
  mesh.position.set(part.x+.463,part.y,1)
  mesh.updateMatrixWorld()
  part.meshes=[{m:mesh,lo:mesh.position.toArray()}]
  const camera=new PerspectiveCamera()
  camera.position.set(part.x+.6,part.y-.9,1.56)
  const pointer={position:camera.position.clone(),ray:new Ray(camera.position,new Vector3(0,1,0))}
  assert(doors.grasp(camera,pointer))
  const move=(x,y)=>{
    pointer.position.copy(camera.position).add(new Vector3(x,y,0))
    doors.drag.move()
    doors.step(1/72,camera.position)
  }
  move(0,0)
  assert.equal(door.t,0)
  move(-.19,.43)
  assert(Math.abs(door.t-.5)<.02)
  doors.releaseGrip()
  const stop=door.t
  doors.step(2,camera.position)
  assert.equal(door.t,stop)
  mesh.updateMatrixWorld()
  pointer.ray.direction.subVectors(mesh.position,camera.position).normalize()
  assert(doors.grasp(camera,pointer))
  move(.1,-.1)
  doors.releaseGrip()
  assert.equal(door.t,0)
  doors.operate(door)
  doors.step(2,camera.position)
  assert.equal(door.t,1)
})

test('XR wrist transfers linear and angular speed and rejects tracking gaps',()=>{
  const hand=handMotion(),p=new Vector3(),q=new Quaternion(),axis=new Vector3(0,0,1)
  for(let i=0;i<=20;i++){
    p.set(i*.03,0,i*.01)
    q.setFromAxisAngle(axis,i*.08)
    if(i%2)q.set(-q.x,-q.y,-q.z,-q.w)
    hand.sample(p,q,10*i)
  }
  assert(hand.velocity.distanceTo(new Vector3(3,0,1))<.01)
  assert(Math.abs(hand.spin.z-8)<.02)
  hand.sample(p,q,500)
  assert.equal(hand.velocity.length()+hand.spin.length(),0)
  const basis=new Matrix3().set(1,0,0,0,0,-1,0,1,0)
  for(let i=1;i<=15;i++)hand.sample(p,q,500+i*16,{linearVelocity:new Vector3(0,1,-4),angularVelocity:axis},basis)
  assert(hand.velocity.distanceTo(new Vector3(0,4,1))<.01)
  assert(hand.spin.distanceTo(new Vector3(0,-1,0))<.01)
})

test('XR fingertip presses the neon and washer controls only within reach',async()=>{
  const hooks=registerHooks({load(url,ctx,next){
    if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(readFileSync(new URL(url),'utf8'))}
    return next(url,ctx)
  }})
  const {laundry}=await import('../src/laundry.js').finally(()=>hooks.deregister())
  const camera=new PerspectiveCamera(),home={neon:{value:0},clusters:[],bottles:[]}
  laundry(new Scene(),home)
  const sound={enable(){},contact(){},washing:false,washTime:0,laundry(){this.washing=!this.washing}}
  const play=playthings(camera,{}, {},home,{},sound,{resetView(){}},()=>{},{})
  const socket=new Vector3(9.92,28.136,3.045)
  assert.equal(play.touch(socket),undefined)
  camera.position.copy(socket).addScalar(-.4)
  play.execute(play.touch(socket))
  assert.equal(home.neon.value,1)
  const key=new Vector3(6.85,13.625,.92),handle=new Vector3(7.309,13.64,.885)
  assert.equal(play.touch(key),undefined)
  camera.position.set(7.55,13.64,1.56)
  assert(play.execute(play.touch(handle)))
  assert.equal(play.execute(play.touch(key)),false)
  const doors={revision:0}
  home.laundry.update(.5,sound,doors)
  assert.equal(play.touch(handle),undefined)
  assert(play.execute(play.touch(new Vector3(6.957,13.64,1.283))))
  home.laundry.update(.5,sound,doors)
  assert(play.execute(play.touch(key)))
  assert.equal(sound.washing,true)
  assert.equal(play.execute(play.touch(handle)),false)
  assert(play.execute(play.touch(key)))
  assert.equal(sound.washing,false)
})
