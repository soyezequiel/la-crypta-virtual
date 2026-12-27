// Time the main thread separately from WebGL. Driver waits can be part of
// submission time. Never add these numbers to the parallel GPU measurements.
export function frameProbe(gl){
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const pending=[]
  let sample,begin,last,active,measure
  function clear(){
    for(const {query} of pending)gl.deleteQuery(query)
    pending.length=0
    sample=null
  }
  function poll(){
    if(!pending.length)return
    if(!gl.getQueryParameter(pending[0].query,gl.QUERY_RESULT_AVAILABLE))return
    if(gl.getParameter(timer.GPU_DISJOINT_EXT)){clear();return}
    while(pending.length&&gl.getQueryParameter(pending[0].query,gl.QUERY_RESULT_AVAILABLE)){
      const {query,key,target}=pending.shift()
      const ms=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
      if(Number.isFinite(ms)&&ms>=0)target[key]=ms
      gl.deleteQuery(query)
    }
  }
  function mark(key){
    const now=performance.now()
    sample[key]=(sample[key]||0)+now-last
    last=now
  }
  return {
    clear,poll,mark,
    start(index){
      // A bounded queue, one frame in five, results read on later frames.
      measure=timer&&index%5===0&&pending.length<16
      sample={gpu:{}}
      begin=last=performance.now()
    },
    beginGPU(key){
      if(!measure)return
      const query=gl.createQuery()
      if(!query)return
      gl.beginQuery(timer.TIME_ELAPSED_EXT,query)
      active={query,key,target:sample.gpu}
    },
    endGPU(){
      if(!active)return
      gl.endQuery(timer.TIME_ELAPSED_EXT)
      pending.push(active)
      active=null
    },
    scene(calls,triangles){
      mark('scene')
      Object.assign(sample,{calls,triangles})
    },
    finish(drew){
      mark('post')
      sample.cpu=last-begin
      if(!drew)sample=null
    },
    take(){
      const result=sample
      sample=null
      return result
    }
  }
}

export const stages={
  audio:'sonido',simulation:'física y objetos',world:'mundo y efectos',
  visibility:'visibilidad y preparación',mirrors:'espejos',scene:'envío de escena',post:'envío de efectos'
}
function stats(values){
  values.sort((a,b)=>a-b)
  const at=p=>values[Math.ceil(values.length*p)-1]
  return {median:at(.5),p95:at(.95),max:at(1)}
}
export function summarize(name,size,samples){
  const count=samples.length
  const intervals=samples.map(s=>s.interval)
  const duration=intervals.reduce((a,b)=>a+b,0)
  const gpu=samples.map(s=>s.gpu).filter(g=>g.scene+g.post>0&&Number.isFinite(g.scene+g.post))
  const timings=Object.fromEntries(['cpu',...Object.keys(stages)].map(key=>
    [key,stats(samples.map(s=>s[key]??0))]))
  const avg=key=>Math.round(samples.reduce((n,s)=>n+s[key],0)/count)
  return {name,size,count,duration,fps:1000*count/duration,...stats(intervals),
    slow:intervals.filter(t=>t>20).length,stalls:intervals.filter(t=>t>50).length,
    calls:avg('calls'),triangles:avg('triangles'),timings,
    gpu:gpu.length>=3?{count:gpu.length,scene:stats(gpu.map(g=>g.scene)),
      post:stats(gpu.map(g=>g.post)),total:stats(gpu.map(g=>g.scene+g.post))}:null}
}

// Allow small timestamp jitter around a 60 Hz refresh.
export const meetsTarget=r=>r.fps>=59&&r.p95<=18
export const worstRoute=rows=>rows.reduce((a,b)=>{
  if(meetsTarget(a)!==meetsTarget(b))return meetsTarget(a)?b:a
  return a.fps===b.fps?(a.p95>b.p95?a:b):a.fps<b.fps?a:b
})

function improved(original,test){
  return test&&(test.fps>=original.fps*1.15&&test.fps-original.fps>=3||
    original.p95>20&&test.p95<=original.p95*.75&&test.fps>=original.fps*.98)
}
export function diagnose(row,{baseline,raw,replay}={}){
  const {fps,p95,timings:t,gpu}=row
  const field=fps>=55&&p95>20?'p95':'median'
  const top=Object.keys(stages).sort((a,b)=>t[b][field]-t[a][field])[0]
  const main=t.cpu[field],busy=main>=1000/60
  const gpuBusy=gpu&&gpu.total[field]>=1000/60
  if(row.count<15)return 'Muy pocas muestras. Repetí la prueba con la pestaña activa.'
  if(meetsTarget(row))return 'Ritmo cercano a 60 FPS o superior. No se detectó un límite sostenido.'
  const notes=[]
  if(baseline<56){
    notes.push('Incluso en pausa el navegador quedó por debajo de 60 FPS. Revisá el ahorro de batería y probá otro navegador.')
  }
  if(gpuBusy){
    const pass=gpu.scene[field]>=gpu.post[field]?'la escena 3D':'los efectos finales'
    notes.push('La GPU supera 16,7 ms. Predomina '+pass+'.')
  }
  if(improved(row,raw))notes.push('Los efectos finales son un posible cuello de botella.')
  if(improved(row,replay))notes.push('Mejora al bajar la resolución. Conviene reducir el costo por píxel.')
  if(busy){
    const submission=top==='scene'||top==='post'||top==='mirrors'
    notes.push('Hilo principal lento. Predomina '+stages[top]+(submission?' (puede incluir espera gráfica).':'.'))
  }
  if(!notes.length){
    if(fps>=55)notes.push('Hay tirones sin causa aislada.')
    else notes.push('Límite sin aislar. Compará navegadores y revisá el ahorro de batería.')
  }
  return notes.join(' ')
}
