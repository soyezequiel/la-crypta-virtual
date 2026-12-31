import {PerspectiveCamera} from 'three'
import {Walker,acceleration} from '../src/walk.js'
import {Doors} from '../src/doors.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const doors=new Doors([],JSON.parse(fs.readFileSync('public/house.json')).openings,fs.readFileSync('public/sight.bin'))
const w=new Walker(new PerspectiveCamera(),fs.readFileSync('public/walk.bin'),doors)
function set(i,open){
 const d=doors.list[i]
 d.open=open
 doors.step(1,{x:10,y:12,z:1.56})
 assert.equal(d.t,+open)
}
function cross(a,b,expected=true,z=1.56){
 const [x,y]=a,[u,v]=b
 w.place(['test',null,[x,y,z],[u,v,z]])
 const p=w.camera.position
 assert(Math.hypot(p.x-x,p.y-y)<.04,'invalid start '+a+' '+p.toArray())
 w.keys.add('KeyW')
 // Steps lost to acceleration from rest, sampled at 60 Hz.
 const n=Math.ceil(Math.hypot(u-x,v-y)*60/1.78+1/Math.expm1(acceleration/60))
 for(let i=0;i<n;i++)w.tick(1/60)
 assert.equal(Math.hypot(p.x-u,p.y-v)<.05,expected,a+' -> '+b+' ended at '+p.toArray())
}
function both(a,b,...args){cross(a,b,...args);cross(b,a,...args)}
both([4.32,8.09],[2.21,8.09])
assert.equal(doors.list[0].open,false)
both([3.59,8.09],[3.59,2.84])
both([3.59,2.84],[7.185,2.84])
for(const [x,y] of [[3.17,4.41],[4.724,3.24],[5.48,.63]])assert.equal(w.height(x,y,10),null)
set(0,true)
both([3.53,5.8],[3.53,3.36],false)
both([3.55,4.6],[4.64,4.6])
set(0,false)
both([3.53,5.8],[3.53,3.36])
both([3.55,4.6],[4.64,4.6],false)
both([1.62,5],[1.62,.1],false)
set(1,true)
assert.equal(doors.list[1].twin.t,0)
both([1.22,5],[1.22,.1])
both([2.02,5],[2.02,.1],false)
set(doors.list.indexOf(doors.list[1].twin),true)
both([1.62,5],[1.62,.1])
both([1.45,2.13],[3.55,2.13],false)
set(2,true)
both([1.45,2.13],[3.55,2.13])
both([3.51,2.92],[7.32,2.92])
both([1.34,17.52],[1.34,19.57],true,2.92)
both([3.42,21.64],[7.65,21.64],true,2.92)
both([6.68,21.46],[6.68,23.28],true,2.92)
const indexOf=id=>doors.list.findIndex(d=>d.parts[0].id===id)
for(const open of [false,true]){
 set(indexOf('storage'),open)
 both([5.401,8.08],[5.401,6.94],open)
}
for(const [x,y] of [[5.364,6.329],[5.49,5.86],[6.085,5.925]])assert.equal(w.height(x,y,10),null)
// The upstairs bathroom door now swings towards the shower on the right.
for(const open of [false,true]){
 set(indexOf('bathB'),open)
 both([5.21,9.56],[5.21,11.26],open,7.64)
}
both([5.21,11.26],[5.11,12.17],true,7.64)
for(const [x,y] of [[4.39,11.28],[6.01,11.67],[5.98,12.35],[5.09,12.58],[5.92,10.66]])
 assert.equal(w.height(x,y,162),null)
// Bedroom by the lightwell. Reach the bedside along the open door and desk.
both([7.24,6.96],[7.24,5.55])
both([7.24,5.55],[7.4,4.96])
for(const [x,y] of [[7.52,4.16],[6.78,4.92],[8.21,5.07]])assert.equal(w.height(x,y,10),null)
// From the hall through the diagonal gap between the poufs and out to the lightwell.
both([7.44,8.28],[8.38,8.28])
both([8.38,8.28],[9.56,7.23])
const patio=indexOf('patio')
for(const open of [false,true]){
 set(patio,open)
 both([9.56,7.23],[9.56,4.28],open)
}
cross([9.56,5.03],[10.62,5.03],false)
assert(w.camera.position.x>9.95&&w.camera.position.x<10.05)
for(const [x,y] of [[8.48,7.19],[9.61,8.23],[9.61,9.05]])assert.equal(w.height(x,y,10),null)
set(patio,false)
// With the door shut, only the fixed wall blocks the former recess beside the WC.
set(indexOf('wc'),false)
cross([8.5,7.4],[8.5,8.5],false,4.96)
assert.equal(w.height(8.5,8.5,95),null)
set(indexOf('wc'),true)
const kitchen=indexOf('kitchen')
assert.equal(indexOf('swingKitchen'),-1)
for(const open of [false,true]){
 set(kitchen,open)
 both([7.58,11.54],[7.58,13.74],open,4.96)
 both([8.06,14.06],[8.06,15.39],true,4.96)
}
assert.equal(indexOf('streetP'),-1)
const gate=indexOf('streetL')
assert.equal(doors.list[gate].twin,doors.list[indexOf('streetR')])
for(const open of [true,false]){
 set(gate,open)
 set(indexOf('streetR'),open)
 for(const x of [3.58,4.5,5.48])assert(doors.blocks(x,-5.78,10))
 assert.equal(doors.blocks(1.74,-5.78,10),!open)
}
const library=indexOf('library'),frontBath=indexOf('bathA')
assert.equal(doors.list[library].open,false)
both([6.92,4.139],[3.39,4.139],true,7.64)
for(const open of [false,true]){
 set(library,open)
 both([3.69,4.139],[2.35,4.139],open,7.64)
 set(frontBath,open)
 both([5.72,4.132],[5.72,2.292],open,7.64)
}
for(const [x,y] of [[3.67,2.67],[3.53,1.58],[3.56,.942],[6.03,1.42],[5.21,.598]])
 assert.equal(w.height(x,y,162),null)
both([8.31,13.69],[8.31,16.94],true,7.64)
// A full-width path behind the chairs, with both sides protected.
both([7.03,15.63],[9.78,15.63],true,7.64)
for(const edge of [6.1,10.7])cross([8.31,15.63],[edge,15.63],false,7.64)
// The player stops inside the railing, even when walking straight out.
cross([8.31,16.76],[8.31,18.93],false,7.64)
assert(w.camera.position.y<=17.03)
for(const x of [7.1,8.31,9.67])for(const y of [17.6,18.35,18.93])
 assert.equal(w.height(x,y,162),null)
set(indexOf('terraceL'),false)
both([8.31,13.69],[8.31,16.94],false,7.64)
cross([1.81,4.83],[1.81,3.02],false,7.64)
set(indexOf('miniL'),true)
set(indexOf('miniR'),true)
cross([1.81,4.83],[1.81,3.02],true,7.64)
cross([1.81,3.02],[1.81,4.83],true,8)
doors.list[1].open=false
doors.step(1,{x:1.61,y:3.35,z:1.56})
assert(doors.list[1].blocked&&doors.list[1].t>0)
// Every group must be selectable on a real floor and must clear its own threshold.
const failures=[]
for(const [i,d] of doors.list.entries()){
 if(d.twin)set(doors.list.indexOf(d.twin),true)
 const p=d.parts[0],a=-p.rest*p.turn*Math.PI/2
 const r=Math.hypot(p.dx,p.dy),u=(p.dx*Math.cos(a)-p.dy*Math.sin(a))/r,v=(p.dx*Math.sin(a)+p.dy*Math.cos(a))/r
 const x=p.x+u*r*.5*d.parts.length,y=p.y+v*r*.5*d.parts.length
 const k=Math.round((d.floor+.4)*25)
 for(const opened of [false,true]){
   set(i,opened)
   assert.equal(doors.blocks(x,y,k),!opened,p.id+' collision')
   let selected=false
   for(const side of [1,-1])for(const offset of [0,.23,-.23,.45,-.45])for(const range of [1.4,1.1,.8,.54,.38]){
     if(selected)continue
     const cx=x+v*range*side+u*offset,cy=y-u*range*side+v*offset
     const level=w.height(cx,cy,k)
     if(!level)continue
     w.camera.position.set(cx,cy,level/25+1.16)
     w.yaw=Math.atan2(x-cx,y-cy)
     if(doors.nearby(w.camera,w.yaw)!==d)continue
     doors.toggle(w)
     doors.step(1.1,w.camera.position)
     selected=d.t===Number(!opened)
     set(i,opened)
   }
   if(!selected)failures.push([p.id,opened])
 }
 set(i,!!p.rest)
}
assert.deepEqual(failures,[])
const props=new Doors()
props.addBarrier([6.71,31.31,1.8],[6.71,31.31,1.8],.29)
assert.equal(props.blocks(6.71,31.31,44),true)
assert.equal(props.blocks(6.71,31.82,44),false)
assert.equal(props.blocks(6.71,31.31,95),false)
console.log(doors.list.length,'grupos accionables en ambos estados')
console.log('Cruces en ambos sentidos, hojas cerradas y protección al cerrar OK')
