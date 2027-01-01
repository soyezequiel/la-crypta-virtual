import * as T from 'three'

const sources=[
  [/Billar · Guía/,'pool-aim.js · projector'],
  [/Billar · Taco/,'pool-aim.js · cueStick'],
  [/Hogar tallado/,'heritage.js · fireplace'],
  [/Cristalero de nogal/,'heritage.js · cabinet'],
  [/Guardarropa del zaguán/,'vestibule.js · coatCloset'],
  [/Metegol/i,'metegol.js · metegol'],
  [/canilla|chorro/i,'plumbing.js · faucet'],
  [/billar|tronera/i,'billiards.js · billiards']
]
export function identity(registry,m,object,instanceId,solid){
  for(let node=m;node;node=node.parent){
    const entry=registry.get(node)
    if(entry)return entry
  }
  if(m.userData.houseChunk!=null)return {
    id:'house/'+m.userData.houseChunk,label:m.name||'Casa · Sector '+m.userData.houseChunk,source:'src/house.js · buildHouse'
  }
  const matrix=m.matrixWorld.elements
  const slot=matrix.slice(12,15).map(x=>Math.round(x*1000)).join(',')
  const name=m.name||m.parent?.name
  const label=(name||object)+(instanceId!=null?' #'+instanceId:'')
  const source=sources.find(([pattern])=>pattern.test(label))?.[1]
  const a=m.geometry.attributes.position
  const shape=[0,Math.floor(a.count/2),a.count-1].flatMap(i=>[a.getX(i),a.getY(i),a.getZ(i)].map(v=>Math.round(v*1000)))
  const id=[name||'mesh',slot,a.count,shape.join(','),instanceId].join('/')
  return {id,label,source:source?'src/'+source:solid!=null?'src/house.js · buildHouse':undefined,derived:true}
}

function inside(p,polygon){
  let odd=false
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j]
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)odd=!odd
  }
  return odd
}

export function jpeg(canvas,quality=.83){
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Falló la captura')),'image/jpeg',quality))
}
export async function inspect(bitmap,camera,level,lines,pick,game,depth){
  const canvas=document.createElement('canvas')
  canvas.width=Math.min(960,bitmap.width)
  canvas.height=Math.round(canvas.width*bitmap.height/bitmap.width)
  const {width,height}=canvas
  const ctx=canvas.getContext('2d')
  const point=p=>new T.Vector3().fromArray(p).project(camera)
  const project=p=>[(p.x+1)*width/2,(1-p.y)*height/2]
  const draw=()=>ctx.drawImage(bitmap,0,0,width,height)
  const candidates=new Map()
  function add(hit,weight){
    if(!hit)return
    const {id,object,source,material,p,derived}=hit
    if(!candidates.has(id))candidates.set(id,{id,object,source,material,p,derived,score:0})
    candidates.get(id).score+=weight
  }
  for(const line of lines){
    for(const h of line)add(h,1/line.length)
    if(line.length<4)continue
    const polygon=line.map(h=>point(h.p))
    const rect=new T.Box3().setFromPoints(polygon)
    const size=rect.getSize(new T.Vector3())
    if(polygon[0].distanceTo(polygon.at(-1))>size.length()*.42)continue
    for(let y=0;y<7;y++)for(let x=0;x<7;x++){
      const p={x:rect.min.x+(x+.5)*size.x/7,y:rect.min.y+(y+.5)*size.y/7}
      if(inside(p,polygon))add(pick(p,camera),1)
    }
  }
  const targets=[...candidates.values()].sort((a,b)=>b.score-a.score).slice(0,50)
  draw()
  ctx.font='bold 15px system-ui'
  targets.slice(0,12).forEach((entry,i)=>{
    const [x,y]=project(point(entry.p))
    const color='hsl('+i*47+' 90% 68%)'
    ctx.fillStyle=color
    ctx.beginPath();ctx.arc(x,y,11,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#111';ctx.fillText(i+1,x-5,y+5)
    ctx.fillStyle='#111e';ctx.fillRect(4,4+i*23,254,22)
    ctx.fillStyle=color;ctx.fillText((i+1)+'  '+entry.object,10,21+i*23,240)
  })
  // toBlob snapshots the pixels before returning, so we can reuse the canvas.
  const objects=jpeg(canvas)
  draw()
  ctx.lineWidth=3
  function segment(a,b,color){
    const start=point(a),end=point(b)
    if(start.z>1||end.z>1)return
    ctx.strokeStyle=color
    ctx.beginPath();ctx.moveTo(...project(start));ctx.lineTo(...project(end));ctx.stroke()
  }
  for(const b of game.doors.barriers){
    if(b.stored)continue
    segment([b.x,b.y,b.z],[b.x+b.dx,b.y+b.dy,b.z],'#ff664c')
  }
  for(const d of game.doors.list)for(const part of d.parts){
    const t=Math.abs(d.t)
    const a=(Math.sign(d.t)*t*t*(3-2*t)-part.rest)*part.turn*Math.PI/2
    const x=part.x+part.dx*Math.cos(a)-part.dy*Math.sin(a),y=part.y+part.dy*Math.cos(a)+part.dx*Math.sin(a)
    for(const z of [d.floor,d.floor+1,d.floor+2])segment([part.x,part.y,z],[x,y,z],'#ffd460')
  }
  // Sample the same navigation grid used by the walker, including furniture.
  const {walker}=game
  for(let i=-24;i<=24;i++)for(let j=-24;j<=24;j++){
    const x=camera.position.x+i*.12,y=camera.position.y+j*.12
    const z=walker.height(x,y,level)
    const p=point([x,y,(z??level)/25-.38])
    if(p.z>1||Math.abs(p.x)>1||Math.abs(p.y)>1)continue
    const [u,v]=project(p)
    ctx.fillStyle=z===null?'#ff4c44':'#54ffb3'
    ctx.fillRect(u,v,4,4)
  }
  async function encodeDepth(){
    const depthMap=await depth
    if(depthMap)ctx.drawImage(depthMap,0,0,width,height)
    else await rayDepth(ctx,camera,pick,width,height)
    return jpeg(canvas)
  }
  const [objectImage,collision,depthImage]=await Promise.all([objects,jpeg(canvas),encodeDepth()])
  return {targets,objects:objectImage,collision,depth:depthImage}
}

// Keep the sparse ray fallback for drivers without depth readback.
async function rayDepth(ctx,camera,pick,width,height){
  const cols=32,rows=Math.max(10,Math.round(cols*height/width))
  let start=performance.now()
  for(let y=0;y<rows;y++){
    for(let x=0;x<cols;x++){
      const hit=pick({x:(x+.5)*2/cols-1,y:1-(y+.5)*2/rows},camera)
      const d=hit?camera.position.distanceTo(new T.Vector3().fromArray(hit.p)):70
      const gray=Math.round(255/(1+d*.36))
      ctx.fillStyle='rgb('+gray+','+gray+','+gray+')'
      ctx.fillRect(x*width/cols,y*height/rows,width/cols+1,height/rows+1)
    }
    if(performance.now()-start>12){
      await new Promise(resolve=>setTimeout(resolve,0))
      start=performance.now()
    }
  }
}
