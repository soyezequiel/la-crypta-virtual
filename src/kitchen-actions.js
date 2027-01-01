import * as T from 'three'
import {control} from './plumbing.js'
import {WorldMaterial} from './world-material.js'
import {pouring} from './pouring.js'

const zAxis=new T.Vector3(0,0,1)
export function hinge(home,key,label,start,pivot,handle,angle,axis=zAxis,r=.069){
 const origin=new T.Vector3(...pivot),offset=new T.Vector3(...handle).sub(origin)
 const pieces=home.clusters.slice(start).map(cluster=>({
   cluster,offset:cluster.m.position.clone().sub(origin),rotation:cluster.m.quaternion.clone()
 }))
 const part={key,pieces,point:new T.Vector3(...handle),r,open:false,phase:0,
   get label(){return (this.open?'Cerrar ':'Abrir ')+label},
   activate(){return this.control.set(!this.open)}}
 part.control=control(home,'kitchen-'+key,false,v=>typeof v==='boolean',open=>{
   part.open=open
   part.onChange?.(open)
 })
 const rotation=new T.Quaternion()
 part.move=dt=>{
   const end=+part.open
   if(end===part.phase)return false
   part.phase=T.MathUtils.clamp(part.phase+(part.open?1:-1)*dt*2.45,0,1)
   rotation.setFromAxisAngle(axis,angle*T.MathUtils.smoothstep(part.phase,0,1))
   part.point.copy(offset).applyQuaternion(rotation).add(origin)
   for(const {cluster,offset,rotation:base} of pieces){
     const {m,bounds,center}=cluster
     m.position.copy(offset).applyQuaternion(rotation).add(origin)
     m.quaternion.copy(rotation).multiply(base)
     m.updateMatrix();m.updateMatrixWorld(true)
     bounds.setFromObject(m,true)
     bounds.getCenter(center)
     bounds.min.toArray(cluster.lo);bounds.max.toArray(cluster.hi)
   }
   return true
 }
 ;(home.kitchenParts??=[]).push(part)
 return part
}

export function storage(scene,home,lid,door,stock){
 const freezer=new T.Box3(new T.Vector3(7.59,16.718,3.826),new T.Vector3(8.396,17.103,4.219))
 const oven=new T.Box3(new T.Vector3(6.807,15.21,4.74),new T.Vector3(7.112,15.478,4.953))
 const center=oven.getCenter(new T.Vector3()),middle=freezer.getCenter(new T.Vector3())
 const lamp=new T.Mesh(new T.SphereGeometry(.014,12,8),new WorldMaterial({color:0x91a0a5}))
 lamp.position.set(7.16,15.54,4.856)
 scene.add(lamp)
 let cycle=0,heating
 function occupied(box){
   return home.bottles.filter(b=>b.group.visible&&b.mode!=='broken'&&box.containsPoint(b.group.position))
 }
 const compatible=b=>b.mug||b.glass||b.dish
 function stop(done=false){
   cycle=0
   heating=undefined
   lamp.material.color.set(done?0x46ff70:0x91a0a5)
 }
 door.onChange=()=>stop()
 const start={key:'heat',point:new T.Vector3(7.169,15.54,4.779),r:.055,
   get label(){return cycle?'Detener microondas':'Calentar'},
   activate(){
     if(cycle){stop();return true}
     if(door.phase||door.open)return false
     heating=occupied(oven).find(compatible)
     if(!heating)return false
     cycle=5
     heating.temperature??=20
     lamp.material.color.set(0xff812a)
     return true
   },
   tick(dt,sound){
     if(!cycle)return false
     if(door.open||!heating.group.visible||!oven.containsPoint(heating.group.position)){stop();return true}
     heating.temperature=Math.min(90,heating.temperature+10*Math.min(dt,cycle))
     cycle=Math.max(0,cycle-dt)
     if(!cycle){
       home.steam?.(heating,12)
       sound.contact('switch',start.point,.87)
       stop(true)
     }
     return true
   }}
 home.kitchenParts.push(start)
 function cover(b,part,box){
   b.covered=()=>box.containsPoint(b.group.position)&&part.phase<.75
 }
 function freezerSlot(b,preferred){
   const inside=occupied(freezer).filter(o=>o!==b)
   const fits=p=>inside.every(o=>Math.hypot(p.x-o.group.position.x,p.y-o.group.position.y)>b.r+o.r+.006)
   if(preferred&&fits(preferred))return preferred
   for(const y of [16.817,16.986])for(let i=0;i<6;i++){
     const p=new T.Vector3(7.68+i*.125,y,freezer.min.z+b.h/2+.001)
     if(fits(p))return p
   }
 }
 for(const b of stock){
   cover(b,lid,freezer)
   b.onReset=()=>{
     const slot=freezerSlot(b,b.home)
     if(slot){b.group.position.copy(slot);return}
     // All twelve places were filled while the bottle was away.
     b.group.position.set(b.home.x,16.53,4.31+b.h/2)
     b.mode='free';b.quiet=0
   }
 }
 home.putAway=(b,ray,eye)=>{
   const near=(box,c,r)=>eye.distanceToSquared(c)<3.8&&(ray?ray.distanceToPoint(c)<r:
     box.clone().expandByVector(new T.Vector3(.09,.065,.22)).containsPoint(b.group.position))
   function place(p,part,box){
     b.group.position.copy(p);b.group.quaternion.copy(b.rotation)
     b.velocity.setScalar(0);b.spin.setScalar(0)
     b.mode='rest';b.area=null;b.moving=true
     cover(b,part,box)
     return true
   }
   if(door.open&&door.phase>.86&&compatible(b)&&b.h<.212&&b.r<.125&&near(oven,center,.147)&&
      !occupied(oven).some(o=>o!==b)){
     return place(new T.Vector3(center.x,center.y,oven.min.z+b.h/2+.001),door,oven)
   }
   if(!lid.open||lid.phase<.86||!b.neck||b.r>.055||b.h>.369||!near(freezer,middle,.325))return false
   const slot=freezerSlot(b)
   return slot?place(slot,lid,freezer):false
 }
}

// A controller holding a drink must not also operate an appliance. Allow the
// other hand to reach a handle without surrendering the item or its grip.
export function useKitchenHand(house,holding,pointer,touch){
 if(!holding.body?.handheld||holding.secondary||holding.hand===pointer||
    holding.source&&holding.source===pointer.source)return false
 const hit=house.target(pointer,touch)
 return !!hit?.kitchen&&house.use(hit)
}

export function kitchenActions(scene,home,walker,sound){
 const pour=pouring(scene,home)
 return {
   target(near){
     const part=home.kitchenParts?.find(p=>near(p.point,p.r))
     if(part)return {kitchen:part,label:part.label}
   },
   use(part){
     if(!part.activate())return false
     sound.contact('switch',part.point,.59)
     walker.onInput?.()
     return true
   },
   update(dt){
     let changing=pour(dt)
     for(const part of home.kitchenParts??[]){
       if(part.move?.(dt)){walker.doors.revision++;changing=true}
       if(part.tick?.(dt,sound))changing=true
     }
     return changing
   }
 }
}
