import {Vector3} from 'three'

// Model space is Y up, +Z forward. Measure each leg before the GLB is
// rotated into the house so different proportions keep the ankle planted.
// The camera already lowers the root to the seat. Bend at the hip without
// translating the pelvis a second time.
export const seatedLeg={thigh:-1.53,shin:1.43,foot:.10}
export const hipDrop=.38, hipBack=.16
const angle=cos=>Math.acos(Math.max(-1,Math.min(1,cos)))
export function bindSquat(thigh,shin,foot) {
  const hip=thigh.getWorldPosition(new Vector3())
  const knee=shin.getWorldPosition(new Vector3())
  const ankle=foot.getWorldPosition(new Vector3())
  const a=Math.hypot(knee.y-hip.y,knee.z-hip.z)
  const b=Math.hypot(ankle.y-knee.y,ankle.z-knee.z)
  const upper=Math.atan2(knee.z-hip.z,hip.y-knee.y)
  const lower=Math.atan2(ankle.z-knee.z,knee.y-ankle.y)
  const pose={thigh:0,shin:0,foot:0}
  return (amount,stride,lift,travel=0,rise=0,height=0)=>{
    const y=hip.y-ankle.y+rise-height-amount*(hipDrop+.055*lift)
    const z=ankle.z-hip.z+travel+amount*(hipBack+.095*stride)
    const d=Math.hypot(y,z),axis=Math.atan2(z,y)
    pose.thigh=upper-axis-angle((a*a+d*d-b*b)/(2*a*d))
    pose.foot=axis-angle((b*b+d*d-a*a)/(2*b*d))-lower
    pose.shin=-pose.thigh-pose.foot
    return pose
  }
}
