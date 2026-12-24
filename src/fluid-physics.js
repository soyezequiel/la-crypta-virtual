// All lengths in metres. Integrate the actual inner profile of the porcelain
// as stacked conical frusta, so each sip removes the same volume.
export const interior=[[.022,.012],[.031,.016],[.036,.024],[.038,.039],[.04,.077]]
const gravity=9.81,pi=Math.PI
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
export function wallRadius(z){
 for(let i=1;i<interior.length;i++){
  const [r,h]=interior[i],[r0,h0]=interior[i-1]
  if(z<=h)return r0+(r-r0)*clamp((z-h0)/(h-h0),0,1)
 }
 return .04
}
function volume(z){
 let v=0
 for(let i=1;i<interior.length;i++){
  const [r,h]=interior[i-1],top=Math.min(interior[i][1],z)
  if(top<=h)break
  const end=wallRadius(top)
  v+=pi*(top-h)*(r*r+r*end+end*end)/3
 }
 return v
}
export const serving=volume(.067)
export function depthAt(fraction){
 let lo=.012,hi=.067
 for(let i=0;i<16;i++){
  const mid=(lo+hi)*.5
  if(volume(mid)<serving*fraction)lo=mid
  else hi=mid
 }
 return (lo+hi)*.5
}

// At the instant of drinking the free surface passes through the lip.
// Integrate the wet circular segment in horizontal slices to find the
// wrist angle for the remaining volume, including a partly dry base.
export function drinkingAngle(fraction){
 let lo=0,hi=1.36
 for(let i=0;i<12;i++){
  const angle=(lo+hi)/2,slope=Math.tan(angle)
  let v=0
  for(let j=0;j<65;j++){
   const z=.0125+j*.001,r=wallRadius(z)
   const d=clamp((.04-(.077-z)/slope)/r,-1,1)
   v+=.001*r*r*(Math.acos(d)-d*Math.sqrt(1-d*d))
  }
  if(v>fraction*serving)lo=angle
  else hi=angle
 }
 return (lo+hi)/2
}

// Valve opens and closes linearly. The integral gives the volume that
// has left the nozzle. A parcel only enters the cup after its flight.
export const waterJet={start:.84,duration:2.17,ramp:.1,speed:1.46,height:.086,offset:0}
export const coffeeJet={start:1.08,duration:3.12,ramp:.19,speed:1.02,height:.1074,offset:.018}
export function discharge(t,{duration,ramp}){
 const x=clamp(t,0,duration)
 const edge=Math.min(x,duration-x)
 const v=edge<ramp?edge*edge/(2*ramp):edge-ramp/2
 return x>duration/2?1-v/(duration-ramp):v/(duration-ramp)
}
export function pour(time,jet){
 const {start,duration,ramp,speed,height,offset}=jet,t=time-start
 // Solve for the moving impact point. Retarded time depends on fill depth.
 let level=discharge(t,jet),flight
 for(let i=0;i<3;i++){
  flight=(Math.sqrt(speed*speed+2*gravity*(height-depthAt(level)))-speed)/gravity
  level=discharge(t-flight,jet)
 }
 const age=t-flight
 const rate=serving/((duration-ramp)*(offset?2:1))
 const open=clamp(Math.min(age,duration-age)/ramp,0,1)
 const pulse=1+.045*Math.sin(age*73+offset*100)+.026*Math.sin(age*119)
 return {level,flight,rate,t,impact:rate*open*(speed+gravity*flight)*pulse**2}
}

// Cylindrical free-surface modes. Roots of J'_m enforce zero normal flow
// at the wall. The constant mode belongs exclusively to the volume balance.
function bessel(m,x){
 let term=m===0?1:m===1?x/2:x*x/8,sum=term
 for(let i=1;i<30;i++){
  term*=-x*x/(4*i*(i+m))
  sum+=term
  if(Math.abs(term)<1e-12)break
 }
 return sum
}
export const rings=24
function mode(m,root,axis){
 const radial=Float32Array.from({length:rings+1},(_,i)=>bessel(m,root*i/rings))
 const rim=radial[rings]
 return {m,root,axis,radial,rim,z:0,v:0,
  norm:rim*rim*(1-m*m/(root*root))/(m?2:1),
  tilt:m===1?2/(rim*(root*root-1)):0}
}
export function waves(){
 const modes=[
  ...[1.841184,5.331443,8.536316].flatMap(k=>[mode(1,k,'x'),mode(1,k,'y')]),
  ...[3.831706,7.015587,10.173468,13.323692].map(k=>mode(0,k)),
  ...[3.054237,6.706133,9.969468].map(k=>mode(2,k))
 ]
 function reset(){
  for(const a of modes)a.z=a.v=0
 }
 // Integrate a forced damped oscillator exactly over each frame. No CFL
 // restriction or large time steps when the browser misses a frame.
 function step(dt,depth,cold,ax,ay,az,impact){
  const radius=wallRadius(depth),height=depth-.012
  const surfaceTension=cold?.000073:.000048 // surface tension / density
  let meanSquare=0
  for(const a of modes){
   const k=a.root/radius
   const g=gravity+surfaceTension*k*k
   const w2=g*k*Math.tanh(k*Math.max(.001,height))
   const decay=Math.min(Math.sqrt(w2)*.8,(cold?3.9:5.6)+.000075*k*k)
   const w=Math.sqrt(w2-decay*decay)
   let target=0
   if(a.m===1){
    target=-a.tilt*radius*(a.axis==='x'?ax:ay)/g
   }else{
    // Project the momentum flux of a central jet or a symmetric pair
    // onto the disk. Average the pressure over the impact footprint.
    if(impact && (!cold||a.m===0)){
     const footprint=Math.exp(-.5*(k*(cold?.006:.0045))**2)
     const source=cold?1:2*bessel(a.m,k*coffeeJet.offset)
     target=-impact*source*footprint*.12/(pi*radius*radius*g*a.norm)
    }
    if(a.m===0)target+=az*.00045/(1+a.root*a.root*.05)
   }
   const d=a.z-target,e=Math.exp(-decay*dt),c=Math.cos(w*dt),s=Math.sin(w*dt)/w
   a.z=target+e*(d*c+(a.v+decay*d)*s)
   a.v=e*(a.v*c-(w2*d+decay*a.v)*s)
   // Convert kinetic energy to equivalent height, including at zero crossings.
   // Orthogonal modes contribute in proportion to their area on the surface.
   meanSquare+=a.norm*(a.z*a.z+a.v*a.v/w2)
  }
  const moving=meanSquare>1e-6**2 // one micrometre RMS
  if(!moving)reset()
  return moving
 }
 return {modes,step,reset}
}

// Hardware hints may be absent. Also catch slow GPUs using sustained frame
// time, excluding idle periods and isolated stalls such as shader compilation.
export function fluidQuality(device,software=false){
 const limited=software||device.hardwareConcurrency<=4||device.deviceMemory<=4
 let elapsed=0,frames=0,slow=false,profile
 return function enabled(quality,dt,rendering){
  if(profile!==quality){profile=quality;elapsed=frames=0;slow=false}
  if(limited||quality==='performance'||slow)return false
  if(!rendering||dt<=0)elapsed=frames=0
  else{
   elapsed+=Math.min(dt,.15);frames++
   if(elapsed>=2.5){
    slow=frames/elapsed<24
    elapsed=frames=0
   }
  }
  return !slow
 }
}
