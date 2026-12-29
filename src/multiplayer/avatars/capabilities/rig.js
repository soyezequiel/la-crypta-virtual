import {bindExpression} from './expression.js'
import {armRelaxation,bindGait} from './gait.js'
import {Euler,Quaternion} from 'three'
import {bindFace,bindNeck,bindPincers,bindTail,bindTrunk,bindWings} from './anatomy.js'
import {bindSquat,hipBack,hipDrop,seatedLeg} from './crouch.js'

const smooth=(a,b,dt,rate)=>a+(b-a)*(1-Math.exp(-dt*rate))
const clamp=(a,limit)=>Math.max(-limit,Math.min(limit,a))

function bindStride(bones,turn,side,sign,{armSwing,armRest=0}) {
  const Arm=bones['Arm'+side],Forearm=bones['Forearm'+side],Hand=bones['Hand'+side]
  const Thigh=bones['Thigh'+side],Shin=bones['Shin'+side],Foot=bones['Foot'+side],Toe=bones['Toe'+side]
  const squat=bindSquat(Thigh.node,Shin.node,Foot.node)
  const restAngle=Math.max(armRest,armRelaxation(Arm.node,Hand.node))
  return (gait,down,crouch,sitting,expression)=>{
    const {walk,step,run,arm,clock,shift}=gait
    const foot=sign>0?gait.left:gait.right
    const rest=restAngle*(1-down)
    const gesture=sign>0?expression.left:expression.right
    const wrist=sign>0?expression.leftWrist:expression.rightWrist
    const sway=(.032*Math.sin(clock*1.83+sign)+.025*expression.lean)*(1-walk)
    // Raise the upper arm first, with the elbow and wrist following.
    const roll=.028*walk+.78*down+.22*crouch-rest+.19*gesture-.12*sitting
    const swing=sign*arm
    turn(Arm,swing*(armSwing+.15*run)+.03+sway-.6*crouch-.34*sitting-.43*gesture,-sign*(.05+.16*gesture),sign*roll)
    turn(Forearm,-.225-.075*walk-.54*run+.12*swing-.26*down-.75*crouch-.36*sitting-1.02*wrist,
      -sign*(.69*sitting+.24*wrist),-sign*.08*rest)
    turn(Hand,-.05*walk+.032*Math.sin(clock*2+sign)+.23*wrist,sign*.23*wrist,sign*.14*gesture)
    const leg=sitting?seatedLeg:squat(crouch,sign*step,foot.lift,foot.travel,gait.rise,foot.height)
    const lateral=(foot.side-shift)*1.48
    turn(Thigh,leg.thigh-sign*.27*down,0,lateral)
    turn(Shin,leg.shin+.15*down)
    turn(Foot,leg.foot+foot.pitch,0,-lateral)
    turn(Toe,-.26*foot.lift)
  }
}

// Capture the rest orientation before the factory rotates the GLB into game axes.
export function animalRig(model,{locomotion,facial,neck,tailBones,raisedTail,tailLift,wings,trunkBones}) {
  const bones=Object.create(null),e=new Euler(),q=new Quaternion()
  model.updateMatrixWorld(true)
  model.traverse(node=>{
    if(!node.isBone) return
    const rest=node.getWorldQuaternion(new Quaternion())
    const inverse=node.parent.getWorldQuaternion(new Quaternion()).invert()
    bones[node.name]={node,rest,inverse}
  })
  function turn({node,rest,inverse},x=0,y=0,z=0) {
    q.setFromEuler(e.set(x,y,z,'YXZ'))
    node.quaternion.copy(inverse).multiply(q).multiply(rest)
  }
  const {Pelvis,Spine,Chest,Jaw}=bones
  const pelvis=Pelvis.node,home=pelvis.position.clone()
  const up=home.clone().set(0,1,0).applyQuaternion(Pelvis.inverse)
  const forward=home.clone().set(0,0,1).applyQuaternion(Pelvis.inverse)
  const gait=bindGait(bones.ThighL.node,bones.FootL.node)
  const express=bindExpression()
  const across=up.clone().cross(forward)
  const head=bindNeck(bones,turn,neck)
  const sides=['L','R'].map((side,i)=>{
    const sign=i?-1:1
    return {face:bindFace(bones,turn,side,sign,facial),stride:bindStride(bones,turn,side,sign,locomotion)}
  })
  const tail=bindTail(bones,turn,tailBones,raisedTail,tailLift)
  const pinch=locomotion.pincers && bindPincers(bones,turn)
  const trunk=trunkBones && bindTrunk(bones,turn,trunkBones)
  const flap=wings && bindWings(bones,turn,wings)
  let last,jaw=0,ex=0,ey=0,hx=0,hy=0
  let nextLook=0,sx=0,sy=0,nextBlink=0
  return function animate(now,{walking=false,position,yaw=0,down=0,sitting=false,crouch=0,voice=0,x=0,y=0,near=true,blink,motion,grip,curl=0}={}) {
    const dt=last===undefined ? .033:Math.min(.12,Math.max(0,now-last))
    last=now
    if (now>nextLook) {
      sx=(Math.random()-.5)*.13
      sy=(Math.random()-.5)*.08
      nextLook=now+.45+Math.random()*1.45
    }
    if (now>nextBlink+.19 || !nextBlink) nextBlink=now+1.8+Math.random()*4.1
    const lid=near ? blink??Math.max(0,Math.min(1,(now-nextBlink)/.063,(nextBlink+.19-now)/.113)) : 0
    hx=smooth(hx,clamp(x*.55,.29),dt,5)
    hy=smooth(hy,clamp(y*.6,.16)+Math.sin(now*1.52)*.014,dt,5)
    ex=smooth(ex,clamp(x-hx+sx,.205),dt,30)
    ey=smooth(ey,clamp(y-hy+sy,.136),dt,26)
    jaw=near ? smooth(jaw,voice,dt,voice>jaw?39:16) : voice
    const pose=gait(now,position,yaw,walking,down,sitting,crouch)
    const {walk,swing,phase,clock,run}=pose
    const expression=express(dt,clock,voice,(1-walk)*(1-down)*(1-crouch)*(sitting?0:1))
    const {breath,lean,nod,turn:twist}=expression
    // Move the hips onto the supporting leg. The leg solver offsets the
    // lateral translation so idle shifts do not drag both feet along.
    pose.shift+=.025*lean
    const rise=pose.rise-hipDrop*crouch
    pelvis.position.copy(home).addScaledVector(up,rise).addScaledVector(forward,-hipBack*crouch).addScaledVector(across,pose.shift)
    if (motion) {
      motion.rise=rise
      motion.swing=swing
    }
    turn(Pelvis,0,-.05*swing,.014*swing)
    turn(Spine,.044*walk+.12*run+.46*crouch+.012*breath,.075*swing+.070*twist,-.049*lean)
    turn(Chest,-.032*breath+.064*nod+.26*crouch,.052*swing+.09*twist+.035*lean,.022*lean-.018*swing)
    head(clock,hx-.078*twist+.055*lean,hy-.60*crouch-.09*run+.135*nod+.033*breath,walk,phase,jaw,swing,lean)
    turn(Jaw,jaw*facial.jawAngle)
    for(const side of sides) {
      side.face(clock,ex,ey,lid)
      side.stride(pose,down,crouch,sitting,expression)
    }
    flap?.(clock,walk,phase,jaw,down)
    pinch?.(clock,walk,swing,jaw,grip)
    trunk?.(clock,walk,phase,jaw,hy+.12*crouch,curl)
    tail(clock,walk,swing,jaw,sitting ? 1 : crouch)
    return jaw
  }
}
