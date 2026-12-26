import {prepareSurfaceOrder} from './surface-order.js'
import {Box3,BufferAttribute,BufferGeometry,DynamicDrawUsage,InterleavedBuffer,InterleavedBufferAttribute,Mesh,Sphere,Vector4} from 'three'

// Keep immutable, small house parts in local groups. The larger meshes
// already have independent visibility ranges and a separate motion stream.
function eligible({m,batchable,fast,ranges},scene){
  const g=m.geometry,p=g.attributes.position
  return batchable&&!fast&&!ranges&&!m.userData.furniture&&!m.userData.garden&&
    m.parent===scene&&!m.matrixAutoUpdate&&m.quaternion.w===1&&m.renderOrder===0&&
    p.isInterleavedBufferAttribute&&p.data.array instanceof Uint16Array&&
    g.index&&g.index.count<1024&&g.index.count>0&&!g.groups.length&&
    p.data.stride===10&&g.drawRange.start===0&&g.drawRange.count>=g.index.count
}

// Retain the quantized coordinates. Baking world positions on the CPU can
// round differently at seams. The original placement goes alongside the
// vertices, without a separate shader, texture, or uniforms per group.
function build(group){
  const base=group[0].m.material
  let vertices=0,indices=0
  for(const {m} of group){
    vertices+=m.geometry.attributes.position.count
    indices+=m.geometry.index.count
  }
  const data=new InterleavedBuffer(new Uint16Array(vertices*10),10)
  const placements=new InterleavedBuffer(new Float32Array(vertices*6),6)
  const source=new Uint16Array(indices)
  const bounds=new Box3()
  let v=0,i=0
  for(let k=0;k<group.length;k++){
    const {m,bounds:box}=group[k],g=m.geometry
    const p=g.attributes.position
    data.array.set(p.array,v*10)
    const e=m.matrix.elements
    const transform=[e[0],e[5],e[10],e[12],e[13],e[14]]
    for(let j=v;j<v+p.count;j++){
      data.array[j*10+3]+=256
      placements.array.set(transform,j*6)
    }
    const start=i
    for(const j of g.index.array)source[i++]=v+j
    group[k].indices=source.subarray(start,i)
    v+=p.count
    bounds.union(box)
  }
  const geometry=new BufferGeometry()
  for(const [name,a] of Object.entries(group[0].m.geometry.attributes)){
    geometry.setAttribute(name,new InterleavedBufferAttribute(data,a.itemSize,a.offset,a.normalized))
  }
  geometry.setAttribute('meshScale',new InterleavedBufferAttribute(placements,3,0))
  geometry.setAttribute('meshOrigin',new InterleavedBufferAttribute(placements,3,3))
  const index=new BufferAttribute(source.slice(),1).setUsage(DynamicDrawUsage)
  geometry.setIndex(index)
  geometry.boundingBox=bounds
  geometry.boundingSphere=bounds.getBoundingSphere(new Sphere())
  const mesh=new Mesh(geometry,[base])
  mesh.visible=mesh.frustumCulled=mesh.matrixAutoUpdate=false
  mesh.layers.set(2)
  mesh.raycast=()=>{}
  geometry.addGroup(0,indices,0)
  const prior=[],runs=[]
  let used,offset,dirtyStart,dirtyEnd
  function append(draws,first,end){
    if(!mesh.visible){
      mesh.visible=true
      geometry.groups.length=used=offset=0
      dirtyStart=Infinity
      dirtyEnd=0
    }
    const id=geometry.groups.length
    const run=runs[id]??={materialIndex:0}
    run.start=offset
    run.surfaceDraw=draws[first]
    for(let i=first;i<end;i++){
      const part=draws[i]
      const next=offset+part.indices.length
      if(prior[used]!==part||part.offset!==offset){
        index.array.set(part.indices,offset)
        prior[used]=part
        part.offset=offset
        dirtyStart=Math.min(dirtyStart,offset)
        dirtyEnd=next
      }
      offset=next
      used++
    }
    run.count=offset-run.start
    geometry.groups.push(run)
  }
  function finish(){
    prior.length=used
    if(!dirtyEnd)return
    // A pending upload can survive a skipped draw or a context reset.
    const start=Math.min(dirtyStart,index.updateRanges[0]?.start??dirtyStart)
    const end=index.updateRanges.length?offset:dirtyEnd
    index.clearUpdateRanges()
    index.addUpdateRange(start,end-start)
    index.needsUpdate=true
  }
  const batch={mesh,append,finish}
  for(const item of group)item.batch=batch
  return batch
}

export function drawBatches(scene,clusters){
  const zones=new Map(),draws=[],active=[],members=[]
  for(const c of clusters){
    const {m}=c
    if(!m.geometry.attributes.materialId||m.material.transparent||c.leaf)continue
    const fixed=m.parent===scene&&!m.matrixAutoUpdate&&!m.userData.furniture
    const center=fixed?m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrix):null
    const item=c.surfaceDraw={m,id:m.id,
      center,bounds:c.bounds,batch:null,indices:null,offset:-1,z:0,frame:-1}
    members.push(item)
    if(!eligible(c,scene))continue
    // Keep small pieces local to a courtyard or street section.
    const {x,y,z}=c.center
    const key=[m.material.id,Math.floor((x+2)/32),Math.floor((y+2)/32),Math.floor((z+1)/12)].join('/')
    let zone=zones.get(key)
    if(!zone)zones.set(key,zone=[])
    zone.push(item)
  }
  const order=prepareSurfaceOrder(members)
  for(const zone of zones.values()){
    let first=0,n=0
    for(let i=0;i<=zone.length;i++){
      const count=zone[i]?.m.geometry.attributes.position.count??0
      if(i===zone.length||n+count>65535){
        if(i-first>1)scene.add(build(zone.slice(first,i)).mesh)
        first=i
        n=0
      }
      n+=count
    }
  }
  // Use the same clip-space z as the renderer. Contiguous members of
  // the same pass can share one draw without changing the triangle order.
  const point=new Vector4()
  let frame=0,selected=false
  function select(viewProjection,candidates=clusters){
    const p=viewProjection.elements
    // Start from the previous depth order. A short walk normally leaves
    // most of the list sorted. Mark this frame's members before compacting
    // so that leaving and then revisiting a sector cannot resurrect a draw.
    frame++
    selected=true
    for(const {surfaceDraw:item} of candidates){
      if(!item||!item.m.visible)continue
      if(item.frame!==frame-1)draws.push(item)
      item.frame=frame
    }
    let n=0
    for(const item of draws){
      if(item.frame!==frame)continue
      draws[n++]=item
      const {m}=item
      const c=item.center??point.copy(m.geometry.boundingSphere.center).applyMatrix4(m.matrixWorld)
      item.z=p[2]*c.x+p[6]*c.y+p[10]*c.z+p[14]
    }
    draws.length=n
    for(const shader of order(draws))combine(shader.draws)
    for(const batch of active)batch.finish()
  }
  function combine(draws){
    for(let i=0;i<draws.length;){
      const {batch}=draws[i]
      let end=i+1
      if(batch){
        while(end<draws.length&&draws[end].batch===batch&&draws[end].rank===draws[i].rank)end++
        if(end>i+1){
          if(!batch.mesh.visible)active.push(batch)
          batch.append(draws,i,end)
          for(let j=i;j<end;j++)draws[j].m.visible=false
        }
      }
      i=end
    }
  }
  function restore(){
    if(!selected)return
    selected=false
    for(const batch of active)batch.mesh.visible=false
    for(const item of draws){
      item.m.visible=true
      item.m.userData.surfaceRank=0
      item.pass=-1
      item.rank=0
    }
    active.length=0
  }
  return {select,restore}
}
