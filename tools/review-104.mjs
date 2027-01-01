import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,BoxGeometry,Mesh,Matrix4,PerspectiveCamera,Ray,Scene,Vector3} from 'three'
import {shaftStroke} from '../src/xr/cue.js'
import {torsoContact} from '../src/xr/hand-contacts.js'
import {trackedHand,handObstacles} from '../src/xr/tracking.js'
import {landing} from '../src/xr/locomotion.js'
import {historyBuffer} from '../src/director/motion.js'
import {streetWalk,promenade} from '../src/street-layout.js'
import {Doors} from '../src/doors.js'
import {Walker} from '../src/walk.js'

const read=name=>readFileSync('public/'+name)
const v=(...xyz)=>new Vector3(...xyz)
const fleet=read('fleet.bin')
const models=JSON.parse(fleet.subarray(4,4+fleet.readUInt32LE()))

test('#032 · barrido de punta, cuerpo, culata, rotación y rechazo de saltos',()=>{
  const x=v(1,0,0),o=v()
  const stroke=(a,b,end=x,dt=.05)=>shaftStroke(a,x,b,end,o,dt)
  assert.ok(stroke(v(-.11,0,0),v(.05,0,0)).x>.98)
  assert.ok(stroke(v(.73,-.1,0),v(.73,.1,0)).y>.98)
  assert.ok(stroke(v(1.56,0,0),v(1.39,0,0)).x<-.98)
  assert.ok(stroke(v(.73,.1,0),v(.73,.1,0),v(.96,.28,0)).y<0)
  assert.equal(stroke(v(.7,0,0),v(.7,.05,0)),undefined)
  assert.equal(stroke(v(.7,-1,0),v(.7,1,0)),undefined)
  assert.equal(stroke(v(-.1,0,0),v(.1,0,0),x,.26),undefined)
})

test('#049 · torso de pie, sentado y con giro. Se conserva la posición de la cabeza',()=>{
  const eye=v(2,3,1.6),out=v()
  for(const a of [0,1,2,-2])for(const seated of [false,{yaw:a}]){
    const pose={yaw:seated?0:a,seated}
    assert.ok(torsoContact(v(2,3,1.23),.04,eye,pose,out))
    assert.ok(out.clone().sub(eye).dot(v(Math.sin(a),Math.cos(a),0))>.12)
    assert.ok(!torsoContact(v(2,3,.4),.04,eye,pose,out))
    assert.ok(!torsoContact(v(3,3,1.27),.04,eye,pose,out))
  }
  assert.deepEqual(eye.toArray(),[2,3,1.6])
})

test('#070 · calibración por lado, índice analógico y pulgar sobre botón',()=>{
  for(const side of ['left','right']){
    const hand=trackedHand(new Scene(),side)
    const buttons=[{value:0},{value:0},{touched:false}],m={matrix:new Matrix4().elements}
    const source={targetRaySpace:m,gripSpace:m,gamepad:{buttons}}
    let t=0
    const draw=()=>hand.update({getPose:transform=>({transform})},null,new Matrix4(),source,t+=16,null,[2,1,3,0])
    draw()
    assert.equal(hand.position.x,side==='left'?-.03:.03)
    const index=hand.indexTip.clone(),thumb=hand.thumbTip.clone()
    buttons[0].value=.5
    for(let i=0;i<15;i++)draw()
    const half=hand.indexTip.distanceTo(index)
    assert.ok(half>.01)
    buttons[0].value=1;buttons[2].touched=true
    for(let i=0;i<15;i++)draw()
    assert.ok(hand.indexTip.distanceTo(index)>half)
    assert.ok(hand.thumbTip.distanceTo(thumb)>.01)
  }
})

test('#078 · límites para caminar y saltar, bocina única, espera y marcha atrás con espacio',()=>{
  const road=streetWalk(models)
  let horns=0
  road.horn=()=>horns++
  for(const sign of [-1,1]){
    const edge=promenade[sign>0?1:0]
    const walker={camera:{position:v(edge-.3*sign,-14.2,1.48)},level:8,height:(x,y)=>road.floor(x,y)}
    assert.equal(landing(walker,new Ray(walker.camera.position,v(sign,0,0)),[]),undefined)
    assert.equal(road.floor(edge+sign*.04,-14.2),null)
    assert.equal(road.floor(edge-sign*.04,-14.2),8)
  }
  const player={x:12,y:-14.2}
  for(let i=0;i<200;i++)road.traffic(-7+i*.15,player,1/60)
  assert.equal(horns,1)
  assert.ok(Math.abs(road.car-7.65)<1e-6)
  const before=road.car
  player.x=11
  road.actions={blocks:()=>true}
  road.traffic(null,player,.05)
  assert.equal(road.car,before)
  road.actions=null
  road.traffic(null,player,.05)
  assert.ok(before>road.car&&before-road.car<.04)
  player.y=-11
  for(let i=0;i<50;i++)road.traffic(null,player,.05)
  assert.ok(road.car>before)
})

test('#078 · la voz espera al auto detenido, sigue una sola vez y se rearma al despejar el carril',()=>{
  const road=streetWalk(models),p={x:12,y:-14.2},positions=[]
  road.complain=x=>positions.push(x)
  const step=n=>{for(let i=0;i<n;i++)road.traffic(7.65,p,.05)}
  step(10)
  p.y=-11
  step(1)
  assert.deepEqual(positions,[])
  p.y=-14.2
  step(12)
  assert.deepEqual(positions,[])
  step(120)
  assert.equal(positions.length,1)
  assert.ok(Math.abs(positions[0]-7.65)<.01)
  p.y=-11
  step(20)
  p.x+=4
  p.y=-14.2
  step(100)
  assert.equal(positions.length,2)
})

test('#099 · una puerta móvil se descarta lejos y se detecta al volver al alcance',()=>{
  const m=new Mesh(new BoxGeometry(1,.05,2)),camera=new PerspectiveCamera()
  const near=handObstacles({camera,solids:[{m,leaf:true,bounds:new Box3().setFromObject(m)}]})
  m.position.x=12
  assert.equal(near().length,0)
  m.position.x=1.8
  assert.equal(near().length,1)
  m.rotation.z=Math.PI/2
  assert.equal(near().length,0)
})

test('#099 · tres recorridos del jardín, cuatro entradas y tiempos de cuadro asociados',()=>{
  const camera=new PerspectiveCamera()
  const doors=new Doors([],JSON.parse(read('house.json')).openings,read('sight.bin'))
  const walker=new Walker(camera,read('walk.bin'),doors,read('clearance.bin'))
  const history=historyBuffer({camera,doors,walker,bottles:{},state:{immersive:true},views:[],viewer:{}})
  const view={document:{getElementById:()=>({checked:false})}}
  let t=0
  for(let pass=0;pass<3;pass++){
    history.clear()
    const distance=[]
    for(const [walk,sprint] of [[false,false],[true,false],[false,true],[true,true]]){
      walker.place(['Lajas',null,[7.57,24.65,2.92],[6.6,24.52,2.92]])
      const start=camera.position.clone()
      if(sprint)walker.keys.add('ShiftLeft')
      walker.stick.set(0,+walk)
      for(let i=0;i<24;i++){
        walker.tick(1/72)
        history.sample(t+=1000/72)
        history.renderTime(8)
      }
      distance.push(camera.position.distanceTo(start))
    }
    const {movement,frames}=history.snapshot(view)
    assert.deepEqual(Object.keys(movement),['reposo','caminar','pulsar','correr'])
    assert.equal(movement.correr.worstRenderMs,8)
    assert.equal(frames.flatMap(f=>f.events).filter(e=>e.sprint).length,1)
    assert.ok(distance[0]<.01&&distance[2]<.01&&distance[1]>.15&&distance[3]>distance[1]*1.5,distance.toString())
  }
})
