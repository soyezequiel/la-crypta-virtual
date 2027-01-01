import {breakable} from './jar-physics.js'
import * as T from 'three'
import {fixture,steel,water} from './pieces'
import {liquidPlane} from './bottle-physics.js'
import {paperWrap} from './vessel-labels'

const pi=Math.PI,enamel=24,grip=25,wineGlass=26
// Keep the lathed shell, cap, handle and decals in one moving frame. The
// origin of the rigid body is at mid-height, the profile starts at its foot.
function vessel(scene,home,name,base,angle,h,r,profile,color,line,finish,material=water,interior=profile){
 const group=new T.Group()
 group.name=name
 group.position.copy(base);group.position.z+=h/2
 group.rotation.z=angle
 const probe=base.z>6?8:base.z<3?12:5
 const shell=fixture(scene,home,name,[0,0,-h/2],0,probe,[.83,.82,.79],[.44,.36,.31])
 shell.lathe([0,0,0],profile,color,material,r>.1?64:36)
 const print=finish(shell)
 shell.build(group)
 // Decorative beads and rounded shoulders must not change the simulated
 // volume, mass or neck contacts used in shared throws.
 const liquid=liquidPlane(interior,line,r)
 for(const mesh of group.children){
   const m=mesh.material
   if(print)m.uniforms.art.value=print
   m.uniforms.surface={value:liquid.plane}
   m.uniforms.agitation={value:liquid.motion}
   m.uniforms.dimensions={value:new T.Vector2(r,h)}
 }
 scene.add(group)
 const item={group,r,h,name,liquid,neck:interior.at(-2)[0]<.6*r,home:group.position.clone(),rotation:group.quaternion.clone(),
   velocity:new T.Vector3(),spin:new T.Vector3(),mode:'home'}
 home.bottles.push(item)
 return item
}

function screwCap(u,z,h,r,color){
 u.lathe([0,0,z],[[.78*r,0],[.97*r,0],[.97*r,h*.115],[.84*r,h*.138],
   [.84*r,h*.175],[r,h*.19],[r,h-.002],[.92*r,h],[0,h]],color,grip,24)
}

export function bottle(scene,home,base,angle,h,r,color,cap,label){
 const wine=!!label?.wrap
 const interior=[[0,0],[r*.89,0],[r,.009],[r,h*.65],[r*.92,h*.71],[.42*r,h*.79],[.36*r,h],[0,h]]
 const profile=[[0,0],[r*.85,0],[r*.975,.003],[r,.009],[r,h*.633],[r*.978,h*.666],
   [r*.9,h*.698],[.51*r,h*.76],[.41*r,h*.782],[.37*r,h*.81],[.37*r,h],[0,h]]
 const line=h*(wine?.635:.48+.13*(home.bottles.length%3)/2)
 const body=vessel(scene,home,'Botella',base,angle,h+.008,r,profile,color,line,u=>{
   if(wine){
     u.lathe([0,0,h],[[.35*r,-.04],[.42*r,-.04],[.42*r,-.011],[.455*r,-.009],
       [.455*r,.006],[.417*r,.008],[0,.008]],cap,0,30)
     u.rod([0,0,h-.038],[0,0,h-.0365],r*.424,0xd6b478,steel,30)
     u.add(label.wrap,[0,0,.108],0xffffff,23)
     return label.map
   }
   screwCap(u,.883*h,.117*h+.008,r*.46,cap)
   if(label)return paperWrap(u,label,r,.34*h,.334*h)
 },wine?wineGlass:water,interior)
 body.handheld=true
 if(wine){
   const parts=[]
   for(let row=0;row<3;row++){
     const rad=row===2?r*.42:r
     const length=h/3
     for(let i=0;i<4;i++){
       const a=i*pi/2,offset=new T.Vector3(.67*rad*Math.sin(a),-.67*rad*Math.cos(a),(row-1)*length)
       const group=new T.Group(),u=fixture(scene,home,'Vidrio de botella',[0,0,0],0,5,[.83,.82,.79],[.44,.36,.31])
       const shard=new T.CylinderGeometry(rad,rad,length,7,1,true,a-pi/4,pi/2).rotateX(pi/2)
       u.add(shard,[-offset.x,-offset.y,0],color,steel)
       u.build(group)
       scene.add(group)
       const bead=Math.min(.009,rad*.55)
       parts.push({group,offset,h:length,r:rad,mass:.069,surface:'glass',
         shape:[[-length/2+bead,bead],[0,bead],[length/2-bead,bead]]})
     }
   }
   breakable(body.group,parts,{name:'Botella de vino',h:body.h,r,stepLimit:.006,wine:true},body)
 }
 return body
}

export function laundryBottles(scene,home){
 for(const [i,h] of [.214,.176,.25,.192,.24].entries()){
   const base=new T.Vector3(6.809,14.165+i*.137,1.381)
   const color=[0xe0b062,0x3a998c,0xfff7dd,0x6b9fb0,0xfff7dd][i]
   const key=['citrus','fresh','cotton','blue','violet'][i]
   const b=vessel(scene,home,'Botella',base,pi/2,h+.036,.05,
     [[0,0],[.043,0],[.048,.002],[.05,.008],[.05,.016],[.049,.019],[.05,.023],
       [.05,h*.742],[.049,h*.784],[.045,h*.825],[.026,h*.922],[.02,h*.957],[.02,h],[0,h]],color,.69*h,u=>{
       screwCap(u,h,.036,.024,i%2?0xfff7dd:0xb7462c)
       return paperWrap(u,key,.05,h*.38,.085)
     },water,[[0,0],[.046,0],[.05,.005],[.05,h*.81],[.02,h],[0,h]])
   b.surface='plastic'
   b.floatRatio=.72
 }
}

export function thermos(scene,home,base,angle,h){
 const dark=0x21232a,neck=h-.086
 const item=vessel(scene,home,'Termo',base,angle,h,.049,
   [[0,0],[.045,0],[.049,.008],[.049,neck],[.045,neck+.005],[0,neck+.005]],h>.36?0x2a4655:0x426457,neck*.7,u=>{
     // The steel collar has its own shoulder and never shares a cylinder
     // with the dark shell. The lid seats inside its rolled edge.
     u.lathe([0,0,neck],[[.048,0],[.050,.002],[.050,.047],[.049,.051],[.042,.053],[.038,.053],[.038,.045],[0,.045]],0xbac3cc,steel)
     u.lathe([0,0,neck+.045],[[0,0],[.037,0],[.037,.009],[.039,.011],[.039,.038],
       [.036,.041],[.029,.041],[.027,.039],[0,.039]],dark,grip,36)
     u.lathe([0,0,.001],[[.043,0],[.048,.002],[.0498,.005],[.0498,.019],[.048,.021]],0xa9abad,steel,36)
     u.rod([0,0,neck-.005],[0,0,neck-.002],.0495,0xd9bd89,steel,36)
     u.tube([[0,.015,h-.017],[0,.031,h+.001],[0,.048,h+.004]],.009,0xa9abad,steel)
     for(const z of [.084,neck-.035]){
       u.box([0,-.052,z],[.032,.022,.038],dark,.006)
       u.rod([-.0164,-.055,z],[.0164,-.055,z],.004,0xbcb5a5,steel)
     }
     u.tube([[0,-.055,neck-.035],[0,-.082,neck-.038],[0,-.09,neck-.056],
       [0,-.09,.105],[0,-.082,.087],[0,-.055,.084]],.01,dark,24,10)
   },enamel)
 // Collision points along the handle keep it above a floor or worktop.
 item.handle=Array.from({length:8},(_,i)=>[.084+(neck-.119)*i/7-h/2,.011,-.09])
 item.handheld=true
 item.spout=new T.Vector3(0,.048,h/2+.004)
 item.onReset=()=>item.liquid.refill()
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
 const tank=vessel(scene,home,'Bidón',base,pi/2,mounted?.419:.484,.152,profile,0x80b9dc,mounted?.317:.299,u=>{
   if(!mounted)screwCap(u,.444,.04,.043,0x1c3e73)
   if(label){
     const band=new T.CylinderGeometry(.144,.144,.075,48,1,true,-1.99,2.19).rotateX(pi/2)
     u.add(band,[0,0,.296],0xffffff,23)
     return label
   }
 })
 tank.floatRatio=.7
 return tank
}
