import * as T from 'three'
import {fixture,steel,water} from './pieces'
import {liquidPlane} from './bottle-physics.js'

const pi=Math.PI
// Keep the lathed shell, cap, handle and decals in one moving frame. The
// origin of the rigid body is at mid-height, the profile starts at its foot.
function vessel(scene,home,name,base,angle,h,r,profile,color,line,finish){
 const group=new T.Group()
 group.name=name
 group.position.copy(base);group.position.z+=h/2
 group.rotation.z=angle
 const probe=base.z>6?8:base.z<3?12:5
 const shell=fixture(scene,home,name,[0,0,-h/2],0,probe,[.83,.82,.79],[.44,.36,.31])
 shell.lathe([0,0,0],profile,color,water,r>.1?64:36)
 finish(shell)
 shell.build(group)
 const liquid=liquidPlane(profile,line,r)
 for(const mesh of group.children){
   const m=mesh.material
   m.defines.BOTTLE=1
   m.uniforms.surface={value:liquid.plane}
   m.uniforms.agitation={value:liquid.motion}
   m.uniforms.dimensions={value:new T.Vector2(r,h)}
 }
 scene.add(group)
 const item={group,r,h,name,liquid,neck:profile.at(-2)[0]<.6*r,home:group.position.clone(),rotation:group.quaternion.clone(),
   velocity:new T.Vector3(),spin:new T.Vector3(),mode:'home'}
 home.bottles.push(item)
 return item
}

export function bottle(scene,home,base,angle,h,r,color,cap,label){
 const profile=[[0,0],[r*.89,0],[r,.009],[r,h*.65],[r*.92,h*.71],[.42*r,h*.79],[.36*r,h],[0,h]]
 const line=h*(label?.635:.48+.13*(home.bottles.length%3)/2)
 return vessel(scene,home,'Botella',base,angle,h+.008,r,profile,color,line,u=>{
   u.rod([0,0,.91*h],[0,0,h+.008],r*.46,cap,0,32)
   u.rod([0,0,.886*h],[0,0,.903*h],r*.45,cap,0,32)
   label?.(u)
 })
}

export function laundryBottles(scene,home){
 for(const [i,h] of [.214,.176,.25,.192,.24].entries()){
   const base=new T.Vector3(6.809,14.165+i*.137,1.381)
   const color=[0xe0b062,0x3a998c,0xfff7dd,0x6b9fb0,0xfff7dd][i]
   vessel(scene,home,'Botella',base,pi/2,h+.036,.05,
     [[0,0],[.046,0],[.05,.005],[.05,h*.81],[.02,h],[0,h]],color,.69*h,u=>{
       u.rod([0,0,h],[0,0,h+.036],.024,i%2?0xfff7dd:0xb7462c,0,24)
       u.rod([0,0,.054],[0,0,.104],.051,0xe5dbbf,0,36)
     })
 }
}

export function thermos(scene,home,base,angle,h){
 const dark=0x21232a,neck=h-.086
 const item=vessel(scene,home,'Termo',base,angle,h,.049,
   [[0,0],[.045,0],[.049,.008],[.049,neck],[.045,neck+.005],[0,neck+.005]],dark,neck*.7,u=>{
     // The steel collar has its own shoulder and never shares a cylinder
     // with the dark shell. The lid seats inside its rolled edge.
     u.lathe([0,0,neck],[[.048,0],[.050,.002],[.050,.047],[.049,.051],[.042,.053],[.038,.053],[.038,.045],[0,.045]],0xbac3cc,steel)
     u.lathe([0,0,neck+.045],[[0,0],[.037,0],[.037,.009],[.039,.011],[.039,.038],[.036,.041],[0,.041]],dark)
     u.tube([[0,-.044,neck-.035],[0,-.089,neck-.035],[0,-.09,.085],[0,-.043,.084]],.01,dark,24,10)
     u.rod([0,0,.006],[0,0,.017],.0496,0x43454c,steel,36)
   })
 // Collision points along the handle keep it above a floor or worktop.
 item.handle=Array.from({length:8},(_,i)=>[.084+(neck-.119)*i/7-h/2,.011,-.09])
 return item
}

export function jug(scene,home,base,mounted,label){
 // A continuous profile avoids overlapping the ribs and the reservoir.
 const profile=mounted?[[0,0],[.077,0],[.083,.017],[.13,.049]]:[[0,0],[.115,0]]
 for(const z of mounted?[.077,.216,.37]:[.045,.127,.315]){
   profile.push([.142,z-.021],[.15,z-.015],[.152,z-.008],[.152,z+.009],[.149,z+.014],[.142,z+.018])
 }
 if(mounted)profile.push([.14,.399],[.124,.413],[.098,.419],[0,.419])
 else profile.push([.126,.374],[.042,.404],[.041,.463],[0,.463])
 return vessel(scene,home,'Bidón',base,pi/2,mounted?.419:.484,.152,profile,0x80b9dc,mounted?.317:.299,u=>{
   if(!mounted)u.rod([0,0,.444],[0,0,.484],.043,0x1c3e73,0,32)
   if(label){
     const band=new T.CylinderGeometry(.144,.144,.075,48,1,true,-1.99,2.19).rotateX(pi/2)
     u.add(band,[0,0,.296],0xffffff,0,label)
   }
 })
}
