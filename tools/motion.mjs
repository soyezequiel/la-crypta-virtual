import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {Walker} from '../src/walk.js'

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
