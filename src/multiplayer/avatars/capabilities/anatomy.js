import {Quaternion} from 'three'

// Select the distribution of head rotation once, in model axes.
export function bindNeck({Neck,Nape,Head},turn,neck) {
  let pitch=1,yaw=1,move
  if(neck.type==='segmented') {
    pitch=.75
    yaw=.66
    move=(hx,hy,walk,phase)=>{
      turn(Neck,.02*walk-.016*Math.sin(phase*2)*walk,hx*.13)
      turn(Nape,hy*.25,hx*.21)
    }
  } else if(neck.type==='partial') {
    pitch-=neck.pitch
    yaw-=neck.yaw
    move=(hx,hy)=>turn(Neck,hy*neck.pitch,hx*neck.yaw)
  }
  return (now,hx,hy,walk,phase,jaw,swing,lean=0)=>{
    move?.(hx,hy,walk,phase)
    turn(Head,hy*pitch-.03*walk+.032*jaw,hx*yaw-.07*swing,.018*Math.sin(now*1.83)+.062*lean)
  }
}

// The left and right lateral axes are mirrored. Ears are independent of lid type.
function lateralLid({node,rest,inverse},sign) {
  const q=new Quaternion()
  return angle=>{
    const a=angle*.5
    q.set(.67*Math.sin(a),0,-sign*.74236*Math.sin(a),Math.cos(a)).normalize()
    node.quaternion.copy(inverse).multiply(q).multiply(rest)
  }
}

export function bindFace(bones,turn,side,sign,{lids,lidAngle,ears}) {
  const eye=bones['Eye'+side],lid=bones['Lid'+side],ear=ears && bones['Ear'+side]
  const close=lids==='lateral' ? lateralLid(lid,sign) : angle=>turn(lid,angle)
  return (now,ex,ey,blink)=>{
    turn(eye,ey,ex-.013*sign)
    close(blink*lidAngle)
    if(ear) turn(ear,0,sign*.045*Math.sin(now*2.3+sign))
  }
}

// The base counters downward gaze. The tip follows speech and stride with a delay.
export function bindTrunk(bones,turn,count) {
  const trunk=Array.from({length:count},(_,i)=>bones['Trunk'+i])
  return (now,walk,phase,jaw,tilt,curl)=>{
    const clear=.45*Math.max(0,tilt)
    const lift=Math.min(1,Math.max(0,curl))
    for(let i=0;i<count;i++){
      const t=(i+1)/count
      const pitch=-.026-.042*jaw-.014*walk*Math.sin(phase-.38*i)
        -(i<3?clear:0)-lift*(.04+.29*t*t)
      const sway=.016*Math.sin(2.3*now-.36*i)+walk*.014*Math.sin(phase-.33*i)
      turn(trunk[i],pitch,0,sway)
    }
  }
}

export function bindPincers({FingersL,FingersR},turn) {
  return (now,walk,swing,jaw,grip)=>{
    const hold=grip==null ? .12+.08*Math.sin(now*2.25)+walk*.24+.38*jaw : Math.max(0,Math.min(1,grip))
    const alternate=grip==null ? swing*.16+.04*Math.sin(2.25*now+1.2) : 0
    turn(FingersL,0,.06*(hold+alternate),.295*(hold+alternate))
    turn(FingersR,0,-.06*(hold-alternate),-.295*(hold-alternate))
  }
}

export function bindTail(bones,turn,count,raised=false,lift=0) {
  const tail=Array.from({length:count},(_,i)=>bones['Tail'+i])
  // A raised, segmented tail needs small rotations to clear the head.
  if(raised) return (now,walk,swing,jaw)=>{
    for(let i=0;i<count;i++){
      const phase=now*1.87-i*.43
      const pitch=.014*Math.sin(phase)+.014*walk*Math.sin(now*10.5-i*.54)-.015*jaw-(i===0 ? .04 : 0)
      const yaw=.014*Math.cos(phase)+.012*swing
      const roll=.016*Math.sin(phase+.47)+.007*swing
      turn(tail[i],pitch,yaw,roll)
    }
  }
  return (now,walk,swing,jaw,crouch)=>{
    // Keep low tails clear of the heels during stride and off the floor when crouching.
    const clearance=lift*(.075+.925*crouch+.65*walk*(1-crouch))
    for(let i=0;i<count;i++)
      turn(tail[i],.038*Math.sin(now*2.1-i*.42)+.018*walk+(i===0?clearance:0),.092*Math.sin(now*1.73-i*.37)+.026*swing)
  }
}

// The feather tips trail the stroke. Mirror yaw and roll across the spine.
export function bindWings({WingL,WingR,WingTipL,WingTipR},turn,{amplitude}) {
  return (now,walk,phase,voice,down)=>{
    const beat=now*3.9
    const strength=amplitude*(1-down)
    const lift=strength*(.35+.28*walk+.14*voice)
    const stroke=lift+strength*(.32*Math.sin(beat)+.47*walk*Math.sin(phase))
    const tip=strength*(.21*Math.sin(beat-.62)+.34*walk*Math.sin(phase-.72))
    turn(WingL,-.18*stroke,-stroke,.48*stroke)
    turn(WingR,-.18*stroke,stroke,-.48*stroke)
    turn(WingTipL,0,-tip,.65*tip)
    turn(WingTipR,0,tip,-.65*tip)
  }
}
