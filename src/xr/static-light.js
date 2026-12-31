// Invariant spiral from the window shadow filter. Retain the sixteen
// sample locations and scale them by the receiver depth in the shader.
export function windowTaps(){
  const taps=new Float32Array(32)
  const f=Math.fround,a=f(-.737),b=f(.676)
  let x=1,y=0
  for(let i=0;i<16;i++){
    const r=f(Math.sqrt(f(i+.1)/16))
    taps[2*i]=x*r
    taps[2*i+1]=y*r
    const next=f(f(a*x)-f(b*y))
    y=f(f(b*x)+f(a*y))
    x=next
  }
  return taps
}

// The first rows of the irradiance atlas contain discrete samples. Copy
// exactly those RGB8 codes into the existing 20-byte vertex stream. UVs
// stay intact for triangles spanning a chart seam and for interaction rays.
// pack.py reserves the high byte of the normal's second word. The last
// two words are otherwise unused except by parquet and printed cloth.
export function bakeSamples(words,pixels,width,rows){
  const limit=(rows+.5)*65535/width
  let baked=0
  for(let i=0;i<words.length;i+=10){
    const y=words[i+5],id=words[i+3]
    if(y>=limit||words[i+7]>=256||words[i+8]||words[i+9]||id===2||id>=126&&id<=132)continue
    const x=words[i+4]
    if(x===65535)continue
    const p=(Math.floor(y*width/65535)*width+Math.floor(x*width/65535))*4
    words[i+7]|=256
    words[i+8]=pixels[p]+256*pixels[p+1]
    words[i+9]=pixels[p+2]
    baked++
  }
  return baked
}

export async function bakeHouseLight(clusters,texture,{width,rows}){
  const image=texture.image
  if(image.width!==width||image.height!==width||texture.flipY)return 0
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=rows+1
  let pixels
  try{
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.drawImage(image,0,0,width,rows+1,0,0,width,rows+1)
    pixels=ctx.getImageData(0,0,width,rows+1).data
  }catch{return 0}
  finally{canvas.width=canvas.height=1}
  const buffers=new Set()
  let count=0,last=performance.now()
  for(const {m} of clusters){
    const {position,atlas,direction,wood}=m.geometry.attributes
    const data=position.data
    if(!data||data.stride!==10||!(data.array instanceof Uint16Array)||buffers.has(data.array)||
       atlas?.data!==data||direction?.data!==data||wood?.data!==data)continue
    buffers.add(data.array)
    count+=bakeSamples(data.array,pixels,width,rows)
    if(performance.now()-last>24){
      await (globalThis.scheduler?.yield?.()??new Promise(r=>setTimeout(r,0)))
      last=performance.now()
    }
  }
  return count
}
