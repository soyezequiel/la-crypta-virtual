// Fit the patio glazing, grille and stonework to the opening in wall-openings.js.
export function fitGarageWindow({lo,size,leaf,glass},hi,v){
  if(leaf||hi[0]<2.54||lo[0]>4.52||hi[1]<14.65||lo[1]>14.95||hi[2]<1.67||lo[2]>2.46)return
  const center=3.53,origin=lo[0],width=size[0]
  const min=glass?Math.min(origin,center+(Math.max(origin,2.724)-center)*.5):origin
  const extent=hi[0]-min
  for(let i=0;i<v.length;i+=10){
    const m=v[i+3]
    const x=origin+width*v[i]/65535
    let fitted=x
    if(glass?m===28:m===43||m===106||m===135){
      const y=lo[1]+size[1]*v[i+1]/65535,z=lo[2]+size[2]*v[i+2]/65535
      if(x>=2.54&&x<=4.52&&y>=14.65&&y<=14.95&&z>=1.67&&z<=2.46){
        const delta=x-center,d=Math.abs(delta)
        // Preserve the width of the carved jambs while shortening the rails.
        const span=m===106||m===135?Math.max(d*.467,d-.413):d*.5
        fitted=center+Math.sign(delta)*span
      }
    }
    if(fitted!==x||min!==origin)v[i]=Math.round((fitted-min)*65535/extent)
  }
  lo[0]=min
  size[0]=extent
}

// Quantized house meshes may share a batch with unrelated walls. Mark the
// displaced parts once, then filter both the original and motion index lists.
export function refitYard({lo,size,event,leaf,glass},hi,v){
  if(leaf||glass)return
  const gallery=lo[0]<1.7&&hi[0]>.39&&lo[1]<3.09&&hi[1]>2.49&&hi[2]>5.45&&lo[2]<6.7
  const court=lo[0]<9.6&&hi[0]>.24&&lo[1]<18.4&&hi[1]>15.15&&lo[2]<2.98
  const planter=lo[0]<1.1&&hi[0]>.5&&lo[1]<27.1&&hi[1]>26.5&&lo[2]<1.8
  const cap=lo[0]<.185&&hi[0]>-.185&&hi[1]>32.16&&lo[1]<36.39&&hi[2]>3&&lo[2]<3.07
  const garland=event&&hi[1]>32.8&&lo[1]<32.87&&hi[2]>4.1
  if(!(gallery||court||planter||cap||garland))return
  let remove
  for(let i=0;i<v.length;i+=10){
    const m=v[i+3],plant=m===26||m>=59&&m<=71,pot=m===137||m===138||m===151
    if(!plant&&!pot&&m!==135&&!(garland&&(m===39||m===83))&&!(court&&m===0))continue
    const x=lo[0]+size[0]*v[i]/65535,y=lo[1]+size[1]*v[i+1]/65535,z=lo[2]+size[2]*v[i+2]/65535
    if(m===135){
      // The long bevel and end cap are split across multiple batches.
      if(cap&&Math.abs(x)<.181&&y>36.36&&y<36.39&&z>3&&z<3.067){
        if(lo[1]<32.16)v[i+1]=Math.round((32.16-lo[1])*65535/size[1])
        else{
          remove??=new Uint8Array(v.length/10)
          remove[i/10]=1
        }
      }
      continue
    }
    if(m===0&&x>6.77&&x<6.84&&z>1.106&&z<1.16&&(Math.abs(y-14.519)<.04||Math.abs(y-15.625)<.04)||
       garland&&(m===39||m===83)&&y>32.79&&y<32.87&&z>4.1||
       gallery&&x>.39&&x<1.68&&y>2.49&&y<3.09&&z>5.45&&z<6.7&&(m===138||plant)||
       pot&&z>=1.36&&z<1.81&&(x>.27&&x<.76&&y>17.8&&y<18.25||
          x>.52&&x<1.01&&y>26.57&&y<27.01||x>5.26&&x<6.28&&y>15.18&&y<18.2)||
       plant&&court&&(x>8.85&&x<9.87&&y>17.71&&y<18.16&&z<.37||
          x>5.14&&x<6.39&&z>1.54&&z<2.22&&
          (Math.hypot(x-5.518,y-15.4)<.385||Math.hypot(x-5.77,y-16.974)<.385||
           Math.hypot(x-5.62,y-17.57)<.385||Math.hypot(x-6.032,y-17.979)<.385))){
      remove??=new Uint8Array(v.length/10)
      remove[i/10]=1
    }
  }
  if(!remove)return
  return index=>{
    let end=0
    for(let i=0;i<index.length;i+=3){
      if(remove[index[i]]||remove[index[i+1]]||remove[index[i+2]])continue
      index[end++]=index[i]
      index[end++]=index[i+1]
      index[end++]=index[i+2]
    }
    return index.subarray(0,end)
  }
}
