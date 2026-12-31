import {aimRay} from './interactions/ray.js'
import * as T from 'three'
import {advance} from './bottle-collisions.js'
import {firstHit} from './interaction-geometry.js'

const clamp=T.MathUtils.clamp
const up=new T.Vector3(0,0,1)

export function throwSpeed(body,power){
 const normal=body.throwSpeed??(body.r>.1?3.35:body.parts?5.2:5.55)
 return normal*(.72+1.08*clamp(power,0,1))
}

// The wrist drives a spring at the same substeps as the contact solver.
// All displacements, even while extending or rotating, pass through advance.
export function grip(walker,nearby,impact){
 const {camera}=walker
 const target=new T.Vector3(),error=new T.Vector3(),start=new T.Vector3()
 const previous=new T.Vector3(),eye=new T.Vector3(),oldRotation=new T.Quaternion(),startRotation=new T.Quaternion()
 const orientation=new T.Quaternion(),inspection=new T.Quaternion(),delta=new T.Quaternion()
 const euler=new T.Euler(),axis=new T.Vector3()
 const anchor=new T.Vector3(),relative=new T.Quaternion()
 let pull=0,handoff=false
 const lever=new T.Vector3(),force=new T.Vector3(),angular=new T.Vector3()
 function driveChair(b,dt){
   const {position,quaternion:q}=b.group
   // A spring at the actual contact pulls the chair. Its feet still carry
   // weight, and a loose wrist lets the centre of mass swing below the grip.
   lever.copy(anchor).applyQuaternion(q)
   const pointVelocity=angular.crossVectors(b.spin,lever).add(b.velocity)
   const stiffness=380/Math.sqrt(b.mass/5)
   force.subVectors(walker.xrGrip.position,position).sub(lever)
     .multiplyScalar(stiffness).addScaledVector(pointVelocity,-2*Math.sqrt(stiffness))
     .clampLength(0,Math.min(31,176/b.mass))
   b.velocity.addScaledVector(force,dt)
   b.velocity.z-=9.81*dt
   b.velocity.clampLength(0,drive.speed)
   lever.addScaledVector(axis.copy(up).applyQuaternion(q),b.balance??.055)
   angular.crossVectors(lever,force).multiplyScalar(b.inverseInertia)
   // A modest wrist torque steers the back without forcing the feet through the floor.
   delta.copy(q).invert().premultiply(orientation)
   angular.addScaledVector(axis.set(delta.x,delta.y,delta.z),Math.sign(delta.w||1)*46)
     .clampLength(0,48)
   b.spin.addScaledVector(angular,dt).multiplyScalar(1/(1+dt*8)).clampLength(0,drive.turn)
 }
 let elapsed=0,extension=0,inspecting=false,placing,omega,chairTurn=0,chairYaw=0,chair,fromMantel
 const drive={
   speed:4.4,turn:10,
   step(b,dt){
     if(b.chair&&walker.xrGrip&&!b.unstacking)return driveChair(b,dt)
     const {position,quaternion}=b.group
     error.subVectors(target,position)
     b.velocity.addScaledVector(error,omega*omega*dt)
       .multiplyScalar(1/(1+2*omega*dt)).clampLength(0,drive.speed)
     delta.copy(quaternion).invert().premultiply(orientation)
     const angle=2*Math.acos(Math.min(1,Math.abs(delta.w)))
     b.spin.set(delta.x,delta.y,delta.z).normalize()
       .multiplyScalar(Math.sign(delta.w||1)*Math.min(drive.turn,angle*omega*.8))
   }
 }
 function begin(b,lift=true,transfer=false){
   chair=b.chair
   handoff=transfer&&!!walker.xrGrip
   if(handoff&&!chair){
     const hand=walker.xrGrip
     relative.copy(hand.quaternion).invert().multiply(b.group.quaternion)
     anchor.subVectors(b.group.position,hand.position).applyQuaternion(delta.copy(hand.quaternion).invert())
   }
   if(chair){
     b.unstacking=!!(b.stack&&b.mode==='home'&&b.tier)
     if(walker.xrGrip){
       const hand=walker.xrGrip
       relative.copy(hand.quaternion).invert().multiply(b.group.quaternion)
       anchor.subVectors(hand.position,b.group.position).applyQuaternion(delta.copy(b.group.quaternion).invert())
       if(anchor.length()>b.contactRadius+.08)anchor.set(0,.19,b.h*.36)
     }
     chairTurn=0
     chairYaw=euler.setFromQuaternion(b.group.quaternion,'ZXY').z+walker.yaw
   }
   pull=0
   if(lift&&walker.xrGrip&&!chair){
     const gap=walker.xrGrip.position.distanceTo(b.group.position)
     if(gap>.46)pull=.18+gap*.105
   }
   elapsed=lift?0:1
   // Pull the top chair close enough to clear a stack in a narrow aisle.
   placing=null;extension=b.unstacking?-.12:0;inspecting=false
   eye.copy(camera.position);start.copy(b.group.position)
   startRotation.copy(b.group.quaternion)
   fromMantel=b.figurine&&Math.abs(start.z-b.home.z)<.015&&
     Math.abs(start.x-b.home.x)<.16&&Math.abs(start.y-b.home.y)<1.8
   inspection.identity()
   b.mode='held';b.velocity.setScalar(0);b.spin.setScalar(0)
   b.area=null;b.quiet=0
 }
 function rotate(dx,dy){
   if(chair){chairTurn-=dx*.009;return}
   // Apply the drag around screen axes even when the camera looks down.
   delta.setFromEuler(euler.set(dy*.009,dx*.009,0,'XYZ'))
   inspection.premultiply(delta).normalize()
 }
 function hand(b,power){
   const grip=walker.xrGrip
   if(grip&&handoff&&!b.chair){
     orientation.copy(grip.quaternion).multiply(relative)
     target.copy(anchor).applyQuaternion(grip.quaternion).add(grip.position)
     return
   }
   if(grip&&b.chair&&!b.unstacking){
     orientation.copy(grip.quaternion).multiply(relative)
     target.copy(anchor).applyQuaternion(orientation).negate().add(grip.position)
     return
   }
   if(b.chair){
     const yaw=walker.yaw,d=clamp(1.04+extension,.78,1.78)
     const lift=.49*T.MathUtils.smoothstep(walker.pitch,-.5,.14)+power*.23
     target.set(camera.position.x+Math.sin(yaw)*d,camera.position.y+Math.cos(yaw)*d,
       walker.level*.04-.4+b.h*.5+lift+walker.lift)
     orientation.setFromAxisAngle(up,chairYaw-yaw+chairTurn)
     if(b.unstacking){
       const height=start.z+b.h+.02
       target.lerp(start,1-T.MathUtils.smoothstep(elapsed,.32,.78))
       target.z=T.MathUtils.lerp(start.z,height,T.MathUtils.smoothstep(elapsed,0,.33))
       if(Math.hypot(b.group.position.x-start.x,b.group.position.y-start.y)>.64)b.unstacking=false
     }
     return
   }
   const scale=Math.tan(camera.fov*Math.PI/360)/camera.zoom,wide=Math.min(camera.aspect,1)
   const size=Math.max(b.h*.5,b.r)
   const natural=Math.max(b.cup?.29:.34,b.h*(b.parts?1.14:.97)/scale,b.r*2.32/(wide*scale))
   const close=Math.max(size+.09,Math.min(natural*.76,size*1.25/(scale*wide)))
   const reach=Math.max(natural,1.35)
   const d=clamp(natural+extension-power*.08,close,reach)
   const side=inspecting?0:.43*(1-.84*clamp(extension/.75,0,1))
   target.set(d*scale*wide*side,-d*scale*(inspecting?.04:.31+power*.08),-d)
     .applyQuaternion(camera.quaternion).add(camera.position)
   if(grip){
     const radius=b.food?.016:clamp(b.r-.016,.014,.14)
     target.set(grip.side==='left'?radius:-radius,0,-.021).applyQuaternion(grip.quaternion).add(grip.position)
     orientation.copy(grip.quaternion)
       .multiply(delta.setFromAxisAngle(axis.set(1,0,0),-Math.PI/2))
     if(b.cup||b.mug){
       if(grip.side==='left')orientation.multiply(delta.setFromAxisAngle(up,Math.PI))
       target.set(-.064,0,0).applyQuaternion(orientation).add(grip.position)
     }else if(b.gripHeight){
       target.addScaledVector(axis.copy(up).applyQuaternion(orientation),-b.gripHeight)
     }
     if(pull&&!fromMantel){
       // A short upward wrist flick accelerates the catch. Keep all points
       // on the pull arc inside the regular collision simulation.
       const t=T.MathUtils.smoothstep(elapsed,0,pull)
       target.lerp(start,1-t)
       target.z+=Math.min(.32,pull*.6)*4*t*(1-t)
       orientation.slerp(startRotation,1-t)
       if(t===1){
         pull=0
         if(b.group.position.distanceTo(grip.position)<.28)grip.pulse?.(.55,35)
       }
     }
     if(!fromMantel)return
   }else if(inspecting){
     orientation.copy(camera.quaternion).multiply(inspection)
       .multiply(delta.setFromAxisAngle(axis.set(1,0,0),-Math.PI/2))
   }else{
     const pitch=b.cup?clamp(walker.pitch+.12,-.1,.12):.08+walker.pitch*.27
     orientation.setFromEuler(euler.set(pitch,b.cup?0:-.075+walker.turn*2,-walker.yaw,'ZXY'))
     orientation.multiply(delta.setFromAxisAngle(axis.set(1,0,0),Math.PI/2))
       .multiply(inspection).multiply(delta.setFromAxisAngle(axis,-Math.PI/2))
   }
   if(elapsed<.48){
     const f=T.MathUtils.smoothstep(elapsed,.23,.48)
     if(b.figurine)orientation.slerp(startRotation,1-f)
     target.lerp(start,1-f)
     if(fromMantel){
       // Draw the plinth straight out (+X) under the plaque before turning it.
       target.x+=.24*T.MathUtils.smoothstep(elapsed,.04,.23)*(1-f)
       target.z+=.038*T.MathUtils.smoothstep(elapsed,0,.09)*(1-f)
       return
     }
     // Lift before retracting the arm so the jar clears the bottles in front.
     target.z+=Math.min(1,(1-f)*1.55)*T.MathUtils.smoothstep(elapsed,0,.12)*Math.min(.39,b.h+.16)
   }
 }
 function move(b,dt,bodies,power=0){
   const {position,quaternion}=b.group
   previous.copy(position);oldRotation.copy(quaternion)
   // Choosing another room in the tour teleports the visitor. Start the
   // sweep at the new eye instead of dragging a body across the house.
   if(eye.distanceToSquared(camera.position)>.64){
     placing=null;elapsed=1
     position.copy(camera.position);b.velocity.setScalar(0)
   }
   eye.copy(camera.position)
   elapsed+=dt*(1+(pull?Math.max(0,walker.xrGrip?.velocity?.z||0)*.4:0))
   if(placing){
     placing.time+=dt
     target.copy(placing.point)
     if(!placing.lowering)target.z+=.085
     orientation.copy(placing.rotation)
   }else hand(b,power)
   omega=placing?.soft?24:placing?38:32/Math.pow(1+b.mass*.7,.28)
   drive.speed=placing?2.4:clamp(5.1-Math.sqrt(b.mass)*.72,2.7,4.7)
   drive.turn=b.chair?4:10
   if(walker.xrGrip&&!placing&&!b.chair){
     omega=65/Math.pow(1+b.mass*.7,.28)
     drive.speed=8
     drive.turn=18
   }
   const travel=Math.min(drive.speed,Math.hypot(b.velocity.length(),omega*target.distanceTo(position)))
   const turn=Math.min(drive.turn,orientation.angleTo(quaternion)*omega*.8)
   drive.limit=travel+turn*(b.h*.5+b.r)
   b.dynamicGrip=!!(b.chair&&walker.xrGrip&&!b.unstacking)
   if(dt>0)advance(b,dt,nearby,bodies,impact,drive)
   if(placing){
     if(position.distanceTo(target)<.006&&quaternion.angleTo(orientation)<.025){
       if(!placing.lowering)placing.lowering=true
       else if(available(b,placing,bodies)){
         position.copy(target);quaternion.copy(orientation)
         b.velocity.setScalar(0);b.spin.setScalar(0);b.mode='rest'
         placing=null
       }
     }
     if(placing?.time>1.35){
       if(placing.soft){b.mode='free';b.quiet=0}
       placing=null
     }
   }
   // After a dormant frame the first RAF timestamp can precede the input.
   // Keep the next tick scheduled even if this one cannot integrate yet.
   return elapsed<(b.unstacking?.85:.5)||!!placing||dt<.003&&drive.limit>.001||position.distanceToSquared(previous)>1e-10||
     quaternion.angleTo(oldRotation)>.0001
 }
 // Check the full footprint and body, including handles, once per request.
 const probe={group:{position:new T.Vector3()}},ray=new T.Ray(),hit=new T.Vector3()
 const center=new T.Vector3(),otherPoint=new T.Vector3()
 function available(b,pose,bodies){
   probe.h=b.h;probe.r=b.r;probe.group.position.copy(pose.point)
   probe.area=null
   const faces=nearby(probe)
   for(const [z,r,y=0,x=0] of b.shape){
     center.set(x,y,z).applyQuaternion(pose.rotation).add(pose.point)
     for(const face of faces){
       if(face.bounds.distanceToPoint(center)>=r)continue
       if(face.closestPointToPoint(center,hit).distanceTo(center)<r-.001)return false
     }
     for(const o of bodies){
       if(o===b||o.mode==='broken'||o.mode==='stored'||center.distanceTo(o.group.position)>o.h+o.r+r)continue
       for(const [oz,or,oy=0,ox=0] of o.shape){
         otherPoint.set(ox,oy,oz).applyQuaternion(o.group.quaternion).add(o.group.position)
         if(center.distanceTo(otherPoint)<r+or+.001)return false
       }
     }
   }
   return true
 }
 function setDown(b,bodies,motion){
   if(!(b.mug||b.cup)||motion.velocity.lengthSq()>.34**2||motion.spin.lengthSq()>1.6**2)return false
   const {position,quaternion}=b.group
   if(axis.copy(up).applyQuaternion(quaternion).z<.982)return false
   const floor=position.z-b.h/2
   const faces=nearby(b)
   ray.direction.set(0,0,-1)
   let height=-Infinity
   // Sample the base, not the controller ray. Reject ledges, slopes and
   // bridges across two unrelated surfaces. Keep the handle's azimuth.
   for(let i=-1;i<8;i++){
     const angle=i*Math.PI/4,r=i<0?0:b.r*.86
     ray.origin.set(position.x+Math.cos(angle)*r,position.y+Math.sin(angle)*r,floor+.016)
     let z=-Infinity
     for(const face of faces){
       if(ray.intersectTriangle(face.a,face.b,face.c,false,hit)&&hit.z>z&&
         Math.abs(face.getNormal(axis).z)>.994)z=hit.z
     }
     if(!Number.isFinite(z)||z<floor-.055||z>floor+.009||i>=0&&Math.abs(z-height)>.003)return false
     if(i<0)height=z
   }
   const point=position.clone().setZ(height+b.h/2+.001)
   const rotation=new T.Quaternion().setFromAxisAngle(up,euler.setFromQuaternion(quaternion,'ZXY').z)
   const pose={point,rotation,lowering:true,time:0,soft:true}
   if(!available(b,pose,bodies))return false
   b.velocity.multiplyScalar(.18)
   b.spin.multiplyScalar(.12)
   placing=pose
   return true
 }
 function place(b,bodies,objects){
   camera.updateMatrixWorld()
   const test=new T.Raycaster()
   aimRay(test,camera,walker.xrPointer);test.far=1.95
   const first=firstHit(test,objects)
   // No horizontal surface in reach (null) is different from an unsafe
   // placement (false). E can release into open air without dropping on clutter.
   if(!first||first.distance>=test.far||objects.some(o=>o.leaf&&o.m===first.object)||
     first.point.z>camera.position.z-.09||
     Math.abs(first.face.normal.clone().transformDirection(first.object.matrixWorld).z)<.998)return null
   const point=first.point.clone()
   point.z+=b.h/2+.001
   const pose={point,rotation:new T.Quaternion().setFromAxisAngle(up,-walker.yaw),time:0}
   if(!available(b,pose,bodies))return false
   ray.direction.set(0,0,-1)
   const [rx,ry]=b.footprint??[b.r,b.r]
   for(let i=0;i<8;i++){
     const a=i*Math.PI/4
     axis.set(Math.cos(a)*rx*.91,Math.sin(a)*ry*.91,.03)
     if(b.footprint)axis.applyQuaternion(pose.rotation)
     ray.origin.copy(first.point).add(axis)
     if(!probe.faces.some(f=>ray.intersectTriangle(f.a,f.b,f.c,false,hit)&&Math.abs(hit.z-first.point.z)<.003))return false
   }
   placing=pose;inspecting=false
   return true
 }
 return {begin,move,rotate,place,setDown,
   get placing(){return !!placing},cancel(){placing=null;inspecting=false},
   get inspecting(){return inspecting},set inspecting(value){inspecting=value},
   get extension(){return extension},set extension(value){extension=clamp(value,-.3,1.05)}}
}
