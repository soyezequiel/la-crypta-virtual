import {gameVideo} from './video.js'

// Canvas encodes opaque WebP as a keyframe (VP8). Independent frames allow
// eviction at any timestamp, including between two long pauses in rendering.
function element(id,...parts){
  const payload=new Blob(parts)
  const n=payload.size
  if(n>=0x1000000)throw Error('Video previo demasiado grande')
  return new Blob([Uint8Array.from(id),Uint8Array.of(0x10,n>>16,n>>8,n),payload])
}
const bytes=(...v)=>Uint8Array.of(...v)
function webm(frames,width,height,end){
  const field=(id,value)=>element([id],value)
  const header=element([0x1a,0x45,0xdf,0xa3],
    element([0x42,0x82],'webm'),element([0x42,0x87],bytes(2)),element([0x42,0x85],bytes(2)))
  const duration=new DataView(new ArrayBuffer(8))
  duration.setFloat64(0,end-frames[0].time)
  const info=element([0x15,0x49,0xa9,0x66],element([0x2a,0xd7,0xb1],bytes(15,66,64)),
    element([0x44,0x89],duration),element([0x4d,0x80],'Director'),element([0x57,0x41],'Director'))
  const track=element([0x16,0x54,0xae,0x6b],element([0xae],field(0xd7,bytes(1)),
    element([0x73,0xc5],bytes(1)),field(0x83,bytes(1)),field(0x86,'V_VP8'),
    element([0xe0],field(0xb0,bytes(width>>8,width)),field(0xba,bytes(height>>8,height)))))
  const blocks=frames.map(({time,data})=>{
    const t=Math.round(time-frames[0].time)
    return element([0xa3],bytes(0x81,t>>8,t,0x80),data)
  })
  const cluster=element([0x1f,0x43,0xb6,0x75],field(0xe7,bytes(0)),...blocks)
  return new Blob([header,element([0x18,0x53,0x80,0x67],info,track,cluster)],{type:'video/webm'})
}

export function rollingVideo(){
  let view,pending,failed=false,frames=[],size=0
  function clear(){
    view?.dispose()
    view=null
    frames=[]
    size=0
    pending=null
    failed=false
  }
  async function encode(source,time){
    const blob=await new Promise(resolve=>source.canvas.toBlob(resolve,'image/webp',.68))
    if(!blob||blob.type!=='image/webp')throw Error('WebP no disponible')
    // Chromium may include VP8X and ALPH chunks even for opaque canvases.
    const header=new DataView(await blob.arrayBuffer())
    let data
    for(let i=12;i+8<=blob.size;){
      const length=header.getUint32(i+4,true)
      if(header.getUint32(i)===0x56503820&&i+8+length<=blob.size){
        data=blob.slice(i+8,i+8+length)
        break
      }
      i+=8+length+(length&1)
    }
    if(!data)throw Error('Formato VP8 no disponible')
    if(source!==view)return
    frames.push({time,data})
    size+=data.size
    while(frames.length&&(time-frames[0].time>10000||size>12e6))size-=frames.shift().data.size
  }
  function frame(gl,x,y,w,h,xr,redraw,overloaded=false){
    if(failed||pending)return
    try{
      if(!view){
        if(!xr&&!redraw)return
        view=gameVideo(xr?448:640,xr?6:8)
        view.start(null,gl,x,y,w,h,xr)
      }
      if(!view.frame(gl,x,y,w,h,redraw,overloaded?400:0))return
      const source=view
      pending=encode(source,performance.now()).catch(()=>{if(view===source)failed=true})
        .finally(()=>{if(view===source)pending=null})
    }catch{failed=true}
  }
  function snapshot(){
    const now=performance.now()
    const saved=frames.filter(f=>now-f.time<=10000)
    if(!saved.length)return null
    const {width,height}=view.canvas
    return {blob:webm(saved,width,height,now),duration:Math.round(now-saved[0].time),frames:saved.length}
  }
  return {clear,frame,snapshot}
}
