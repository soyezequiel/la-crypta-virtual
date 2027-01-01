// A supported display mode is only a target. Always measure delivery
// independently and use the actual negotiated rate for frame budgets.
export async function requestRate(session,hz=72){
  if(session.frameRate===hz||!session.supportedFrameRates?.includes(hz)||
     typeof session.updateTargetFrameRate!=='function')return
  try{await session.updateTargetFrameRate(hz)}
  catch{ /* The OS can deny a switch, e.g. during a power saving mode. */ }
}

export function configureFoveation(layer){
  // Some implementations expose the property but return null for a
  // non-foveated swapchain. A rejected hint must not discard the layer.
  try{
    if(typeof layer.fixedFoveation!=='number')return null
    layer.fixedFoveation=.28
    return layer.fixedFoveation
  }catch{return null}
}

// Briefly reduce shading work on fast turns only if already missing frames.
export function turnScale(metrics,angle){
  const dt=metrics.interval
  if(dt>22&&dt<250&&metrics.pressure===2&&angle>dt*.0011)metrics.turnHold=240
  else if(metrics.turnHold)metrics.turnHold=Math.max(0,metrics.turnHold-(dt||0))
  return metrics.turnHold?Math.min(.64,metrics.scale):metrics.scale
}

// Callback intervals and CPU submission times. GPU/compositor timings
// must be measured on the headset, separately.
export function frameBudget(session,clock=()=>performance.now()){
  const names=['interval','tracking','simulation','visibility','reflections','selection','world','composite','cpu']
  const history=Object.fromEntries(names.map(name=>[name,new Float32Array(360)]))
  let start,stamp,last,cursor=0,count=0,elapsed=0,frames=0,clear=0,missed=0,late=0
  const hz=()=>session.frameRate>0?session.frameRate:72
  const stats={scale:.99,pressure:0,eyeWidth:0,eyeHeight:0,samples:0,worldCalls:0,worldTriangles:0,
    reflections:[{},{}],begin,mark,finish,report,pause(){last=undefined}}
  let measuring=false,skip=false
  function resetWindow(){
    skip=measuring
    count=cursor=missed=0
    stats.gpu?.reset()
  }
  stats.resetWindow=resetWindow
  function begin(now){
    measuring=true
    const dt=now-last
    last=now
    start=stamp=clock()
    if(!(dt>0&&dt<1000)){
      stats.interval=stats.turnHold=0
      elapsed=frames=clear=late=0
      history.interval[cursor]=0
      return
    }
    stats.interval=dt
    history.interval[cursor]=dt
    const budget=1000/hz()
    elapsed+=dt
    frames++
    missed+=Math.max(0,Math.round(dt/budget)-1)
    // At 10 FPS the normal controller would spend several seconds above
    // budget. React to consecutive long frames, never a single pause or
    // the stick itself. Keep the eye textures and tracking rate unchanged.
    late=dt>budget*2.5?late+1:0
    if(late>=2){
      stats.pressure=2
      stats.scale=Math.min(stats.scale,.72)
      clear=elapsed=frames=0
      return
    }
    if(elapsed<850)return
    // Keep background geometry reduced while restoring degraded eye resolution.
    const delivered=frames*budget/elapsed
    if(delivered<.945){
      clear=0
      if(stats.pressure<1)stats.pressure++
      else {
        stats.pressure=2
        if(stats.scale>.84)stats.scale=Math.max(.84,stats.scale-(delivered<.73?.05:.025))
      }
    }else if(delivered>(stats.scale<.84?.975:.987)){
      if(++clear>=(stats.scale<.84?2:3)){
        clear=0
        if(stats.scale<1)stats.scale=Math.min(1,stats.scale+(stats.scale<.84?.04:.025))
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
    measuring=false
    if(skip){skip=false;return}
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
    return {frames:intervals.length,hz:hz(),assumedHz:!session.frameRate,appFPS:Math.round(1000*intervals.length/(intervals.reduce((a,b)=>a+b,0)||1)),
      estimatedMisses:missed,ms,scale:stats.drawScale??stats.scale,pressure:stats.pressure,foveation:stats.foveation,
      perEye:[stats.eyeWidth,stats.eyeHeight],samples:stats.samples,multiview:!!stats.multiview,lastGrab:stats.lastGrab,gpu:stats.gpu?.report(),
      world:[stats.worldCalls,stats.worldTriangles],combined:stats.combined??0,reflections:stats.reflections.map(r=>({...r}))}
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
  return {begin,end,report,reset:discard,dispose(){end();discard();for(const q of free)gl.deleteQuery(q);free.length=0}}
}

// Maximum authored error is 5 mm on simplified fixtures. Keep the original
// at arm's length, and use a dead band as the viewer moves about.
export function reducedDetail(item,eye,pixelsPerRadian,pressure,mirror=false){
  if(!item.fast||item.leaf||item.m.userData.keepDetail)return false
  const distance=item.bounds.distanceToPoint(eye)
  const key=mirror?'xrMirrorLow':'xrLow'
  const tolerance=mirror?2.8:[1.2,1.75,2.35][pressure]
  // Meshoptimizer reports the achieved absolute error for each fixture.
  // Advance the switch only when the extra deviation is subpixel.
  const deviation=item.fast.radius??Math.min(.005/tolerance,(item.fast.error??.005)/.8)
  const cutoff=Math.max(mirror?.62:1.12,deviation*pixelsPerRadian)
  return item[key]=distance>cutoff*(item[key]?.92:1.05)
}

// Leave headroom for oblique views, with the same texel density in both eyes.
// The backing texture never resizes when moving between these tiers.
export function mirrorScale(pixels,limit,previous=1){
  const ratio=pixels/limit
  if(ratio<(previous===.5?.43:.35))return .5
  if(ratio<(previous<1?.65:.55))return .75
  return 1
}

export function multisamples(gl,packed,request){
  if(request!==2&&request!==4)return 0
  const support=fmt=>gl.getInternalformatParameter(gl.RENDERBUFFER,fmt,gl.SAMPLES)??[]
  const colors=support(packed?gl.R11F_G11F_B10F:gl.RGBA16F)
  const depths=support(gl.DEPTH_COMPONENT24)
  return [4,2].find(n=>n<=request&&colors.includes(n)&&depths.includes(n))||0
}
