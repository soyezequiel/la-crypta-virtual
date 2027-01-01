import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,PerspectiveCamera,Quaternion,Scene,Vector3} from 'three'
import {matchRack,poolTable,pockets,rack} from '../src/billiards.js'
import {pocketOpenings} from '../src/wall-openings.js'
import {handContacts} from '../src/xr/hand-contacts.js'
import {tracking,trackedHand} from '../src/xr/tracking.js'
import {shutters} from '../src/shutters.js'
import {benchmark} from '../src/xr/benchmark.js'
import {frameBudget,turnScale} from '../src/xr/performance.js'

test('#131 · agarrar y tirar una bola de color, embocar y empezar una partida',()=>{
  let t=0
  const table=poolTable({clock:()=>t})
  const world=new Matrix4().makeRotationZ(1.1).setPosition(-.3,.2,.04)
  table.inverse=world.clone().invert()
  const local=new Vector3()
  const hand={side:'right',position:new Vector3(),quaternion:new Quaternion(),velocity:new Vector3()}
  const reach=b=>hand.position.copy(b).applyMatrix4(world).add(local.set(.052,0,.029))
  reach(table.balls[2])
  const grip=table.grabBall(hand)
  assert.ok(grip)
  assert.equal(table.shoot({}),false)
  hand.position.z+=.22
  grip.move()
  hand.velocity.set(1,0,0).transformDirection(world)
  grip.release(true)
  const x=table.balls[2].x
  for(;t<500;t+=10)table.update()
  assert.ok(table.balls[2].x>x+.25)
  assert.equal(table.balls[0].x,rack()[0].x)
  table.restore(rack())
  reach(table.balls[0])
  const drop=table.grabBall(hand)
  reach({...pockets[2],z:4})
  drop.move()
  drop.release(false)
  for(;t<1600;t+=10)table.update()
  assert.ok(table.balls[0].fall)
  reach(table.balls[4])
  const stale=table.grabBall(hand)
  table.match={game:{phase:'playing'}}
  table.restore(matchRack())
  stale.move();stale.release(true)
  reach(table.balls[0])
  assert.equal(table.grabBall(hand),undefined)
  assert.deepEqual(table.balls,matchRack())
})

test('#131 · las seis troneras atraviesan las dos caras largas del paño',()=>{
  const chunk={lo:[2,5,3],size:[3,1.3,1]}
  const stream={array:new Uint16Array(40)}
  for(const [i,x,y] of [[0,0,0],[1,1,0],[2,1,1],[3,0,1]])stream.array.set([x*65535,y*65535,56000,103],i*10)
  const ix=pocketOpenings(chunk,stream,new Uint16Array([0,1,2,0,2,3]),pockets)
  const point=i=>[2+3*stream.array[ix[i]*10]/65535,5+1.3*stream.array[ix[i]*10+1]/65535]
  function covered(x,y){
    for(let i=0;i<ix.length;i+=3){
      const tri=[point(i),point(i+1),point(i+2)]
      if(tri.every(([a,b],j)=>{
        const [c,d]=tri[(j+1)%3]
        return (c-a)*(y-b)>(d-b)*(x-a)
      }))return true
    }
    return false
  }
  for(const {x,y} of pockets){
    assert.equal(covered(x,y),false)
    assert.equal(covered(x+.04,y+.02),false)
    assert.equal(covered(x+.085,y+.015),true)
  }
})

test('#132 y #146 · manos locales libres, muñeca reflejada y contacto con el vaso',()=>{
  const camera=new PerspectiveCamera(),walker={yaw:0,groundEye:1.56,lift:0}
  camera.position.z=1.56
  const head=tracking({camera,walker})
  const hand=trackedHand(new Scene(),'right')
  hand.visible=true
  hand.wrist.set(0,0,1.1)
  head.publish(hand,{visible:false})
  assert.equal(hand.wrist.y,0)
  assert.ok(hand.mirrorOffset.y>.1&&walker.xrPose.left[2]>.1)
  const b={surface:'glass',handheld:true,h:.12,r:.035,group:new Group()}
  b.group.position.set(0,.4,1)
  const hit=handContacts({camera,bottles:{items:[b]}})
  const p=new Vector3(0,.46,1),from=new Vector3(0,.27,1)
  const contact=hit(p,.01,from,hand)
  assert.equal(contact.body,b)
  assert.ok(Math.abs(contact.point.y-.355)<.001)
  hand.heldBody=b
  assert.equal(hit(p,.01,from,hand),null)
  const source={gamepad:{buttons:[]}}
  const draw=t=>hand.update({getPose:()=>({transform:{matrix:new Matrix4().elements}})},null,new Matrix4(),source,t)
  draw(0)
  const center=new Vector3(-.058,0,-.029)
  for(const tip of [hand.indexTip,hand.thumbTip])assert.ok(Math.hypot(tip.x-center.x,tip.z-center.z)>.044)
  hand.heldBody=null
  hand.writing=true
  for(let i=1;i<15;i++)draw(i*16)
  const pinch=hand.indexTip.distanceTo(hand.thumbTip)
  assert.ok(pinch>.029&&pinch<.037)
  hand.dispose()
})

test('#137 · la mirilla se queda a medio abrir y vuelve a cerrar con la mano',()=>{
  const scene=new Scene()
  const gate=shutters(scene,{list:['left','right'].map(id=>({parts:[{id,meshes:[]}]}))})
  for(const item of gate.items){
    const hinge=item.flap.parent
    const hand={position:item.point.clone()}
    const start=hand.position.clone()
    const grip=item.grab(hand)
    hand.position.sub(hinge.position).applyAxisAngle(new Vector3(0,0,1),item===gate.items[0]?.74:-.74).add(hinge.position)
    grip.move();grip.release();gate.update(1)
    assert.ok(Math.abs(item.angle-.5)<.001)
    const close=item.grab(hand)
    hand.position.copy(start)
    close.move();close.release();gate.update(1)
    assert.ok(item.angle<.001)
  }
})

test('#133 · bajar la escala solo con presión y giro rápido, y recuperarla',()=>{
  const m={interval:30,pressure:0,scale:.86}
  assert.equal(turnScale(m,.09),.86)
  m.pressure=2
  assert.equal(turnScale(m,.01),.86)
  assert.equal(turnScale(m,.09),.64)
  for(let i=0;i<8;i++)turnScale(m,0)
  assert.equal(turnScale(m,0),.86)
})

test('#148 · tiempos independientes, orden por p95, cancelación y vuelta al origen',()=>{
  let time=0
  const metrics=frameBudget({frameRate:72},()=>time)
  const camera=new PerspectiveCamera(),walker={yaw:1,stop(){},resetMotion(){},aim(){}}
  const game={camera,walker,renderer:{info:{memory:{textures:10,geometries:14}}},viewer:{resetView(){}},
    state:{xrPlaces:()=>[[1,'A'],[2,'B'],[3,'C']],labelPosition(){},xrGo(id){
      walker.yaw=id
      camera.position.set(id,0,0)
      return id!==2
    }},bottles:{},plan:{destinations:new Map()}}
  const tour=benchmark(game,{recenter(){}},metrics)
  assert.ok(tour.start(time))
  function frame(dt){
    time+=dt
    metrics.begin(time)
    tour.tick(time)
    metrics.finish()
  }
  frame(1300)
  for(let i=0;i<250;i++)frame(16)
  frame(1300)
  for(let i=0;i<125;i++)frame(32)
  assert.equal(tour.active,false)
  assert.deepEqual(tour.latest.skipped,[2])
  assert.deepEqual(tour.latest.rows.map(r=>[r.name,r.ms.interval.p95]),[['C',32],['A',16]])
  assert.equal(camera.position.x,0)
  assert.equal(walker.yaw,1)
  tour.start(time)
  frame(1300)
  for(let i=0;i<250;i++)frame(16)
  tour.stop()
  assert.ok(tour.latest.cancelled)
  assert.equal(tour.latest.rows.length,1)
  assert.equal(camera.position.x,0)
  walker.seated={}
  assert.equal(tour.start(time),false)
})
