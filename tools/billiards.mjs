import assert from 'node:assert/strict'
import {rack,matchRack,poolTable,settled,billiards,cueShot,predictShot} from '../src/billiards.js'
import {Matrix4,Scene,Vector3} from 'three'

// A translated and rotated table must use the same authored coordinates for
// the felt shader, the hit test and the rendered ball instances.
{
  const scene=new Scene(),poolInverse=new Matrix4()
  const home={poolInverse,poolVisible:{value:true},materials:Array(124).fill({base:[1,1,1]}),night:{value:0}}
  const table=billiards(scene,home,{rod(){},add(){}},{roll(){}})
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
  // Reopen pre-fix snapshots without altering them. All six pockets must
  // catch the sphere inside the linen, including on a rotated table.
  const [balls,shadows]=scene.children,matrix=new Matrix4()
  const snapshot=rack()
  for(const [i,ball] of snapshot.entries()){
    Object.assign(ball,{x:[2.352,3.418,4.484][i%3],y:i<3?5.087:6.189,z:3.28475,fall:.35})
  }
  table.restore(snapshot)
  for(const [i,b] of snapshot.entries()){
    assert.equal(b.z,3.28475)
    assert.equal(table.balls[i].z,3.629)
    balls.getMatrixAt(i,matrix)
    const p=new Vector3().setFromMatrixPosition(matrix).applyMatrix4(balls.matrixWorld).applyMatrix4(poolInverse)
    assert(Math.abs(p.x-b.x)<1e-5)
    assert(Math.abs(p.z-(i===6?3.687:3.629))<1e-5)
    assert(p.y>(i<3?4.912:6.29)&&p.y<(i<3?4.986:6.365))
    shadows.getMatrixAt(i,matrix)
    assert.equal(matrix.getMaxScaleOnAxis(),0)
  }
  table.restore(rack())
  shadows.getMatrixAt(0,matrix)
  assert.equal(matrix.getMaxScaleOnAxis(),1)
  const repeats=rack()
  for(const i of [6,5,4,3,2]){
    repeats[i]=snapshot[0]
    table.restore(repeats)
    balls.getMatrixAt(6,matrix)
    assert(Math.abs(matrix.elements[14]-3.629)<1e-5)
    balls.getMatrixAt(i,matrix)
    if(i===2)assert.equal(matrix.getMaxScaleOnAxis(),0)
    else assert(Math.abs(matrix.elements[14]-(3.629+.058*(6-i)))<1e-5)
  }
}

const rebound={vx:-1.75,vy:-.4},scratch={vx:1.328,vy:-1.536}
{
  const table=poolTable(),target=table.balls[5]
  const original=structuredClone(table.balls)
  for(const invalid of [0,11,NaN,2.5])assert.equal(table.shoot(target,invalid),false)
  const weak=predictShot(table.balls,cueShot(table.balls,target,1))
  const strong=predictShot(table.balls,cueShot(table.balls,target,6))
  assert.deepEqual(weak.object[1],settled(original,cueShot(original,target,1))[5])
  assert.equal(strong.white[1].kind,'contact')
  assert.equal(strong.object.length,2)
  assert.equal(strong.object[1].kind,'rail')
  assert.equal(strong.object[1].y,5.142)
  const bank={vx:2.49,vy:.218},bankRecord={}
  settled(original,bank,bankRecord)
  assert(bankRecord.first,'La blanca llega a otra bola después de rebotar')
  const bankGuide=predictShot(original,bank)
  assert.equal(bankGuide.white.length,2)
  assert.equal(bankGuide.white[1].kind,'rail')
  assert.deepEqual(bankGuide.object,[])
  const opening=predictShot(matchRack(),{vx:-2.55,vy:0})
  assert.equal(opening.object.length,2)
  assert.equal(opening.object[1].kind,'contact')
  assert.deepEqual(table.balls,original)
  for(const balls of [rack(),matchRack()]){
    table.restore(balls)
    for(let level=1;level<=10;level++){
      const shot=cueShot(balls,target,level)
      assert(Math.abs(Math.hypot(shot.vx,shot.vy)-(1.29+.14*(level-1)))<1e-8)
      table.onShot=actual=>{assert.deepEqual(actual,shot);return true}
      assert(table.shoot(target,level))
      const guide=predictShot(balls,shot)
      assert.equal(guide.white.length,2)
      assert.equal(guide.object.length,guide.white[1].kind==='contact'?2:0)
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
  if(impulse===scratch){
    assert(reference.hits.includes('pocket'))
    assert.equal(reference.balls[0].fall,.35)
    assert.equal(reference.balls[0].z,3.629)
  }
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
