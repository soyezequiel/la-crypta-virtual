import * as T from 'three'

const clamp=T.MathUtils.clamp,pi=Math.PI
// Integrate circular segments of the lathed interior. A plane perpendicular
// to gravity cuts a different volume at every orientation, even upside down.
export function liquidPlane(profile,line,radius){
 const slices=[]
 let remaining=0
 for(let i=1;i<profile.length;i++){
   const [a,lo]=profile[i-1],[b,hi]=profile[i],n=Math.ceil((hi-lo)/.005)
   const dz=(hi-lo)/n
   for(let j=0;j<n;j++){
     const z=lo+(j+.5)*dz,r=a+(b-a)*(j+.5)/n
     const volume=dz*pi*r*r
     remaining+=volume*clamp(.5+(line-z)/dz,0,1)
     slices.push({r,z,dz,volume})
   }
 }
 const initial=remaining,height=profile.at(-1)[1]
 function offset(normal){
   const slope=Math.hypot(normal.x,normal.y)
   let lo=-height-radius,hi=-lo
   for(let i=0;i<17;i++){
     const d=(lo+hi)*.5
     let total=0
     for(const s of slices){
       const delta=d-s.z*normal.z,w=s.r*slope
       if(w<s.dz*.5)total+=s.volume*clamp(.5+delta/s.dz,0,1)
       else if(delta>=w)total+=s.volume
       else if(delta>-w){
         const q=delta/w
         total+=s.volume*(Math.acos(-q)+q*Math.sqrt(1-q*q))/pi
       }
     }
     if(total<remaining)lo=d
     else hi=d
   }
   return (lo+hi)*.5
 }
 const plane=new T.Vector4(0,0,1,line),motion=new T.Vector3()
 const lean=new T.Vector2(),rate=new T.Vector2(),previous=new T.Vector3()
 const up=new T.Vector3(),inverse=new T.Quaternion()
 const frequency=Math.sqrt(9.81*1.841/radius)
 let active=false
 function update(dt,rotation,velocity,pump=0,draw=0){
   remaining=Math.max(0,remaining-draw)
   const kick=previous.distanceTo(velocity)
   rate.x+=clamp(velocity.x-previous.x,-3,3)*frequency*.3
   rate.y+=clamp(velocity.y-previous.y,-3,3)*frequency*.3
   previous.copy(velocity)
   motion.y=Math.min(1,Math.max(pump,motion.y*Math.exp(-dt*2.85)+kick*.17))
   motion.z=pump
   motion.x=(motion.x+dt)%240
   // Fundamental sloshing mode in world space. Integrate in short steps
   // even on a slow phone. Angular motion of the shell is applied below.
   for(let t=dt;t>0;t-=1/120){
     const step=Math.min(t,1/120)
     rate.addScaledVector(lean,-frequency*frequency*step).multiplyScalar(Math.exp(-6*step))
     lean.addScaledVector(rate,step).clampLength(0,.95)
   }
   active=motion.y>.002||lean.lengthSq()+rate.lengthSq()/(frequency*frequency)>1e-6
   if(!active){lean.setScalar(0);rate.setScalar(0);motion.y=0}
   up.set(lean.x,lean.y,1).normalize().applyQuaternion(inverse.copy(rotation).invert())
   plane.set(up.x,up.y,up.z,offset(up))
   return active
 }
 function settle(rotation,draw=0,precise=false){
   remaining=Math.max(0,remaining-draw)
   previous.setScalar(0);lean.setScalar(0);rate.setScalar(0);motion.setScalar(0)
   up.set(0,0,1).applyQuaternion(inverse.copy(rotation).invert())
   // Cheap in-flight approximation beyond the two animated surfaces.
   // Recompute the exact volume intersection once when the body sleeps.
   const center=line*remaining/initial
   plane.set(up.x,up.y,up.z,precise?offset(up):center*up.z)
 }
 return {plane,motion,update,settle,refill(){remaining=initial},get volume(){return remaining},
   set volume(v){remaining=Math.max(0,Math.min(initial,v))}}
}
