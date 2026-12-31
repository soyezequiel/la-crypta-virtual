import * as T from 'three'
import {collider} from './bottle-collisions.js'

// Coordinates relative to the centre of mass, in metres. Two narrow rings
// support the flat ends. The wide middle spheres allow smooth rolling.
export function rim(z,r,bead){
 return Array.from({length:8},(_,i)=>{
   const a=i*Math.PI/4
   return [z,bead,(r-bead)*Math.sin(a),(r-bead)*Math.cos(a)]
 })
}

export function jarBody(group,parts){
 const h=.253,r=.075
 return breakable(group,parts,{name:'Frasco',h,r,bounce:.18,drag:1.4,spinDrag:1.9,stepLimit:.008,
   shape:[[-.0515,r],[0,r],[.039,.071],[.07,.056],
     ...rim(.014-h/2,r,.014),...rim(h/2-.012,.056,.012)]})
}

export function candleBody(group,parts){
 // A broad glass foot and a slightly wider wooden lid. The wax is solid,
 // so the centre of mass stays fixed when the candle turns on its side.
 return breakable(group,parts,{name:'Vela',h:.092,r:.041,candle:true,
   bounce:.11,drag:3.1,spinDrag:4.8,stepLimit:.005,throwSpeed:6.05,
   shape:[[-.006,.04],[.005,.04],...rim(-.037,.04,.009),...rim(.039,.041,.007)]})
}

export function breakable(group,parts,profile,body={}){
 const {h,r,candle}=profile
 const b=Object.assign(body,{...profile,group,mode:'home',parts,surface:'glass',
   velocity:new T.Vector3(),spin:new T.Vector3(),home:group.position.clone(),rotation:group.quaternion.clone(),
   mass:parts.reduce((sum,p)=>sum+p.mass,0)})
 for(const p of parts){
   p.fragment=true
   p.velocity=new T.Vector3()
   p.spin=new T.Vector3()
   p.stepLimit=.004
   p.bounce??=.21
   p.mode='stored'
   p.group.visible=false
   collider(p)
 }
 function shatter(speed){
   b.mode='broken'
   group.visible=false
   const impulse=Math.min(candle?1.25:1.9,speed*.25)
   // The fragments start in one place. Share one query of the room there.
   const impact={group:{position:group.position.clone()},h,r}
   for(const [i,p] of parts.entries()){
     p.impact=impact
     const offset=p.offset.clone().applyQuaternion(group.quaternion)
     p.group.position.copy(group.position).add(offset)
     p.group.quaternion.copy(group.quaternion)
     p.velocity.crossVectors(b.spin,offset).add(b.velocity).multiplyScalar(.52)
     p.velocity.addScaledVector(offset.normalize(),impulse*(.46+.14*(i%4)))
     p.velocity.z+=impulse*.38
     p.spin.set(11*Math.cos(i*5),13*Math.sin(i*3),i%2?6:-7).addScaledVector(b.spin,.35)
     p.area=null;p.quiet=0;p.delay=0;p.mode='free'
     p.group.visible=true
   }
   b.play('shatter',group.position,candle?.62:1)
 }
 b.onHit=(speed,surface,other)=>{
   // Equivalent impact speed against a wall, using the reduced mass of
   // the pair. A light bottle imparts less energy than a full thermos.
   const hit=other?speed*Math.sqrt(other.mass/(b.mass+other.mass)):speed
   const soft=['rug','fabric','grass','plastic'].includes(surface)
   const wood=surface==='wood'||surface==='timber'
   const threshold=candle?(soft?9:wood?6.1:other?4.1:5.1):(soft?8:wood?5.4:other?3.45:4.35)
   if(hit>=threshold){shatter(hit);return}
   if(b.delay<=0&&hit>.45){
     b.play(soft?'jarSoft':wood?'jarWood':surface==='metal'?'jarMetal':candle?'candleGlass':'jarGlass',
       group.position,Math.min(1,hit/3.6))
     b.delay=.1
   }
 }
 b.reassemble=()=>{
   for(const p of parts){
     p.group.visible=false;p.mode='stored'
     p.area=null;p.faces=null;p.impact=null
     p.contactFaces=null
     if(p.candidates)p.candidates.length=0
   }
   b.delay=0
   group.visible=true
 }
 return b
}
