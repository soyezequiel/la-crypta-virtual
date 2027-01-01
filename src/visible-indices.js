import {Box3,BufferAttribute,DynamicDrawUsage,Vector3} from 'three'
import {usesGardenMaps} from './surface-profile.js'

// Read packed positions directly. Avoid routing millions of cell bounds
// through a temporary Vector3 shared with other geometry formats.
export function includePosition({min,max},positions,i){
  const x=positions[i],y=positions[i+1],z=positions[i+2]
  if(x<min.x)min.x=x
  if(y<min.y)min.y=y
  if(z<min.z)min.z=z
  if(x>max.x)max.x=x
  if(y>max.y)max.y=y
  if(z>max.z)max.z=z
}

// A single exported mesh can contain ivy on several walls, interleaved in
// index order. Keep the vertex streams and triangle order. Only repack the
// index spans when the set of visible cells actually changes.
export function spatialIndex(position,index,start,count,chunk,world){
  if(count<8192*3)return
  const cells=[],lookup=new Map(),ends=[],ids=[]
  const stride=chunk?10:3,unit=chunk?65535:1
  const garden=!!chunk&&usesGardenMaps(chunk)
  const [sx,sy,sz]=chunk?chunk.size:[1,1,1]
  const scale=new Vector3(sx/unit,sy/unit,sz/unit)
  const origin=new Vector3().fromArray(chunk?chunk.lo:[0,0,0])
  const grid=2
  const dx=scale.x*grid,dy=scale.y*grid,dz=scale.z*grid
  let previous=-1
  for(let i=start;i<start+count;i+=3){
    const p=(index?index[i]:i)*stride
    let key=Math.floor(position[p]*dx)+Math.floor(position[p+1]*dy)*1024+Math.floor(position[p+2]*dz)*1048576
    if(chunk){
      // Slabs and wall panels often share their first corner with small
      // fittings. Never let a room-wide triangle keep all those details
      // visible. Separate the spans along each of the three axes.
      const b=(index?index[i+1]:i+1)*stride,c=(index?index[i+2]:i+2)*stride
      if((Math.max(position[p],position[b],position[c])-Math.min(position[p],position[b],position[c]))*dx>1)key+=1073741824
      if((Math.max(position[p+1],position[b+1],position[c+1])-Math.min(position[p+1],position[b+1],position[c+1]))*dy>1)key+=2147483648
      if((Math.max(position[p+2],position[b+2],position[c+2])-Math.min(position[p+2],position[b+2],position[c+2]))*dz>1)key+=4294967296
    }
    let cell=lookup.get(key)
    if(!cell){
      cell={id:cells.length,first:ids.length,box:new Box3(),count:0,grass:false,onlyGrass:garden,path:false,flag:false,occlusionRevision:-1,blocker:false}
      lookup.set(key,cell)
      cells.push(cell)
    }
    if(cell.id!==previous){
      if(previous!==-1)ends.push(i)
      ids.push(cell.id)
      previous=cell.id
    }
    cell.count+=3
    for(let j=i;j<i+3;j++){
      const off=(index?index[j]:j)*stride
      includePosition(cell.box,position,off)
      if(chunk){
        const id=position[off+3]
        if(id===2)cell.flag=true
        if(id>=29&&id<=36)cell.grass=true
        else cell.onlyGrass=false
        if(id>=153&&id<=157)cell.path=true
      }
    }
  }
  if(cells.length<3||cells.length>65535)return
  ends.push(start+count)
  for(const cell of cells){
    const b=cell.box
    b.min.multiply(scale).add(origin)
    b.max.multiply(scale).add(origin)
    if(world)b.applyMatrix4(world).expandByScalar(.055)
    if(cell.flag)b.expandByVector(new Vector3(0,.3,.42))
    if(cell.grass){
      b.min.z=Math.min(b.min.z,1.341)
      b.expandByVector(new Vector3(.13*Math.max(0,b.max.z-1.35),0,0))
    }
    if(cell.path)b.min.z-=.009
    b.expandByScalar(.002)
    cell.onlyGrass=cell.onlyGrass&&b.min.y>18.3
    cell.lo=b.min.toArray()
    cell.hi=b.max.toArray()
  }
  // Test the most populated cells first. Dense views can often reach
  // the fallback threshold after only a few tests. Span ids stay in
  // export order and refer to the original mask slots.
  cells.sort((a,b)=>b.count-a.count)
  const regions=groupCells(cells)
  return {cells,regions,start,count,ends:Uint32Array.from(ends),ids:Uint16Array.from(ids),mask:new Uint8Array(cells.length)}
}

// Group the 50 cm cells by floor and by roughly room-sized areas. This
// reorders visibility tests, never triangles or the original pick indices.
// A long face crossing a boundary extends the bounds of its entire region.
export function groupCells(cells){
  if(cells.length<48)return
  const lookup=new Map()
  for(const c of cells){
    const [x,y,z]=c.lo
    const key=Math.floor(x/2)+1024*Math.floor(y/2)+1048576*Math.floor((z+.04)/3)
    let region=lookup.get(key)
    if(!region)lookup.set(key,region={box:new Box3(),cells:[],count:0})
    region.cells.push(c)
    region.count+=c.count
    region.box.union(c.box)
  }
  if(lookup.size>cells.length/4)return
  const regions=[...lookup.values()].sort((a,b)=>b.count-a.count)
  for(const r of regions){
    r.lo=r.box.min.toArray()
    r.hi=r.box.max.toArray()
  }
  return regions
}

// Each bit describes a consecutive run of triangles in export order.
// A cell can have many separate spans. When only that cell changes, walk
// its chain to update the bitset without rescanning the entire stream.
function visibleSpans(ids,mask){
  const head=new Int32Array(mask.length).fill(-1)
  const next=new Int32Array(ids.length)
  const words=new Uint32Array(Math.ceil(ids.length/32))
  for(let i=ids.length-1;i>=0;i--){
    const id=ids[i]
    next[i]=head[id]
    head[id]=i
    if(mask[id])words[i>>>5]|=1<<(i&31)
  }
  return {next,words}
}

export function filterIndices(plan,geometry,frustum,hidden,stereo=false){
  const {cells,mask,ids,ends,count,start}=plan
  let firstChange=plan.valid?ids.length:0,visible=0
  const capacity=Math.ceil(count*.85)
  const limit=stereo?capacity:count*.55
  const regions=plan.regions
  for(let j=0;j<(regions?regions.length:1);j++){
    const region=regions?.[j]
    const group=region?region.cells:cells
    let clip
    if(region&&frustum.regionMask)clip=frustum.regionMask(region.box)
    const clipped=region&&(clip===undefined?!frustum.intersectsBox(region.box):clip<0)
    const outside=region&&(clipped||hidden(region,region.lo,region.hi))
    if(outside&&region.empty)continue
    if(region)region.empty=outside
    for(let i=0;i<group.length;i++){
      const c=group[i]
      const inView=!outside&&(clip===0||(clip===undefined?frustum.intersectsBox(c.box):frustum.intersectsCell(c.box,clip)))
      const on=inView&&!hidden(c,c.lo,c.hi)?1:0
      if(mask[c.id]!==on){
        firstChange=Math.min(firstChange,c.first)
        mask[c.id]=on
        if(plan.spans){
          const {words,next}=plan.spans
          for(let j=c.first;j>=0;j=next[j])words[j>>>5]^=1<<(j&31)
        }
      }
      if(on){
        visible+=c.count
        if(visible>limit){
          if(firstChange<ids.length)plan.valid=false
          return false
        }
      }
    }
  }
  if(firstChange<ids.length)plan.valid=false
  if(!visible){
    geometry.setDrawRange(0,0)
    return true
  }
  // Dense views are cheaper to render from the original immutable buffer.
  const source=geometry.index?.array
  if(!plan.buffer){
    const Type=source?source.constructor:geometry.attributes.position.count>=65535?Uint32Array:Uint16Array
    // The same index can go from a flat camera to VR and back. Allocate
    // once for the larger limit so we never replace a live GL buffer.
    plan.buffer=new BufferAttribute(new Type(capacity),1).setUsage(DynamicDrawUsage)
  }
  const buffer=plan.buffer
  if(!plan.valid){
    const dst=buffer.array
    // Everything before the first changed cell still has the same
    // output position. Skip its copies and upload only the new tail.
    let prefix=0
    for(let i=0;i<firstChange;i++){
      if(mask[ids[i]])prefix+=ends[i]-(i?ends[i-1]:start)
    }
    let written=prefix
    const {words}=plan.spans??=visibleSpans(ids,mask)
    let i=firstChange
    while(i<ids.length){
      const bits=words[i>>>5]>>>(i&31)
      if(!bits){i=(i|31)+1;continue}
      // Jump to the first set bit, then copy adjacent spans in one go.
      i+=31-Math.clz32(bits&-bits)
      const first=i?ends[i-1]:start
      i++
      while(i<ids.length&&mask[ids[i]])i++
      const end=ends[i-1]
      if(!source){
        for(let k=first;k<end;k++)dst[written++]=k
      }else if(end-first<96){
        for(let k=first;k<end;k++)dst[written++]=source[k]
      }else{
        dst.set(source.subarray(first,end),written)
        written+=end-first
      }
    }
    if(written>prefix){
      // A previous upload may still be pending if Three skipped the mesh.
      const offset=Math.min(prefix,buffer.updateRanges[0]?.start??prefix)
      buffer.clearUpdateRanges()
      buffer.addUpdateRange(offset,written-offset)
      buffer.needsUpdate=true
    }
    plan.valid=true
  }
  geometry.setIndex(buffer)
  geometry.setDrawRange(0,visible)
  return true
}
