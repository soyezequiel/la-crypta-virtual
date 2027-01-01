import * as T from 'three'
import {WorldMaterial} from './world-material.js'
import {breakable} from './jar-physics.js'
import {portable} from './loose-props.js'
import {fixture,crystal} from './pieces.js'
import {bottle} from './vessels.js'

const shards=Array.from({length:5},(_,i)=>new T.CylinderGeometry(.025,.024,.039,4,1,true,i*1.256,1.21)
  .rotateX(Math.PI/2).translate(-.02*Math.sin(i*1.256+.6),.02*Math.cos(i*1.256+.6),0))
const clear=new WorldMaterial({color:0xb3d6df,transparent:true,opacity:.66,side:T.DoubleSide})

export function fragileGlass(scene,b){
 const parts=shards.map((geo,i)=>{
   const group=new T.Mesh(geo,clear)
   scene.add(group)
   const a=i*1.256+.6,offset=new T.Vector3(.021*Math.sin(a),-.021*Math.cos(a),(i-2)*.012)
   return {group,offset,h:.04,r:.018,mass:b.mass/shards.length,surface:'glass',shape:[[0,.014]]}
 })
 return breakable(b.group,parts,{name:b.name,h:b.h,r:b.r,stepLimit:.006,stable:true,handheld:true},b)
}

// The piled glasses are identical. Reuse the lathe, material and shader, but
// upload the picking highlight for the particular instance about to draw.
export function tumblerFactory(scene,home,h=.15,r=.032,probe=12){
 const kit=fixture(scene,home,'Vaso',[0,0,0],0,probe,[.87,.87,.83],[.55,.48,.39])
 kit.lathe([0,0,-h/2],[[0,0],[r*.81,0],[r,h],[r-.003,h],[.72*r,.009],[0,.009]],0xd7e7eb,crystal,18)
 const template=new T.Group()
 kit.build(template)
 const shell={build(group){
   group.userData.sharedPickup=true
   const mesh=template.children[0].clone()
   mesh.onBeforeRender=()=>{
     mesh.material.uniforms.pickupFocus.value=group.userData.focus?.value??0
     if(group.userData.thermal)mesh.material.uniforms.thermal.value.copy(group.userData.thermal)
     mesh.material.uniformsNeedUpdate=true
   }
   mesh.onAfterRender=()=>{mesh.material.uniforms.pickupFocus.value=0}
   group.add(mesh)
 }}
 return (x,y,z,table)=>{
   const b=portable(scene,home,shell,'Vaso',[x,y,z+h/2],0,h,r,.15,'glass',{table})
   return fragileGlass(scene,b)
 }
}

export function soda(scene,home,x,y,z,i,small=false){
 const colors=[0x79412a,0xce7839,0x71b475,0x528259,0x684734,0x62202a,0x5789b6]
 const caps=[0xb81c2a,0xce5320,0x27844a,0x262332,0xc64029,0xac1b27,0x296fb4]
 const k=i%7
 // Keep additional props together, after the original dispenser and bottles.
 const context=Object.create(home)
 context.bottles=home.portables??=[]
 const b=bottle(scene,context,new T.Vector3(x,y,z),0,small?.229:.326,small?.033:.047,colors[k],caps[k])
 b.stable=true
 b.surface=small?'glass':'plastic'
 if(!small)b.floatRatio=.78
 b.mass=small?.42:1.18
 b.bounce=small?.13:.26
 if(small)fragileGlass(scene,b)
 return b
}

export function rack(scene,home,kit,model,x,y,z,w,d,h,color){
 model(kit,0,0,-h/2,w,d,h,color)
 const shape=[]
 for(const side of [-1,1])for(const offset of [-1,0,1]){
   const xx=offset*(w/2-.038),yy=side*(d/2-.038)
   for(const level of [-1,1])shape.push([level*(h/2-.038),.038,yy,xx])
   shape.push([0,.035,offset*(d/2-.035),side*(w/2-.035)])
 }
 shape.push([-.5*h+.072,.072])
 const b=portable(scene,home,kit,'Cajón',[x,y,z+h/2],0,h,w/2,1.37,'plastic',
   {shape,crate:true,stable:true,friction:.65,bounce:.072})
 const carried=new Map(),nests=new Set(),inverse=new T.Quaternion(),up=new T.Vector3(),delta=new T.Vector3()
 const candidates=home.racks??=[]
 candidates.push(b)
 function detach(item,dump=false){
   carried.delete(item)
   item.carrier=null
   item.moving=true;item.area=null
   if(!dump)return
   item.mode='free';item.quiet=0
   item.velocity.crossVectors(b.spin,delta.subVectors(item.group.position,b.group.position)).add(b.velocity)
   item.velocity.addScaledVector(up,.62)
   item.spin.copy(b.spin)
 }
 function available(item,x,y){
   for(const [o,t] of carried)if((t.x-x)**2+(t.y-y)**2<(o.r+item.r+.002)**2)return false
   return true
 }
 b.pack=(item,local,initial=false)=>{
   item.carrier?.removeItem(item)
   if(initial)nests.add(local)
   item.mode=initial?'home':'rest'
   item.carrier=b
   item.onPick=()=>item.carrier?.removeItem(item)
   item.velocity.setScalar(0);item.spin.setScalar(0)
   if(initial)item.onReset=()=>{
     if(b.mode==='home'){
       if(available(item,local.x,local.y)){b.pack(item,local,true);return}
       if(b.store(item))return
       // Drop above the highest rim when there isn't a single free slot.
       item.group.position.z=b.group.position.z+Math.max(h/2,...Array.from(carried,([o,p])=>p.z+o.h/2))+item.h/2+.008
     }
     item.onPick();item.mode='free';item.quiet=0
   }
   carried.set(item,local)
   position(item,local)
 }
 b.removeItem=detach
 b.onReset=()=>{
   for(const [item,local] of carried){
     if(item.mode==='home')position(item,local)
     else detach(item,true)
   }
 }
 function position(item,local){
   item.group.position.copy(local).applyQuaternion(b.group.quaternion).add(b.group.position)
   item.group.quaternion.copy(b.group.quaternion)
   item.area=null
   item.moving=!!item.liquid
 }
 let last=true
 b.onMotion=()=>{
   const moving=b.mode==='free'||b.mode==='held'||b.mode==='remote'
   if(!moving&&!last)return
   last=moving
   up.set(0,0,1).applyQuaternion(b.group.quaternion)
   for(const [item,p] of carried){
     if(!['home','rest'].includes(item.mode)){detach(item);continue}
     position(item,p)
     if(up.z<.48)detach(item,true)
   }
 }
 b.store=(item,ray)=>{
   if(!item.handheld||item.h>.37||item.r>.05||b.mode==='free')return
   inverse.copy(b.group.quaternion).invert()
   const local=delta.subVectors(item.group.position,b.group.position).applyQuaternion(inverse)
   if(ray&&ray.distanceToPoint(b.group.position)<d*.56)local.set(0,0,0)
   if(Math.abs(local.x)>w/2||Math.abs(local.y)>d/2||Math.abs(local.z)>h/2+.13)return
   const z=.019+(item.h-h)/2,margin=item.r+.012
   let best,distance=Infinity
   function slot(x,y){
     if(Math.abs(x)>w/2-margin||Math.abs(y)>d/2-margin)return
     const squared=(x-local.x)**2+(y-local.y)**2
     if(squared>=distance)return
     if(!available(item,x,y))return
     best=new T.Vector3(x,y,z)
     distance=squared
   }
   // Keep the original six-by-three arrangement after a glass is picked up.
   // An empty crate can also take a full tray's worth of tumblers.
   for(const p of nests)slot(p.x,p.y)
   if(!best){
     const pitch=item.r*2+.006
     const nx=Math.floor((w-2*margin)/pitch),ny=Math.floor((d-2*margin)/pitch)
     for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++)slot((i-nx/2)*pitch,(j-ny/2)*pitch)
   }
   if(!best)return
   b.pack(item,best)
   return true
 }
 return b
}
