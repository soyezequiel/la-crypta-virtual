import * as T from 'three'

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
  function recenter(){neutral=undefined}
  function rotate(){
    rotation.setFromEuler(angles.set(Math.PI/2,0,-offset,'ZXY'))
    camera.quaternion.copy(rotation).multiply(orientation)
    direction.set(0,0,-1).applyQuaternion(camera.quaternion)
    if(Math.hypot(direction.x,direction.y)>.001)walker.yaw=Math.atan2(direction.x,direction.y)
    walker.pitch=Math.asin(clamp(direction.z,-1,1))
  }
  function move(pose,turn){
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
      if(delta.lengthSq()<.25)walker.travel(delta.x,delta.y)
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
    origin.makeRotationFromQuaternion(rotation)
    origin.setPosition(delta.copy(localHead).applyQuaternion(rotation).negate().add(camera.position))
    camera.updateMatrixWorld()
  }
  function arm(hand){
    if(!hand.visible)return null
    const yaw=walker.seated?.yaw??walker.yaw
    // The avatar rig uses +X to its left, Y up and +Z forward.
    delta.subVectors(hand.position,camera.position).applyAxisAngle(up,yaw)
    direction.copy(hand.forward).applyAxisAngle(up,yaw)
    return [-delta.x,delta.z+1.56-.62*walker.xrCrouch,delta.y,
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

export function trackedHand(scene,side){
  const position=new T.Vector3(),quaternion=new T.Quaternion(),forward=new T.Vector3()
  const ray=new T.Ray(),matrix=new T.Matrix4(),scale=new T.Vector3()
  const joint=new T.Vector3(),last=new T.Vector3(),part=new T.Object3D()
  const y=new T.Vector3(0,1,0),axis=new T.Vector3()
  const material=new T.ShaderMaterial({
    vertexShader:`varying vec3 n,tint;
      void main(){
        n=normalMatrix*mat3(instanceMatrix)*normal;
        tint=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 n,tint;
      layout(location=1) out vec4 properties;
      void main(){
        vec3 v=normalize(n);
        gl_FragColor=vec4(tint*(.68+.25*v.y+.22*v.z),1.);
        properties=vec4(v,1.);
      }`
  })
  const mesh=new T.InstancedMesh(new T.SphereGeometry(1,10,8),material,32)
  mesh.layers.set(3)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.visible=false
  scene.add(mesh)
  const glove=new T.Color(0x38424d),accent=new T.Color(0xffb15f),light=new T.Color(0xfff0d9)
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
    part.scale.set(r,axis.length()*.55+r*.6,r)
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
  const hand={position,quaternion,ray,forward,side,visible:false,source:null,
    update(frame,space,origin,source){
      hand.source=source
      hand.visible=mesh.visible=false
      if(!source)return
      const aim=frame.getPose(source.targetRaySpace,space)
      if(!aim)return
      matrix.fromArray(aim.transform.matrix).premultiply(origin)
      ray.origin.setFromMatrixPosition(matrix)
      ray.direction.set(0,0,-1).transformDirection(matrix)
      const wrist=source.hand?.get('wrist')
      const grip=wrist?frame.getJointPose(wrist,space):source.gripSpace&&frame.getPose(source.gripSpace,space)
      if(grip)matrix.fromArray(grip.transform.matrix).premultiply(origin)
      matrix.decompose(position,quaternion,scale)
      forward.set(0,0,-1).applyQuaternion(quaternion)
      hand.visible=mesh.visible=true
      mesh.count=0
      if(wrist&&grip){
        local(0,0,-.046,.043,.02,.059,glove)
        for(const names of fingers){
          last.copy(position)
          for(const name of names){
            const spaceJoint=source.hand.get(name)
            const pose=spaceJoint&&frame.getJointPose(spaceJoint,space)
            if(!pose)break
            joint.copy(pose.transform.position).applyMatrix4(origin)
            segment(last,joint,clamp(pose.radius||.01,.008,.017),name.endsWith('tip')?accent:light)
            last.copy(joint)
          }
        }
        position.addScaledVector(forward,.065)
      }else{
        local(0,-.014,.014,.027,.067,.032,light)
        local(0,.038,-.012,.039,.021,.045,glove)
        local(side==='left'?-.013:.013,.058,-.012,.012,.007,.012,accent)
      }
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    },
    hideController(){if(!hand.source?.hand)mesh.visible=false},
    dispose(){mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose();material.dispose()}
  }
  return hand
}
