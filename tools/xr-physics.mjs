import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {handObstacles,trackedHand} from '../src/xr/tracking.js'
import {Ray,Vector3,Matrix4,Scene,Box3,BoxGeometry,Mesh} from 'three'
import {landing} from '../src/xr/locomotion.js'
import {stroke,poolCue} from '../src/xr/cue.js'
import {Doors} from '../src/doors.js'

test('El arco sigue el piso y frena ante un tramo bloqueado',()=>{
  const ray=new Ray(new Vector3(.2,.3,1.32),new Vector3(0,1,0))
  const walker={camera:{position:new Vector3(0,0,1.56)},level:10,height:()=>10}
  const points=[]
  const dest=landing(walker,ray,points)
  assert(dest.point.y>3&&dest.point.y<5&&points.length<=42)
  walker.height=(x,y)=>y>2&&y<2.05?null:10
  assert.equal(landing(walker,ray,points),undefined)
  walker.height=(x,y)=>y>.1&&y<.2?null:10
  assert.equal(landing(walker,ray,points),undefined)
})

test('El portón conserva el impulso si la última pose se repite, pero se puede frenar',t=>{
  const {openings}=JSON.parse(readFileSync(new URL('../public/house.json',import.meta.url)))
  let now=0
  t.mock.method(performance,'now',()=>now)
  const eye=new Vector3(2.45,-6.55,1.56)
  for(const hz of [18,25,72,90])for(const pause of [false,true]){
    const doors=new Doors([],openings)
    const hand={position:new Vector3(1.931,-5.858,1.045),side:'right',ray:new Ray()}
    assert.ok(doors.grasp({position:eye},hand))
    const d=doors.drag.door,n=Math.round(hz*.23)
    for(let i=0;i<n+(pause?Math.ceil(hz*.3):1);i++){
      if(i<n)hand.position.y+=.32/n
      now+=1000/hz
      doors.drag.move()
      doors.step(1/hz,eye)
    }
    const atRelease=d.t
    doors.releaseGrip()
    for(let i=0;i<3*hz;i++)doors.step(1/hz,eye)
    assert.equal(d.t,d.stop)
    if(pause)assert.equal(d.t,atRelease)
    else assert.ok(d.t>atRelease+.06&&d.t<=1)
  }
})

test('La puerta vaivén rebasa el marco, se amortigua y traba en ambos extremos',()=>{
  const {openings}=JSON.parse(readFileSync(new URL('../public/house.json',import.meta.url)))
  const doors=new Doors([],openings)
  const door=doors.list.find(d=>d.parts[0].id==='kitchen')
  for(const sign of [-1,1]){
    door.t=sign*.8
    doors.drag={door}
    doors.releaseGrip()
    let overshoot=false
    for(let i=0;i<360;i++){
      doors.step(1/72,new Vector3())
      overshoot||=sign*door.t<-.05
    }
    assert(overshoot)
    assert.equal(door.t,0)
    door.t=sign*.99
    doors.drag={door}
    doors.releaseGrip()
    doors.step(1/60,new Vector3())
    assert.equal(door.t,sign)
  }
})

test('El lateral detecta el paño fuera del taco y tolera apuntar fuera de la mesa',()=>{
  const table={inverse:new Matrix4().makeTranslation(0,-7,0)}
  const camera={position:new Vector3(4.06,12.48,4.96)}
  const hand={position:new Vector3(4,12.6,4.5),ray:new Ray(new Vector3(4,12.6,4.5),new Vector3(0,0,1))}
  const tool=poolCue({table,camera},new Scene())
  tool.update(hand)
  assert.equal(tool.grab(hand,{},true),undefined)
  hand.ray.direction.set(0,0,-1)
  assert.equal(tool.grab(hand,{},false),undefined)
  const grip=tool.grab(hand,{},true)
  assert.ok(grip)
  grip.release()
  tool.dispose()
})

test('El taco exige avanzar hacia la blanca, respeta turnos y entrega un solo tiro',()=>{
  const ball=new Vector3(4.15,5.47,3.885),dir=new Vector3(1,0,0)
  const prev=ball.clone().addScaledVector(dir,-.06),end=ball.clone().addScaledVector(dir,.04)
  assert(!stroke(end,prev,dir,ball,.05))
  assert(!stroke(prev,end,dir,ball,.3))
  assert.equal(stroke(prev,end,dir,ball,.05).power,8)
  const hits=[]
  const table={inverse:new Matrix4(),match:{blocked:true},balls:[ball],shoot(hit,power){hits.push(power);return true}}
  const scene=new Scene(),camera={position:new Vector3(3,4.7,4.96)}
  const tool=poolCue({table,camera,sound:{enable(){}}},scene)
  tool.update()
  const hand={position:new Vector3(3.42,4.99,3.964),ray:new Ray(new Vector3(),dir),pulse(){}}
  assert.equal(tool.grab(hand,{}),undefined)
  table.match.blocked=false
  const grip=tool.grab(hand,{})
  hand.position.copy(prev).addScaledVector(dir,-1.1)
  grip.move(200)
  hand.position.copy(end).addScaledVector(dir,-1.1)
  grip.move(250)
  grip.move(270)
  assert.deepEqual(hits,[8])
  grip.release()
  tool.dispose()
  assert.equal(scene.children.length,0)
})

test('El guante sigue las falanges de ambas manos y tolera una oclusión breve',()=>{
  for(const side of ['left','right']){
    const sign=side==='left'?-1:1
    const scene=new Scene(),hand=trackedHand(scene,side),mesh=scene.children[0]
    const wrist={matrix:new Matrix4().elements},spaces=new Map([['wrist',wrist]])
    const names=['index-finger','middle-finger','ring-finger','pinky-finger','thumb']
    for(const [i,name] of names.entries()){
      const joints=i===4?['metacarpal','phalanx-proximal','phalanx-distal','tip']:
        ['phalanx-proximal','phalanx-intermediate','phalanx-distal','tip']
      for(const [j,part] of joints.entries()){
        const position=i===4?new Vector3(-sign*(.035+.01*j),-.01*j,-.04-.019*j):
          new Vector3(sign*(i-1.5)*.021,-.004*j,-.092-.026*j)
        spaces.set(name+'-'+part,{position})
      }
    }
    const source={targetRaySpace:wrist,hand:spaces}
    const frame={getPose:transform=>({transform}),getJointPose:transform=>({transform})}
    const origin=new Matrix4().makeRotationX(Math.PI/2).setPosition(1,2,3)
    const draw=t=>hand.update(frame,null,origin,source,t)
    draw(0)
    assert(hand.visible&&mesh.visible)
    const matrices=mesh.material.uniforms.frames.value
    assert(matrices.every(m=>sign*m.determinant()>0))
    const tip=spaces.get('index-finger-tip')
    const expected=tip.position.clone().applyMatrix4(origin)
    assert(hand.indexTip.distanceTo(expected)<1e-6)
    // The distal bone ends at the same point as the tactile probe.
    assert(new Vector3(0,0,-83).applyMatrix4(matrices[3]).distanceTo(expected)<1e-6)
    spaces.delete('index-finger-tip')
    origin.elements[12]+=.01
    draw(16)
    expected.x+=.01
    assert(hand.visible&&hand.indexTip.distanceTo(expected)<1e-6)
    draw(120)
    assert(!hand.visible&&!mesh.visible)
    spaces.set('index-finger-tip',tip)
    draw(136)
    assert(hand.visible&&hand.velocity.length()===0)
    hand.dispose()
  }
})

test('Con el mando, el mismo tiempo de cierre da la misma pose a 36 y 72 Hz',()=>{
  const pose=hz=>{
    const hand=trackedHand(new Scene(),'right')
    const origin=new Matrix4(),buttons=[{value:0},{value:0},{touched:false}]
    const source={targetRaySpace:{matrix:origin.elements},gamepad:{buttons}}
    const draw=t=>hand.update({getPose:transform=>({transform})},null,origin,source,t)
    draw(0)
    buttons[0].value=.8
    buttons[1].value=1
    buttons[2].touched=true
    for(let i=1;i<=hz/18;i++)draw(i*1000/hz)
    hand.dispose()
    return hand
  }
  const a=pose(36),b=pose(72)
  assert(a.indexTip.distanceTo(b.indexTip)<1e-6)
  assert(a.thumbTip.distanceTo(b.thumbTip)<1e-6)
})

test('El guante queda delante de la pared y recupera la pose al retirar la mano',()=>{
  const scene=new Scene(),wall=new Mesh(new BoxGeometry(3,3,.04))
  wall.position.z=-.5
  wall.updateMatrixWorld()
  const game={camera:{position:new Vector3()},solids:[{m:wall,bounds:new Box3().setFromObject(wall)}]}
  const hand=trackedHand(scene,'right',game),near=handObstacles(game)
  const frame={getPose:transform=>({transform})}
  const space={matrix:new Matrix4().makeTranslation(.1,0,-.8).elements}
  const source={targetRaySpace:space,gripSpace:space}
  hand.update(frame,null,new Matrix4(),source,10,null,[0,0,0,0],near())
  assert(hand.indexTip.z>-.48&&hand.position.z>-.48)
  space.matrix=new Matrix4().makeTranslation(.1,0,-.2).elements
  hand.update(frame,null,new Matrix4(),source,26,null,[2,1,0,0],near())
  assert(hand.position.distanceTo(new Vector3(.1,.01,-.22))<1e-6)
  assert.equal(scene.children.length,1)
  hand.dispose()
  assert.equal(scene.children.length,0)
})
