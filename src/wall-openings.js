// World-space limits of the reveals. The walls are shared with other rooms
// and, in a few places, both faces belong to different packed batches.
const cuts=[
  // Fan collar, bedroom casement and reception window.
  [[9.272,3.39,1.802],[9.708,3.59,2.238],[14,73]],
  [[6.31,6.035,1.1],[6.50,6.487,2.152],[14]],
  [[.758,12.804,1.734],[1.606,13.212,2.438],[72,73]],
  [[1.744,12.804,1.734],[2.592,13.212,2.438],[72,73]],
  // The inner and outer windows share the open light well. Clear the brick
  // backing under the exterior bars, and the diagonal return on its left.
  [[2.16,13.23,1.736],[2.49,14.765,2.434],[73]],
  [[3.13,14.766,1.76],[3.93,14.805,2.378],[73]],
  // Closet recess stops inside the masonry. The street facade stays intact.
  [[9.074,.09,3.392],[9.97,.363,5.482],[14,73]],
  // Old hearth infill, grate and the panelling behind the new firebox.
  [[.485,5.038,3.458],[.90,6.218,4.163],[0,9,45,94,152]]
]

// Subtract a convex opening one half-plane at a time. Emit the outside
// pieces and carry the inside polygon to the next edge. Interpolate the
// lightmap and grain with the position, retaining the packed face normal.
function trim(polygon,planes,emit){
  for(const distance of planes){
    const inside=[],outside=[]
    let a=polygon.at(-1),da=distance(a,0)
    for(const b of polygon){
      const db=distance(b,0)
      if(da*db<0){
        const t=da/(da-db),point=a.slice()
        for(const j of [0,1,2,4,5,8,9])point[j]=Math.round(a[j]+t*(b[j]-a[j]))
        inside.push(point)
        outside.push(point)
      }
      if(db<=0)outside.push(b)
      if(db>=0)inside.push(b)
      a=b
      da=db
    }
    if(outside.length>=3)emit(outside)
    if(inside.length<3)return
    polygon=inside
  }
}

export function wallOpenings({lo,size,leaf,glass},hi,stream){
  if(leaf||glass)return
  const local=[]
  for(const [a,b,materials] of cuts){
    if(a.some((v,j)=>v>=hi[j]||b[j]<=lo[j]))continue
    const planes=[]
    for(let j=0;j<3;j++){
      const at=v=>Math.round((v-lo[j])*65535/size[j])
      const lower=at(a[j]),upper=at(b[j])
      if(a[j]>lo[j])planes.push((v,i)=>v[i+j]-lower)
      if(b[j]<hi[j])planes.push((v,i)=>upper-v[i+j])
    }
    local.push({materials,planes})
  }
  if(local.length)return subtract(stream,local)
}

export function pocketOpenings({lo,size},stream,indices,pockets){
  const [sx,sy,sz]=size.map(n=>n/65535)
  const local=pockets.map(({x,y})=>{
    const planes=[(v,i)=>lo[2]+sz*v[i+2]-3.62]
    for(let k=0;k<20;k++){
      const angle=k*Math.PI/10,c=Math.cos(angle),s=Math.sin(angle)
      const d=.0585+(x-lo[0])*c+(y-lo[1])*s
      planes.push((v,i)=>d-sx*c*v[i]-sy*s*v[i+1])
    }
    return {planes}
  })
  return subtract(stream,local)(indices)
}

function subtract(stream,local){
  // The moving level of detail can reuse the same edges. Keep the original
  // indices stable for meshoptimizer's remap and the other room filters.
  const created=new Map()
  return indices=>{
    const words=stream.array,extra=[],added=[]
    let end=0,changed=false
    function vertex(point){
      if(point.index!==undefined)return point.index
      const key=point.join()
      if(created.has(key))return created.get(key)
      const index=(words.length+extra.length)/10
      created.set(key,index)
      extra.push(...point)
      return index
    }
    function emit(poly){
      for(let j=2;j<poly.length;j++)added.push(vertex(poly[0]),vertex(poly[j-1]),vertex(poly[j]))
    }
    function point(i){
      const p=words.slice(i*10,i*10+10)
      p.index=i
      return p
    }
    // A long face can span several openings. Test its remaining pieces
    // against subsequent cuts before triangulating them.
    function clip(poly,start,mat){
      for(let k=start;k<local.length;k++){
        const {planes,materials}=local[k]
        if(materials&&!materials.includes(mat))continue
        if(planes.some(distance=>poly.every(v=>distance(v,0)<=0)))continue
        trim(poly,planes,part=>clip(part,k+1,mat))
        return
      }
      emit(poly)
    }
    triangles:for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      const mat=words[10*a+3]
      openings:for(let k=0;k<local.length;k++){
        const {planes,materials}=local[k]
        if(materials&&!materials.includes(mat))continue
        for(const distance of planes){
          if(distance(words,10*a)<=0&&distance(words,10*b)<=0&&distance(words,10*c)<=0)continue openings
        }
        trim([point(a),point(b),point(c)],planes,part=>clip(part,k+1,mat))
        changed=true
        continue triangles
      }
      if(changed){
        indices[end]=a;indices[end+1]=b;indices[end+2]=c
      }
      end+=3
    }
    if(!changed)return indices
    if(extra.length){
      const array=new Uint16Array(words.length+extra.length)
      array.set(words)
      array.set(extra,words.length)
      stream.array=array
      stream.count=array.length/10
    }
    const Type=stream.count>=65535?Uint32Array:indices.constructor
    const output=new Type(end+added.length)
    output.set(indices.subarray(0,end))
    output.set(added,end)
    return output
  }
}
