// Teleport between the same destinations offered by the game. The headset
// still owns pitch and roll. Never animate the viewer through a wall.
const storage='crypta.xr.benchmark.1'
const stages={tracking:'Seguimiento',simulation:'Simulación',visibility:'Visibilidad',selection:'Selección',reflections:'Reflejos',world:'Dibujo',composite:'Composición'}
export function summarize(name,id,report,memory){
  const costs=Object.entries(stages).map(([key,label])=>[label,report.ms[key].p95])
  if(report.gpu)costs.push(['GPU',report.gpu.p95])
  costs.sort((a,b)=>b[1]-a[1])
  const budget=1000/report.hz
  const late=report.ms.interval.p95>budget*1.15
  const limits=[]
  if(report.ms.cpu.p95>budget)limits.push('CPU')
  if(report.gpu?.p95>budget)limits.push('GPU')
  const issue=limits.length?limits.join(' y ')+' supera'+(limits.length>1?'n':'')+' el objetivo':
    late?'Cuadros tardíos sin causa aislada':'Dentro del tiempo objetivo'
  return {name,id,...report,peak:costs[0],memory,issue}
}
export function benchmark(game,head,metrics){
  const {state,walker,camera,renderer}=game
  let tour,latest
  try{latest=JSON.parse(localStorage.getItem(storage))}catch{}
  function stop(cancelled=true){
    if(!tour)return
    const {start,rows,skipped,temporaryGPU}=tour
    tour=null
    metrics.resetWindow()
    if(temporaryGPU){metrics.gpu?.dispose();metrics.gpu=undefined}
    walker.stop()
    walker.resetMotion()
    head.recenter()
    camera.position.copy(start.position)
    Object.assign(walker,start.pose)
    walker.aim()
    game.viewer.resetView()
    state.labelPosition()
    if(!rows.length)return
    rows.sort((a,b)=>b.ms.interval.p95-a.ms.interval.p95)
    latest={date:Date.now(),cancelled,skipped,rows}
    try{localStorage.setItem(storage,JSON.stringify(latest))}catch{}
  }
  function next(now){
    while(tour.queue.length){
      const [id,name]=tour.queue.shift()
      try{
        if(state.xrGo(id)){
          head.recenter()
          Object.assign(tour,{id,name,until:now+1300,sampling:false})
          return
        }
      }catch{ /* A moved furnishing can make a camera inaccessible. */ }
      tour.skipped.push(id)
    }
    stop(false)
  }
  return {
    get active(){return !!tour},
    get latest(){return latest},
    get hint(){return tour?(tour.total-tour.queue.length)+' / '+tour.total+' · '+tour.name+' · B para detener':''},
    start(now){
      if(tour||game.multiplayer?.identity||walker.seated||game.bottles.carrying)return false
      const queue=state.xrPlaces().filter(([id])=>!game.plan.destinations.get(id)?.event||game.layout.intent)
      if(!queue.length)return false
      const pose={}
      for(const key of ['level','groundTarget','groundEye','pitch','yaw','crouchLocked','lift','vz'])pose[key]=walker[key]
      const start={position:camera.position.clone(),pose}
      tour={queue,total:queue.length,start,rows:[],skipped:[],temporaryGPU:!metrics.gpu}
      metrics.enableGPU?.()
      next(now)
      return !!tour
    },
    stop,
    tick(now){
      if(!tour||now<tour.until)return
      if(!tour.sampling){
        metrics.resetWindow()
        tour.sampling=true
        tour.until=now+4000
        return
      }
      const {textures,geometries}=renderer.info.memory
      const heap=performance.memory?.usedJSHeapSize
      tour.rows.push(summarize(tour.name,tour.id,metrics.report(),{textures,geometries,heapMiB:heap?Math.round(heap/1048576):null}))
      next(now)
    }
  }
}
