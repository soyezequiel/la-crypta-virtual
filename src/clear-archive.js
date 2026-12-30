// The original shelves, file boxes and blinds share batches with the house.
// Match their materials within the surveyed bounds before constructing either LOD.
export function clearDepot({lo,size,leaf,glass},hi,v){
  if(!glass&&!leaf&&lo[2]<.78&&hi[2]>.14&&lo[0]<4.97&&hi[0]>4.2&&lo[1]<5.89&&hi[1]>5.72){
    // Remove the old ground-floor radiator without disturbing the adjacent baseboards.
    const removed=new Uint8Array(v.length/10)
    let found=false
    for(let i=0;i<v.length;i+=10){
      if(v[i+3]!==9&&v[i+3]!==104)continue
      const x=lo[0]+size[0]*v[i]/65535,y=lo[1]+size[1]*v[i+1]/65535,z=lo[2]+size[2]*v[i+2]/65535
      if(x>4.20&&x<4.97&&y>5.72&&y<5.89&&z>.14&&z<.78){removed[i/10]=1;found=true}
    }
    if(found)return omit(removed)
  }
}
export function clearArchive({lo,size,leaf,glass},hi,v){
  if(leaf||glass||hi[0]<.4||lo[0]>2.64||hi[1]<8.74||lo[1]>13.17||hi[2]<6.08||lo[2]>7.9)return
  const [sx,sy,sz]=size.map(s=>s/65535)
  let remove
  for(let i=0;i<v.length;i+=10){
    const m=v[i+3]
    if(m!==0&&m!==9&&m!==76&&m!==18&&m!==19&&m!==39&&m!==77&&m!==16&&m!==84&&m!==105)continue
    const x=lo[0]+v[i]*sx,y=lo[1]+v[i+1]*sy,z=lo[2]+v[i+2]*sz
    if(z<6.08||z>7.90)continue
    const shelves=x>.4&&x<2.23&&y>8.74&&y<11.36&&(m===18||m===19||m===39||m===77)
    const blind=x>.69&&x<2.59&&y>12.64&&y<12.71&&(m===16||m===84)
    const shutter=m===105&&x>.71&&x<2.57&&y>13.098&&y<13.162&&z>6.65&&z<7.47
    const sash=(m===0||m===9||m===76)&&x>.64&&x<2.64&&y>12.72&&y<12.93&&z>6.15&&z<7.703
    if(shelves||blind||shutter||sash){
      remove??=new Uint8Array(v.length/10)
      remove[i/10]=1
    }
  }
  if(remove)return omit(remove)
}
function omit(remove){
  return indices=>{
    let end=0
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      if(remove[a]&&remove[b]&&remove[c])continue
      indices[end++]=a
      indices[end++]=b
      indices[end++]=c
    }
    return indices.subarray(0,end)
  }
}
