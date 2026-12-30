import {Vector3,Vector4,MathUtils} from 'three'

// World Z is up. Match the window shadow cameras and the house lightmaps.
export const sunDirection=new Vector3(.186,-1,.41).normalize()

// Fade on the open side of the thresholds. Z is the eye, not the floor.
// The kitchen projects past the dining room, and the terrace sits above it.
export function exteriorWeight({x,y,z}){
  if(y<=-.65||y>=18.15||x<0||x>10.45||z>10.5)return 1
  const smooth=MathUtils.smoothstep
  if(y<3.5){
    const front=1-smooth(y,-.65,.3)
    const recess=(1-smooth(x,2.5,2.91))*(1-smooth(y,2.6,3.38))
    return Math.max(front,recess)
  }
  if(y<12.9)return 0
  const rear=smooth(y,17.3,18.15)
  const terrace=smooth(z,6.2,6.9)*smooth(y,14.77,15.55)
  // The middle bay of the dining room extends beyond the garden doors.
  const bay=smooth(z,3.4,4.1)*smooth(x,1.68,2)*(1-smooth(x,5.05,5.37))
  const threshold=12.9+1.87*bay
  const garden=(1-smooth(x,6.06,6.41))*smooth(y,threshold,threshold+.84)
  return Math.max(rear,terrace,garden)
}

// Interpolate once per camera change, not per pixel. All profiles share
// the same uniforms, including when the player switches quality or time.
export function createDaylight(){
  const blends=[]
  function blend(from,to){
    const value=from.clone()
    blends.push([value,from,to])
    return {value}
  }
  const v3=(...v)=>new Vector3(...v),v4=(...v)=>new Vector4(...v)
  const post={
    // Contact strength, bloom, saturation and power after AgX.
    finishSettings:blend(v4(.175,.017,1.15,1.17),v4(.221,.009,1.025,1.13)),
    shadowTint:blend(v4(.93,.98,1.095,.01),v4(.692,.831,.974,.026)),
    lightTint:blend(v4(1.035,1,.983,.37),v4(1.133,1.102,1.074,.47)),
    skyTint:blend(v4(.44,.81,1.46,.79),v4(.25,.68,1.5,.18))
  }
  const street={
    ambientSky:blend(v4(.506,.544,.582,.49),v4(.34,.398,.472,.34)),
    directLight:blend(v3(.78,.715,.654),v3(1.09,.981,.84)),
    hazeRange:blend(v3(25,156,.19),v3(12,124,.25))
  }
  // Preserve existing indoor fill and the night model, which also uses
  // directional terms for the paint on cars and the leaves in the garden.
  const nightFill=v3(.43,-.39,1).normalize()
  const fittings={
    fillDir:blend(v3(.2,-.7,.45).normalize(),sunDirection),
    glossDir:blend(v3(.22,-.42,.87).normalize(),sunDirection),
    barkDir:blend(v3(-.43,-.84,.33),sunDirection),
    leafDir:blend(nightFill,sunDirection)
  }
  const vehicleDir={value:sunDirection}
  let previous=0
  function update(eye,night){
    vehicleDir.value=night?nightFill:sunDirection
    const weight=night?0:exteriorWeight(eye)
    if(previous===weight)return
    previous=weight
    for(const [value,from,to] of blends)value.lerpVectors(from,to,weight)
  }
  return {post,street,fittings,vehicleDir,update}
}
