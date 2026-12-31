import {Box3,MathUtils,Matrix4,Ray,Vector3} from 'three'

// Geometry is static in mesh space, even on moving doors. Bound small runs
// once, before play, and share them between picking and physical contacts.
export const blockSize=3*64
const cache=new WeakMap()
// The palm and two fingertips cast short rays from the head position.
// Preserve triangle order, but skip whole runs on a miss. Sixteen blocks
// fit in one parent, and sixteen parents share a second level.
function parents(data){
 if(data.length<6*16)return
 const result=new Float64Array(Math.ceil(data.length/96)*6)
 for(let i=0,j=0;i<data.length;i+=96,j+=6){
   const end=Math.min(data.length,i+96)
   for(let k=0;k<3;k++){
     let lo=data[i+k],hi=data[i+3+k]
     for(let n=i+6;n<end;n+=6){
       lo=Math.min(lo,data[n+k])
       hi=Math.max(hi,data[n+3+k])
     }
     result[j+k]=lo;result[j+k+3]=hi
   }
 }
 return result
}
export function blocks(g){
 const {start,count}=g.drawRange
 const saved=cache.get(g)
 if(saved&&saved.start===start&&saved.count===count)return saved
 const attr=g.attributes.position,index=g.index?.array
 const end=Math.min(start+count,index?.length??attr.count)
 const bounds=new Float64Array(6*Math.ceil((end-start)/blockSize))
 const data=attr.array,stride=attr.data?.stride??attr.itemSize,offset=attr.offset??0
 // The house uses normalized interleaved shorts. Decode the six extrema
 // per block instead of normalizing every vertex of every triangle.
 for(let i=start,k=0;i<end;i+=blockSize,k+=6){
   const stop=Math.min(i+blockSize,end)
   let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity
   for(let j=i;j<stop;j++){
     const p=(index?index[j]:j)*stride+offset,a=data[p],b=data[p+1],c=data[p+2]
     x=Math.min(x,a);y=Math.min(y,b);z=Math.min(z,c)
     X=Math.max(X,a);Y=Math.max(Y,b);Z=Math.max(Z,c)
   }
   bounds[k]=x;bounds[k+1]=y;bounds[k+2]=z
   bounds[k+3]=X;bounds[k+4]=Y;bounds[k+5]=Z
   if(attr.normalized)for(let n=k;n<k+6;n++)bounds[n]=MathUtils.denormalize(bounds[n],data)
 }
 const groups=parents(bounds)
 const result={start,count,end,bounds,groups,pages:groups&&parents(groups)}
 cache.set(g,result)
 return result
}

const inv=new Matrix4(),local=new Ray(),limit=new Vector3(),entry=new Vector3(),box=new Box3()
function touches(data,k,distanceSq){
 box.min.fromArray(data,k)
 box.max.fromArray(data,k+3)
 return box.containsPoint(local.origin)||local.intersectBox(box,entry)&&entry.distanceToSquared(local.origin)<=distanceSq+1e-12
}
// Use Three's exact triangle tests (including sides and face indices), but
// only on blocks reached by the finite interaction ray. A ray originating
// inside a box can hit a triangle even when the box exit is beyond 'far'.
export function firstHit(test,objects,opaqueOnly=false){
 const {ray,far}=test,hits=[]
 let first
 try{
   for(const {m,bounds,leaf} of objects){
     if(m.userData.concealed||m.userData.stored||opaqueOnly&&m.material.transparent||!test.layers.test(m.layers))continue
     if(!leaf&&!bounds.containsPoint(ray.origin)&&
       (!ray.intersectBox(bounds,entry)||entry.distanceToSquared(ray.origin)>test.far*test.far+1e-12))continue
     m.updateWorldMatrix(true,false)
     inv.copy(m.matrixWorld).invert()
     local.copy(ray).applyMatrix4(inv)
     const distanceSq=Number.isFinite(test.far)?
       ray.at(test.far,limit).applyMatrix4(inv).distanceToSquared(local.origin):Infinity
     const g=m.geometry,run=blocks(g)
     try{
       for(let block=0;block*6<run.bounds.length;block++){
         if(run.pages&&!(block&255)&&!touches(run.pages,(block>>8)*6,distanceSq)){block+=255;continue}
         if(run.groups&&!(block&15)&&!touches(run.groups,(block>>4)*6,distanceSq)){block+=15;continue}
         if(!touches(run.bounds,block*6,distanceSq))continue
         const i=run.start+block*blockSize
         g.setDrawRange(i,Math.min(blockSize,run.end-i))
         hits.length=0
         m.raycast(test,hits)
         for(const hit of hits){
           if(first&&hit.distance>=test.far)continue
           if(opaqueOnly)return hit
           first=hit
           test.far=hit.distance
         }
       }
     }finally{g.setDrawRange(run.start,run.count)}
   }
   return first
 }finally{test.far=far}
}
