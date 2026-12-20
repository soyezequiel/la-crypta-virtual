import assert from 'node:assert/strict'
import {rack,advance} from '../src/billiards.js'

function shot(hz,vx,vy){
  const balls=rack(),hits=[]
  Object.assign(balls[0],{vx,vy})
  let frames=0
  while(advance(balls,1/hz,kind=>hits.push(kind))){
    assert(++frames<6*hz,'La mesa debe volver al reposo')
  }
  return {balls,hits}
}
const reference=shot(60,-1.75,-.4)
assert(reference.hits.includes('resin')&&reference.hits.includes('rail'))
for(const hz of [24,30,60,120,144]){
  const {balls,hits}=shot(hz,-1.75,-.4)
  assert.deepEqual(hits,reference.hits)
  for(const [i,b] of balls.entries()){
    const ref=reference.balls[i]
    assert(Math.hypot(b.x-ref.x,b.y-ref.y)<.012)
    assert(!b.vx&&!b.vy)
  }
  const scratch=shot(hz,1.328,-1.536)
  assert(scratch.hits.includes('pocket'))
  assert(scratch.balls[0].z<3.4)
}
console.log('Billar · impactos, bandas, troneras y reposo de 24 a 144 Hz OK')
