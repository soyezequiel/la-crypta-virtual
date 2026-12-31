// A supported display mode is only a target. Always measure delivery
// independently and use the actual negotiated rate for frame budgets.
export async function prefer90Hz(session){
  if(session.frameRate===90||!session.supportedFrameRates?.includes(90)||
     typeof session.updateTargetFrameRate!=='function')return
  try{await session.updateTargetFrameRate(90)}
  catch{ /* The OS can deny a switch, e.g. during a power saving mode. */ }
}

// Callback intervals and CPU submission times. GPU/compositor timings
// must be measured on the headset, separately.
export function frameBudget(session,clock=()=>performance.now()){
  const names=['interval','tracking','simulation','visibility','reflections','selection','world','composite','cpu']
  const history=Object.fromEntries(names.map(name=>[name,new Float32Array(360)]))
  let start,stamp,last,cursor=0,count=0,elapsed=0,frames=0,clear=0,missed=0
  const hz=()=>session.frameRate>0?session.frameRate:72
  const stats={scale:.99,pressure:0,eyeWidth:0,eyeHeight:0,samples:0,worldCalls:0,worldTriangles:0,
    reflections:[{},{}],begin,mark,finish,report,pause(){last=undefined}}
  function begin(now){
    const dt=now-last
    last=now
    start=stamp=clock()
    if(!(dt>0&&dt<1000)){
      elapsed=frames=clear=0
      history.interval[cursor]=0
      return
    }
    history.interval[cursor]=dt
    const budget=1000/hz()
    elapsed+=dt
    frames++
    missed+=Math.max(0,Math.round(dt/budget)-1)
    if(elapsed<850)return
    // Reduce background geometry first. Only restore detail after three
    // consecutive good windows. Keep the atlas allocation unchanged.
    const delivered=frames*budget/elapsed
    if(delivered<.945){
      clear=0
      if(stats.pressure<1)stats.pressure++
      else {
        stats.pressure=2
        stats.scale=Math.max(.84,stats.scale-(delivered<.73?.05:.025))
      }
    }else if(delivered>.993){
      if(++clear>=3){
        clear=0
        if(stats.scale<1)stats.scale=Math.min(1,stats.scale+.025)
        else if(stats.pressure>0)stats.pressure--
      }
    }else clear=0
    frames=elapsed=0
  }
  function mark(name){
    const now=clock()
    history[name][cursor]=now-stamp
    stamp=now
  }
  function finish(){
    mark('composite')
    history.cpu[cursor]=stamp-start
    cursor=(cursor+1)%history.cpu.length
    count=Math.min(history.cpu.length,count+1)
  }
  function report(){
    const ms={}
    for(const name of names){
      const data=history[name].slice(0,count).sort()
      const read=q=>+(data[Math.max(0,Math.ceil(data.length*q)-1)]||0).toFixed(2)
      ms[name]={p50:read(.5),p95:read(.95),p99:read(.99)}
    }
    const intervals=history.interval.slice(0,count).filter(x=>x>0)
    return {hz:hz(),assumedHz:!session.frameRate,appFPS:Math.round(1000*intervals.length/(intervals.reduce((a,b)=>a+b,0)||1)),
      estimatedMisses:missed,ms,scale:stats.scale,pressure:stats.pressure,
      perEye:[stats.eyeWidth,stats.eyeHeight],samples:stats.samples,multiview:!!stats.multiview,lastGrab:stats.lastGrab,gpu:stats.gpu?.report(),
      world:[stats.worldCalls,stats.worldTriangles],reflections:stats.reflections.map(r=>({...r}))}
  }
  return stats
}

// Optional timing of the actual eye passes. Never wait for a result or
// reuse a query until the driver has finished it. A disjoint invalidates
// all outstanding readings, including the most recent moving average.
export function gpuTimer(gl){
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if(!ext)return
  const free=[],pending=[],ms=[]
  let active
  function discard(){
    for(const q of pending)gl.deleteQuery(q)
    pending.length=ms.length=0
  }
  function end(){
    if(!active)return
    gl.endQuery(ext.TIME_ELAPSED_EXT)
    pending.push(active)
    active=null
  }
  function begin(){
    if(gl.getParameter(ext.GPU_DISJOINT_EXT))discard()
    while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
      const q=pending.shift()
      ms.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
      if(ms.length>120)ms.shift()
      free.push(q)
    }
    if(active||pending.length>=6||gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY))return
    active=free.pop()||gl.createQuery()
    if(active)gl.beginQuery(ext.TIME_ELAPSED_EXT,active)
  }
  function report(){
    if(!ms.length)return
    const sorted=[...ms].sort((a,b)=>a-b)
    const get=q=>+sorted[Math.ceil(sorted.length*q)-1].toFixed(2)
    return {p50:get(.5),p95:get(.95),p99:get(.99)}
  }
  return {begin,end,report,dispose(){end();discard();for(const q of free)gl.deleteQuery(q);free.length=0}}
}

// Maximum authored error is 5 mm on simplified fixtures. Keep the original
// at arm's length, and use a dead band as the viewer moves about.
export function reducedDetail(item,eye,pixelsPerRadian,pressure,mirror=false){
  if(!item.fast||item.leaf||item.m.userData.keepDetail)return false
  const distance=item.bounds.distanceToPoint(eye)
  const key=mirror?'xrMirrorLow':'xrLow'
  const tolerance=mirror?2.8:[1.2,1.75,2.35][pressure]
  const cutoff=Math.max(mirror?.62:1.12,.005*pixelsPerRadian/tolerance)
  return item[key]=distance>cutoff*(item[key]?.92:1.05)
}

export function multisamples(gl,packed,request){
  if(request!==2&&request!==4)return 0
  const support=fmt=>gl.getInternalformatParameter(gl.RENDERBUFFER,fmt,gl.SAMPLES)??[]
  const colors=support(packed?gl.R11F_G11F_B10F:gl.RGBA16F)
  const depths=support(gl.DEPTH_COMPONENT24)
  return [4,2].find(n=>n<=request&&colors.includes(n)&&depths.includes(n))||0
}
