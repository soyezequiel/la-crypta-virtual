import {Vector3,Vector4} from 'three'
const count=4
export function meteors(camera,night,wake){
 const seen=new Set(),pending=[],flights=[]
 const heads=Array.from({length:count},()=>new Vector4())
 const paths=heads.map(()=>new Vector4())
 const uniforms={meteorCount:{value:0},meteorHead:{value:heads},meteorPath:{value:paths}}
 const alert=document.createElement('button')
 alert.id='sky-alert';alert.hidden=true
 document.body.append(alert)
 const forward=new Vector3()
 let timer,last=-Infinity
 function zap({sats,payment}){
  if(!payment||seen.has(payment)||!Number.isFinite(sats)||sats<=0)return false
  seen.add(payment)
  const seed=parseInt(payment.slice(0,6),16)/16777216||.35
  // Linear growth over typical CC payments, soft shoulder for large donations.
  const size=.0032+.000005*Math.min(2100,sats)+.013*(1-Math.exp(-Math.max(sats-2100,0)/6000))
  pending.push({size,seed})
  alert.textContent='✦  '+sats.toLocaleString('es-AR')+' sats · Ver el cielo'
  alert.hidden=false
  clearTimeout(timer);timer=setTimeout(()=>alert.hidden=true,10500)
  wake()
  return true
 }
 function launch(now){
  const {size,seed}=pending.shift()
  camera.getWorldDirection(forward)
  const az=Math.atan2(forward.x,forward.y)
  const elevation=Math.min(1.18,Math.max(.37,Math.asin(forward.z)+.08))+.12*(seed-.5)
  const center=new Vector3(Math.sin(az)*Math.cos(elevation),Math.cos(az)*Math.cos(elevation),Math.sin(elevation))
  const right=new Vector3(Math.cos(az),-Math.sin(az),0)
  const up=right.clone().cross(center)
  const direction=right.multiplyScalar(seed<.5?1:-1).addScaledVector(up,-.28-.32*seed).normalize()
  const span=Math.min(.98,Math.max(.24,camera.aspect*.54))
  flights.push({start:now,size,seed,center,direction,span,duration:2600+size*65000})
  last=now
 }
 function update(time){
  const active=flights.length
  const p=camera.position
  const outside=p.y>17.35||p.y<.32||p.y>13&&p.x<6.35
  if(!night.value){
   pending.unshift(...flights)
   flights.length=0
  }
  // A visitor looking down at the fire should still see the zap on looking up.
  // Don't keep rendering while a queued meteor waits for a view of the sky.
  const ready=pending.length&&night.value&&outside&&camera.getWorldDirection(forward).z>.14
  if(ready&&flights.length<count&&time-last>360){
   launch(time)
   if(!pending.length)alert.hidden=true
  }
  for(let i=flights.length-1;i>=0;i--){
   const f=flights[i],t=(time-f.start)/f.duration
   if(t>=1){flights.splice(i,1);continue}
   const head=f.center.clone().addScaledVector(f.direction,(t*2-1)*f.span).normalize()
   const tangent=f.direction.clone().addScaledVector(head,-f.direction.dot(head)).normalize()
   const j=flights.length-1-i
   heads[j].set(head.x,head.y,head.z,f.size)
   paths[j].set(tangent.x,tangent.y,tangent.z,t)
  }
  uniforms.meteorCount.value=flights.length
  return Boolean(active||flights.length||ready)
 }
 return {uniforms,zap,update,alert,get waiting(){return pending.length}}
}
