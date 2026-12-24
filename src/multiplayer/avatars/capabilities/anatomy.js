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
  return (now,hx,hy,walk,phase,jaw,swing)=>{
    move?.(hx,hy,walk,phase)
    turn(Head,hy*pitch-.03*walk+.032*jaw,hx*yaw-.07*swing,.012*Math.sin(now*1.83))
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

export function bindTail(bones,turn,count) {
  const tail=Array.from({length:count},(_,i)=>bones['Tail'+i])
  return (now,walk,swing)=>{
    for(let i=0;i<count;i++)
      turn(tail[i],.038*Math.sin(now*2.1-i*.42)+.018*walk,.092*Math.sin(now*1.73-i*.37)+.026*swing)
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
