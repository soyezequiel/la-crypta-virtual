import assert from 'node:assert/strict'
import {rack,matchRack,poolTable,settled,billiards,cueShot,predictShot} from '../src/billiards.js'
import {Matrix4,Scene,Vector3} from 'three'

// A translated and rotated table must use the same authored coordinates for
// the felt shader, the hit test and the rendered ball instances.
{
  const scene=new Scene(),poolInverse=new Matrix4()
  const home={poolInverse,poolVisible:{value:true},materials:Array(124).fill({base:[1,1,1]}),night:{value:0}}
  const table=billiards(scene,home,{rod(){}},{roll(){}})
  const move=new Matrix4().makeRotationZ(.34).setPosition(-1,4,.2875)
  table.move(move,.34)
  scene.updateMatrixWorld()
  assert.equal(table.inverse,poolInverse)
  const bed=new Vector3(3.418,5.638,3.856)
  for(const mesh of scene.children){
    const point=bed.clone().applyMatrix4(mesh.matrixWorld).applyMatrix4(poolInverse)
    assert(point.distanceTo(bed)<1e-6)
  }
  for(const hidden of [true,false]){
    table.move(move,.34,hidden)
    assert.equal(home.poolVisible.value,!hidden)
    assert(scene.children.every(mesh=>mesh.visible===!hidden))
  }
}

const rebound={vx:-1.75,vy:-.4},scratch={vx:1.328,vy:-1.536}
{
  const table=poolTable(),target=table.balls[5]
  const original=structuredClone(table.balls)
  for(const invalid of [0,11,NaN,2.5])assert.equal(table.shoot(target,invalid),false)
  const weak=predictShot(table.balls,cueShot(table.balls,target,1))
  const strong=predictShot(table.balls,cueShot(table.balls,target,6))
  assert.equal(weak.object.filter(p=>p.kind==='rail').length,0)
  assert.equal(strong.object.filter(p=>p.kind==='rail').length,2)
  assert.deepEqual(table.balls,original)
  for(const balls of [rack(),matchRack()]){
    table.restore(balls)
    for(let level=1;level<=10;level++){
      const shot=cueShot(balls,target,level)
      assert(Math.abs(Math.hypot(shot.vx,shot.vy)-(1.29+.14*(level-1)))<1e-8)
      table.onShot=actual=>{assert.deepEqual(actual,shot);return true}
      assert(table.shoot(target,level))
      const guide=predictShot(balls,shot),record={}
      const end=settled(balls,shot,record)
      for(const [path,index] of [[guide.white,0],[guide.object,record.first]]){
        if(index===undefined){assert.equal(path.length,0);continue}
        assert.equal(path.at(-1).x,end[index].x)
        assert.equal(path.at(-1).y,end[index].y)
        assert.equal(path.at(-1).kind==='pocket',!!end[index].fall)
      }
    }
  }
  assert.equal(predictShot(rack(),scratch).white.at(-1).kind,'pocket')
}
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
