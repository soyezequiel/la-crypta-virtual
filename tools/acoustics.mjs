import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Vector2} from 'three'
import {airCurrent,cupMotion} from '../src/cup-motion.js'
import {Doors} from '../src/doors.js'
import {Walker} from '../src/walk.js'
import {roomAt,floorAt,portals,doorRoom,objectRoom} from '../src/acoustics.js'

const {openings}=JSON.parse(readFileSync('public/house.json'))
const doors=new Doors([],openings)
const walker=new Walker(new PerspectiveCamera(),readFileSync('public/walk.bin'),doors)
const levels=portals(doors)
for(const [x,y,h,room,material] of [
  [4,5,3.12,'salon','wood'],[8.5,10.4,3.92,'stairs','timber'],
  [8.5,11.6,2.84,'stairs','tile'],[3.4,13.4,3.4,'dining','rug'],
  [1.25,18.6,1.36,'garden','stone'],[4,28,1.36,'garden','grass'],
  [7.1,8,0,'checker','tile'],[1.4,8,0,'garage','concrete'],
  [3.59,5.78,0,'passage','tile'],[4.51,2.86,0,'annex','tile'],
  [5.36,6.93,0,'storage','tile'],
  [8.3,18,6.08,'garden','tile'],[5.3,11,6.12,'bathB','tile']
]){
  assert.equal(roomAt(x,y,h),room)
  assert.equal(floorAt(x,y,h),material)
}
for(const [name,,[x,y,z]] of JSON.parse(readFileSync('public/views.json'))){
  const routes=levels(roomAt(x,y,z-1.56))
  for(const source of ['garden','street','studio','dining'])assert(routes.get(source)>0,name)
}
const clear={x:0,y:0,z:20}
const door=id=>doors.list.find(d=>d.parts[0].id===id)
const kitchen=door('kitchen')
for(const side of ['kitchen','hall'])assert.equal(doorRoom(kitchen.parts[0],kitchen.floor,side),side)
assert.notEqual(doorRoom(kitchen.parts[0],kitchen.floor,'garage'),'garage')
assert.equal(objectRoom({x:3.41,y:5,z:3.42}),'salon')
assert.equal(objectRoom({x:4,y:2,z:6.14}),'bathA')
assert.equal(objectRoom({x:3.41,y:5,z:.11}),'passage')
const draft=airCurrent(doors)
const breeze=()=>draft({x:8.28,y:14.04,z:7.32},2,1,new Vector2()).length()
const openAir=breeze()
door('terraceL').open=false
doors.step(.33,clear)
const midAir=breeze()
doors.step(.5,clear)
assert(openAir>midAir&&midAir>breeze()&&openAir>breeze()*4)
door('terraceL').open=true
doors.step(1,clear)
for(const hz of [30,60,120]){
  walker.place(['',null,[4.32,8.09,1.56],[2.21,8.09,1.56]])
  const model=cupMotion(walker)
  walker.vz=0
  model.update(1/hz,true,1)
  let peak=0
  for(let i=0;i<4*hz;i++){
    walker.vz=i/hz<6.24/9.81?3.12-9.81*i/hz:0
    model.update(1/hz,true,1)
    peak=Math.max(peak,model.wave.length())
  }
  assert(peak>.0006&&peak<=.008501)
  assert.equal(model.wave.length(),0)
}
const events=[]
doors.onMotion=(d,event)=>events.push(event)
const gate=door('left')
gate.open=true
doors.step(1,clear)
gate.open=false
for(let i=0;i<180;i++)doors.step(1/60,{x:1.61,y:3.35,z:1.56})
assert(gate.blocked)
doors.step(1,clear)
assert.deepEqual(events,['unlatch','open','swing','blocked','swing','close'])
// Opening into storage places the leaf across the narrow front passage.
door('annex').open=true
doors.step(1,clear)
const blocked=levels('passage').get('annex')
door('annex').open=false
doors.step(1,clear)
assert(levels('passage').get('annex')>blocked)
door('annex').open=true
doors.step(1,clear)
for(const [id,listener,source] of [
  ['gardenL','dining','garden'],['wash','wash','garden'],['terraceL','office','garden'],
  ['main','hall','street'],['kitchen','kitchen','studio'],['garage','garage','checker']
]){
  const d=door(id)
  const open=levels(listener).get(source)
  d.open=false;doors.step(.33,clear)
  const partial=levels(listener).get(source)
  doors.step(1,clear)
  const closed=levels(listener).get(source)
  assert(open>partial&&partial>closed,id+' '+[open,partial,closed])
  d.open=true;doors.step(1,clear)
}
const steps=[]
walker.onFootfall=(...args)=>steps.push(args)
walker.place(['',null,[4.32,8.09,1.56],[2.21,8.09,1.56]])
walker.keys.add('KeyW')
for(let i=0;i<70;i++)walker.tick(1/60)
assert.deepEqual(steps.map(s=>s[1]),[1,-1])
walker.jump()
for(let i=0;i<38;i++)walker.tick(1/60)
assert.equal(steps.length,2)
walker.tick(1/60)
assert.equal(steps.length,3)
assert(steps[2][2]>3)
walker.place(['',null,[1.62,5,1.56],[1.62,.1,1.56]])
walker.keys.add('KeyW')
for(let i=0;i<120;i++)walker.tick(1/60)
const count=steps.length
for(let i=0;i<120;i++)walker.tick(1/60)
assert.equal(steps.length,count)
console.log('Surfaces, portal paths, blocked swing, foot contacts and landing OK')
