import assert from 'node:assert/strict'
import test from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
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
 const world={pay,play,pc,bottles,travel:{enabled:true,button:{hidden:false},leave:record('travel')},walker:{doors},viewer:{resetView(){}},tip(){},pause(){},close(){},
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
