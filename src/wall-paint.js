import {colors,widths,height,width,slots,inaugural} from './wall-event'
import {signatures} from './ink'
export function strokes(ctx,lines,fraction=1){
 let left=fraction*lines.reduce((n,l)=>n+l.length/2-1,0)
 ctx.lineCap=ctx.lineJoin='round'
 for(const [color,thick,x,y,...rest] of lines){
  if(left<=0)break
  ctx.beginPath()
  ctx.strokeStyle=colors[color]
  ctx.lineWidth=widths[thick]
  ctx.moveTo(x,y)
  ctx.lineTo(x+.01,y)
  left--
  for(let j=0;j<rest.length&&left>0;j+=2,left--)ctx.lineTo(rest[j],rest[j+1])
  ctx.stroke()
 }
}
export function paint(ctx,page,animations=new Map(),time=0){
 ctx.clearRect(0,0,2048,1200)
 page.forEach(({lines,event},i)=>{
  const [x,y]=slots[i]
  const anim=animations.get(event.id)
  const f=anim?Math.min(1,(time-anim.start)/anim.duration):1
  ctx.save()
  ctx.translate(x,y)
  ctx.beginPath()
  ctx.rect(0,0,width,height)
  ctx.clip()
  ctx.scale(width/600,height/300)
  strokes(ctx,lines,f)
  if(inaugural(event.created_at)&&f>=1){
   ctx.fillStyle='#d3940b'
   ctx.font='bold 75px Arial'
   ctx.fillText('★',522,65)
  }
  ctx.restore()
 })
 // Always draw the historical ink above all visitor layers.
 ctx.save()
 signatures(ctx)
 ctx.restore()
}
export function slotAt(u,v,pad=0){
 return slots.findIndex(([x,y])=>u>=x-pad&&u<x+width+pad&&v>=y-pad&&v<y+height+pad)
}
