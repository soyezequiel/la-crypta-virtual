// Filter the original fittings in the base and motion index buffers alike.
export function refitDoors({lo,size,leaf},hi,v){
  const street=leaf==='streetL'||leaf==='streetR'
  const wall=!leaf&&lo[0]<.06&&hi[0]>-.14&&lo[1]<.43&&hi[1]>-.43
  const arch=!leaf&&lo[0]<3.11&&hi[0]>2.85&&lo[1]<2.61&&hi[1]>1.68&&lo[2]<2.07&&hi[2]>1.85
  const logo=!leaf&&lo[0]<4.66&&hi[0]>5.52&&lo[1]<0&&hi[1]>-.049&&lo[2]<2.69&&hi[2]>1.84
  if(!leaf&&!wall&&!arch&&!logo)return
  const remove=new Uint8Array(v.length/10)
  let changed=false
  for(let i=0;i<v.length;i+=10){
    const mat=v[i+3]
    const x=lo[0]+size[0]*v[i]/65535
    if(street)break
    const y=lo[1]+size[1]*v[i+1]/65535,z=lo[2]+size[2]*v[i+2]/65535
    // Both chunks of the backing move with the sign. The back edge reaches
    // y=.009, just short of the limestone at y=.010.
    if(logo&&mat===39&&x>4.65&&x<5.53&&y>-.05&&y<.01&&z>1.83&&z<2.7)
      v[i]=Math.round((x-.58-lo[0])*65535/size[0])
    if(leaf?(mat===76||(leaf==='glass'||leaf==='patio')&&mat===39||leaf==='wash'&&mat===11):
      wall&&[8,28,106].includes(mat)&&x>-.14&&x<.06&&Math.abs(y)<.42&&z>.78||
      arch&&mat===9&&x>2.859&&x<3.10&&y>1.679&&y<2.596&&z>=1.859&&z<=2.068){
      changed=true
      remove[i/10]=1
    }
  }
  if(street){
    const old=lo[0],length=size[0]
    if(leaf==='streetL')size[0]=1.773-old
    else{lo[0]=1.777;size[0]=old+length-lo[0]}
    hi[0]=lo[0]+size[0]
    for(let i=0;i<v.length;i+=10){
      const x=old+length*v[i]/65535
      const end=leaf==='streetL'?x>1.745:x<1.803
      v[i]=end?(leaf==='streetL'?65535:0):Math.round((x-lo[0])*65535/size[0])
    }
  }
  if(changed)return indices=>{
    let count=0
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      if(remove[a]&&remove[b]&&remove[c])continue
      indices[count++]=a;indices[count++]=b;indices[count++]=c
    }
    return indices.subarray(0,count)
  }
}
