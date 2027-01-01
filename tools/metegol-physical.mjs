import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,Matrix4,Quaternion,Vector3} from 'three'
import {ballStart,metegolPlay,rows,playerLean,rodHeight} from '../src/metegol-play.js'
import {physicalTable} from '../src/metegol-physics.js'

function setup(){
  const shafts=rows.map(()=>new Object3D()),ball=new Object3D()
  const pose=new Matrix4(),events=[]
  const sound={game:(name,p)=>events.push({name,p:p.clone()})}
  const play=physicalTable(rows,shafts,ball,pose,pose,ballStart,playerLean)
  const hand=i=>({position:new Vector3(.52*rows[i].side,rows[i].y,rodHeight),quaternion:new Quaternion()})
  let now=0
  function tick(n=1){
    for(let i=0;i<n;i++)play.update(now+=1000/90,sound)
  }
  return {play,shafts,ball,hand,tick,sound,events}
}

test('047 · dos mandos independientes, giro, topes y liberación en ambos órdenes',()=>{
  for(const first of [0,1]){
    const {play,hand,shafts,tick}=setup()
    const a=hand(1),b=hand(3)
    const grip=[play.grab(a),play.grab(b)]
    assert.ok(grip.every(Boolean))
    assert.equal(play.grab(hand(1)),undefined)
    a.position.x+=.22
    b.quaternion.setFromAxisAngle(new Vector3(1,0,0),1.4)
    for(const g of grip)g.move()
    tick(8)
    assert.equal(shafts[1].position.x,play.rods[1].max)
    assert.equal(shafts[1].rotation.x,0)
    assert.equal(shafts[3].position.x,0)
    assert.ok(Math.abs(shafts[3].rotation.x-1.4)<1e-6)
    grip[first].release()
    assert.ok([a,b][1-first].fixtureGrip)
    grip[1-first].release()
    assert.ok(!a.fixtureGrip&&!b.fixtureGrip)
  }
})

test('047 · la muñeca determina la fuerza del remate y la pelota sigue al soltar',()=>{
  function kick(duration){
    const {play,hand,tick,events}=setup()
    const pointer=hand(5),grip=play.grab(pointer)
    const r=play.rods[5]
    Object.assign(play.ball,{x:r.feet[1].x,y:r.y+r.feet[1].y+.043,vx:0,vy:0})
    for(let i=1;i<=duration;i++){
      pointer.quaternion.setFromAxisAngle(new Vector3(1,0,0),i*.36/duration)
      grip.move()
      tick()
    }
    assert.ok(events.some(e=>e.name==='kick'))
    const speed=play.ball.vy,y=play.ball.y
    grip.release()
    tick()
    assert.ok(play.ball.y>y)
    return speed
  }
  assert.ok(kick(2)>kick(14)*3)
})

test('047 · atajada, pared, gol completo en ambos arcos y reposición',()=>{
  for(const s of [-1,1]){
    const {play,hand,tick,events}=setup()
    play.grab(hand(3)).release()
    const r=play.rods[s>0?7:0]
    const b=play.ball
    Object.assign(b,{x:r.feet[0].x,y:s*.456,vx:0,vy:4*s})
    tick(2)
    assert.ok(b.vy*s<0)
    Object.assign(b,{x:.288,y:.013,vx:2,vy:0})
    tick()
    assert.ok(b.vx<0)
    Object.assign(b,{x:.027,y:s*.6,vx:0,vy:s*2})
    tick()
    assert.equal(b.drop,0)
    tick()
    assert.ok(b.drop>0)
    tick(48)
    assert.equal(events.filter(e=>e.name==='return').length,1)
    assert.equal(b.drop,0)
    assert.ok(b.x<-.17&&b.vx>0)
    const before=b.x
    tick(140)
    assert.notEqual(b.x,before)
    assert.ok(b.x!==ballStart.x||b.y!==ballStart.y)
  }
})

test('047 · agarre tras mover la mesa y limpieza al guardarla',()=>{
  const {shafts,ball,hand,sound}=setup()
  const game=metegolPlay(shafts[2],ball,shafts)
  const pose=new Matrix4().makeRotationZ(Math.PI/2).setPosition(6,4,1)
  game.move(pose,Math.PI/2)
  const controller=hand(3)
  controller.position.applyMatrix4(pose)
  const grip=game.grab(controller)
  controller.position.y+=.032
  grip.move()
  for(let i=0;i<6;i++)game.update(20*i,sound)
  assert.ok(Math.abs(shafts[3].position.x-.032)<1e-6)
  game.move(pose,Math.PI/2,true)
  assert.ok(!game.active&&!controller.fixtureGrip)
  assert.equal(game.grab(controller),undefined)
})
