import {bindExpression} from './avatars/capabilities/expression.js'
import {bindGait} from './avatars/capabilities/gait.js'
import {bindSquat,hipBack,hipDrop,seatedLeg} from './avatars/capabilities/crouch.js'

export const palette = [0xe98251,0x439b8c,0x819ad7,0xf4bc5e,0xbc8fb9,0x8bbc76,0xe57680,0x7dbac7,
  0x8a78b8,0xb2a661,0x47aea8,0xefab89,0xafcaeb,0xd84f67,0xc5b6ea]
export const baseCloth=0x819ad7

// Generico.glb has vertical bones with identity rest rotations, Y up and +Z forward.
const clamp=(v,limit)=>Math.max(-limit,Math.min(limit,v))
const approach=(value,target,dt,rate)=>value+(target-value)*(1-Math.exp(-dt*rate))

export function basicRig(model,offset=0) {
  const bones={}
  model.traverse(node=>{if (node.isBone) bones[node.name]=node})
  const {Hips,Chest,Head,Jaw}=bones
  const home=Hips.position.clone(),mouth=Jaw.position.clone()
  const express=bindExpression()
  const gait=bindGait(bones.ThighL,bones.FootL,offset)
  const sides=['L','R'].map((key,i)=>{
    const eye=bones['Eye'+key]
    return {sign:i?-1:1,eye,origin:eye.position.clone(),arm:bones['Arm'+key],
      squat:bindSquat(bones['Thigh'+key],bones['Shin'+key],bones['Foot'+key]),
      elbow:bones['Elbow'+key],hand:bones['Hand'+key],thigh:bones['Thigh'+key],
      shin:bones['Shin'+key],foot:bones['Foot'+key]}
  })
  let last,open=0,hx=0,hy=0,ex=0,ey=0,nextBlink=0,nextLook=0,sx=0,sy=0
  return function animate(now,{walking=false,position,yaw=0,down=0,sitting=false,crouch=0,voice=0,x=0,y=0,near=true,blink,motion}={}) {
    const dt=last===undefined ? .033 : Math.min(.15,Math.max(0,now-last))
    last=now
    if (now>=nextLook) {
      sx=(Math.random()-.5)*.08
      sy=(Math.random()-.5)*.05
      nextLook=now+.65+Math.random()*1.8
    }
    if (!nextBlink || now>nextBlink+.2) nextBlink=now+2.1+Math.random()*3.3
    const lid=near ? blink??Math.max(0,Math.min(1,(now-nextBlink)/.07,(nextBlink+.2-now)/.105)) : 0
    hx=approach(hx,clamp(x*.54,.31),dt,5)
    hy=approach(hy,clamp(y*.55,.15),dt,5)
    ex=approach(ex,clamp(x-hx+sx,.24),dt,32)
    ey=approach(ey,clamp(y-hy+sy,.16),dt,26)
    open=approach(open,voice,dt,voice>open?32:17)
    const pose=gait(now,position,yaw,walking,down,sitting,crouch)
    const {walk,step,swing,run}=pose
    const gesture=express(dt,pose.clock,voice,(1-walk)*(1-down)*(1-crouch)*(sitting?0:1))
    const {breath,lean,nod,turn}=gesture
    pose.shift+=.021*lean
    const idle=near ? Math.sin(now*2.3+offset)*(1-down) : 0
    Hips.position.copy(home)
    Hips.position.y+=pose.rise-hipDrop*crouch
    Hips.position.x+=pose.shift
    Hips.position.z-=hipBack*crouch
    if (motion) {
      motion.rise=Hips.position.y-home.y
      motion.swing=swing
    }
    Hips.rotation.set(0,-.065*swing,.03*swing)
    Chest.rotation.set(.05*walk+.11*run-.022*breath+.06*nod+.72*crouch,.13*swing+.14*turn,-.018*swing-.03*lean)
    Head.rotation.set(hy-.04*walk+.02*open+.135*nod-.6*crouch,hx-.066*swing-.07*turn,.018*idle+.055*lean,'YXZ')
    Jaw.position.copy(mouth)
    Jaw.position.y-=.032*open
    Jaw.position.z-=.004*open
    for (const {sign,eye,origin,arm,elbow,hand,thigh,shin,foot,squat} of sides) {
      eye.scale.y=1-.93*lid
      eye.position.copy(origin)
      eye.position.x+=.043*ex
      eye.position.y+=.04*ey
      eye.position.z-=sign*.009*ex
      const reach=sign>0?gesture.left:gesture.right
      const bend=sign>0?gesture.leftWrist:gesture.rightWrist
      const stride=sign*pose.arm
      arm.rotation.set((.36+.15*run)*stride-.43*reach-.61*crouch-.34*sitting,0,sign*(.025+.18*reach+.019*idle+.052*walk+.89*down+.19*crouch))
      elbow.rotation.z=0
      elbow.rotation.y=-sign*.21*bend
      elbow.rotation.x=-.17-.92*bend-.15*walk-.5*run+.07*stride-.22*down-.85*crouch-.89*sitting
      hand.rotation.set(0,0,sign*(.026*idle+.18*bend))
      const target=sign>0?pose.left:pose.right
      const leg=sitting?seatedLeg:squat(crouch,sign*step,target.lift,target.travel,pose.rise,target.height)
      const lateral=(target.side-pose.shift)*1.92
      thigh.rotation.set(leg.thigh-sign*.24*down,0,lateral)
      shin.rotation.x=leg.shin+.15*down
      foot.rotation.set(leg.foot+target.pitch,0,-lateral)
    }
    return open
  }
}
