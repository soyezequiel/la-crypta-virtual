import {Euler,Quaternion} from 'three'
import {bindFace,bindNeck,bindPincers,bindTail,bindTrunk,bindWings} from './anatomy.js'
import {bindSquat,hipBack,hipDrop,seatedLeg} from './crouch.js'

const smooth=(a,b,dt,rate)=>a+(b-a)*(1-Math.exp(-dt*rate))
const clamp=(a,limit)=>Math.max(-limit,Math.min(limit,a))

function bindStride(bones,turn,side,sign,{armSwing,armRest=0}) {
  const Arm=bones['Arm'+side],Forearm=bones['Forearm'+side],Hand=bones['Hand'+side]
  const Thigh=bones['Thigh'+side],Shin=bones['Shin'+side],Foot=bones['Foot'+side],Toe=bones['Toe'+side]
  const squat=bindSquat(Thigh.node,Shin.node,Foot.node)
  return (walk,swing,phase,down,crouch,step,sitting)=>{
    // Bring wide A poses in at the shoulder, keeping space for the elbows in motion.
    const rest=armRest*(1-down)
    const roll=.055*walk+.78*down+.22*crouch-rest
    turn(Arm,sign*swing*armSwing-.6*crouch-.34*sitting,-sign*.05,sign*roll)
    turn(Forearm,-.19*walk+sign*.074*swing-.26*down-.84*crouch-.89*sitting,0,-sign*rest)
    turn(Hand,-.07*walk)
    const lift=Math.max(0,sign*Math.cos(phase))
    const bend=lift*.56*walk*(1-crouch)
    const leg=sitting?seatedLeg:crouch && squat(crouch,sign*step,lift*walk)
    turn(Thigh,(leg?leg.thigh:0)-sign*swing*.41*(1-crouch)-bend*.44-sign*.27*down)
    turn(Shin,(leg?leg.shin:0)+bend+.15*down)
    turn(Foot,(leg?leg.foot:0)+sign*swing*.32*(1-crouch)-bend*.38)
    turn(Toe,-.19*bend)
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
  const head=bindNeck(bones,turn,neck)
  const sides=['L','R'].map((side,i)=>{
    const sign=i?-1:1
    return {face:bindFace(bones,turn,side,sign,facial),stride:bindStride(bones,turn,side,sign,locomotion)}
  })
  const tail=bindTail(bones,turn,tailBones,raisedTail,tailLift)
  const pinch=locomotion.pincers && bindPincers(bones,turn)
  const trunk=trunkBones && bindTrunk(bones,turn,trunkBones)
  const flap=wings && bindWings(bones,turn,wings)
  let last,phase=0,walk=0,jaw=0,ex=0,ey=0,hx=0,hy=0
  let nextLook=0,sx=0,sy=0,nextBlink=0
  return function animate(now,{walking=false,down=0,sitting=false,crouch=0,voice=0,x=0,y=0,near=true,blink,motion,grip,curl=0}={}) {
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
    walk=smooth(walk,walking&&!down&&!sitting?1:0,dt,13)
    phase+=dt*10.5
    const step=Math.sin(phase)*walk
    const swing=step*(1-.7*crouch)
    const rise=-.022*Math.abs(swing)-hipDrop*crouch
    pelvis.position.copy(home).addScaledVector(up,rise).addScaledVector(forward,-hipBack*crouch)
    if (motion) {
      motion.rise=rise
      motion.swing=swing
    }
    turn(Pelvis,0,-.075*swing,.027*swing)
    turn(Spine,.035*walk+.46*crouch,.095*swing)
    turn(Chest,.014*Math.sin(now*2.34)+.26*crouch,.058*swing)
    head(now,hx,hy-.60*crouch,walk,phase,jaw,swing)
    turn(Jaw,jaw*facial.jawAngle)
    for(const side of sides) {
      side.face(now,ex,ey,lid)
      side.stride(walk,swing,phase,down,crouch,step,sitting)
    }
    flap?.(now,walk,phase,jaw,down)
    pinch?.(now,walk,swing,jaw,grip)
    trunk?.(now,walk,phase,jaw,hy+.12*crouch,curl)
    tail(now,walk,swing,jaw,sitting ? 1 : crouch)
    return jaw
  }
}
