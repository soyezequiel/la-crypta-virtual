// The landing is part of several quantized house batches. Remove only the
// panel above the winders, keeping the adjacent floor and the stair treads.
// Use the same cut on the full and moving-camera index buffers.
export function openLanding(c,hi,vertices){
  const [x0,y0,z0]=c.lo
  if(x0>9.05||hi[0]<7.95||y0>11.14||hi[1]<10.10||z0>7.05||hi[2]<5.90)return
  const [sx,sy,sz]=c.size.map(v=>v/65535)
  const panel=new Uint8Array(vertices.length/10)
  let found=false
  for(let k=0;k<vertices.length;k+=10){
    const x=x0+sx*vertices[k],y=y0+sy*vertices[k+1],z=z0+sz*vertices[k+2]
    const material=vertices[k+3]
    if(x>=7.9498&&x<=9.0352&&y>=10.1058&&y<=11.1102&&z>=5.9038&&z<=6.0842&&
       (material===14||material===94||material>=126&&material<=132)){
      panel[k/10]=1
      found=true
    }
    // Shorten the straight handrail and move its last nine balusters to
    // the parallel section around the new opening.
    if(material===16&&Math.abs(x-9.008)<.038&&z>6.977&&z<7.051&&y>11.11&&y<11.136)
      vertices[k+1]-=Math.round(1.036/sy)
    if(material===84&&Math.abs(x-9.008)<.019&&y>10.15&&y<11.126&&z>6.084&&z<6.997)
      vertices[k]-=Math.round(.958/sx)
  }
  if(!found)return
  return indices=>{
    let end=0
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],d=indices[i+2]
      if(panel[a]&&panel[b]&&panel[d])continue
      indices[end++]=a
      indices[end++]=b
      indices[end++]=d
    }
    return indices.subarray(0,end)
  }
}
