import {WorldMaterial} from '../world-material.js'
import * as T from 'three'
import {paintedPart} from './parts.js'
import {nearTable} from '../billiards.js'

// Test the swept tip, in table coordinates, so a fast stroke cannot skip
// the ball between display frames. Ignore sideways swats and tracking jumps.
export function stroke(previous,tip,axis,ball,dt){
  const path=new T.Line3(previous,tip)
  const contact=path.closestPointToPoint(ball,true,new T.Vector3())
  const v=path.delta(new T.Vector3())
  const speed=v.dot(axis)/dt
  if(!(dt>0&&dt<.16&&speed>.16&&speed<9)||v.normalize().dot(axis)<.75||
    previous.distanceTo(ball)<.033||contact.distanceTo(ball)>.035||Math.abs(axis.z)>.56)return
  return {x:ball.x+axis.x,y:ball.y+axis.y,power:T.MathUtils.clamp(Math.round(speed*3.8),1,10)}
}

// Sweep the tapered shaft including rotation, using velocity at the contact.
export function shaftStroke(previous,oldAxis,tip,axis,ball,dt){
  if(!(dt>0&&dt<.16))return
  const a=previous.clone().addScaledVector(oldAxis,-1.45)
  const b=tip.clone().addScaledVector(axis,-1.45)
  const travel=Math.max(previous.distanceTo(tip),a.distanceTo(b))
  if(travel/dt>10||travel/dt<.08)return
  const steps=Math.max(1,Math.ceil(travel/.009))
  const line=new T.Line3(),point=new T.Vector3()
  for(let i=0;i<=steps;i++){
    line.start.lerpVectors(previous,tip,i/steps)
    line.end.lerpVectors(a,b,i/steps)
    const t=line.closestPointToPointParameter(ball,true)
    line.at(t,point)
    if(point.distanceToSquared(ball)>(.035+.013*t)**2)continue
    if(!i)return
    const v=tip.clone().sub(previous).lerp(b.sub(a),t).divideScalar(dt)
    const normal=point.subVectors(ball,point).normalize()
    const speed=v.dot(normal)*Math.hypot(normal.x,normal.y)
    if(speed<.08)return
    return {x:ball.x+normal.x,y:ball.y+normal.y,power:T.MathUtils.clamp(Math.round(speed*3.8),1,10)}
  }
}

export function poolCue({table,camera,sound},scene){
  const cue=new T.Group(),axis=new T.Vector3(),tip=new T.Vector3(),previous=new T.Vector3()
  const up=new T.Vector3(0,1,0),eye=new T.Vector3(),white=new T.Vector3()
  const oldAxis=new T.Vector3()
  let last,held
  const paint=[],gripMaterial=new WorldMaterial({color:0x612e19})
  for(const [from,to,r1,r2,color] of [
    [-.35,-.33,.019,.019,0x241812],[-.33,.18,.018,.014,0x612e19],
    [.18,.20,.014,.014,0xe8af48],[.20,1.06,.014,.006,0xf3c787],
    [1.06,1.09,.006,.006,0xfffbde],[1.09,1.10,.006,.006,0x298bac]]){
    const shape=new T.CylinderGeometry(r2,r1,to-from,14).translate(0,(from+to)*.5,0)
    if(color===0x612e19)cue.add(new T.Mesh(shape,gripMaterial))
    else paint.push([shape,color])
  }
  cue.add(paintedPart(paint))
  cue.name='Taco de pool'
  scene.add(cue)
  const rack=new T.Vector3(3.418,4.989,3.964),matrix=new T.Matrix4()
  const shaft=new T.Line3(rack.clone().setX(rack.x-.35),rack.clone().setX(rack.x+1.1))
  const cloth=new T.Box3(new T.Vector3(2.2,4.92,3.81),new T.Vector3(4.64,6.35,3.98))
  const sample=new T.Vector3(),closest=new T.Vector3(),pick=new T.Ray()
  function nearCue(hand,onCloth=false){
    if(!hand||hand.visible===false)return false
    sample.copy(hand.position).applyMatrix4(table.inverse)
    shaft.closestPointToPoint(sample,true,closest)
    if(sample.distanceToSquared(closest)<.18**2)return true
    pick.copy(hand.ray).applyMatrix4(table.inverse)
    return pick.distanceSqToSegment(shaft.start,shaft.end)<.095**2||onCloth&&pick.intersectsBox(cloth)
  }
  function update(left,right){
    if(held)return
    cue.visible=!table.hidden&&nearTable(eye.copy(camera.position).applyMatrix4(table.inverse))
    if(!cue.visible)return
    gripMaterial.color.setHex(!table.match?.blocked&&!table.moving&&(nearCue(left)||nearCue(right))?0xd48a35:0x612e19)
    matrix.copy(table.inverse).invert()
    cue.position.copy(rack).applyMatrix4(matrix)
    cue.quaternion.setFromUnitVectors(up,axis.set(1,0,0).transformDirection(matrix))
  }
  function grab(hand,other,onCloth=true){
    if(!cue.visible||held||table.match?.blocked||table.moving)return
    if(!nearCue(hand,onCloth))return
    gripMaterial.color.setHex(0x612e19)
    held=hand
    return {
      move(now){
        const bridge=other.visible&&other.source?.gamepad?.buttons[1]?.pressed&&other.position.distanceTo(hand.position)>.17
        if(bridge)axis.subVectors(other.position,hand.position).normalize()
        else axis.copy(hand.ray.direction)
        cue.position.copy(hand.position)
        cue.quaternion.setFromUnitVectors(up,axis)
        tip.copy(hand.position).addScaledVector(axis,1.1).applyMatrix4(table.inverse)
        axis.transformDirection(table.inverse)
        const b=table.balls[0]
        white.set(b.x,b.y,3.885)
        if(last&&!table.hidden&&!table.moving&&!table.reset&&!table.match?.blocked&&nearTable(eye.copy(camera.position).applyMatrix4(table.inverse))){
          const hit=shaftStroke(previous,oldAxis,tip,axis,white,(now-last)/1000)
          if(hit&&table.shoot(hit,hit.power)){sound.enable();hand.pulse(.7,36)}
        }
        previous.copy(tip);oldAxis.copy(axis);last=now
      },
      release(){held=last=null;update()}
    }
  }
  return {update,grab,dispose(){
    cue.removeFromParent()
    for(const m of cue.children){m.geometry.dispose();m.material.dispose()}
  }}
}
