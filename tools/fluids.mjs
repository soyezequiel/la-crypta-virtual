import assert from 'node:assert/strict'
import {fluidQuality,waves,discharge,pour,waterJet,coffeeJet,serving,depthAt,wallRadius,drinkingAngle} from '../src/fluid-physics.js'

const capable={hardwareConcurrency:12,deviceMemory:8}
for(const [device,software] of [[{hardwareConcurrency:4}],[{deviceMemory:4}],[capable,true]]){
 assert.equal(fluidQuality(device,software)('high',.016,true),false)
}
const enabled=fluidQuality(capable)
assert(!enabled('performance',.016,true))
for(let i=0;i<200;i++)assert(enabled('balanced',1/60,true))
for(let i=0;i<20;i++)assert(enabled('high',1,false))
for(const dt of [1/18,.23]){
 const choose=fluidQuality({})
 for(let t=0;t<2;t+=dt)assert(choose('high',dt,true))
 for(let i=0;i<55;i++)choose('high',dt,true)
 assert(!choose('high',1/60,true))
 assert(choose('balanced',1/60,true))
}

assert(Math.abs(depthAt(1)-.067)<1e-6)
assert(Math.abs(serving*1e6-234)<1)
assert(drinkingAngle(1)<drinkingAngle(2/3))
assert(drinkingAngle(2/3)<drinkingAngle(1/3))
assert(drinkingAngle(.1)>1)
for(const fraction of [1/3,2/3,1]){
 const depth=depthAt(fraction)
 let volume=0
 for(let i=0;i<500;i++){
  const dz=(depth-.012)/500
  volume+=Math.PI*wallRadius(.012+(i+.5)*dz)**2*dz
 }
 assert(Math.abs(volume/serving-fraction)<.0001)
}
for(const jet of [waterJet,coffeeJet]){
 assert.equal(pour(jet.start+.003,jet).level,0)
 let last=0
 for(let i=0;i<=450;i++){
  const {t,flight,level,impact}=pour(jet.start+i/100,jet)
  assert(level>=last&&level<=discharge(t,jet))
  assert(impact>=0&&Number.isFinite(impact))
  assert(Math.abs(jet.speed*flight+4.905*flight**2+depthAt(level)-jet.height)<.00001)
  last=level
 }
 assert.equal(last,1)
 const field=waves(),cold=jet===waterJet
 const {impact}=pour(jet.start+1,jet)
 field.step(.04,.04,cold,0,0,0,impact)
 assert(field.modes.some(m=>m.m===0&&m.z!==0))
 assert.equal(field.modes.some(m=>m.m===2&&m.z!==0),!cold)
 for(let i=0;i<180;i++)field.step(1/60,.067,cold,0,0,0,0)
 assert(field.modes.every(m=>m.z===0&&m.v===0))
}
// Fixed acceleration followed by free decay must agree across refresh rates.
function sample(hz){
 const field=waves()
 for(let i=0;i<hz/2;i++)field.step(1/hz,.05,true,i<hz/5?1:0,0,0,0)
 return field.modes.reduce((h,m)=>h+m.z*m.rim,0)
}
assert(Math.abs(sample(30))>1e-4)
assert(Math.abs(sample(30)-sample(120))<1e-8)
// A full cup of cold water sloshes after braking, then settles completely.
for(const hz of [30,60,90,120,144,240]){
 const field=waves(),depth=depthAt(1)
 let moving,peak=0
 for(let i=0;i<Math.round(2.3*hz);i++){
  moving=field.step(1/hz,depth,true,0,i/hz<.12?1.55:0,0,0)
  const rim=field.modes.reduce((sum,m)=>sum+m.z*m.rim,0)
  peak=Math.max(peak,Math.abs(rim))
  if(i===hz)assert(moving,'Water stopped too early at '+hz+' Hz')
 }
 assert(peak>.007&&peak<.0085)
 assert.equal(moving,false,'Water still moving at '+hz+' Hz')
 assert(field.modes.every(m=>m.z===0&&m.v===0))
 // A new impulse must wake the liquid from rest.
 assert(field.step(1/hz,depth,true,1,0,0,0))
}
console.log('Liquid quality, volume, jet flight, impacts, damping and frame independence OK')
