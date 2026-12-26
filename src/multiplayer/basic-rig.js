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
  const sides=['L','R'].map((key,i)=>{
    const eye=bones['Eye'+key]
    return {sign:i?-1:1,eye,origin:eye.position.clone(),arm:bones['Arm'+key],
      squat:bindSquat(bones['Thigh'+key],bones['Shin'+key],bones['Foot'+key]),
      elbow:bones['Elbow'+key],hand:bones['Hand'+key],thigh:bones['Thigh'+key],
      shin:bones['Shin'+key],foot:bones['Foot'+key]}
  })
  let last,phase=0,walk=0,open=0,hx=0,hy=0,ex=0,ey=0,nextBlink=0,nextLook=0,sx=0,sy=0
  return function animate(now,{walking=false,down=0,sitting=false,crouch=0,voice=0,x=0,y=0,near=true,blink,motion}={}) {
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
    walk=approach(walk,walking&&!down&&!sitting?1:0,dt,14)
    phase+=dt*9.7
    const step=Math.sin(phase)*walk
    const swing=step*(1-.7*crouch)
    const idle=near ? Math.sin(now*2.3+offset)*(1-down) : 0
    Hips.position.copy(home)
    Hips.position.y+=.017*Math.abs(swing)-hipDrop*crouch
    Hips.position.z-=hipBack*crouch
    if (motion) {
      motion.rise=Hips.position.y-home.y
      motion.swing=swing
    }
    Hips.rotation.set(0,-.065*swing,.03*swing)
    Chest.rotation.set(.05*walk+.012*idle+.72*crouch,.13*swing,-.018*swing)
    Head.rotation.set(hy-.04*walk+.02*open-.6*crouch,hx-.066*swing,.018*idle,'YXZ')
    Jaw.position.copy(mouth)
    Jaw.position.y-=.032*open
    Jaw.position.z-=.004*open
    for (const {sign,eye,origin,arm,elbow,hand,thigh,shin,foot,squat} of sides) {
      eye.scale.y=1-.93*lid
      eye.position.copy(origin)
      eye.position.x+=.043*ex
      eye.position.y+=.04*ey
      eye.position.z-=sign*.009*ex
      const stride=sign*swing
      arm.rotation.set(.36*stride-.61*crouch-.34*sitting,0,sign*(.025+.007*idle+.052*walk+.89*down+.19*crouch))
      elbow.rotation.x=-.075-.15*walk+.07*stride-.22*down-.85*crouch-.89*sitting
      hand.rotation.z=sign*.026*idle
      const bend=Math.max(0,sign*Math.cos(phase))*walk
      const leg=sitting?seatedLeg:crouch && squat(crouch,sign*step,bend)
      thigh.rotation.x=(leg?leg.thigh:0)-(.42*stride+.28*bend)*(1-crouch)-sign*.24*down
      shin.rotation.x=(leg?leg.shin:0)+.61*bend*(1-crouch)+.15*down
      foot.rotation.x=(leg?leg.foot:0)+(.22*stride-.23*bend)*(1-crouch)
    }
    return open
  }
}
