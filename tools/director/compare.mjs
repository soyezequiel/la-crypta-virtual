import {PNG} from 'pngjs'

export function compare(before,after,original,current){
  const a=PNG.sync.read(original),b=PNG.sync.read(current)
  if(a.width!==b.width||a.height!==b.height)throw Error('Resoluciones distintas')
  let count=0
  for(let i=0;i<b.data.length;i+=4){
    const changed=[0,1,2].some(c=>Math.abs(a.data[i+c]-b.data[i+c])>24)
    if(changed)count++
    b.data[i]=changed?255:b.data[i]>>2
    b.data[i+1]=changed?52:b.data[i+1]>>2
    b.data[i+2]=changed?100:b.data[i+2]>>2
  }
  const alerts=[]
  if(before.level!==null&&after.level===null)alerts.push('Nueva obstrucción')
  if(before.level!==after.level&&after.level!==null)alerts.push('Cambió el piso transitable')
  if(before.quality!==after.quality)alerts.push('Calidad distinta')
  for(const key of ['intervalMs','cpuMs','calls','triangles']){
    if(after[key]>before[key]*1.25+(key.endsWith('Ms')?2:0))alerts.push('Aumentó '+key)
  }
  const percent=Math.round(10000*count/(b.width*b.height))/100
  return {diff:PNG.sync.write(b),percent,alerts}
}
