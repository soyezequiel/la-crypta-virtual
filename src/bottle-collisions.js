import * as T from 'three'
import {floorAt} from './acoustics.js'
import {blocks,blockSize} from './interaction-geometry.js'

// Material IDs in pieces.glsl and kitchen.glsl, including the counter decal.
const surfaces={1:'metal',4:'fabric',8:'glass',9:'wood',12:'tile',13:'tile',14:'stone',15:'metal',20:'stone'}

// Read the same triangles the walker sees, including quantized architecture,
// moving doors, worktops and shelves. Cache only a small area along a throw.
export function surroundings(objects,doors){
 const inv=new T.Matrix4(),box=new T.Box3(),tri=new T.Triangle()
 function nearby(item){
   const p=item.group.position
   if(item.area?.containsPoint(p)&&item.revision===doors.revision)return item.faces
   item.revision=doors.revision
   // A held object moves slowly among densely modelled shelves. Keep its
   // cache short so each contact step visits fewer unrelated surfaces.
   const margin=item.fragment?.07:item.chair?.18:item.mode==='held'?.10:.22
   item.area=new T.Box3(p.clone(),p.clone()).expandByScalar(margin)
   const region=item.area.clone().expandByScalar(item.chair?item.contactRadius:item.h*.5+item.r)
   if(item.impact){
     const shared=nearby(item.impact)
     if(item.impact.region.containsBox(region)){
       return item.faces=shared.filter(face=>region.intersectsBox(face.bounds))
     }
     item.impact=null
   }
   item.region=region
   const faces=item.faces=[]
   for(const {m,bounds,leaf} of objects){
     if(m.userData.concealed||m.userData.stored||(!leaf&&!bounds.intersectsBox(region)))continue
     const g=m.geometry,attr=g.attributes.position,ix=g.index
     m.updateWorldMatrix(true,false)
     box.copy(region).applyMatrix4(inv.copy(m.matrixWorld).invert())
     const {start,end,bounds:data}=blocks(g),{min,max}=box
     for(let j=start,k=0;j<end;j+=blockSize,k+=6){
       if(data[k]>max.x||data[k+3]<min.x||data[k+1]>max.y||data[k+4]<min.y||
         data[k+2]>max.z||data[k+5]<min.z)continue
       const stop=Math.min(end,j+blockSize)
       for(let i=j;i<stop;i+=3){
         tri.a.fromBufferAttribute(attr,ix?ix.getX(i):i)
         tri.b.fromBufferAttribute(attr,ix?ix.getX(i+1):i+1)
         tri.c.fromBufferAttribute(attr,ix?ix.getX(i+2):i+2)
         const {a,b,c}=tri
         if(Math.max(a.x,b.x,c.x)<min.x||Math.min(a.x,b.x,c.x)>max.x||
            Math.max(a.y,b.y,c.y)<min.y||Math.min(a.y,b.y,c.y)>max.y||
            Math.max(a.z,b.z,c.z)<min.z||Math.min(a.z,b.z,c.z)>max.z||
            !box.intersectsTriangle(tri))continue
         const face=tri.clone()
         face.surface=surfaces[g.attributes.paint?.getW(ix?ix.getX(i):i)]
         face.a.applyMatrix4(m.matrixWorld);face.b.applyMatrix4(m.matrixWorld);face.c.applyMatrix4(m.matrixWorld)
         face.bounds=new T.Box3().setFromPoints([face.a,face.b,face.c])
         faces.push(face)
       }
     }
   }
   if(item.chair)indexChairFaces(faces,region)
   return faces
 }
 return nearby
}

// Chairs span entire cabinets. Bin the triangles once per neighbourhood
// instead of testing a whole cabinet for each foot, rung and seat contact.
const cell=x=>Math.floor(x*5)
const key=(x,y,z)=>(x*512+y)*128+z
const empty=[]
function indexChairFaces(faces,region){
 const bins=faces.bins=new Map(),box=new T.Box3()
 for(const face of faces){
   box.copy(face.bounds).intersect(region).expandByScalar(.12)
   for(let x=cell(box.min.x);x<=cell(box.max.x);x++)
    for(let y=cell(box.min.y);y<=cell(box.max.y);y++)
     for(let z=cell(box.min.z);z<=cell(box.max.z);z++){
       const k=key(x,y,z)
       if(!bins.has(k))bins.set(k,[])
       bins.get(k).push(face)
     }
 }
}

const contactPoint=new T.Vector3()
const axis=new T.Vector3(),point=new T.Vector3(),closest=new T.Vector3(),normal=new T.Vector3()
const extent=new T.Box3()
const arm=new T.Vector3(),relative=new T.Vector3(),torque=new T.Vector3(),impulse=new T.Vector3()
const rotation=new T.Quaternion(),otherPoint=new T.Vector3()
const otherArm=new T.Vector3(),otherSpeed=new T.Vector3()

// A short row of spheres approximates the rounded body and the narrow cap.
// Integrate spin about the centre of mass with the transverse cylinder inertia.
export function collider(b){
 const {h,r}=b
 b.inverseInertia=12/(h*h+(b.chair?5:3)*r*r)
 b.delay=0
 if(b.shape){
   b.contactRadius=Math.max(...b.shape.map(([z,r,y=0,x=0])=>Math.hypot(x,y,z)+r))
   return
 }
 const neck=b.neck
 const lower=r-h/2,upper=h*(neck?.74:1)-r-h/2
 const count=Math.max(1,Math.ceil((upper-lower)/r))
 b.shape=Array.from({length:count+1},(_,i)=>[lower+(upper-lower)*i/count,r])
 if(neck)b.shape.push([h*.33,r*.6],[h*.5-r*.44,r*.44])
 if(b.handle)b.shape.push(...b.handle)
 b.mass??=.08+b.liquid.volume*1000
}

function contact(b,offset,n,depth,other){
 const held=b.mode==='held'&&!(b.chair&&b.dynamicGrip)
 const share=other?other.mass/(b.mass+other.mass):1
 b.group.position.addScaledVector(n,depth*share)
 relative.crossVectors(b.spin,offset).add(b.velocity)
 if(other){
   otherArm.copy(offset).add(b.group.position).sub(other.group.position)
   relative.sub(other.velocity).sub(otherSpeed.crossVectors(other.spin,otherArm))
 }
 const speed=-relative.dot(n)
 if(speed<=0)return 0
 let effective=held?1:1+share*torque.crossVectors(offset,n).lengthSq()*b.inverseInertia
 if(other)effective+=(1-share)*torque.crossVectors(otherArm,n).lengthSq()*other.inverseInertia
 const push=speed*(!held&&speed>.48?1+(b.bounce??.26):1)/effective
 // Coulomb friction opposes tangential motion at the contact, including roll.
 impulse.copy(relative).addScaledVector(n,speed).multiplyScalar(-.26).clampLength(0,(b.friction??.39)*push)
 impulse.addScaledVector(n,push)
 b.velocity.addScaledVector(impulse,share)
 if(!held)b.spin.addScaledVector(torque.crossVectors(offset,impulse),b.inverseInertia*share).clampLength(0,27)
 if(other){
   other.group.position.addScaledVector(n,depth*(share-1))
   other.velocity.addScaledVector(impulse,share-1)
   other.spin.addScaledVector(torque.crossVectors(otherArm,impulse),
     (share-1)*other.inverseInertia).clampLength(0,27)
   other.mode='free';other.quiet=0
 }
 return speed
}

export function advance(b,dt,nearby,items,impact,drive,onContact){
 const {velocity:v,spin,group,shape}=b,p=group.position
 // Limit translation to half the cap radius, even during a long frame.
 const limit=b.stepLimit??(b.handle?.007:.22*b.r)
 const speedLimit=drive?drive.limit:v.length()+1+spin.length()*b.h*.5
 const steps=Math.ceil(dt*Math.max(120,speedLimit/limit))
 if(!steps)return
 const step=dt/steps
 const radius=b.contactRadius??=Math.max(...shape.map(([z,r,y=0,x=0])=>Math.hypot(x,y,z)+r))
 const candidates=b.candidates??=[]
 const center=b.contactCenter??=new T.Vector3()
 const margin=.025
 let strongest=0
 for(let j=0;j<steps;j++){
   if(drive)drive.step(b,step)
   else v.z-=9.81*step
   const floating=!drive&&b.buoyancy?.(b,step)
   p.addScaledVector(v,step)
   const angular=spin.length()
   if(angular>0)group.quaternion.premultiply(rotation.setFromAxisAngle(axis.copy(spin).normalize(),angular*step)).normalize()
   // Reject distant triangles once for the whole body, before testing the
   // individual spheres around the jar rims and the edges of each shard.
   const nearbyFaces=nearby(b)
   let grounded=false
   for(const [z,r,y=0,x=0] of shape){
     // A contact can move the centre even within a single substep.
     if(!nearbyFaces.bins&&(b.contactFaces!==nearbyFaces||center.distanceToSquared(p)>margin*margin)){
       center.copy(p)
       b.contactFaces=nearbyFaces
       extent.min.copy(p).addScalar(-radius-margin)
       extent.max.copy(p).addScalar(radius+margin)
       candidates.length=0
       for(const face of nearbyFaces)if(extent.intersectsBox(face.bounds))candidates.push(face)
     }
     point.set(x,y,z).applyQuaternion(group.quaternion).add(p)
     let depth=0,surface
     const faces=nearbyFaces.bins?nearbyFaces.bins.get(key(cell(point.x),cell(point.y),cell(point.z)))??empty:candidates
     for(const face of faces){
       const {min,max}=face.bounds
       if(point.x+r<min.x||point.x-r>max.x||point.y+r<min.y||point.y-r>max.y||point.z+r<min.z||point.z-r>max.z)continue
       face.closestPointToPoint(point,closest)
       const dist=point.distanceTo(closest)
       if(dist>1e-7&&r-dist>depth){
         depth=r-dist
         surface=face.surface
         normal.subVectors(point,closest).divideScalar(dist)
       }
     }
     if(b.grateDepth){
       const support=b.grateDepth(point,r)
       if(support>0&&support>=depth-1e-6){
         depth=support
         normal.set(0,0,1)
         surface='metal'
       }
     }
     if(depth>0){
       arm.subVectors(point,p).addScaledVector(normal,-r)
       const speed=contact(b,arm,normal,depth)
       if(speed>.45&&b.strike)b.strike(b,speed,contactPoint.copy(point).addScaledVector(normal,depth-r),normal)
       if(b.onHit&&speed>.45){
         surface??=normal.z>.65?floorAt(point.x,point.y,point.z-r):'stone'
         b.onHit(drive?Math.min(speed,3):speed,surface)
         if(b.mode==='broken')return
       }
       strongest=Math.max(strongest,speed)
       if(normal.z>.5)grounded=true
     }
   }
   for(const other of items){
     if(other===b||other.carrier||other===b.carrier||other.mode==='held'||other.mode==='remote'||other.mode==='broken'||other.mode==='stored'||other.stowed&&other.mode==='home'||b.fragment&&other.fragment)continue
     const reach=b.food||other.food||b.chair||other.chair||b.crate||other.crate||b.figurine||other.figurine?
       radius+(other.contactRadius??other.h*.5+other.r):(b.h+other.h)*.58
     if(p.distanceToSquared(other.group.position)>reach*reach)continue
     if(b.unstacking&&other.stack===b.stack&&other.mode==='home')continue
     collision:for(const [z,r,y=0,x=0] of shape){
       point.set(x,y,z).applyQuaternion(group.quaternion).add(p)
       for(const [oz,or,oy=0,ox=0] of other.shape){
         otherPoint.set(ox,oy,oz).applyQuaternion(other.group.quaternion).add(other.group.position)
         const d=point.distanceTo(otherPoint)
         if(d<r+or&&d>1e-6){
           normal.subVectors(point,otherPoint).divideScalar(d)
           arm.subVectors(point,p).addScaledVector(normal,-r)
           // Settling meat must not repeatedly wake a neighbouring cut
           // through submillimetre corrections. A real knock still moves it.
           const fixed=other.mode==='home'&&(other.mounted||other.stack)||
             b.food&&other.food&&!drive&&other.mode!=='free'&&v.lengthSq()<.016&&spin.lengthSq()<.45
           const speed=contact(b,arm,normal,r+or-d,fixed?null:other)
           if(speed>.45){
             b.onHit?.(drive?Math.min(speed,3):speed,other.surface,fixed?undefined:other)
             other.onHit?.(speed,b.surface,b)
           }
           if(other.mode==='free'||other.mode==='broken')onContact?.(other)
           if(b.mode==='broken')return
           strongest=Math.max(strongest,speed)
           break collision
         }
       }
     }
   }
   if(drive)continue
   if(grounded){
     spin.multiplyScalar(Math.exp(-step*(b.spinDrag??(b.stable?13:5.4))))
     v.multiplyScalar(Math.exp(-step*(b.drag??(b.stable?6.2:2.6))))
   }
   // Small fragments rock between adjacent support points. Measure their
   // rim speed so sub-millimetre contact corrections don't keep them awake.
   const slow=b.stable?v.lengthSq()+spin.lengthSq()*Math.max(b.h*.5,b.r)**2<.009:
     b.fragment?v.lengthSq()+spin.lengthSq()*(b.h*.5)**2<.019:
     v.lengthSq()<.006&&spin.lengthSq()<.26
   if(b.stable)b.support=grounded?.026:Math.max(0,(b.support||0)-step)
   b.quiet=(floating||grounded||b.stable&&b.support)&&slow?b.quiet+step:0
   if(b.quiet>.14){
     b.mode='rest'
     spin.setScalar(0);v.setScalar(0)
     break
   }
 }
 b.delay-=dt
 if(!b.onHit&&strongest>.86&&b.delay<=0){impact(b,strongest);b.delay=.12}
 return strongest
}
