import {BufferAttribute} from 'three'
import {MeshoptSimplifier} from 'meshoptimizer'
import {fixtureRuns} from './visibility.js'

// Keep both detail levels in a single index buffer. The original range remains
// active for raycasts, collisions, shadows and the first stationary frame.
export function appendDetail(g,reduced){
  const count=g.index?.count??g.attributes.position.count
  const Type=g.attributes.position.count>=65535?Uint32Array:Uint16Array
  const combined=new Type(count+reduced.length)
  if(g.index)combined.set(g.index.array)
  else for(let i=0;i<count;i++)combined[i]=i
  combined.set(reduced,count)
  g.dispose()
  g.setIndex(new BufferAttribute(combined,1))
  g.setDrawRange(0,count)
  return {start:count,count:reduced.length}
}

// Retain every bend and endpoint. Only reduce the circular section when
// the cable radius projects below one source pixel.
export function cableDetail(g){
  const {radialSegments:n,tubularSegments:length,radius}=g.parameters
  const sides=[]
  for(let j=0;j<length;j++){
    for(let k=0;k<3;k++){
      const a=j*(n+1)+Math.round(k*n/3),d=j*(n+1)+Math.round((k+1)*n/3)
      sides.push(a,a+n+1,d,a+n+1,d+n+1,d)
    }
  }
  return {...appendDetail(g,sides),radius,xrOnly:true}
}

export async function prepareFixtures(clusters,fixed){
  await MeshoptSimplifier.ready
  let last=performance.now()
  for(const item of [...clusters,...fixed]){
    const {m,leaf,ranges}=item,g=m.geometry
    if(!ranges||leaf||g.attributes.materialId||m.material.uniforms?.art?.value)continue
    const {position,normal}=g.attributes
    if(!normal||!(g.attributes.paint||g.attributes.pigment))continue
    if(g.drawRange.start||g.drawRange.count<(g.index?.count??position.count))continue
    if(performance.now()-last>40){
      await new Promise(resolve=>requestAnimationFrame(resolve))
      last=performance.now()
    }
    const indices=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:position.count},(_,i)=>i)
    // Rounded edges, rails and ornaments often contain thousands of triangles
    // within a few centimetres. Bound the error in metres and retain normals.
    const [reduced,error]=MeshoptSimplifier.simplifyWithAttributes(indices,position.array,3,
      normal.array,3,[.004,.004,.004],null,Math.floor(indices.length/15)*3,.005,
      ['ErrorAbsolute','Prune','Permissive'])
    if(!reduced.length||reduced.length>=indices.length*.8)continue
    item.fast=appendDetail(g,reduced)
    item.fast.error=error
    g.setDrawRange(item.fast.start,item.fast.count)
    item.fast.ranges=fixtureRuns(m)
    g.setDrawRange(0,item.fast.start)
  }
}
