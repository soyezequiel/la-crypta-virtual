import {Vector3} from 'three'

const tau=2*Math.PI
const limit=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const follow=(x,y,dt,k)=>x+(y-x)*(1-Math.exp(-k*dt))

// One clock per actor. House XY is horizontal, the unrotated skeleton faces +Z.
// A full cycle covers two steps. Stance moves backwards at ground speed, then
// a cubic swing returns the ankle with matching velocity at both contacts.
function foot(out,phase,stance,stride,forward,side,weight,run) {
  const t=limit((phase-stance)/(1-stance),0,1)
  const path=(stance*.5-phase+t*t*(3-2*t))*stride
  const arc=Math.sin(Math.PI*t)**2
  out.travel=path*forward
  out.side=path*side*.48
  out.lift=arc*weight
  out.height=out.lift*(.085+.13*run)*(1.22-.52*t)
  out.pitch=out.lift*forward*(.48+.48*run-1.09*t)
}

export function bindGait(hip,ankle,offset=0) {
  const length=limit(hip.getWorldPosition(new Vector3()).y-ankle.getWorldPosition(new Vector3()).y,.42,.95)
  const pose={left:{},right:{}}
  let last,px,py,speed=0,weight=0,cycle=0,forward=1,side=0
  return (now,position,yaw,walking,down,sitting,crouch)=>{
    const elapsed=last===undefined?0:now-last
    const dt=elapsed>0?Math.min(elapsed,.15):last===undefined?1/30:0
    if(last===undefined){
      offset+=position ? (position.x*2.37+position.y*1.63+now*.37)%tau : 0
      cycle=(1.5+offset/tau)%1
    }
    last=now
    let distance=walking?dt*1.2:0
    if(position){
      const dx=position.x-px,dy=position.y-py
      px=position.x;py=position.y
      distance=elapsed>0 && elapsed<=.22 && Number.isFinite(dx)?Math.hypot(dx,dy):0
      if(distance>elapsed*6+.02)distance=0
      if(distance>.0001){
        const s=Math.sin(yaw),c=Math.cos(yaw)
        const k=weight<.05?1:1-Math.exp(-dt*18)
        forward+=((dx*s+dy*c)/distance-forward)*k
        side+=((dy*s-dx*c)/distance-side)*k
      }
    }
    if(down||sitting||!walking)distance=0
    const rate=dt?Math.min(4.5,distance/dt):0
    speed=follow(speed,rate,dt,rate>speed?14:9)
    weight=follow(weight,limit(rate*3,0,1),dt,rate>.1?16:14)
    if(weight<.0001)weight=0
    const run=limit((speed-1.86)/1.38,0,1)
    const stride=limit(.46+.55*speed,.52,length*(2.19+.73*run))*(1-.23*crouch)
    cycle=(cycle+Math.min(.42,distance/stride))%1
    const stance=.56-.17*run
    const w=weight*(1-crouch)
    const span=stride*w
    foot(pose.left,cycle,stance,span,forward,side,weight,run)
    foot(pose.right,(cycle+.5)%1,stance,span,forward,side,weight,run)
    const phase=tau*cycle+Math.PI*.5
    const step=Math.sin(phase)*weight
    pose.left.pitch*=1-crouch
    pose.right.pitch*=1-crouch
    pose.left.height*=1-crouch
    pose.right.height*=1-crouch
    // Lower the pelvis just enough to reach the contact point without
    // lengthening the bones. Rise between contacts as weight transfers.
    const reach=.51*stance*span*Math.abs(forward)
    const dip=length-Math.sqrt(Math.max(.01,length*length-reach*reach))
    pose.rise=-dip+w*(Math.min(.041,dip)+.024*run)*Math.cos(phase)**2
    pose.shift=-.028*Math.cos(phase)*w
    pose.phase=phase
    pose.step=step
    pose.swing=step*forward*(1-.7*crouch)
    // Relax the recovery and let the shoulder trail the leg.
    const armPhase=phase-.31-.07*Math.sin(phase*2)
    pose.arm=Math.sin(armPhase)*weight*forward*(1-.7*crouch)
    pose.walk=weight
    pose.run=run*weight
    pose.clock=now+offset
    return pose
  }
}

// A wide bind pose needs more shoulder adduction than a near-vertical arm.
export function armRelaxation(arm,hand) {
  const a=arm.getWorldPosition(new Vector3()),h=hand.getWorldPosition(new Vector3())
  return limit(Math.atan2(Math.abs(h.x-a.x),a.y-h.y)-.19,0,.55)
}
