import assert from 'node:assert/strict'
import {rack,poolTable,settled} from '../src/billiards.js'

const rebound={vx:-1.75,vy:-.4},scratch={vx:1.328,vy:-1.536}
function shot(hz,impulse){
  let now=0
  const hits=[]
  const table=poolTable({clock:()=>now,hit:kind=>hits.push(kind)})
  table.play(rack(),impulse)
  for(let frame=1;table.moving;frame++){
    now=frame*1000/hz
    assert(now<6000,'La mesa debe volver al reposo')
    table.update()
  }
  return {balls:table.balls,hits}
}
for(const impulse of [rebound,scratch,{vx:-2.55,vy:0}]){
  const reference=shot(60,impulse)
  assert.deepEqual(reference.balls,settled(rack(),impulse))
  if(impulse===rebound)assert(reference.hits.includes('resin')&&reference.hits.includes('rail'))
  if(impulse===scratch)assert(reference.hits.includes('pocket')&&reference.balls[0].z<3.4)
  for(const hz of [24,30,60,90,120,144,165,240]){
    assert.deepEqual(shot(hz,impulse),reference)
  }
}

let now=0
const hits=[]
const a=poolTable({clock:()=>now,hit:kind=>hits.push(kind)})
const b=poolTable({clock:()=>now})
a.play(rack(),rebound)
for(now of [2,17,31,109,172,293,635])a.update()
b.play(rack(),rebound,now)
assert.deepEqual(a.balls,b.balls)
const before=hits.length
now+=60000
a.update()
assert.equal(hits.length,before)
assert.deepEqual(a.balls,settled(rack(),rebound))
assert(!a.moving)
b.play(rack(),scratch,60000)
assert(b.reset)
assert(b.shoot())
assert.deepEqual(b.balls,rack())
console.log('Billar · mismas bolas e impactos de 24 a 240 Hz, incorporación tardía, pausa y rearme OK')
