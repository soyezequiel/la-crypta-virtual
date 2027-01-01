// The counter crosses two packed batches. Keep its right end and the
// full-size laptop fixed, leaving the aisle on the gallery side.
const left=1.15,right=2.536
const scale=(right-left)/(right-.34)

export function fitReception({lo,size,glass,leaf},hi,v){
  if(glass||leaf||lo[0]>2.84||hi[0]<.27||lo[1]>12.86||hi[1]<8.78||lo[2]>2.89||hi[2]<.03)return
  const [sx,sy,sz]=size.map(n=>n/65535)
  for(let i=0;i<v.length;i+=10){
    const m=v[i+3]
    if(m!==16&&m!==20&&m!==125&&m!==136&&m!==72&&m!==9)continue
    const x=lo[0]+sx*v[i],y=lo[1]+sy*v[i+1],z=lo[2]+sz*v[i+2]
    if(m===72){
      // Flatten the bevelled soffit up to the hall plaster at 2.912 m.
      // The side walls use the same finish, with a separate edge at 2.637.
      if(x<.269||x>2.839||y<8.779||y>12.861)continue
      const bottom=z>2.624&&z<2.632
      if(!bottom&&!(z>2.660&&z<2.668))continue
      v[i+2]=Math.round(((bottom?2.912:2.954)-lo[2])/sz)
      if(bottom){
        // Packed normal (0,0,-1), retaining the lightmap flag.
        v[i+6]=0x8080
        v[i+7]&=0xff00
      }
      if(y<8.781)v[i+1]=Math.round((8.05-lo[1])/sy)
      if(x>2.81)v[i]+=Math.round(.023/sx)
    }else if(m===9){
      // Seat the existing light flush against the new ceiling.
      if(x>1.18&&x<1.52&&y>10.68&&y<10.88&&z>2.83&&z<2.89)v[i+2]+=Math.round(.024/sz)
    }else if(x>.339&&x<2.537&&y>11.35&&y<12.01&&z>.029&&z<1.065){
      v[i]=Math.round((right+(x-right)*scale-lo[0])/sx)
    }
  }
}

// The precomputed walk grid includes the old counter. Insert ground level
// only in the new aisle, retaining the upstairs spans and their headroom.
export function openReceptionAisle({spans,clearance}){
  const radius=.20
  const start=Math.round((11.36-radius+11)*25),end=Math.ceil((12.006+radius+11)*25)
  const first=Math.ceil((.4+radius+1)*25),last=Math.floor((left-radius+1)*25)
  for(let row=start;row<=end;row++){
    for(let col=first;col<=last;col++){
      const i=(row*300+col)*5
      if(spans[i]===10||spans[i+4])continue
      spans.copyWithin(i+1,i,i+4)
      clearance.copyWithin(i+1,i,i+4)
      spans[i]=10
      clearance[i]=15
    }
  }
}
