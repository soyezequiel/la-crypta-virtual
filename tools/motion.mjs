import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {Walker} from '../src/walk.js'

// Replay the 108 frame intervals from the desktop trace (rounded to ms).
// On a flat path the distance and door clock should track real time.
const intervals=[
  70,75,8,79,88,90,100,105,105,107,104,108,105,107,115,103,110,97,
  93,95,90,91,97,97,92,91,93,92,94,97,92,90,113,97,95,92,
  91,89,86,87,85,86,89,85,80,70,65,70,78,92,95,104,90,93,
  92,96,98,101,104,116,118,128,125,126,150,147,149,165,156,165,116,123,
  118,106,110,115,112,113,112,115,109,109,110,110,110,105,108,109,114,105,
  101,94,94,90,90,92,95,106,107,106,104,101,97,96,95,97,95,97
]
const seconds=intervals.reduce((sum,ms)=>sum+ms,0)/1000
let doorTime=0
const doors={
  blocks:()=>false,
  step(dt){
    assert(dt>0&&dt<=1/30+1e-10)
    const first=doorTime===0
    doorTime+=dt
    return first
  }
}
const slow=new Walker(new PerspectiveCamera(),new Uint8Array(300*1250*5).fill(10),doors)
slow.place(['Recorrido',null,[4,0,1.56],[4,1,1.56]])
slow.keys.add('KeyW')
slow.velocity.y=1.78
assert.equal(slow.advance(-.001),false)
assert.equal(slow.advance(0),false)
for(const [i,ms] of intervals.entries())assert.equal(slow.advance(ms/1000),i===0)
assert(Math.abs(doorTime-seconds)<1e-8)
assert(Math.abs(slow.meters-1.78*seconds)<1e-8)
const before=slow.meters
slow.advance(10)
assert(slow.meters-before<=1.78*.2+1e-8)
const wall=slow.camera.position.y+.12
doors.blocks=(x,y)=>y>=wall
slow.advance(.165)
assert(slow.camera.position.y<wall&&slow.camera.position.y>=wall-.015)

for(const hz of [30,60,120]){
  const walker=new Walker(new PerspectiveCamera(),new Uint8Array(300*1250*5).fill(10))
  walker.place(['Movimiento',null,[4,0,1.56],[4,1,1.56]])
  walker.keys.add('KeyW')
  const tick=()=>walker.tick(1/hz)
  tick()
  assert(walker.velocity.y>0&&walker.velocity.y<1)
  for(let i=1;i<hz;i++)tick()
  assert(Math.abs(walker.velocity.y-1.78)<.01)
  assert(walker.gait>.9)
  walker.jump()
  let peak=0,compression=0
  for(let i=0;i<hz;i++){
    tick()
    if(i===Math.floor(hz/2))walker.jump()
    peak=Math.max(peak,walker.lift)
    compression=Math.min(compression,walker.camera.position.z-1.56)
  }
  assert(peak>.48&&peak<.50&&compression<-.015)
  assert.equal(walker.lift,0)
  walker.keys.clear()
  for(let i=0;i<hz*2;i++)tick()
  assert(!walker.settling)
  assert(Math.abs(walker.camera.position.z-1.56)<.0001)
  walker.bodycam=false
  walker.keys.add('KeyD')
  for(let i=0;i<hz;i++)tick()
  assert.equal(walker.camera.rotation.y,0)
  assert.equal(walker.camera.position.z,1.56)
  walker.keys.add('ShiftRight')
  for(let i=0;i<hz;i++)tick()
  assert(Math.abs(walker.velocity.length()-3.68)<.01)
  walker.keys.add('ControlLeft')
  tick()
  assert(walker.camera.position.z<1.56&&walker.camera.position.z>.94)
  for(let i=0;i<hz;i++)tick()
  assert(Math.abs(walker.velocity.length()-.86)<.01)
  assert(Math.abs(walker.camera.position.z-.94)<.0001)
  assert.equal(walker.level,10)
  walker.keys.clear()
  assert(walker.settling)
  for(let i=0;i<hz*2;i++)tick()
  assert(!walker.settling)
  assert.equal(walker.camera.position.z,1.56)
  walker.crouchLocked=true
  for(let i=0;i<hz;i++)tick()
  assert.equal(walker.crouch,1)
  walker.stop()
  assert(!walker.crouching)
  walker.place(['Movimiento',null,[4,0,1.56],[4,1,1.56]])
  assert.equal(walker.crouch,0)
  console.log(hz+' Hz',peak.toFixed(3)+' m',compression.toFixed(3)+' m')
}
