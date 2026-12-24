import * as T from 'three'
import {roomAt} from './acoustics.js'

// Damped lateral tilt and a radial mode. Values are rim displacement in metres.
// Use changes of velocity instead of key presses, including when bodycam is off.
export function cupMotion(walker){
  const wave=new T.Vector3(),speed=new T.Vector3(),last=new T.Vector3()
  let held=false,yaw=0,turn=0
  function update(dt,carried,fullness){
    if(!fullness){
      held=false;speed.setScalar(0);wave.setScalar(0)
      return false
    }
    if(carried&&dt>0){
      const {velocity:v,stride,gait,vz}=walker
      const c=Math.cos(walker.yaw),s=Math.sin(walker.yaw)
      const rate=held?T.MathUtils.clamp((walker.yaw-yaw)/dt,-5,5):0
      if(held){
        const dx=v.x-last.x,dy=v.y-last.y
        speed.x-=.063*((dx*c-dy*s)+.31*(rate-turn))
        speed.y-=.063*(dx*s+dy*c)
        speed.z+=.039*(vz-last.z)
      }
      // Alternating foot contacts transmit a small impulse even at constant speed.
      speed.x+=dt*.45*gait*Math.sin(stride)
      speed.y+=dt*.57*gait*Math.sin(2*stride)
      last.set(v.x,v.y,vz);yaw=walker.yaw;turn=rate
    }
    held=carried
    for(let left=dt;left>0;left-=1/120){
      const h=Math.min(left,1/120)
      speed.addScaledVector(wave,-245*h)
      speed.z-=h*235*wave.z
      speed.multiplyScalar(Math.exp(-6.7*h))
      wave.addScaledVector(speed,h)
      wave.clampLength(0,Math.min(.0085,.002+.06*fullness))
    }
    if(wave.lengthSq()<1e-10&&speed.lengthSq()<2e-8){
      wave.setScalar(0);speed.setScalar(0)
      return false
    }
    return true
  }
  return {wave,update}
}

// Short drafts at the openings and a weaker current across the two main halls.
// Use the actual leaf travel, so blocking a door also limits the airflow.
export function airCurrent(doors){
  const exits=new Map(doors.list.map(d=>[d.parts[0].id,d]))
  const open=id=>{
    const t=exits.get(id).t
    return t*t*(3-2*t)
  }
  const vents=[
    ['main',8.06,.3,4.8,0,1],['gardenL',.91,12.89,4.8,.28,-1],
    ['wash',7.5,17.3,1.2,0,-1],['terraceL',8.38,14.94,7.4,0,-1],
    ['miniL',1.82,3.5,7.4,0,1],['left',1.62,3.34,1.2,0,1]
  ]
  const crossDraft=()=>open('main')*open('gardenL')*open('dining')
  function drift(p,time,wind,out){
    const room=roomAt(p.x,p.y,p.z-.4)
    const outside=room==='garden'||room==='street'||room==='drive'
    let x=outside?.082:.004,y=outside?.034:0
    for(const [id,u,v,z,a,b] of vents){
      if(Math.abs(p.z-z)>1.48)continue
      const r2=(p.x-u)**2+(p.y-v)**2
      if(r2>20)continue
      const strength=.087*open(id)*(1-r2/20)**2
      x+=a*strength;y+=b*strength
    }
    if(room==='dining'||room==='hall'||room==='salon'){
      const cross=crossDraft()
      x-=.042*cross;y+=.048*cross
    }
    const gust=wind*(.88+.12*Math.sin(time*1.9+p.y*.6))
    return out.set(gust*x,gust*y+.009*Math.sin(time*.71+p.x))
  }
  drift.cross=crossDraft
  return drift
}
