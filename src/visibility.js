import {covers,portalClearance} from './portal-visibility.js'
import {spatialIndex,filterIndices,includePosition} from './visible-indices.js'
import {portalParts} from './visibility-sectors.js'
import {Box3,Vector3,Matrix4} from 'three'
import {blocks,blockSize} from './interaction-geometry.js'
import {bladeWidth,lawnHeight} from './lawn.js'

const identity=new Matrix4()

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
  if(g.attributes.pigment&&m.matrixWorld.equals(identity)){
    groups.spatial=spatialIndex(g.attributes.position.array,g.index?.array,start,end-start)
  }
  return groups
}

// A single large street tree has one instance but thousands of branches.
// Its local triangles need the instance transform as well as the mesh's.
export function streetTree(m){
  const g=m.geometry,p=g.attributes.position
  if(!m.isInstancedMesh||m.count!==1||!m.userData.street||m.xrProxy||
     m.material.transparent||!g.attributes.surface||g.groups.length||g.userData.fast||
     p.isInterleavedBufferAttribute||p.itemSize!==3||p.normalized)return
  const start=g.drawRange.start
  const count=Math.min(g.drawRange.count,(g.index?.count??p.count)-start)
  if(count<8192*3)return
  const world=new Matrix4()
  m.getMatrixAt(0,world)
  m.updateWorldMatrix(true,false)
  return spatialIndex(p.array,g.index?.array,start,count,null,world.premultiply(m.matrixWorld))
}

// Ivy can wrap around several walls within one range. Bound its parts
// separately without sorting indices: overlapping leaves can tie in depth.
function plantCells(chunk,vertices,indices,groups){
  const cells=new Map(),tiles=new Map()
  const scale=new Vector3(...chunk.size).multiplyScalar(1/65535),origin=new Vector3(...chunk.lo)
  const {x:sx,y:sy,z:sz}=scale
  for(const range of groups){
    if(!range.plants||range.animated)continue
    const parts=[]
    cells.clear()
    for(let j=range.start;j<range.end;j+=3){
      const p=indices[j]*10
      // The first vertex chooses the cell; all three extend its bounds.
      const key=Math.floor(vertices[p]*sx)+Math.floor(vertices[p+1]*sy)*1024+Math.floor(vertices[p+2]*sz)*1048576
      let part=cells.get(key)
      if(!part){
        let tile=tiles.get(key)
        if(!tile){
          tile={box:new Box3()}
          tiles.set(key,tile)
        }
        part={box:new Box3(),count:0,tile}
        cells.set(key,part)
        parts.push(part)
      }
      part.count++
      for(let i=j;i<j+3;i++)includePosition(part.box,vertices,indices[i]*10)
    }
    if(parts.length<=1||parts.length>16)continue
    range.parts=parts.sort((a,b)=>b.count-a.count)
    for(const part of parts){
      part.box.min.multiply(scale).add(origin)
      part.box.max.multiply(scale).add(origin)
      part.box.expandByScalar(.002)
      part.tile.box.union(part.box)
      part.lo=part.box.min.toArray()
      part.hi=part.box.max.toArray()
    }
  }
  for(const tile of tiles.values()){
    tile.lo=tile.box.min.toArray()
    tile.hi=tile.box.max.toArray()
  }
}

// Meshopt puts neighboring triangles next to each other. Keep the original
// index order, vertex buffers and material, and bound consecutive runs.
export function runs(chunk, vertices, indices, start, count, indexJobs) {
  if (chunk.leaf || chunk.glass || count < 3*4096) return
  const medium = [], step = 3*512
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
    if(grass){
      // Wind and event layouts displace grass outside its rest position.
      box.min.z=Math.min(box.min.z,1.341)
      box.expandByVector(new Vector3(.13*Math.max(0,box.max.z-1.35),0,0))
    }
    if(path)box.min.z-=.009
    if(flag)box.expandByVector(new Vector3(0,.3,.42))
    box.expandByScalar(.002)
    medium.push({box,lo:box.min.toArray(),hi:box.max.toArray(),start:i,end,plants,animated:grass||flag||path})
  }
  // Build all levels in one scan. Only the granularity of rejection changes:
  // adjacent ranges still reference the same triangles in the same order.
  const large=combine(medium)
  const garden=chunk.lo[1]+chunk.size[1]>13&&chunk.lo[1]<38
  const plants=garden&&medium.some(r=>r.plants&&!r.animated)
  // Several architectural chunks cross rooms or floors. One open
  // doorway should not pull in every part of a contiguous index run.
  const acrossRooms=chunk.lo[1]<17.5&&chunk.lo[1]+chunk.size[1]>.3&&
    chunk.lo[0]<10.4&&chunk.lo[0]+chunk.size[0]>0&&(chunk.size[0]>3||chunk.size[1]>4)
  const spatial=acrossRooms||garden&&medium.some(r=>r.plants||r.animated)
  // Shadow draws only need the coarse ranges. The camera's extra culling
  // levels can be indexed while the GPU finishes those draws.
  if(plants||spatial){
    const build=()=>{
      if(plants){
        plantCells(chunk,vertices,indices,medium)
        large.detail=medium
      }
      if(spatial)large.spatial=spatialIndex(vertices,indices,start,count,chunk)
    }
    if(indexJobs)indexJobs.push(build)
    else build()
  }
  large.fine=medium
  return large
}

function combine(ranges){
  const groups=[]
  for(let i=0;i<ranges.length;i+=2){
    const a=ranges[i],b=ranges[i+1]
    if(!b){groups.push({...a});continue}
    const box=a.box.clone().union(b.box)
    groups.push({box,lo:box.min.toArray(),hi:box.max.toArray(),start:a.start,end:b.end,
      plants:a.plants||b.plants,animated:a.animated||b.animated})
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
    if ((id>=153&&id<=157) || id === 2 || (id >= 29 && id <= 36) || id !== vertices[b+3] || id !== vertices[c+3]) continue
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
    if(w*h<1.3)continue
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
  const binsPerAxis=16
  const eye = [0,0,0], active = Array.from({length:6},()=>({
    panels:[],bins:Array.from({length:binsPerAxis**2},()=>({count:0,items:[]}))
  }))
  // An occluder covering a whole box must also cover the ray through its
  // centre. Compress the entire slope range into [0, binsPerAxis).
  // A linear grid would put almost every grazing ray in the same edge bin.
  const bin=(x,depth)=>Math.min(binsPerAxis-1,Math.floor((1+x/(depth+Math.abs(x)))*(binsPerAxis/2)))
  const nearest = (a,b)=>a.depth-b.depth
  let frame=0,revision=0,near,turning=false,detailed=false
  let region,tileKey,pass,stereo=false,lawnRadiusSq
  // Only cache a decision to DRAW. A small head motion can reveal an
  // object instantly, so any previous hit still needs a new projection.
  const anchor=new Vector3(Infinity,0,0)
  // Spread retries across frames so newly covered geometry doesn't stay
  // in the draw list throughout a long turn. A larger step expires all.
  const retryWindow=16
  let drawClock=0,stagger=0
  function prepare(camera,slow=false,cell,immersive=false,focal) {
    frame++
    const modeChanged=stereo!==immersive
    stereo=immersive
    lawnRadiusSq=stereo&&focal?(bladeWidth*focal+.01)**2-(camera.position.z-lawnHeight)**2:undefined
    detailed=slow
    const p = camera.projectionMatrix.elements
    const clip = camera.near * Math.hypot(1, 1.01/p[0], 1.01/p[5])
    // A wide near plane may clip even a wall between the eye and
    // the opening. Only use a precomputed set for its proven range.
    const safe=clip<portalClearance?cell:null
    if(safe!==region){
      safe?.activate()
      region=safe
      tileKey=safe?.key
    }
    const {x,y,z}=camera.position
    if(stereo){
      if(modeChanged||anchor.distanceToSquared(camera.position)>.20**2){
        anchor.copy(camera.position)
        drawClock+=retryWindow
      }else drawClock++
    }
    // Rotating in place changes the frustum but not the projection of a
    // static box onto a wall from the eye. Keep the two tests separate.
    const stationary=!modeChanged&&x===eye[0]&&y===eye[1]&&z===eye[2]&&clip===near
    if(stationary&&turning)return safe?.blockers
    turning=stationary
    revision++
    pass={}
    near=clip
    camera.position.toArray(eye)
    for(const side of active)side.panels.length=0
    const candidates=stereo?cell?.stereoPanels:cell?.panels
    for (const panel of candidates??panels) {
      // Walking invalidates the projection every frame, so there is no
      // benefit in preparing off-screen walls until the eye stops.
      if(!turning&&!panel.mesh.visible)continue
      const {k,u,v,plane,x,y,X,Y} = panel
      const d = plane-eye[k], distance = Math.abs(d)
      if (distance < near) continue
      const dx = Math.max(0,x-eye[u],eye[u]-X), dy = Math.max(0,y-eye[v],eye[v]-Y)
      const r2 = distance*distance+dx*dx+dy*dy
      // Include more distant sills when looking through the house towards
      // the garden. Each one can hide a large area of ground behind it.
      const threshold=k===1&&d>0 ? .009 : .04
      let inset=.005
      const projected=(X-x)*(Y-y)*distance
      if(r2>144||projected<threshold*r2*Math.sqrt(r2)){
        // Distant walls, slabs and split wall triangles can also hide
        // furniture from across the street. Keep a stereo margin on every
        // edge, including the diagonal shared by two separate chunks.
        if(!stereo||r2>900||projected<.001*r2*Math.sqrt(r2))continue
        const span=Math.max(X-eye[u],eye[u]-x,Y-eye[v],eye[v]-y)
        inset+=.05*(1+span/distance)
        if(X-x<=2*inset||Y-y<=2*inset)continue
      }
      panel.pass=pass
      panel.depth = distance+.02
      panel.left = (x+inset-eye[u])/distance
      panel.right = (X-inset-eye[u])/distance
      panel.bottom = (y+inset-eye[v])/distance
      panel.top = (Y-inset-eye[v])/distance
      if(stereo&&k===1&&!panel.nx){
        const span=Math.max(X-eye[u],eye[u]-x,Y-eye[v],eye[v]-y)
        const margin=.005+.05*(1+span/distance)
        panel.l=(x+margin-eye[u])/distance
        panel.r=(X-margin-eye[u])/distance
        panel.b=(y+margin-eye[v])/distance
        panel.t=(Y-margin-eye[v])/distance
      }else{panel.l=0;panel.r=0;panel.b=0;panel.t=0}
      if(panel.nx){
        // The two normalized distances from the right-angle corner must
        // sum to less than one. Inset the diagonal as well as the legs.
        const {nx,ny}=panel
        const a=(nx<0?X:x)-eye[u],b=(ny<0?Y:y)-eye[v]
        panel.diagonal=(1+nx*a+ny*b-inset*(Math.abs(nx)+Math.abs(ny)))/distance
      }
      active[2*k+(d<0?1:0)].panels.push(panel)
    }
    for(const {panels,bins} of active){
      if(!panels.length)continue
      panels.sort(nearest)
      for(const cell of bins)cell.count=0
      for(const panel of panels){
        const l=bin(panel.left,1),r=bin(panel.right,1),t=bin(panel.top,1)
        for(let j=bin(panel.bottom,1);j<=t;j++)for(let i=l;i<=r;i++){
          const cell=bins[j*binsPerAxis+i]
          cell.items[cell.count++]=panel
        }
      }
    }
    return safe?.blockers
  }
  function hit(panel,front,back,x,X,y,Y){
    const {left,right,bottom,top}=panel
    if(x<=left*(left>0?back:front)||X>=right*(right<0?back:front)||
       y<=bottom*(bottom>0?back:front)||Y>=top*(top<0?back:front))return false
    if(!panel.nx)return true
    const {nx,ny,diagonal}=panel
    return nx*(nx<0?x:X)+ny*(ny<0?y:Y)<diagonal*(diagonal<0?back:front)
  }
  function behind(side,front,back,x,X,y,Y) {
    if(!side.panels.length||front<=side.panels[0].depth)return false
    const depth=front+back
    const {items,count}=side.bins[bin(y+Y,depth)*binsPerAxis+bin(x+X,depth)]
    for(let i=0;i<count;i++){
      const panel=items[i]
      if(front<=panel.depth)break
      if(hit(panel,front,back,x,X,y,Y))return panel
    }
    return false
  }
  // Cover the entire angular footprint with opaque rectangles. A panel
  // covering the lower left corner leaves at most two strips to prove.
  // Never bridge even a subpixel crack. Give up on complex silhouettes.
  function tiled(side,front,l,r,b,t,remaining){
    const {items,count}=side.bins[bin(b,1)*binsPerAxis+bin(l,1)]
    let right=l,top=b
    for(let i=0;i<count;i++){
      const p=items[i]
      if(front<=p.depth)break
      if(p.nx||p.depth<=near+.07||p.l>=l||p.b>=b||p.r<=l||p.t<=b||!p.mesh.visible)continue
      if(p.r>r&&p.t>t)return true
      if(p.r>=right&&p.t>=top){right=p.r;top=p.t}
    }
    if(!remaining||right===l)return false
    return (right>r||tiled(side,front,right,r,b,t,remaining-1))&&
      (top>t||tiled(side,front,l,Math.min(r,right),top,t,remaining-1))
  }
  function throughWalls(side,front,back,x,X,y,Y){
    if(side.panels.length<2||front<=side.panels[0].depth)return false
    return tiled(side,front,x/(x<0?front:back),X/(X>0?front:back),
      y/(y<0?front:back),Y/(Y>0?front:back),3)
  }
  function walls(x,X,y,Y,z,Z){
    return y>3&&throughWalls(active[2],y,Y,z,Z,x,X)||Y< -3&&throughWalls(active[3],-Y,-y,z,Z,x,X)
  }
  function hidden(item,lo,hi,moving) {
    if(stereo&&!moving&&item.drawUntil>drawClock)return false
    // Refine the set lazily for immutable submeshes and plant cells.
    // A hit from the current eye alone never excludes a whole camera cell.
    if(tileKey!==undefined&&!moving&&item.portalKey===tileKey&&item.portalBlocker?.visible)return true
    const last=item.blocker
    if(item.occlusionRevision===revision)return last&&last.mesh.visible
    // Walking often keeps the same occluder. Test it against this frame's
    // projection before searching the other panels in the bin.
    if(last&&last.pass===pass&&!turning&&item.portalKey===tileKey){
      const {k,u,v,plane}=last
      const front=plane>eye[k]?lo[k]-eye[k]:eye[k]-hi[k]
      if(front>last.depth){
        const back=plane>eye[k]?hi[k]-eye[k]:eye[k]-lo[k]
        if(hit(last,front,back,lo[u]-eye[u],hi[u]-eye[u],lo[v]-eye[v],hi[v]-eye[v])){
          item.occlusionRevision=revision
          return true
        }
      }
    }
    const x=lo[0]-eye[0],X=hi[0]-eye[0],y=lo[1]-eye[1],Y=hi[1]-eye[1],z=lo[2]-eye[2],Z=hi[2]-eye[2]
    item.occlusionRevision=revision
    const blocker=(y>0&&behind(active[2],y,Y,z,Z,x,X)) || (Y<0&&behind(active[3],-Y,-y,z,Z,x,X)) ||
      (x>0&&behind(active[0],x,X,y,Y,z,Z)) || (X<0&&behind(active[1],-X,-x,y,Y,z,Z)) ||
      (z>0&&behind(active[4],z,Z,x,X,y,Y)) || (Z<0&&behind(active[5],-Z,-z,x,X,y,Y))
    item.blocker=blocker
    if(!blocker){
      // Limit the extra search to whole meshes, sectors and groups of cells.
      if(stereo&&(item.m||item.items||item.cells||moving)&&walls(x,X,y,Y,z,Z)){
        item.occlusionRevision=-1
        return true
      }
      if(stereo&&!moving)item.drawUntil=drawClock+retryWindow-(stagger++&7)
      return false
    }
    if(tileKey!==undefined&&!moving&&item.portalKey!==tileKey){
      item.portalKey=tileKey
      item.portalBlocker=blocker.portal&&covers(blocker.portal,lo,hi)?blocker.mesh:null
    }
    return !turning||blocker.mesh.visible
  }
  // A wide box may be hidden by several walls or partly outside the eye
  // frusta. Split the longest edge and require a proof for EVERY piece.
  // Static splits retain their occlusion history, moving leaves never do.
  function coveredParts(item,frustum,depth){
    const [a,b]=portalParts(item)
    if(!a.box){
      a.box=new Box3(new Vector3(...a.lo),new Vector3(...a.hi))
      b.box=new Box3(new Vector3(...b.lo),new Vector3(...b.hi))
    }
    return coveredBox(a,frustum,depth)&&coveredBox(b,frustum,depth)
  }
  function coveredBox(item,frustum,depth){
    return !frustum.intersectsBox(item.box)||hidden(item,item.lo,item.hi)||
      depth>1&&coveredParts(item,frustum,depth-1)
  }
  function occluded(item,lo,hi,moving,frustum){
    if(hidden(item,lo,hi,moving))return true
    if(!stereo||moving||item.ranges)return false
    const g=item.m.geometry
    if((g.index?.count??g.attributes.position.count)<1200)return false
    return coveredParts(item.xrBounds??={lo,hi},frustum,2)
  }
  function blocked(item){
    if(hidden(item,item.lo,item.hi))return true
    if(!detailed)return false
    const [a,b]=portalParts(item)
    return hidden(a,a.lo,a.hi)&&hidden(b,b.lo,b.hi)
  }
  const changed = []
  function covered(parts,frustum){
    for(let i=0;i<parts.length;i++){
      const part=parts[i],tile=part.tile
      // Hundreds of ivy strips can share the same cell. Test the union
      // once per frame, refining only cells that intersect an opening.
      if(tile){
        if(tile.frame!==frame){
          tile.frame=frame
          tile.skip=!frustum.intersectsBox(tile.box)||hidden(tile,tile.lo,tile.hi)
        }
        if(tile.skip)continue
      }
      if(frustum.intersectsBox(part.box)&&!hidden(part,part.lo,part.hi)){
        // Try the last visible part first on the next frame.
        parts[i]=parts[0];parts[0]=part
        return false
      }
    }
    return true
  }
  // Only drop cells entirely beyond the vertex shader's blade transition.
  // A change of resolution invalidates that test even when standing still.
  function hiddenXR(item,lo,hi){
    if(item.onlyGrass){
      const dx=Math.max(0,lo[0]-eye[0],eye[0]-hi[0])
      const dy=Math.max(0,lo[1]-eye[1],eye[1]-hi[1])
      if(dx*dx+dy*dy>lawnRadiusSq)return true
    }
    return item.drawUntil>drawClock?false:hidden(item,lo,hi)
  }
  function trim(cluster,frustum,travel,shadow=false) {
    const {m,fast} = cluster
    const g = m.geometry
    const base=travel&&fast?fast.ranges:cluster.ranges
    const fine=detailed===2&&!shadow&&base?.fine
    const ranges=fine||(detailed&&!shadow&&base?.detail?base.detail:base)
    const gap=shadow?1024:stereo?384:fine?512:base?.detail&&ranges!==base?1024:2048
    cluster.fullCount=g.drawRange.count
    cluster.fullStart=g.drawRange.start
    if(travel&&fast)g.setDrawRange(fast.start,fast.count)
    changed.push(cluster)
    if(stereo&&!shadow&&cluster.tree){
      cluster.sourceIndex=g.index
      if(!filterIndices(cluster.tree,g,frustum,hidden,true))cluster.sourceIndex=undefined
      return
    }
    if(!ranges)return
    if(detailed===2&&!shadow&&base.spatial){
      cluster.sourceIndex=g.index
      if(filterIndices(base.spatial,g,frustum,lawnRadiusSq===undefined?hidden:hiddenXR,stereo))return
      cluster.sourceIndex=undefined
    }
    let group
    for(const range of ranges){
      if(!shadow&&range.parts){
        if(covered(range.parts,frustum))continue
      }else if(!frustum.intersectsBox(range.box)||!shadow&&hidden(range,range.lo,range.hi))continue
      if(!group||range.start-group.start-group.count>=3*gap){
        group=range.group??={start:range.start,count:0,materialIndex:0,visibilityRun:true}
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
      if(cluster.sourceIndex!==undefined){
        m.geometry.setIndex(cluster.sourceIndex)
        cluster.sourceIndex=undefined
      }
      m.geometry.setDrawRange(cluster.fullStart,fullCount)
      if(material){
        m.material=material[0]
        m.geometry.groups.length=0
      }
    }
    changed.length=0
  }
  return {prepare,hidden,occluded,blocked,trim,restore}
}
