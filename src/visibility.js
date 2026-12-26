import {Box3,Vector3} from 'three'
import {blocks,blockSize} from './interaction-geometry.js'

// Fixed fittings and furniture are merged by material. Reuse their collision
// boxes so a visible handrail need not pull in the entire staircase.
export function fixtureRuns(m){
  if(m.userData.furniture)return
  const g=m.geometry
  if(m.material.transparent||g.groups.length||!(g.attributes.paint||g.attributes.pigment))return
  const {start,end,bounds}=blocks(g)
  if(end-start<3*4096)return
  m.updateWorldMatrix(true,false)
  const groups=[],part=new Box3(),step=8*blockSize
  for(let i=start,k=0;i<end;i+=step){
    const stop=Math.min(end,i+step),box=new Box3()
    for(let j=i;j<stop;j+=blockSize,k+=6){
      part.min.fromArray(bounds,k)
      part.max.fromArray(bounds,k+3)
      box.union(part)
    }
    box.applyMatrix4(m.matrixWorld).expandByScalar(.002)
    groups.push({box,lo:box.min.toArray(),hi:box.max.toArray(),start:i,end:stop})
  }
  return groups
}

// Ivy can wrap around several walls within one range. Bound its parts
// separately without sorting indices: overlapping leaves can tie in depth.
function plantCells(chunk,vertices,indices,groups){
  const cells=new Map()
  const scale=new Vector3(...chunk.size).multiplyScalar(1/65535),origin=new Vector3(...chunk.lo)
  const {x:sx,y:sy,z:sz}=scale
  const point=new Vector3()
  for(const range of groups){
    if(!range.plants)continue
    const parts=[]
    cells.clear()
    for(let j=range.start;j<range.end;j+=3){
      const p=indices[j]*10
      // The first vertex chooses the cell; all three extend its bounds.
      const key=Math.floor(vertices[p]*sx)+Math.floor(vertices[p+1]*sy)*1024+Math.floor(vertices[p+2]*sz)*1048576
      let part=cells.get(key)
      if(!part){
        part={box:new Box3(),count:0}
        cells.set(key,part)
        parts.push(part)
      }
      part.count++
      for(let i=j;i<j+3;i++)part.box.expandByPoint(point.fromArray(vertices,indices[i]*10))
    }
    if(parts.length<=1||parts.length>16)continue
    range.parts=parts.sort((a,b)=>b.count-a.count)
    for(const part of parts){
      part.box.min.multiply(scale).add(origin)
      part.box.max.multiply(scale).add(origin)
      part.box.expandByScalar(.002)
      part.lo=part.box.min.toArray()
      part.hi=part.box.max.toArray()
    }
  }
}

// Meshopt puts neighboring triangles next to each other. Keep the original
// index order, vertex buffers and material, and bound consecutive runs.
export function runs(chunk, vertices, indices, start, count, fine=false) {
  if (chunk.leaf || chunk.glass || count < 3*4096) return
  const groups = [], step = 3*(fine?512:1024)
  const at = (k,n) => chunk.lo[k]+chunk.size[k]*n/65535
  for (let i = start; i < start+count; i += step) {
    const end = Math.min(i+step,start+count)
    let x=65535,y=65535,z=65535,X=0,Y=0,Z=0,grass=false,flag=false,plants=false,path=false
    for (let j = i; j < end; j++) {
      const p=indices[j]*10, a=vertices[p], b=vertices[p+1], c=vertices[p+2], id=vertices[p+3]
      x=Math.min(x,a);y=Math.min(y,b);z=Math.min(z,c)
      X=Math.max(X,a);Y=Math.max(Y,b);Z=Math.max(Z,c)
      if(id>=29&&id<=36)grass=true
      if(id===2)flag=true
      if(id>=153&&id<=157)path=true
      if(id===26||id>=59&&id<=71)plants=true
    }
    const box = new Box3(new Vector3(at(0,x),at(1,y),at(2,z)),new Vector3(at(0,X),at(1,Y),at(2,Z)))
    if(grass)box.min.z=Math.min(box.min.z,1.347)
    if(flag)box.expandByVector(new Vector3(0,.3,.42))
    box.expandByScalar(.002)
    groups.push({box,lo:box.min.toArray(),hi:box.max.toArray(),start:i,end,plants:plants&&!grass&&!flag&&!path})
  }
  // Keep the original coarse ranges for fast frames and shadows. Both sets
  // address the same index buffer, including the motion variant.
  if(fine)plantCells(chunk,vertices,indices,groups)
  else if(chunk.lo[1]+chunk.size[1]>13&&chunk.lo[1]<38&&groups.some(r=>r.plants)){
    groups.detail=runs(chunk,vertices,indices,start,count,true)
  }
  return groups
}

// Find solid axis-aligned surfaces in the actual quantized geometry. Never
// infer a wall from its bounding box: windows, stairs and doors must stay open.
export function panels(chunk, vertices, indices, mesh, output) {
  const {lo, size, leaf, glass} = chunk
  if (leaf || glass || lo[1] < -6.1 || lo[1] > 22) return
  const pairs = new Map()
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]*10, b = indices[i+1]*10, c = indices[i+2]*10
    const id = vertices[a+3]
    // Exclude vertices displaced by the grass and flag shader.
    if (id === 2 || (id >= 29 && id <= 36) || id !== vertices[b+3] || id !== vertices[c+3]) continue
    for (let k = 0; k < 3; k++) {
      const plane = vertices[a+k]
      if (vertices[b+k] !== plane || vertices[c+k] !== plane) continue
      const u = (k+1)%3, v = (k+2)%3
      const x = Math.min(vertices[a+u],vertices[b+u],vertices[c+u])
      const X = Math.max(vertices[a+u],vertices[b+u],vertices[c+u])
      const y = Math.min(vertices[a+v],vertices[b+v],vertices[c+v])
      const Y = Math.max(vertices[a+v],vertices[b+v],vertices[c+v])
      const w = (X-x)*size[u]/65535, h = (Y-y)*size[v]/65535
      if (w*h < .75 || w < .3 || h < .3) continue
      let mask = 0
      for (const t of [a,b,c]) {
        if ((vertices[t+u] === x || vertices[t+u] === X) &&
            (vertices[t+v] === y || vertices[t+v] === Y))
          mask |= 1 << ((vertices[t+u] === X ? 1 : 0) + (vertices[t+v] === Y ? 2 : 0))
      }
      // Each triangle must cover three corners and share the same diagonal.
      const opposite = {7:14,14:7,11:13,13:11}[mask]
      if (!opposite) continue
      const key = [k,plane,x,y,X,Y].join(',')
      if (pairs.get(key) !== opposite) { pairs.set(key,mask); continue }
      pairs.delete(key)
      const at = (axis,n) => lo[axis]+size[axis]*n/65535
      output.push({mesh,k,u,v,plane:at(k,plane),x:at(u,x),y:at(v,y),X:at(u,X),Y:at(v,Y)})
    }
  }
  // A wall can cross a chunk boundary right on its diagonal. Keep each
  // half separate: quantization may leave a gap along the seam.
  for(const [key,mask] of pairs){
    const [k,plane,x,y,X,Y]=key.split(',').map(Number)
    const u=(k+1)%3,v=(k+2)%3
    const w=(X-x)*size[u]/65535,h=(Y-y)*size[v]/65535
    if(w*h<4)continue
    const right=mask===14||mask===11,top=mask===14||mask===13
    const a=lo[u]+size[u]*x/65535,b=lo[v]+size[v]*y/65535
    output.push({mesh,k,u,v,plane:lo[k]+size[k]*plane/65535,x:a,X:a+w,y:b,Y:b+h,
      nx:(right?-1:1)/w,ny:(top?-1:1)/h})
  }
}

// Use only panels submitted by the normal visibility pass. Project the entire
// candidate box onto each panel from the current eye, with a margin at edges.
export function occlusion(panels) {
  // Only panels between the eye and the box can hide it. Group them by
  // axis and direction once per frame, nearest first on each side.
  const eye = [0,0,0], active = Array.from({length:6},()=>({
    panels:[],bins:Array.from({length:64},()=>({count:0,items:[]}))
  }))
  // An occluder covering a whole box must also cover the ray through its
  // centre. Bucket projected slopes; the outer cells include infinity.
  const bin=slope=>Math.max(0,Math.min(7,Math.floor(slope*2+4)))
  const nearest = (a,b)=>a.depth-b.depth
  let revision=0,near,turning=false,detailed=false
  function prepare(camera,slow=false) {
    detailed=slow
    const p = camera.projectionMatrix.elements
    const clip = camera.near * Math.hypot(1, 1.01/p[0], 1.01/p[5])
    const {x,y,z}=camera.position
    // Rotating in place changes the frustum but not the projection of a
    // static box onto a wall from the eye. Keep the two tests separate.
    const stationary=x===eye[0]&&y===eye[1]&&z===eye[2]&&clip===near
    if(stationary&&turning)return
    turning=stationary
    revision++
    near=clip
    camera.position.toArray(eye)
    for(const side of active)side.panels.length=0
    for (const panel of panels) {
      // Walking invalidates the projection every frame, so there is no
      // benefit in preparing off-screen walls until the eye stops.
      if(!turning&&!panel.mesh.visible)continue
      const {k,u,v,plane,x,y,X,Y} = panel
      const d = plane-eye[k], distance = Math.abs(d)
      if (distance < near) continue
      const dx = Math.max(0,x-eye[u],eye[u]-X), dy = Math.max(0,y-eye[v],eye[v]-Y)
      const r2 = distance*distance+dx*dx+dy*dy
      if (r2 > 144 || (X-x)*(Y-y)*distance < .04*r2*Math.sqrt(r2)) continue
      panel.depth = distance+.02
      panel.left = (x+.005-eye[u])/distance
      panel.right = (X-.005-eye[u])/distance
      panel.bottom = (y+.005-eye[v])/distance
      panel.top = (Y-.005-eye[v])/distance
      if(panel.nx){
        // The two normalized distances from the right-angle corner must
        // sum to less than one. Inset the diagonal as well as the legs.
        const {nx,ny}=panel
        const a=(nx<0?X:x)-eye[u],b=(ny<0?Y:y)-eye[v]
        panel.diagonal=(1+nx*a+ny*b-.005*(Math.abs(nx)+Math.abs(ny)))/distance
      }
      active[2*k+(d<0?1:0)].panels.push(panel)
    }
    for(const {panels,bins} of active){
      if(!panels.length)continue
      panels.sort(nearest)
      for(const cell of bins)cell.count=0
      for(const panel of panels){
        const l=bin(panel.left),r=bin(panel.right),t=bin(panel.top)
        for(let j=bin(panel.bottom);j<=t;j++)for(let i=l;i<=r;i++){
          const cell=bins[j*8+i]
          cell.items[cell.count++]=panel
        }
      }
    }
  }
  function behind(side,front,back,x,X,y,Y) {
    if(!side.panels.length||front<=side.panels[0].depth)return false
    const depth=front+back
    const {items,count}=side.bins[bin((y+Y)/depth)*8+bin((x+X)/depth)]
    for(let i=0;i<count;i++){
      const panel=items[i]
      if(front<=panel.depth)break
      const {left,right,bottom,top}=panel
      if (x > left*(left>0 ? back : front) &&
          X < right*(right<0 ? back : front) &&
          y > bottom*(bottom>0 ? back : front) &&
          Y < top*(top<0 ? back : front)){
        if(!panel.nx)return panel.mesh
        const {nx,ny,diagonal}=panel
        if(nx*(nx<0?x:X)+ny*(ny<0?y:Y)<diagonal*(diagonal<0?back:front))return panel.mesh
      }
    }
    return false
  }
  function hidden(item,lo,hi) {
    if(item.occlusionRevision===revision)return item.blocker&&item.blocker.visible
    const x=lo[0]-eye[0],X=hi[0]-eye[0],y=lo[1]-eye[1],Y=hi[1]-eye[1],z=lo[2]-eye[2],Z=hi[2]-eye[2]
    item.occlusionRevision=revision
    const blocker=(x>0&&behind(active[0],x,X,y,Y,z,Z)) || (X<0&&behind(active[1],-X,-x,y,Y,z,Z)) ||
      (y>0&&behind(active[2],y,Y,z,Z,x,X)) || (Y<0&&behind(active[3],-Y,-y,z,Z,x,X)) ||
      (z>0&&behind(active[4],z,Z,x,X,y,Y)) || (Z<0&&behind(active[5],-Z,-z,x,X,y,Y))
    item.blocker=blocker
    return blocker&&(!turning||blocker.visible)
  }
  const changed = []
  function covered(parts,frustum){
    for(let i=0;i<parts.length;i++){
      const part=parts[i]
      if(frustum.intersectsBox(part.box)&&!hidden(part,part.lo,part.hi)){
        // Try the last visible part first on the next frame.
        parts[i]=parts[0];parts[0]=part
        return false
      }
    }
    return true
  }
  function trim(cluster,frustum,travel,shadow=false) {
    const {m,fast} = cluster
    const g = m.geometry
    const base=travel&&fast?fast.ranges:cluster.ranges
    const ranges=detailed&&!shadow&&base?.detail?base.detail:base
    cluster.fullCount=g.drawRange.count
    cluster.fullStart=g.drawRange.start
    if(travel&&fast)g.setDrawRange(fast.start,fast.count)
    changed.push(cluster)
    if(!ranges)return
    let group
    for(const range of ranges){
      if(!frustum.intersectsBox(range.box))continue
      if(!shadow&&(range.parts?covered(range.parts,frustum):hidden(range,range.lo,range.hi)))continue
      if(!group||range.start-group.start-group.count>=3*(shadow||ranges!==base?1024:2048)){
        group=range.group??={start:range.start,count:0,materialIndex:0}
        g.groups.push(group)
      }
      group.count=range.end-group.start
    }
    // Keep the single-material path when there is only one contiguous run.
    if(g.groups.length===1){
      g.setDrawRange(group.start,group.count)
      g.groups.length=0
      return
    }
    // Temporary groups belong to one pass. Restore before another camera
    // or an interaction raycast uses this geometry.
    cluster.material??=[m.material]
    m.material=cluster.material
  }
  function restore() {
    for(const cluster of changed){
      const {m,material,fullCount}=cluster
      m.geometry.setDrawRange(cluster.fullStart,fullCount)
      if(material){
        m.material=material[0]
        m.geometry.groups.length=0
      }
    }
    changed.length=0
  }
  return {prepare,hidden,trim,restore}
}
