import {Box3,DynamicDrawUsage,InstancedMesh,Matrix4} from 'three'
import {streetTree} from '../visibility.js'

// A neighborhood batch can span several blocks. Keep the original instance
// order and whole blocks at the edge of either eye. Only the XR world pass
// uses a compact copy, so shadows, picking and flat mode keep their indices.
function streetBlocks(m){
  const g=m.geometry
  const triangles=(g.index?.count??g.attributes.position.count)/3
  if(m.count<8||m.count*triangles<1024)return
  if(!g.boundingBox)g.computeBoundingBox()
  const step=Math.max(4,Math.ceil(192/triangles))
  const parts=[],matrix=new Matrix4(),tmp=new Box3()
  for(let i=0;i<m.count;i+=step){
    const end=Math.min(m.count,i+step),box=new Box3()
    for(let j=i;j<end;j++){
      m.getMatrixAt(j,matrix)
      matrix.premultiply(m.matrixWorld)
      box.union(tmp.copy(g.boundingBox).applyMatrix4(matrix))
    }
    box.expandByScalar(.055)
    parts.push({start:i,end,box,lo:box.min.toArray(),hi:box.max.toArray(),offset:-1})
  }
  return parts
}

function proxyFor(m){
  const g=m.geometry.clone()
  const proxy=new InstancedMesh(g,m.material,m.count)
  proxy.instanceColor=m.instanceColor.clone()
  proxy.layers.mask=m.layers.mask
  proxy.renderOrder=m.renderOrder
  proxy.matrixAutoUpdate=proxy.frustumCulled=proxy.visible=false
  if(!m.boundingSphere)m.computeBoundingSphere()
  proxy.boundingSphere=m.boundingSphere.clone()
  proxy.raycast=()=>{}
  m.parent.add(proxy)
  const streams=[[m.instanceMatrix,proxy.instanceMatrix],[m.instanceColor,proxy.instanceColor],
    [m.geometry.attributes.surface,g.attributes.surface]]
  for(const [,dst] of streams)dst.setUsage(DynamicDrawUsage)
  return {proxy,streams}
}

export function streetVisibility(fixed,view){
  const batches=[],changed=[]
  for(const item of fixed){
    const {m}=item
    if(!m.isInstancedMesh||!m.userData.street||m.xrProxy||m.material.transparent||
       !m.instanceColor||!m.geometry.attributes.surface||!m.parent)continue
    // Prepare the index at XR entry, before the first turn toward a tree.
    if(m.count===1){
      if(item.tree===undefined)item.tree=streetTree(m)??null
      continue
    }
    m.updateWorldMatrix(true,false)
    const parts=streetBlocks(m)
    if(parts)batches.push({m,parts,world:m.matrixWorld.clone(),version:m.instanceMatrix.version})
  }
  function select(){
    for(const batch of batches){
      const {m,parts}=batch
      if(!m.visible||m.instanceMatrix.version!==batch.version||!m.matrixWorld.equals(batch.world)||
         m.count!==parts.at(-1).end)continue
      let count=0
      for(const p of parts){
        p.draw=view.inView(p.box)&&!view.visibility.hidden(p,p.lo,p.hi)
        if(p.draw)count+=p.end-p.start
      }
      if(count===m.count)continue
      changed.push(batch)
      m.visible=false
      if(!count)continue
      const {proxy,streams}=batch.copy??=proxyFor(m)
      proxy.visible=true
      proxy.matrix.copy(m.matrix)
      proxy.matrixWorldNeedsUpdate=true
      proxy.count=count
      const {start,count:n}=m.geometry.drawRange
      proxy.geometry.setDrawRange(start,n)
      let offset=0,first=count
      for(const part of parts){
        if(!part.draw){part.offset=-1;continue}
        if(part.offset!==offset){
          first=Math.min(first,offset)
          for(const [src,dst] of streams){
            const size=src.itemSize
            dst.array.set(src.array.subarray(part.start*size,part.end*size),offset*size)
          }
          part.offset=offset
        }
        offset+=part.end-part.start
      }
      if(first<count)for(const [,dst] of streams){
        const start=first*dst.itemSize
        dst.addUpdateRange(start,count*dst.itemSize-start)
        dst.needsUpdate=true
      }
    }
  }
  function restore(){
    for(const batch of changed){
      batch.m.visible=true
      if(batch.copy)batch.copy.proxy.visible=false
    }
    changed.length=0
  }
  function dispose(){
    restore()
    for(const {copy} of batches)if(copy){
      copy.proxy.removeFromParent()
      copy.proxy.dispose()
      copy.proxy.geometry.dispose()
    }
  }
  return {select,restore,dispose}
}
