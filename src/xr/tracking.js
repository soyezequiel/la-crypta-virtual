import * as T from 'three'
import {firstHit} from '../interaction-geometry.js'
import {baseSkin} from '../multiplayer/colors.js'
import {handContacts} from './hand-contacts.js'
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
  function arm(hand){
    if(!hand.visible)return null
    const yaw=walker.seated?.yaw??walker.yaw
    // The avatar rig uses +X to its left, Y up and +Z forward.
    delta.subVectors(hand.wrist,camera.position).applyAxisAngle(up,yaw)
    hand.palmUp.set(0,1,0).applyQuaternion(hand.quaternion).applyAxisAngle(up,yaw)
    hand.palmUp.set(-hand.palmUp.x,hand.palmUp.z,hand.palmUp.y)
    direction.copy(hand.forward).applyAxisAngle(up,yaw)
    const eyeHeight=walker.seated?1.56:camera.position.z-walker.groundEye+1.56-walker.lift
    return [-delta.x,delta.z+eyeHeight,delta.y,
      -direction.x,direction.z,direction.y].map(round)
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

// Prune static clusters once for both hands. Door leaves rotate outside
// their authored bounds, so keep them in every query.
export function handObstacles({camera,solids}){
  const box=new T.Box3(),near=[]
  return ()=>{
    const eye=camera.position
    box.min.copy(eye).addScalar(-1.55)
    box.max.copy(eye).addScalar(1.55)
    near.length=0
    for(const solid of solids)if(solid.leaf||box.intersectsBox(solid.bounds))near.push(solid)
    return near
  }
}

export function trackedHand(scene,side,game){
  const position=new T.Vector3(),quaternion=new T.Quaternion(),forward=new T.Vector3()
  const controllerOrientation=new T.Quaternion(),controllerPosition=new T.Vector3(),along=new T.Vector3(),outward=new T.Vector3()
  const ray=new T.Ray(),matrix=new T.Matrix4(),scale=new T.Vector3()
  const palmUp=new T.Vector3(),wrist=new T.Vector3(),indexTip=new T.Vector3(),thumbTip=new T.Vector3(),basis=new T.Matrix3()
  const joint=new T.Vector3(),last=new T.Vector3(),part=new T.Object3D()
  const y=new T.Vector3(0,1,0),axis=new T.Vector3()
  const material=new T.ShaderMaterial({
    vertexShader:`varying vec3 n,tint;
      void main(){
        mat3 m=mat3(instanceMatrix);
        n=normalMatrix*m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
        tint=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 n,tint;
      layout(location=1) out vec4 properties;
      void main(){
        vec3 v=normalize(n);
        gl_FragColor=vec4(tint*(.54+.23*v.y+.19*v.z-.08*v.x),1.);
        properties=vec4(v,1.);
      }`
  })
  const mesh=new T.InstancedMesh(new T.SphereGeometry(1,14,10),material,52)
  mesh.name='Dedos · '+side
  mesh.layers.set(3)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.visible=false
  scene.add(mesh)
  const white=new T.Color(0xffffff),skin=new T.Color(),nail=new T.Color()
  const sign=side==='left'?-1:1
  const lengths=[[.041,.024,.018],[.045,.027,.019],[.042,.026,.018],[.034,.019,.016]]
  const leather=new T.Color(0x473938),lining=new T.Color(0x29272b)
  const brass=new T.Color(0xe2a552),led=new T.Color(0x76ffce)
  let curl=0,trigger=0,thumb=0,writing=0
  const fingers=['thumb','index-finger','middle-finger','ring-finger','pinky-finger'].map(name=>{
    const joints=['metacarpal','phalanx-proximal','phalanx-distal','tip']
    if(name!=='thumb')joints.splice(2,0,'phalanx-intermediate')
    return joints.map(key=>name+'-'+key)
  })
  function draw(color){
    part.updateMatrix()
    mesh.setMatrixAt(mesh.count,part.matrix)
    mesh.setColorAt(mesh.count++,color)
  }
  function segment(start,end,r,color){
    axis.subVectors(end,start)
    part.scale.set(r,axis.length()*.5+r*.66,r)
    part.position.lerpVectors(start,end,.5)
    part.quaternion.setFromUnitVectors(y,axis.normalize())
    draw(color)
  }
  function local(x,y,z,w,h,d,color){
    part.position.set(x,y,z).applyQuaternion(quaternion).add(position)
    part.quaternion.copy(quaternion)
    part.scale.set(w,h,d)
    draw(color)
  }
  function point(out,x,y,z){
    return out.set(sign*x,y,z).applyQuaternion(quaternion).add(position)
  }
  function digit(x,y,z,r,color=skin){
    point(joint,x,y,z)
    segment(last,joint,r,color)
    part.position.copy(joint)
    part.scale.setScalar(r*.93)
    draw(color)
    last.copy(joint)
  }
  function controller(padState,gripping){
    const buttons=padState?.buttons
    const amount=b=>b?.value??(b?.pressed?1:0)
    const pointing=game?.pay?.pointing?.(hand)
    writing+=.48*((hand.writing?1:0)-writing)
    curl+=.48*((hand.writing?.64:pointing?.78:amount(buttons?.[1]))-curl)
    trigger+=.48*((hand.writing?.43:pointing?0:amount(buttons?.[0]))-trigger)
    const resting=buttons?.some((b,i)=>i>=2&&b.touched)
    thumb+=.38*((hand.writing?.78:resting?1:curl*.66)-thumb)
    if(gripping){curl=trigger=.97;thumb=1}
    // Fingers wrap around the handle from the outside toward the palm.
    point(wrist,.006,-.008,.061)
    local(.01*sign,0,.006,.023,.046,.058,leather)
    local(.006*sign,-.005,.057,.031,.043,.021,lining)
    local(.006*sign,-.005,.048,.032,.044,.006,brass)
    local(.031*sign,.002,.005,.009,.033,.038,lining)
    local(.039*sign,.002,.005,.004,.017,.017,brass)
    local(.042*sign,.002,.005,.003,.012,.012,led)
    local(.004*sign,-.016,.019,.023,.031,.044,lining)
    local(-.008*sign,.024,.008,.022,.027,.041,leather)
    for(let i=0;i<4;i++){
      const bend=i?curl:trigger
      const spread=(1.3-i)*.065*(1-bend)
      let x=.014,y=.032-i*.021,z=-.033+Math.max(0,i-1)*.006
      const radius=.0115-i*.00064
      point(last,x,y,z)
      for(let k=0;k<3;k++){
        const angle=(.09+.052*i+.16*k)+bend*(.94+1.03*k)
        const len=lengths[i][k]
        x-=len*Math.sin(angle)
        y+=len*spread
        z-=len*Math.cos(angle)
        digit(x,y,z,radius*(1-k*.09),k?skin:leather)
        if(k===2){
          if(!i)indexTip.copy(joint)
          if(i===1)middleTip.copy(joint)
          point(part.position,x+len*.48*Math.sin(angle)+.008*Math.cos(angle),y,z+len*.48*Math.cos(angle)-.008*Math.sin(angle))
          part.quaternion.copy(quaternion).multiply(turn.setFromAxisAngle(up,sign*angle))
          part.scale.set(.0016,.006,.007)
          draw(nail)
        }
      }
    }
    point(last,-.002,.015,.031)
    digit(-.022,.04,.009,.016,leather)
    digit(-.032,.054-thumb*.019,-.017,.013)
    digit(-.028+.014*writing,.064-thumb*.036+.006*writing,-.044-.008*writing,.011)
    thumbTip.copy(joint)
  }
  const turn=new T.Quaternion(),up=new T.Vector3(0,1,0)
  const probe=new T.Raycaster(),shift=new T.Vector3(),end=new T.Vector3()
  let blocked=false
  const middleTip=new T.Vector3()
  const probes=[[position,.044],[indexTip,.009],[middleTip,.01]].map(([p,r])=>[p,r,new T.Vector3(),handContacts(game)])
  let continuous=false
  function constrain(near,now){
    const eye=game.camera.position
    let depth=0,touch=null
    for(const [p,r,previous,dynamic] of probes){
      const contact=dynamic(p,r,continuous&&p.distanceToSquared(previous)<.64?previous:null)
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
    blocked=depth>0
    for(const [p,,previous] of probes)previous.copy(p)
    continuous=true
    handTouch(game.sound,hand,game.walker?.xrGrip===hand&&game.bottles?.carrying?null:touch,now)
  }
  const hand={...handMotion(),position,palmUp,wrist,indexTip,thumbTip,quaternion,ray,forward,side,visible:false,source:null,
    reflect(show){if(show)mesh.layers.enable(1);else mesh.layers.disable(1)},
    pulse(amount,ms){hand.source?.gamepad?.hapticActuators?.[0]?.pulse?.(amount,ms)?.catch(()=>{})},
    update(frame,space,origin,source,now,tone,fit,near){
      if(source!==hand.source||!hand.visible){hand.resetMotion();blocked=continuous=false}
      skin.set(tone||baseSkin)
      nail.copy(skin).lerp(white,.23)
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
      if(grip)matrix.fromArray(grip.transform.matrix).premultiply(origin)
      matrix.decompose(position,quaternion,scale)
      if(!jointSpace&&fit){
        end.set(sign*fit[2],fit[1],-fit[0]).multiplyScalar(.01).applyQuaternion(quaternion)
        position.add(end)
        ray.origin.add(end)
        if(fit[3])quaternion.multiply(turn.setFromAxisAngle(axis.set(1,0,0),fit[3]*Math.PI/60))
      }
      const drag=hand.fixtureGrip??game?.doors?.drag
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
      hand.visible=mesh.visible=true
      mesh.count=0
      if(jointSpace&&grip){
        wrist.copy(position)
        indexTip.copy(position)
        thumbTip.copy(position)
        middleTip.copy(position)
        local(0,0,-.046,.043,.02,.059,leather)
        local(0,0,-.01,.039,.024,.018,lining)
        local(0,0,-.02,.04,.025,.005,brass)
        for(const names of fingers){
          last.copy(position)
          for(const name of names){
            const spaceJoint=source.hand.get(name)
            const pose=spaceJoint&&frame.getJointPose(spaceJoint,space)
            if(!pose)break
            joint.copy(pose.transform.position).applyMatrix4(origin)
            if(name==='index-finger-tip')indexTip.copy(joint)
            if(name==='thumb-tip')thumbTip.copy(joint)
            if(name==='middle-finger-tip')middleTip.copy(joint)
            segment(last,joint,clamp(pose.radius||.01,.008,.017),name.endsWith('metacarpal')?leather:skin)
            last.copy(joint)
          }
        }
        const middle=source.hand.get('middle-finger-phalanx-proximal')
        const knuckle=middle&&frame.getJointPose(middle,space)
        if(knuckle){
          end.copy(knuckle.transform.position).applyMatrix4(origin)
          position.lerp(end,.64)
          forward.subVectors(end,wrist).normalize()
        }else position.addScaledVector(forward,.065)
      }else controller(source.gamepad,gripping)
      if(game&&!gripping)constrain(near,now)
      hand.sample(position,quaternion,now,blocked?null:grip,basis.setFromMatrix4(origin))
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    },
    dispose(){mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose();material.dispose()}
  }
  return hand
}
