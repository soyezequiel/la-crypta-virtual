import {bindExpression} from '../src/multiplayer/avatars/capabilities/expression.js'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {bindGait,armRelaxation} from '../src/multiplayer/avatars/capabilities/gait.js'

const hip=new Group(),ankle=new Group()
hip.position.y=.84
ankle.position.y=.17
function measure(fps,speed,yaw=0) {
  const advance=bindGait(hip,ankle)
  let planted,peak=0,switches=0,previous,stanceFrames=0
  const position={x:0,y:0}
  for(let i=0;i<=fps*4;i++) {
    position.y=speed*i/fps
    const pose=advance(i/fps,position,yaw,true,0,false,0)
    assert(Number.isFinite(pose.rise) && Number.isFinite(pose.swing))
    if(i<fps)continue
    if(previous!==undefined && previous*pose.step<0)switches++
    previous=pose.step
    peak=Math.max(peak,pose.left.height)
    const contact=pose.left.lift===0
    const world=position.y+pose.left.travel*Math.cos(yaw)
    if(contact && planted!==undefined){
      assert(Math.abs(world-planted)<.00025,'foot should stay on the ground through stance')
      stanceFrames++
    }
    planted=contact?world:undefined
  }
  assert(stanceFrames>fps*.55)
  for(let i=1;i<=fps;i++)advance(4+i/fps,position,yaw,false,0,false,0)
  const idle=advance(5.1,{x:40,y:50},0,true,0,false,0)
  assert.equal(idle.walk,0,'a teleport should not generate a step')
  assert.equal(idle.rise,0)
  return {peak,switches}
}
for(const fps of [24,30,60,120]){
  const stroll=measure(fps,.85),walk=measure(fps,1.78),run=measure(fps,3.68)
  assert(run.peak>walk.peak*1.5)
  assert(run.switches>walk.switches && walk.switches>stroll.switches)
  measure(fps,-1.2)
  measure(fps,1.2,Math.PI)
}
const advance=bindGait(hip,ankle)
let lateral=0
for(let i=0;i<90;i++){
  const pose=advance(i/30,{x:i/30,y:0},0,true,0,false,0)
  assert(Math.abs(pose.left.travel)<.001)
  lateral=Math.max(lateral,Math.abs(pose.left.side))
}
assert(lateral>.08)
assert.equal(armRelaxation(hip,ankle),0)
ankle.position.x=.61
assert(armRelaxation(hip,ankle)>.45)
console.log('OK · zancadas, apoyo, retroceso, carrera, desplazamiento lateral y postura a 24–120 FPS')

// Repeated syllables should make one asymmetric gesture with a trailing wrist.
for(const fps of [24,30,60,120]){
  const actor=bindExpression()
  let previous=0,peak=0,trailing=false,settled
  for(let i=0;i<=fps*2;i++){
    const t=i/fps
    const p=actor(1/fps,t,t<.68 && Math.cos(t*30)>-.2 ? .7 : 0,1)
    const reach=Math.max(p.left,p.right)
    const wrist=Math.max(p.leftWrist,p.rightWrist)
    assert(Math.abs(reach-previous)<.22)
    if(reach>.3)assert(Math.min(p.left,p.right)<reach*.25)
    if(wrist>reach+.06)trailing=true
    peak=Math.max(peak,reach)
    previous=reach
    settled=wrist
  }
  assert(peak>.48 && trailing && settled<.01)
}
