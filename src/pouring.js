import * as T from 'three'
import {WorldMaterial} from './world-material.js'
import {firstHit} from './interaction-geometry.js'

// Reusable vertical jets. Sample the supporting surface only when the lip
// moves appreciably, and avoid running a second particle system in XR.
const down=new T.Vector3(0,0,-1)
const cylinder=new T.CylinderGeometry(1,.64,1,9).rotateX(Math.PI/2)
const spot=new T.CircleGeometry(1,18)
const cloud=new T.SphereGeometry(1,8,5)
const mist=new WorldMaterial({color:0xeaf9ff,transparent:true,opacity:.23,depthWrite:false})
const water=new WorldMaterial({color:0xbce6ee,transparent:true,opacity:.76,depthWrite:false})
const coffee=new WorldMaterial({color:0x692e13})
const infusion=new WorldMaterial({color:0x878744,transparent:true,opacity:.81,depthWrite:false})

export function pouring(scene,home){
 const streams=new Map(),hot=new Map(),ray=new T.Raycaster(undefined,down,.001,3)
 const up=new T.Vector3(),mouth=new T.Vector3(),rim=new T.Vector3(),inverse=new T.Quaternion()
 function add(geometry,material){
   const m=new T.Mesh(geometry,material)
   scene.add(m)
   m.visible=false
   return m
 }
 const mate=home.mate
 const level=mate&&add(spot,infusion)
 if(level){level.scale.setScalar(.031);mate.group.add(level);mate.water=level}
 function steam(b,seconds){
   let state=hot.get(b)
   if(!state)hot.set(b,state={puffs:Array.from({length:4},()=>add(cloud,mist)),time:0})
   state.duration=seconds
 }
 home.steam=steam
 function pour(b,volume){
   const isHot=!!b.spout,material=isHot?water:coffee
   const {position,quaternion:q}=b.group
   if(isHot)rim.copy(b.spout)
   else{
     rim.copy(down).applyQuaternion(inverse.copy(q).invert())
     rim.z=0
     rim.setLength(.04);rim.z=.044
   }
   rim.applyQuaternion(q).add(position)
   let state=streams.get(b)
   if(!state){
     state={jet:add(cylinder,material),splash:add(spot,material),at:new T.Vector3(Infinity,0,0)}
     streams.set(b,state)
   }
   const {at,jet,splash}=state
   if(rim.distanceToSquared(at)>.012**2){
     at.copy(rim)
     ray.ray.origin.copy(rim)
     state.floor=firstHit(ray,home.pourSurfaces??home.clusters)?.point.z??rim.z-2
   }
   let end=state.floor
   if(isHot&&mate){
     mouth.set(0,0,.042).applyQuaternion(mate.group.quaternion).add(mate.group.position)
     const upright=up.set(0,0,1).applyQuaternion(mate.group.quaternion).z>.72
     if(upright&&mouth.z> end&&rim.z>mouth.z&&Math.hypot(mouth.x-rim.x,mouth.y-rim.y)<.033){
       end=mouth.z
       mate.fill=Math.min(1,mate.fill+volume/.000115)
       level.visible=true;level.position.z=.029+.012*mate.fill
       steam(mate,4.5)
     }
   }
   const h=Math.max(.001,rim.z-end)
   jet.visible=true;jet.position.copy(rim);jet.position.z-=h/2
   jet.scale.set(.004,.004,h)
   splash.visible=true;splash.position.set(rim.x,rim.y,end+.002)
   splash.scale.setScalar(.021+Math.min(.016,volume*1750))
   state.life=.105
 }
 const sources=[]
 for(const b of home.bottles){
   if(b.spout)sources.push(b)
   if(b.mug)b.spill=volume=>pour(b,volume)
 }
 return dt=>{
   let active=false
   for(const b of sources){
     if(b.mode!=='held'||!b.liquid.volume)continue
     const tilt=up.set(0,0,1).applyQuaternion(b.group.quaternion).z
     if(tilt>.42)continue
     const volume=Math.min(b.liquid.volume,dt*.00013*Math.min(1,(.42-tilt)*2))
     if(volume<=0)continue
     b.draw=volume
     pour(b,volume)
   }
   for(const state of streams.values()){
     if(!state.jet.visible)continue
     active=true
     state.life-=dt
     if(state.life<=0)state.jet.visible=state.splash.visible=false
   }
   for(const [b,state] of hot){
     active=true
     state.time+=dt;state.duration-=dt
     const done=state.duration<=0||b.mode==='broken'
     mouth.set(0,0,b.h/2).applyQuaternion(b.group.quaternion).add(b.group.position)
     for(const [i,puff] of state.puffs.entries()){
       const f=(state.time*1.2+i*.25)%1
       puff.visible=!done
       puff.position.copy(mouth)
       puff.position.x+=Math.sin(6*f+i)*.011
       puff.position.z+=.018+.135*f
       const r=.018*Math.sin(Math.PI*f)
       puff.scale.set(r,r*.74,r*1.78)
     }
     if(done){state.puffs.forEach(p=>scene.remove(p));hot.delete(b)}
   }
   return active
 }
}
