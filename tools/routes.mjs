import fs from 'node:fs'
import { strict as assert } from 'node:assert'
import { PerspectiveCamera } from 'three'
import { Doors } from '../src/doors.js'
import { Walker } from '../src/walk.js'

const views = JSON.parse(fs.readFileSync('public/views.json'))
const doors=new Doors([],JSON.parse(fs.readFileSync('public/house.json')).openings)
doors.list[0].open=false
doors.step(1,{x:7,y:10,z:4.95})
const walker = new Walker(new PerspectiveCamera(), fs.readFileSync('public/walk.bin'),doors)
function checkPlacement(view){
  let [,time,[x,y,z]]=view
  if(time===340){y=29.2;z=2.92}
  const floor=Math.round((z-1.56+.4)*25)
  let best=Infinity,point
  for(let i=-28;i<=28;i++)for(let j=-28;j<=28;j++){
    const level=walker.height(x+i/25,y+j/25,floor)
    if(level===null)continue
    const cost=i*i+j*j+2*(level-floor)**2
    if(cost<best){best=cost;point=[x+i/25,y+j/25,level]}
  }
  walker.place(view)
  assert.deepEqual([walker.camera.position.x,walker.camera.position.y,walker.level],point)
}
for(const view of views)checkPlacement(view)
const height=walker.height
walker.height=(x,y,floor)=>x===0&&y===0?floor+1:x===-.04&&y===-.04?floor:null
checkPlacement(['Tie',null,[0,0,1.56],[1,1,1.56]])
walker.height=height
const id=(x,y,z)=>z*375000+y*300+x
const pt=k=>[k%300,Math.floor(k/300)%1250,Math.floor(k/375000)]
function at(i){
  walker.place(views[i-1])
  const p=walker.camera.position
  return id(Math.round((p.x+1)*25),Math.round((p.y+11)*25),walker.level)
}
const start=at(8)
const links=new Map([[start,null]])
for(const curr of links.keys()){
  const [x,y,z]=pt(curr)
  for (const [i,j] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
    const k=walker.height(i/25-1,j/25-11,z)
    if(k===null)continue
    const next=id(i,j,k)
    if(!links.has(next))links.set(next,curr)
  }
}
const separate=[]
for(let i=1;i<=views.length;i++){
  if(!links.has(at(i)))separate.push(i)
}
console.log(links.size,'celdas conectadas. Con la puerta del anexo cerrada queda aparte',separate)
assert.deepEqual(separate,[43])
// Verify the actual aisles, without letting Walker.place snap to a nearby room.
for(const [x,y] of [[8.36,13.77],[8.12,14.82],[7.63,16.18],[9.16,15.72]]){
  assert(links.has(id(Math.round((x+1)*25),Math.round((y+11)*25),95)),`Cocina inaccesible en ${x}, ${y}`)
}
for(const [x,y] of [[9.58,14.53],[8.65,15.7],[9.72,15.93],[7.99,16.86]]){
  assert.equal(walker.height(x,y,95),null)
}
views.push(['Hornallas',null,[9.16,15.72,4.96],[9.72,15.92,4.32]])
for(const i of [3,12,23,27,46,41,42,32,views.length]){
  const route=[]
  for(let k=at(i);k!==null;k=links.get(k))route.push(pt(k))
  console.log(views[i-1][0],(route.length/25).toFixed(2),'m desde el hall')
  const test=route.reverse()
  // 1/25 m at a time, including every turn on the two staircases
  walker.place(views[7])
  walker.camera.position.x=test[0][0]/25-1
  walker.camera.position.y=test[0][1]/25-11
  for(let j=1;j<test.length;j++){
    const [x,y,z]=test[j],prev=test[j-1]
    const dx=x-prev[0],dy=y-prev[1]
    walker.yaw=Math.atan2(dx,dy)
    walker.velocity.set(dx*1.78,dy*1.78)
    walker.keys.add('KeyW')
    walker.tick(.04/1.78)
    assert.equal(walker.level,z)
    assert(Math.abs(walker.camera.position.x-(x/25-1))<.001)
    assert(Math.abs(walker.camera.position.y-(y/25-11))<.001)
  }
}
walker.place(views[7])
walker.yaw=Math.PI/2
walker.keys.add('KeyW')
for(let i=0;i<400;i++)walker.tick(1/60)
assert(walker.camera.position.x<10.2)
const end=walker.camera.position.x
walker.tick(.05)
assert.equal(end,walker.camera.position.x)
console.log('Colisión contra pared verificada')

