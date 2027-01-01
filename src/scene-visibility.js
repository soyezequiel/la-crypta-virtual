import {portalVisibility} from './portal-visibility.js'
import {visibilitySectors} from './visibility-sectors.js'
import * as T from 'three'
import {fixtureRuns,occlusion} from './visibility.js'
import {reducedDetail} from './xr/performance.js'
import {eyeFrusta} from './xr/visibility.js'

// Use Three's six clipping planes. Evaluating the support corner directly
// avoids constructing its coordinates in a scratch vector for every test
// on the thousands of bounds in the slow-frame visibility pass.
export class VisibilityFrustum extends T.Frustum{
 intersectsBox({min,max}){
   for(let i=0;i<6;i++){
     const plane=this.planes[i],{x,y,z}=plane.normal
     if(x*(x>0?max.x:min.x)+y*(y>0?max.y:min.y)+z*(z>0?max.z:min.z)+plane.constant<0)return false
   }
   return true
 }
}

// Own the primary camera's visibility state. Mirrors and shadow maps have
// independent frusta and must always start with the original index ranges.
export function sceneVisibility(camera,clusters,walls,doors){
 const visibility=occlusion(walls),fixed=[]
 const head=new VisibilityFrustum(),stereoViews=eyeFrusta(VisibilityFrustum),viewProjection=new T.Matrix4()
 let frustum=head
 const leaves=clusters.filter(c=>c.leaf)
 let doorRevision
 function addStatic(m,bounds,item){
   Object.assign(item,{m,bounds,lo:bounds.min.toArray(),hi:bounds.max.toArray(),ranges:fixtureRuns(m),fast:m.geometry.userData.fast})
   fixed.push(item)
 }
 for(const c of clusters){
   if(c.leaf){
     if(!c.m.geometry.boundingBox)c.m.geometry.computeBoundingBox()
     c.doorBox=new T.Box3()
   }
   if(!c.leaf&&!c.ranges&&!c.m.geometry.attributes.materialId)c.ranges=fixtureRuns(c.m)
   c.min=c.bounds.min.toArray()
   c.max=c.bounds.max.toArray()
   if(c.hi[1]>28&&c.lo[1]<32)c.min[2]=Math.min(c.min[2],1.347)
 }
 const {independent,sectors}=visibilitySectors(clusters,walls)
 const portals=portalVisibility(walls,sectors)
 const candidates=[]
 function update(eyes){
   // Use tight world-space boxes for fixed geometry. Doors move out of their rest boxes.
   camera.updateMatrixWorld()
   viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   frustum=eyes?.length===2?stereoViews.set(eyes):head.setFromProjectionMatrix(viewProjection)
   if(doorRevision!==doors.revision){
     doorRevision=doors.revision
     for(const c of leaves){
       c.doorBox.copy(c.m.geometry.boundingBox).applyMatrix4(c.m.matrix).expandByScalar(.002)
       c.doorBox.min.toArray(c.min)
       c.doorBox.max.toArray(c.max)
       c.occlusionRevision=-1
     }
   }
 }
 function collect(items){
   for(const c of items){
     // Windows and stairwells can expose other floors and distant buildings.
     // Clip the whole box against the camera planes, including the far plane.
     const {m,bounds,doorBox}=c
     m.visible=!m.userData.stored&&frustum.intersectsBox(doorBox||bounds)
     if(m.visible)candidates.push(c)
   }
 }
 function select(quality,travel,level,stereo=false,xr=null){
   const {x,y}=camera.position
   const inside=y>.35&&y<12.95&&x>.28&&x<10.09
   // From the enclosed rooms the street is visible only through the
   // front of the house. Extend the two jambs into a wide wedge, with
   // clearance for the separation of the eyes and the recessed balcony.
   const throughFront=stereo&&inside&&y>3.6&&camera.position.z<8.95
   candidates.length=0
   // Project independent walls before testing the sectors behind them.
   collect(independent)
   // Open views have little wall coverage. Keep the vegetation test but
   // avoid splitting the remaining surfaces into extra draw calls there.
   const cell=portals.region(camera,stereo)
   const blockers=visibility.prepare(camera,inside||stereo?level:Math.min(1,level),cell,stereo,xr?.focal)
   for(let i=0;i<sectors.length;i++){
     const sector=sectors[i]
     if(blockers?.[i]?.visible||!frustum.intersectsBox(sector.box)||visibility.blocked(sector)){
       for(const {m} of sector.items)m.visible=false
     }else collect(sector.items)
   }
   for(const cluster of candidates){
     const {m,min,max,ranges}=cluster
     if(visibility.occluded(cluster,min,max,cluster.leaf||m.userData.furniture,frustum))m.visible=false
     else if(ranges||(travel||xr)&&cluster.fast)visibility.trim(cluster,frustum,
       xr?reducedDetail(cluster,camera.position,xr.focal,xr.pressure):travel)
   }
   for(const item of fixed){
     const {m,lo,hi,bounds,ranges}=item
     if(throughFront&&m.userData.street){
       const reach=Math.max(0,.3-lo[1])/(y-.3)
       if(lo[0]>10.75+(10.75-x)*reach||hi[0]<-.45-(x+.45)*reach){
         m.visible=false
         continue
       }
     }
     m.visible=!m.userData.stored&&frustum.intersectsBox(bounds)&&!visibility.occluded(item,lo,hi,m.userData.furniture,frustum)
     if(m.visible&&quality!=='high'&&m.userData.streetRange){
       const reach=stereo?Math.max(22,m.userData.streetRange):m.userData.streetRange*(quality==='performance'?.68:1)
       if(bounds.distanceToPoint(camera.position)>reach)m.visible=false
     }
     if(m.visible&&(ranges||xr&&item.tree||(travel||xr)&&item.fast))visibility.trim(item,frustum,
       xr?reducedDetail(item,camera.position,xr.focal,xr.pressure):travel&&!item.fast?.xrOnly)
     const car=m.userData.car
     if(m.visible&&car){
       const distance=stereo?(m.geometry===car.near?24:22):quality==='performance'?10:quality==='balanced'?18:28
       m.geometry=m.position.distanceToSquared(camera.position)>distance*distance?car.far:car.near
     }
   }
 }
 return {addStatic,update,select,fixed,visibility,viewProjection,candidates,
   doorsChanged:()=>doorRevision!==doors.revision,
   inView:bounds=>frustum.intersectsBox(bounds)}
}
