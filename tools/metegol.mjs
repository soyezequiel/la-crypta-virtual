import assert from 'node:assert/strict'
import {Matrix4,Object3D,PerspectiveCamera,Vector3} from 'three'
import {mock} from 'node:test'
import {ballStart,metegolPlay,impactTime,rows,playerLean,rodHeight,ballRadius} from '../src/metegol-play.js'
import {playthings} from '../src/playthings.js'

globalThis.innerWidth=960
globalThis.innerHeight=600
const camera=new PerspectiveCamera(65,innerWidth/innerHeight,.03,120)
camera.up.set(0,0,1)
const rest=new Vector3(9.721,19.129,0)
const shaft=new Object3D(),ball=new Object3D()
shaft.position.copy(rest)
ball.position.copy(rest)
const game=metegolPlay(shaft,ball),events=[]
const sound={enable(){},game(name,p){events.push({name,p:p.clone()})}}
const controls=playthings(camera,{hidden:true},{},{},{},sound,{resetView(){}},()=>{},{},game)

// Transform the stationary ball into toe space. Check contact against the
// rounded box rather than just testing that the timer has expired.
{
  const clock=mock.method(performance,'now',()=>1000)
  try{game.kick(sound)}finally{clock.mock.restore()}
  const row=rows[2],x=row.xs[2],lean=playerLean(x,row.y)
  const offset=new Vector3(x,row.y-.076*lean-.003,.801)
  const at=ms=>game.update(1000+impactTime*1000+ms,sound)
  at(-.1)
  assert.deepEqual(events.map(e=>e.name),['bar'])
  assert(ball.position.equals(rest))
  at(0)
  const point=ballStart.clone().add(rest).applyMatrix4(shaft.matrix.clone().invert())
    .sub(offset).applyAxisAngle(new Vector3(1,0,0),lean)
  const gap=Math.hypot(Math.max(0,Math.abs(point.y)-.0075),Math.max(0,Math.abs(point.z)-.0055))
  assert(Math.abs(point.x)<.001 && Math.abs(gap-ballRadius-.004)<.00001)
  at(.5)
  assert(ball.position.y>rest.y+.0008,'ball should move within the first simulation tick')
  assert.deepEqual(events.map(e=>e.name),['bar','kick'])
  at(2000)
  assert(shaft.position.distanceTo(rest)<1e-9 && ball.position.equals(rest))
}

// View 72, then the same approach after moving the game to another floor.
for(const pose of [new Matrix4(),new Matrix4().makeRotationZ(Math.PI/2).setPosition(24.13,13.279,1.35)]){
  camera.position.set(8.55,18.63,1.56).applyMatrix4(pose)
  camera.lookAt(new Vector3(9.776,19.349,.785).applyMatrix4(pose))
  camera.updateMatrixWorld()
  game.move(pose,0,true)
  assert.equal(controls.target(),undefined)
  game.move(pose,0)
  function tap(x,y,z=.785){
    const p=new Vector3(x,y,z).add(rest).applyMatrix4(pose).project(camera)
    return {clientX:(1+p.x)*innerWidth/2,clientY:(1-p.y)*innerHeight/2}
  }
  function shoot(pointer,interval){
    assert.equal(game.update(performance.now(),sound),false)
    events.length=0
    assert.equal(controls.target(pointer)?.label,'Patear en el metegol')
    assert(controls.use(pointer))
    const start=performance.now()
    assert(game.active)
    assert(!controls.use(pointer))
    for(let ms=0;ms<1600;ms+=interval)game.update(start+ms,sound)
    assert(!game.active)
    assert.equal(game.update(start+1700,sound),false)
    assert(ball.position.equals(rest))
    assert(shaft.position.distanceTo(rest)<1e-9)
    assert(events[1].p.distanceTo(ballStart.clone().add(rest).applyMatrix4(pose))<1e-9)
    return events.map(e=>e.name)
  }
  assert.equal(controls.target(tap(.46,.2)),undefined)
  assert.deepEqual(shoot(undefined,16),['bar','kick','return','buffer'])
  assert.deepEqual(shoot(tap(0,.62,.87),16),['bar','kick','return','buffer'])
  assert.deepEqual(shoot(tap(.04,.62),80),['bar','kick','return','buffer'])
  const goal=events[2].p.applyMatrix4(pose.clone().invert()).sub(rest)
  assert(Math.abs(goal.x-.04)<.003&&goal.y>=.62)
  const miss=shoot(tap(.25,.62),16)
  assert(miss.includes('buffer')&&!miss.includes('return'))
  assert.deepEqual(shoot(tap(.25,.62),80),miss)
}
console.log('Metegol · puntería, rebotes, retorno, sonido, reposo y mesa trasladada OK')
