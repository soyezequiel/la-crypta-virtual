// A syllable can open the jaw. The arms respond to a phrase, then settle
// at different speeds. Keep the envelope and the lead hand per visitor.
const follow=(v,to,dt,k)=>v+(to-v)*(1-Math.exp(-dt*k))
export function bindExpression(){
  const pose={}
  let pressure=0,arm=0,wrist=0,held=0,quiet=1,age=2,lead=1,seed
  return (dt,clock,voice,rest)=>{
    if(seed===undefined){
      seed=Math.sin(clock*13.61)
      lead=seed>0?1:-1
    }
    age+=dt
    if(voice>.075){
      if(quiet>.32 || age>1.55+.3*seed){
        age=0
        lead=-lead
        held=.41+.12*(1+lead*seed)
      }
      quiet=0
    }else quiet+=dt
    pressure=follow(pressure,Math.min(1,voice*2.6),dt,voice>.07?10:3)
    arm=follow(arm,age<held?pressure:0,dt,age<held?10:4.8)
    wrist=follow(wrist,arm,dt,10)
    const t=clock*(1+.08*seed)
    const breath=Math.sin(1.64*t+.28*Math.sin(.81*t))
    pose.breath=breath*rest
    pose.lean=rest*(.62*Math.sin(1.09*t)+.38*Math.sin(1.96*t+seed))
    pose.nod=rest*pressure*Math.sin(Math.min(1,age/.65)*Math.PI*2)*Math.max(0,1-age/.65)
    pose.turn=rest*lead*arm
    pose.left=rest*arm*(lead===1?1:.16)
    pose.right=rest*arm*(lead===-1?1:.16)
    pose.leftWrist=rest*wrist*(lead===1?1:.16)
    pose.rightWrist=rest*wrist*(lead===-1?1:.16)
    return pose
  }
}
