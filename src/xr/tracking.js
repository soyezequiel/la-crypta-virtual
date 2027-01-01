import * as T from 'three'
import {firstHit} from '../interaction-geometry.js'
import {glove,fingerLengths} from './glove.js'
import {handContacts,torsoContact} from './hand-contacts.js'
import {handTouch} from '../tactile.js'

const clamp=T.MathUtils.clamp
const round=n=>Math.round(n*1000)/1000

// In WebXR Y is up and forward is -Z. The house uses Z up and +Y forward.
// Apply physical displacement incrementally through the walker, then solve
// the tracking origin around the current head position, including snap turns.
export function tracking(game){
  const {camera,walker}=game
  const origin=new T.Matrix4(),rotation=new T.Quaternion()
  const localHead=new T.Vector3(),previous=new T.Vector3(),delta=new T.Vector3()
  const direction=new T.Vector3(),angles=new T.Euler(),orientation=new T.Quaternion()
  const up=new T.Vector3(0,0,1)
  let neutral,offset,seat,seatHeight
  // A blocked step may be a lean over a counter. Keep that offset in
  // tracking space until the head returns, independently of the foot grid.
  const lean=new T.Vector3(),feet=new T.Vector3(),eye=new T.Vector3()
  const test=new T.Raycaster()
  let projected=false
  function restoreFeet(){
    if(!projected)return
    projected=false
    if(!walker.seated&&camera.position.x===eye.x&&camera.position.y===eye.y){
      camera.position.x=feet.x
      camera.position.y=feet.y
    }else lean.setScalar(0) // seat, teleport or scripted placement
  }
  function recenter(){restoreFeet();lean.setScalar(0);neutral=undefined}
  function projectHead(){
    if(seat||game.multiplayer?.fall){lean.setScalar(0);return}
    const d=lean.length()
    if(d<1e-6)return
    feet.copy(camera.position)
    let reach=Math.min(d,.65)
    test.ray.origin.copy(feet)
    test.ray.direction.copy(lean).divideScalar(d)
    test.far=reach+.078
    const hit=game.solids&&firstHit(test,game.solids)
    if(hit)reach=Math.min(reach,Math.max(0,hit.distance-.078))
    // The floor mask also covers low furniture. At eye height use the 3D hit.
    if(!game.solids&&!walker.doors?.visible?.({floor:walker.level/25-.4},feet.x,feet.y,
      test.ray.direction.x*reach,test.ray.direction.y*reach)&&walker.doors?.sight)reach=0
    camera.position.addScaledVector(test.ray.direction,reach)
    eye.copy(camera.position)
    projected=true
  }
  function rotate(){
    rotation.setFromEuler(angles.set(Math.PI/2,0,-offset,'ZXY'))
    camera.quaternion.copy(rotation).multiply(orientation)
    direction.set(0,0,-1).applyQuaternion(camera.quaternion)
    if(Math.hypot(direction.x,direction.y)>.001)walker.yaw=Math.atan2(direction.x,direction.y)
    walker.pitch=Math.asin(clamp(direction.z,-1,1))
  }
  function move(pose,turn){
    restoreFeet()
    const head=pose.transform
    localHead.copy(head.position)
    orientation.copy(head.orientation)
    if(neutral===undefined){
      neutral=localHead.y
      direction.set(0,0,-1).applyQuaternion(orientation)
      offset=walker.yaw-Math.atan2(direction.x,-direction.z)
      previous.copy(localHead)
    }
    if(!walker.seated&&!game.multiplayer?.fall){
      delta.subVectors(localHead,previous).applyQuaternion(rotation)
      if(delta.lengthSq()<.25){
        lean.x+=delta.x
        lean.y+=delta.y
        const x=camera.position.x,y=camera.position.y
        if(lean.lengthSq()>1e-10){
          // A downward reach is a lean, not a step onto the desk or chair.
          // Only shift the feet when the tracked body moves beyond arm's reach.
          const fraction=localHead.y<neutral-.008?Math.max(0,1-.65/lean.length()):1
          if(fraction>0)walker.travel(lean.x*fraction,lean.y*fraction)
          lean.x-=camera.position.x-x
          lean.y-=camera.position.y-y
          lean.clampLength(0,1.5)
        }
      }
    }
    previous.copy(localHead)
    offset+=turn
    rotate()
  }
  function track(){
    if(seat!==walker.seated){
      seat=walker.seated
      if(seat)seatHeight=camera.position.z
    }
    // Walker.tick also updates the camera. Reapply the exact tracked roll
    // and pitch afterwards, without walking bob or scripted camera rolls.
    rotate()
    const physical=localHead.y-neutral
    const height=neutral<1.35?1.56:neutral
    const drop=.62*walker.crouch-physical
    walker.xrCrouch=seat?0:clamp((drop-.04)/.58,0,1)
    camera.position.z=seat?seatHeight+physical:walker.groundEye-1.56+height-drop+walker.lift
    projectHead()
    origin.makeRotationFromQuaternion(rotation)
    origin.setPosition(delta.copy(localHead).applyQuaternion(rotation).negate().add(camera.position))
    camera.updateMatrixWorld()
  }
  const avatarWrist=new T.Vector3()
  function arm(hand){
    hand.mirrorOffset?.setScalar(0)
    if(!hand.visible)return null
    const yaw=walker.seated?.yaw??walker.yaw
    // The avatar rig uses +X to its left, Y up and +Z forward.
    const wrist=torsoContact(hand.wrist,.04,camera.position,walker,avatarWrist)?avatarWrist:hand.wrist
    hand.palmUp.set(0,1,0).applyQuaternion(hand.quaternion).applyAxisAngle(up,yaw)
    hand.palmUp.set(-hand.palmUp.x,hand.palmUp.z,hand.palmUp.y)
    direction.copy(hand.forward).applyAxisAngle(up,yaw)
    const eyeHeight=walker.seated?1.56:camera.position.z-walker.groundEye+1.56-walker.lift
    if(wrist!==hand.wrist)hand.mirrorOffset?.subVectors(wrist,hand.wrist)
    delta.subVectors(wrist,camera.position).applyAxisAngle(up,yaw)
    return [-delta.x,delta.z+eyeHeight,delta.y,-direction.x,direction.z,direction.y].map(round)
  }
  function publish(left,right){
    // Read roll in headset coordinates. With the world's Z-up rotation
    // applied, looking slightly up would otherwise cross an Euler pole.
    angles.setFromQuaternion(orientation,'YXZ')
    walker.xrPose={pitch:round(walker.pitch),roll:round(angles.z),left:arm(left),right:arm(right)}
  }
  return {origin,move,track,publish,recenter}
}

// Velocities are in house axes, in metres and radians per second. Use
// quaternion deltas when the runtime omits angular velocity.
export function handMotion(){
  const velocity=new T.Vector3(),spin=new T.Vector3(),last=new T.Vector3(),v=new T.Vector3()
  const rotation=new T.Quaternion(),diff=new T.Quaternion()
  let time
  function reset(){time=undefined;velocity.setScalar(0);spin.setScalar(0)}
  function sample(position,q,now,pose,origin){
    const dt=(now-time)/1000
    if(!(dt>0&&dt<.16)||last.distanceTo(position)>.55)reset()
    else{
      const blend=1-Math.exp(-dt/.032)
      if(pose?.linearVelocity)v.copy(pose.linearVelocity).applyMatrix3(origin)
      else v.subVectors(position,last).divideScalar(dt)
      velocity.lerp(v,blend)
      if(pose?.angularVelocity)v.copy(pose.angularVelocity).applyMatrix3(origin)
      else{
        diff.copy(rotation).invert().premultiply(q)
        v.set(diff.x,diff.y,diff.z)
        const angle=2*Math.atan2(v.length(),Math.abs(diff.w))*Math.sign(diff.w||1)
        v.normalize().multiplyScalar(angle/dt)
      }
      spin.lerp(v,blend)
    }
    time=now
    last.copy(position)
    rotation.copy(q)
  }
  return {velocity,spin,resetMotion:reset,sample}
}

// A swinging leaf can leave its authored bounds. Test the current bounds
// once per frame instead of raycasting every remote door for each finger.
export function handObstacles({camera,solids}){
  const box=new T.Box3(),moving=new T.Box3(),near=[]
  for(const {m,leaf} of solids)if(leaf&&!m.geometry.boundingBox)m.geometry.computeBoundingBox()
  return ()=>{
    const eye=camera.position
    box.min.copy(eye).addScalar(-1.55)
    box.max.copy(eye).addScalar(1.55)
    near.length=0
    for(const solid of solids){
      const {m,leaf,bounds}=solid
      if(leaf){
        m.updateWorldMatrix(true,false)
        moving.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)
      }
      if(box.intersectsBox(leaf?moving:bounds))near.push(solid)
    }
    return near
  }
}

export function trackedHand(scene,side,game){
  const position=new T.Vector3(),quaternion=new T.Quaternion(),forward=new T.Vector3()
  const controllerOrientation=new T.Quaternion(),controllerPosition=new T.Vector3(),along=new T.Vector3(),outward=new T.Vector3()
  const ray=new T.Ray(),matrix=new T.Matrix4(),scale=new T.Vector3()
  const palmUp=new T.Vector3(),wrist=new T.Vector3(),indexTip=new T.Vector3(),thumbTip=new T.Vector3(),basis=new T.Matrix3()
  const axis=new T.Vector3(),mirrorOffset=new T.Vector3()
  const sign=side==='left'?-1:1
  const {mesh,joints,pose,dispose}=glove(scene,side,mirrorOffset,game?.viewer?.u?.night)
  const fingers=['index-finger','middle-finger','ring-finger','pinky-finger','thumb'].map(name=>
    [name==='thumb'?'metacarpal':'phalanx-proximal',name==='thumb'?'phalanx-proximal':'phalanx-intermediate',
      'phalanx-distal','tip'].map(key=>name+'-'+key))
  const lastWrist=new T.Matrix4(),change=new T.Matrix4()
  let lastComplete
  let curl=0,trigger=0,thumb=0,writing=0
  function point(out,x,y,z){
    return out.set(sign*x,y,z).applyQuaternion(quaternion).add(position)
  }
  function controller(padState,gripping,dt){
    const buttons=padState?.buttons
    const amount=b=>clamp(b?.value||Number(!!b?.pressed),0,1)
    const held=hand.heldBody
    const pointing=!gripping&&!held&&(hand.pointing||game?.pay?.pointing?.(hand))
    const resting=buttons?.some((b,i)=>i>=2&&(b.touched||b.pressed))
    const response=1-Math.exp(-dt/22)
    writing+=response*((hand.writing?1:0)-writing)
    curl+=response*((hand.writing?.64:pointing?.78:amount(buttons?.[1]))-curl)
    trigger+=response*((hand.writing?.43:pointing?0:amount(buttons?.[0]))-trigger)
    thumb+=(1-Math.exp(-dt/30))*((hand.writing?.78:resting?1:0)-thumb)
    if(held){
      curl=trigger=held.cup||held.mug?.9:clamp(1.12-(held.r??.04)*9,.47,.97)
      thumb=.88
    }
    if(gripping){curl=trigger=.97;thumb=1}
    point(wrist,.006,-.008,.061)
    const wrap=held?.handheld&&!held.cup&&!held.mug&&!held.food&&held.r<=.06
    const center=wrap?-held.r-.023:0
    for(let i=0;i<4;i++){
      const bend=i?curl:trigger
      const spread=(1.3-i)*.065*(1-bend)
      let x=.014,y=.032-i*.021,z=-.033+Math.max(0,i-1)*.006
      const radius=.0115-i*.00064
      point(joints[i][0],x,y,z)
      for(let k=0;k<3;k++){
        // A relaxed hand curls progressively from the index to the little finger.
        const angle=.09+.052*i+.16*k+bend*(.94+1.03*k)+i*k*.049*(1-bend)
        const len=fingerLengths[i][k]
        if(wrap){
          // Allow for the thickness of the phalanx along each chord.
          const r=held.r+radius+.004
          const arc=(fingerLengths[i][0]-.009+(k?fingerLengths[i][1]:0)+(k===2?len:0))/r
          x=center+r*Math.cos(arc)
          z=-.029-r*Math.sin(arc)
        }else{
          x-=len*Math.sin(angle)
          y+=len*spread
          z-=len*Math.cos(angle)
          if(!i&&writing){
            x+=([-.004,-.021,-.038][k]-x)*writing
            z+=([-.065,-.077,-.071][k]-z)*writing
          }
        }
        point(joints[i][k+1],x,y,z)
      }
    }
    const [base,first,second,tip]=joints[4]
    point(base,-.002,.015,.031)
    if(wrap){
      const r=held.r+.016
      point(first,-.021,.028,-.029+r)
      point(second,center,.031,-.029+r)
      point(tip,center-.019,.028,-.029+Math.sqrt(Math.max(0,r*r-.019**2)))
    }else{
      point(first,-.022,.04,.009)
      const fist=Math.min(trigger,curl)*(1-writing)
      point(second,-.032-.013*writing-.012*fist,.054-thumb*.019,-.017-.014*writing)
      point(tip,-.028-.041*writing+.006*fist,.064-thumb*.036-.006*writing-.018*fist,-.044-.026*writing)
    }
  }
  const turn=new T.Quaternion(),up=new T.Vector3(0,1,0)
  const probe=new T.Raycaster(),shift=new T.Vector3(),end=new T.Vector3()
  let blocked=false
  const middleTip=new T.Vector3()
  const probes=[[position,.044],[indexTip,.009],[middleTip,.01]].map(([p,r])=>[p,r,new T.Vector3(),handContacts(game)])
  let continuous=false,previousFrame
  function constrain(near,now){
    const eye=game.camera.position
    let depth=0,touch=null
    for(const [p,r,previous,dynamic] of probes){
      const contact=dynamic(p,r,continuous&&p.distanceToSquared(previous)<.64?previous:null,hand)
      if(contact&&contact.depth>depth){
        depth=contact.depth
        shift.subVectors(contact.point,p)
        touch=contact
      }
      probe.ray.origin.copy(eye)
      probe.ray.direction.subVectors(p,eye)
      probe.far=probe.ray.direction.length()+r
      probe.ray.direction.normalize()
      const hit=firstHit(probe,near&&probe.far<=1.55?near:game.solids)
      if(!hit||probe.far-hit.distance<=depth)continue
      touch=hit
      depth=probe.far-hit.distance
      shift.copy(probe.ray.direction).multiplyScalar(-depth)
    }
    if(depth>0){
      if(!blocked)hand.pulse(.27,22)
      for(const p of [position,indexTip,thumbTip,middleTip,wrist])p.add(shift)
      mesh.position.copy(shift)
      ray.origin.add(shift)
    }else mesh.position.setScalar(0)
    hand.vessel=touch?.body
    blocked=depth>0
    for(const [p,,previous] of probes)previous.copy(p)
    continuous=true
    handTouch(game.sound,hand,game.walker?.xrGrip===hand&&game.bottles?.carrying?null:touch,now)
  }
  const hand={...handMotion(),mirrorOffset,position,palmUp,wrist,indexTip,thumbTip,quaternion,ray,forward,side,visible:false,source:null,
    reflect(show){if(show)mesh.layers.enable(1);else mesh.layers.disable(1)},
    pulse(amount,ms){hand.source?.gamepad?.hapticActuators?.[0]?.pulse?.(amount,ms)?.catch(()=>{})},
    update(frame,space,origin,source,now,_tone,fit,near){
      if(source!==hand.source||!hand.visible){
        hand.resetMotion()
        blocked=continuous=false
        previousFrame=lastComplete=undefined
        curl=trigger=thumb=writing=0
      }
      const dt=clamp(now-previousFrame||16,1,100)
      previousFrame=now
      hand.vessel=null
      hand.source=source
      hand.visible=mesh.visible=false
      if(!source)return
      const aim=frame.getPose(source.targetRaySpace,space)
      if(!aim)return
      matrix.fromArray(aim.transform.matrix).premultiply(origin)
      ray.origin.setFromMatrixPosition(matrix)
      ray.direction.set(0,0,-1).transformDirection(matrix)
      const jointSpace=source.hand?.get('wrist')
      const grip=jointSpace?frame.getJointPose(jointSpace,space):source.gripSpace&&frame.getPose(source.gripSpace,space)
      if(jointSpace&&!grip)return
      if(grip)matrix.fromArray(grip.transform.matrix).premultiply(origin)
      matrix.decompose(position,quaternion,scale)
      if(!jointSpace&&fit){
        end.set(sign*fit[2],fit[1],-fit[0]).multiplyScalar(.01).applyQuaternion(quaternion)
        position.add(end)
        ray.origin.add(end)
        if(fit[3])quaternion.multiply(turn.setFromAxisAngle(axis.set(1,0,0),fit[3]*Math.PI/60))
      }
      const drag=hand.fixtureGrip??game?.doors?.dragFor?.(hand)??game?.doors?.drag
      const gripping=!jointSpace&&drag?.pointer===hand
      hand.controllerPosition=jointSpace?null:controllerPosition.copy(position)
      hand.controllerOrientation=jointSpace?null:controllerOrientation.copy(quaternion)
      if(gripping){
        drag.gripPose(position,along,outward)
        // Local Y crosses the knuckles. Mirror the grip for each hand and
        // keep the wrist on the side of the leaf where the grasp started.
        along.multiplyScalar(sign)
        axis.crossVectors(along,outward)
        if(axis.z*sign<0){along.negate();axis.negate()}
        quaternion.setFromRotationMatrix(matrix.makeBasis(axis,along,outward))
        position.addScaledVector(axis,.018*sign).addScaledVector(outward,.033)
        mesh.position.setScalar(0)
        continuous=blocked=false
      }
      forward.set(0,0,-1).applyQuaternion(quaternion)
      if(jointSpace){
        wrist.copy(position)
        let partial=false
        for(let i=0;i<fingers.length;i++){
          for(let k=0;k<4;k++){
            const spaceJoint=source.hand.get(fingers[i][k])
            const tracked=spaceJoint&&frame.getJointPose(spaceJoint,space)
            const point=joints[i][k]
            if(tracked)point.copy(tracked.transform.position).applyMatrix4(origin)
            else{
              // Bridge a short occlusion in wrist space without inventing a grasp.
              if(!(now-lastComplete<80))return
              if(!partial)change.copy(lastWrist).invert().premultiply(matrix)
              point.applyMatrix4(change)
              partial=true
            }
          }
        }
        lastWrist.copy(matrix)
        if(!partial)lastComplete=now
        const knuckle=joints[1][0]
        position.lerp(knuckle,.64)
        forward.subVectors(knuckle,wrist).normalize()
      }else controller(source.gamepad,gripping,dt)
      indexTip.copy(joints[0][3])
      middleTip.copy(joints[1][3])
      thumbTip.copy(joints[4][3])
      pose(wrist,jointSpace?null:quaternion)
      hand.visible=mesh.visible=true
      if(game&&!gripping)constrain(near,now)
      hand.sample(position,quaternion,now,blocked?null:grip,basis.setFromMatrix4(origin))
    },
    dispose
  }
  return hand
}
