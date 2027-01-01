import * as T from 'three'
import {pocketOpenings} from './wall-openings.js'
import {pockets} from './billiards.js'
import data from './furniture-data.json'

// Both quality levels share the house vertex stream. Give each independent
// piece its own index buffer, preserving atlas coordinates and materials.
export function detachFurniture(id,chunk,index,scene,clusters,material,geometry){
  const runs=data.chunks[id]
  if(!runs)return
  const groups=new Map(),removed=new Uint8Array(chunk.n)
  for(const [part,start,length] of runs){
    if(!groups.has(part))groups.set(part,[])
    const indices=groups.get(part)
    for(let i=start;i<start+length;i++){
      removed[index[i]]=1
      // Material 83 is the three tumblers baked into this table. Separate
      // portable glasses now occupy free space beside the marker tray.
      if(data.list[part].id==='obelisk'&&geometry.attributes.materialId.getX(index[i])===83)continue
      indices.push(index[i])
    }
  }
  for(const [part,source] of groups){
    const raw=new index.constructor(source)
    const indices=data.list[part].id==='pool'?pocketOpenings(chunk,geometry.attributes.position.data,raw,pockets):raw
    const g=new T.BufferGeometry(),p=new T.Vector3()
    for(const [name,attribute] of Object.entries(geometry.attributes))g.setAttribute(name,attribute)
    g.setIndex(new T.BufferAttribute(indices,1))
    g.setDrawRange(0,indices.length)
    g.boundingBox=new T.Box3()
    for(const i of indices)g.boundingBox.expandByPoint(p.fromBufferAttribute(g.attributes.position,i))
    g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere())
    // The trestle spans three chunks. Use the same rest-space projection
    // as moving doors so the grain stays attached in the builder.
    const id=data.list[part].id
    const surface=id==='stage'?{stageSurface:{value:true}}:id==='pine'?
      {movingSurface:{value:true},origin:{value:new T.Vector3(...chunk.lo)}}:null
    const finish=surface?new T.ShaderMaterial({
      uniforms:{...material.uniforms,...surface},defines:material.defines,
      vertexShader:material.vertexShader,fragmentShader:material.fragmentShader,side:material.side
    }):material
    const m=new T.Mesh(g,finish)
    m.position.fromArray(chunk.lo)
    m.scale.fromArray(chunk.size)
    m.updateMatrix()
    m.matrixAutoUpdate=false
    if(chunk.event)m.userData.garden='event'
    m.userData.furniture=id
    m.name=data.list[part].name
    const bounds=g.boundingBox.clone().applyMatrix4(m.matrix)
    clusters.push({m,bounds,center:bounds.getCenter(new T.Vector3()),lo:bounds.min.toArray(),hi:bounds.max.toArray()})
    scene.add(m)
  }
  return indices=>{
    let end=0
    for(let i=0;i<indices.length;i+=3){
      if(removed[indices[i]]||removed[indices[i+1]]||removed[indices[i+2]])continue
      indices[end++]=indices[i];indices[end++]=indices[i+1];indices[end++]=indices[i+2]
    }
    return indices.subarray(0,end)
  }
}
