import {WorldMaterial} from '../world-material.js'
import * as T from 'three'

// Follow the walkable floor under the arc in short steps. A valid endpoint
// behind a closed door must never be reachable through the door.
export function landing(walker,ray,points){
  const origin=walker.camera.position
  let level=walker.level
  const dx=ray.origin.x-origin.x,dy=ray.origin.y-origin.y
  const steps=Math.ceil(Math.hypot(dx,dy)/.03)
  points.length=0
  points.push(ray.origin)
  for(let i=1;i<=steps;i++){
    level=walker.height(origin.x+dx*i/steps,origin.y+dy*i/steps,level)
    if(level===null)return
  }
  for(let i=1;i<=240;i++){
    const t=i*.005,p=ray.at(5.5*t,new T.Vector3())
    p.z+=t*(1.35-5*t)
    level=walker.height(p.x,p.y,level)
    if(level===null){points.push(p);return}
    if(p.z<=level/25-.4){
      p.z=level/25-.385
      points.push(p)
      return {point:p,level}
    }
    if(i%6===0)points.push(p)
  }
}

export function locomotion({walker},scene){
  const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial())
  line.layers.set(3)
  const ring=new T.Mesh(new T.RingGeometry(.115,.15,36),new WorldMaterial({color:0x55ffbc}))
  line.geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(42*3),3))
  line.frustumCulled=false
  const points=[]
  let last=performance.now(),jumped=false
  scene.add(line,ring)
  function cancel(){line.visible=ring.visible=false}
  cancel()
  return {
    update(hand,y,enabled){
      const now=performance.now(),dt=Math.min(.05,(now-last)/1000)
      last=now
      jumped=false
      if(!enabled||!hand.visible||walker.lift||walker.vz||y>.45)cancel()
      else if(y<-.68||line.visible){
        const dest=landing(walker,hand.ray,points)
        line.visible=true
        line.material.color.setHex(dest?0x55ffbc:0xff543a)
        const attr=line.geometry.attributes.position
        points.forEach(({x,y,z},i)=>attr.setXYZ(i,x,y,z))
        attr.needsUpdate=true
        line.geometry.setDrawRange(0,points.length)
        ring.visible=!!dest
        if(dest)ring.position.copy(dest.point)
        if(y>-.28){
          if(dest){
            walker.stop()
            walker.level=dest.level
            walker.groundTarget=walker.groundEye=dest.level/25+1.16
            walker.camera.position.set(dest.point.x,dest.point.y,walker.groundEye)
            hand.pulse(.5,45)
            jumped=true
          }
          cancel()
        }
      }
      return dt
    },
    cancel,get aiming(){return line.visible},get jumped(){return jumped},
    dispose(){for(const m of [line,ring]){m.removeFromParent();m.material.dispose();m.geometry.dispose()}}
  }
}
