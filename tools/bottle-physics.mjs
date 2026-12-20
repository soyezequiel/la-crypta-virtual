import assert from 'node:assert/strict'
import * as T from 'three'
import {liquidPlane} from '../src/bottle-physics.js'
import {collider,advance,surroundings} from '../src/bottle-collisions.js'
import {jarBody,candleBody} from '../src/jar-physics.js'
import {grip,throwSpeed} from '../src/grip.js'
import {chairBody,overlapsChair,stackSlot,topChair} from '../src/chairs.js'
import {Doors} from '../src/doors.js'

const r=.042,h=.248
const liquid=()=>liquidPlane([[0,0],[r,0],[r,h],[0,h]],.6*h,r)
const q=new T.Quaternion(),v=new T.Vector3(),x=new T.Vector3(1,0,0)
const f=liquid(),initial=f.volume
assert(Math.abs(initial-Math.PI*r*r*.6*h)<1e-10)
for(const [angle,height] of [[Math.PI,-.4*h],[Math.PI/2,.00662],[0,.6*h]]){
 f.update(1/60,q.setFromAxisAngle(x,angle),v)
 assert(Math.abs(f.plane.w-height)<.0001)
 assert.equal(f.volume,initial)
}
f.update(1/60,q,v.set(1,0,0))
assert(f.plane.x>.05)
for(let i=0;i<240;i++)f.update(1/60,q,v.setScalar(0))
assert.equal(f.motion.y,0)
assert.equal(f.plane.x,0)

const floor=new T.Mesh(new T.BoxGeometry(8,8,.02))
floor.position.z=-.01
const objects=[{m:floor,bounds:new T.Box3().setFromObject(floor)}]
const nearby=surroundings(objects,{revision:0})
function make(px){
 const b={group:new T.Group(),liquid:liquid(),r,h,mode:'home',velocity:new T.Vector3(),spin:new T.Vector3(),quiet:0}
 b.group.position.set(px,0,h/2)
 collider(b)
 return b
}
for(const fps of [15,30,60,120]){
 const a=make(-.65),b=make(0),items=[a,b]
 a.mode='free';a.velocity.set(4,0,.65)
 let hits=0
 for(let frame=0;frame<fps*5;frame++){
   for(const item of items){
     if(item.mode==='free')advance(item,1/fps,nearby,items,()=>hits++)
     assert(item.group.position.z>=r-.002,'Floor penetration')
   }
 }
 assert(hits>0)
 assert(b.group.position.x>.06,'Second bottle did not move')
 assert.deepEqual(items.map(o=>o.mode),['rest','rest'])
}
console.log('Bottle volume, inversion, slosh, collisions and settling OK')

function makeJar(z,build=jarBody){
 const group=new T.Group()
 group.position.z=z
 const piece={group:new T.Group(),offset:new T.Vector3(0,0,.05),mass:.78,h:.09,r:.03,shape:[[0,.03]]}
 const jar=build(group,[piece])
 collider(jar)
 jar.play=kind=>jar.sounds.push(kind)
 jar.sounds=[]
 jar.mode='free';jar.quiet=0
 return jar
}
for(const fps of [15,30,60,120]){
 function simulate(items,seconds=4){
   for(let frame=0;frame<fps*seconds;frame++){
     for(const b of items)if(b.mode==='free')advance(b,1/fps,nearby,items,()=>{})
   }
 }
 const gentle=makeJar(.28)
 simulate([gentle])
 assert.equal(gentle.mode,'rest')
 assert(Math.abs(gentle.group.position.z-gentle.h/2)<.002)
 const rolling=makeJar(.075)
 rolling.group.rotation.x=Math.PI/2
 rolling.velocity.x=1.1
 simulate([rolling])
 assert.equal(rolling.mode,'rest')
 assert(rolling.group.position.x>.14)
 const thrown=makeJar(1.5)
 thrown.velocity.z=-4
 simulate([thrown])
 assert.equal(thrown.mode,'broken')
 assert.deepEqual(thrown.sounds,['shatter'])
 assert.equal(thrown.parts[0].mode,'free')
 const shard=thrown.parts[0]
 shard.group.position.z=.1
 assert(nearby(shard).length>0)
 assert(shard.impact,'The first query should reuse the impact area')
 shard.group.position.x+=.6
 assert(nearby(shard).length>0)
 assert.equal(shard.impact,null)
 simulate([shard])
 assert.equal(shard.mode,'rest')
 thrown.reassemble()
 assert.equal(shard.contactFaces,null)
 const target=makeJar(.1265),striker=make(-.22)
 target.mode='home'
 striker.mode='free';striker.mass=.88;striker.velocity.x=6.2
 simulate([striker,target])
 assert.equal(target.mode,'broken','The stationary jar should break when struck')
 const moving=makeJar(.1265),bottle=make(.21)
 moving.velocity.x=2.2
 simulate([moving,bottle])
 assert(bottle.group.position.x>.27)
 assert.equal(moving.mode,'rest')
 const candle=z=>makeJar(z,candleBody)
 const upright=candle(.35)
 simulate([upright])
 assert.equal(upright.mode,'rest')
 assert(Math.abs(upright.group.position.z-.046)<.002)
 assert(upright.sounds.includes('candleGlass'))
 const rollingCandle=candle(.041),still=candle(.046)
 rollingCandle.group.rotation.x=Math.PI/2
 rollingCandle.velocity.x=1.4
 still.group.position.x=.16
 still.mode='home'
 simulate([rollingCandle,still])
 assert(still.group.position.x>.17)
 assert.deepEqual([rollingCandle.mode,still.mode],['rest','rest'])
 const soft=candle(.046),hard=candle(.046)
 soft.onHit(6,'rug');hard.onHit(6,'stone')
 assert.deepEqual([soft.mode,hard.mode],['free','broken'])
 assert(throwSpeed(soft,1)>throwSpeed(gentle,1))
}
console.log('Candle foot, side roll, independent contacts and impact surfaces OK')
console.log('Jar upright support, rolling, breakage and impacts in both directions OK')

function chair(type,x=0,tier=0){
 const group=new T.Group()
 group.position.set(x,0,tier*.072)
 const b=chairBody(group,type,type==='plastic'?1:0,tier)
 collider(b)
 return b
}
for(const fps of [30,60,120]){
 const slide=type=>{
   const b=chair(type)
   b.mode='free';b.quiet=0;b.velocity.y=1
   for(let i=0;i<fps*6&&b.mode==='free';i++)advance(b,1/fps,nearby,[b],()=>{})
   assert.equal(b.mode,'rest')
   assert(Math.abs(b.group.position.z-b.h/2)<.01)
   return b.group.position.y
 }
 assert(slide('office')>slide('dining')+.2)
 const b=chair('kitchen'),jar=makeJar(.1265)
 // Put the jar in the path of the right leg before the chair tips forward.
 jar.group.position.set(.15,.33,.1265);jar.mode='home'
 b.velocity.y=2.4;b.mode='free';b.quiet=0
 for(let i=0;i<fps*4;i++)for(const o of [b,jar])if(o.mode==='free')advance(o,1/fps,nearby,[b,jar],()=>{})
 assert(jar.group.position.y>.45)
 assert.equal(b.mode,'rest')
 assert(overlapsChair(b,b.group.position.x,b.group.position.y,0,1.67,.2))
 assert(!overlapsChair(b,b.group.position.x,b.group.position.y,3,1.67,.2))
}
const stack=[0,1,2,3].map(tier=>chair('plastic',0,tier))
assert.equal(topChair(stack,stack[0]),stack[3])
stack[3].mode='rest'
assert.equal(topChair(stack,stack[0]),stack[2])
stack[2].mode='rest'
stackSlot(stack,stack[3])
assert.equal(stack[3].tier,2)
assert.equal(stack[2].tier,3)
const doors=new Doors(),sideDoor=doors.list[2],seat=chair('dining',3.72)
seat.group.position.y=2.24
doors.chairs=[seat]
sideDoor.open=true
const visitor=new T.Vector3(5,2,1.56)
doors.step(1,visitor)
assert(sideDoor.blocked&&sideDoor.t>0&&sideDoor.t<1)
seat.group.position.y+=2
doors.step(1,visitor)
assert(!sideDoor.blocked&&sideDoor.t===1)
console.log('Chair friction, impacts, walking heights, door swing and stack order OK')

// Hold the jar in front of a thin partition. Test actual swept contacts,
// including turning the handle, rather than only checking the desired pose.
const wall=new T.Mesh(new T.BoxGeometry(4,.01,3))
wall.position.set(0,.9,1)
const scene=[...objects,{m:wall,bounds:new T.Box3().setFromObject(wall)}]
for(const fps of [15,60,120]){
 const camera=new T.PerspectiveCamera(65,1,.03,100)
 camera.position.set(0,0,1)
 camera.rotation.x=Math.PI/2
 const walker={camera,pitch:0,yaw:0,turn:0}
 const held=makeJar(1),target=make(0)
 held.group.position.set(.1,.45,.92)
 target.group.position.set(.08,.69,.92)
 const hand=grip(walker,surroundings(scene,{revision:0}),()=>{})
 hand.begin(held,false)
 const frame=()=>{
   hand.move(held,1/fps,[held,target])
   if(target.mode==='free')advance(target,1/fps,nearby,[held,target],()=>{})
 }
 for(let i=0;i<fps/2;i++)frame()
 const start=held.group.position.clone()
 hand.extension=.83
 frame()
 assert(held.group.position.y>start.y&&held.group.position.y<.78)
 for(let i=0;i<fps;i++)frame()
 assert(target.group.position.y>.73,'The held jar did not push the bottle')
 assert(held.group.position.y<.824,'Crossed the partition')
 hand.inspecting=true;hand.rotate(0,160)
 for(let i=0;i<fps/2;i++)frame()
 assert(Math.abs(held.group.quaternion.x)>.5)
 assert(held.group.position.y<.79,'Rotated through the partition')
 hand.extension=-.25
 for(let i=0;i<fps/2;i++)frame()
 assert(held.group.position.y<start.y)
 assert.equal(held.mode,'held')
 assert(throwSpeed(held,0)<throwSpeed(held,.5)&&throwSpeed(held,.5)<throwSpeed(held,1))
 assert.equal(throwSpeed(held,1),throwSpeed(held,1.5))
}
console.log('Held inertia, reach, wall contacts, pushing, rotation and throw power OK')

const camera=new T.PerspectiveCamera(65,1,.03,100)
camera.position.set(0,-.65,.7)
camera.up.set(0,0,1)
camera.lookAt(0,0,0)
const carried=makeJar(.5),obstacle=make(0)
carried.group.position.y=-.38
const hand=grip({camera,pitch:-.75,yaw:0,turn:0},nearby,()=>{})
hand.begin(carried,false)
assert(!hand.place(carried,[carried,obstacle],objects),'Cannot place on another container')
camera.position.x=3.99
camera.lookAt(3.99,0,0)
assert(!hand.place(carried,[carried],objects),'Cannot place over an edge')
camera.lookAt(3.99,1,.7)
assert.equal(hand.place(carried,[carried],objects),null,'No support in view')
camera.position.x=0
camera.lookAt(0,0,0)
assert(hand.place(carried,[carried],objects))
for(let i=0;i<95&&hand.placing;i++)hand.move(carried,1/60,[carried])
assert.equal(carried.mode,'rest')
assert(carried.group.position.distanceTo(new T.Vector3(0,0,.1275))<.001)
console.log('Placement rejects occupied spots and overhangs, and settles upright OK')
