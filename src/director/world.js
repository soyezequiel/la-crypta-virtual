import {indexWorld} from '../multiplayer/world.js'
import {pose} from '../doors.js'
import {gpuTimer} from '../xr/performance.js'

const round=x=>Math.round(x*10000)/10000
const transform=m=>[...m.position.toArray(),...m.quaternion.toArray()]
function position(m,values){
  m.position.fromArray(values)
  m.quaternion.fromArray(values,3)
  m.updateMatrix()
}

// Record sparse changes against authored slots. Playback temporarily changes
// render poses only. Never dispatch a recorded action into live gameplay.
export function worldHistory(game,home,futbol,smoke,history){
  const {doors,bottles,table,renderer,walker,viewer,state}=game
  const {ids}=indexWorld({...game,home,smoke})
  const bodies=new Map(),registry=new WeakMap()
  for(const b of bottles.containers){
    const id=ids.get(b)
    if(!id)continue
    bodies.set(id,b)
    registry.set(b.group,{id,label:b.name||id,source:'src/bottles.js · bottleControls'})
  }
  for(const d of doors.list)for(const {m} of d.parts[0].meshes){
    registry.set(m,{id:ids.get(d),label:d.label,source:'src/doors.js · Doors'})
  }
  for(const tap of home.faucets||[])for(const valve of tap.valves){
    registry.set(valve.knob,{id:ids.get(valve.control),label:'Canilla · '+valve.control.id,source:'src/plumbing.js · faucet'})
  }
  for(const part of ['shaft','ball'])registry.set(futbol[part],{
    id:'metegol/'+part,label:part==='shaft'?'Metegol · Eje':'Metegol · Pelota',source:'src/metegol-play.js · metegolPlay'
  })
  const states=[]
  let last=-Infinity,frameStart,draws,visible=[],nextList=0,gpu,measuring=false
  const errors=[]
  function error(message){
    errors.push({at:performance.now(),message:String(message).replace(/#director=[a-f0-9]+/gi,'').slice(0,350)})
    if(errors.length>30)errors.shift()
  }
  window.addEventListener('error',e=>error(e.message))
  window.addEventListener('unhandledrejection',e=>error(e.reason?.message||e.reason))
  let blockedAt=0
  walker.onDirectorBlock=(x,y,level)=>{
    if(performance.now()-blockedAt<80)return
    blockedAt=performance.now()
    history.input({blocked:[round(x),round(y),level]})
  }
  walker.onDirectorImpact=(b,speed)=>history.input({impact:ids.get(b)||b.name,speed:round(speed)})
  renderer.userDataDirector=(scene,camera,render)=>{
    redraw=true
    draws=[render.calls,render.triangles]
    if(performance.now()<nextList)return
    nextList=performance.now()+750
    const names=new Set()
    scene.traverseVisible(m=>{
      if(m.isMesh&&m.layers.test(camera.layers)&&m.name)names.add(m.name)
    })
    visible=[...names].slice(0,320)
  }
  // Sleeping props dominate the scene. Keep immutable samples for them, and
  // never reuse the rounded values when restoring the live scene after replay.
  const cached=new Map(),scratch=[]
  function readBody(id,b,exact){
    const {position:p,quaternion:q,visible}=b.group
    const buf=exact?[]:scratch
    p.toArray(buf,0);q.toArray(buf,3)
    buf[7]=visible;buf[8]=b.mode
    buf.length=9
    b.velocity?.toArray(buf,9)
    b.spin?.toArray(buf,buf.length)
    if(exact)return buf
    const prev=cached.get(id)
    let same=prev?.length===buf.length
    for(let i=0;i<buf.length;i++){
      if(i!==7&&i!==8)buf[i]=round(buf[i])
      if(same&&prev[i]!==buf[i])same=false
    }
    if(same)return prev
    const values=buf.slice()
    cached.set(id,values)
    return values
  }
  function read(exact=false){
    const value=exact?x=>x:round
    const props={}
    for(const [id,b] of bodies)props[id]=readBody(id,b,exact)
    return {props,doors:doors.list.map(d=>[value(d.t),value(d.press||0),d.blocked]),
      pool:table.balls.map(b=>({...b})),shaft:transform(futbol.shaft),ball:transform(futbol.ball),
      shot:futbol.flight(),night:viewer.u.night.value,held:ids.get(bottles.carrying),
      basins:home.faucets?.filter(t=>t.basin).map(t=>value(t.basin.level)),
      water:home.faucets?.flatMap(t=>t.valves.map(v=>v.value)),coat:home.coat?.group.visible}
  }
  function sample(now,force=false){
    if(!force&&now-last<100)return
    last=now
    const memory=performance.memory
    states.push({at:now,...read(),visible,heap:memory?.usedJSHeapSize,
      gpu:state.immersive||!gpu?undefined:gpu.report()})
    while(states.length>1&&states[1].at<=now-10000)states.shift()
  }
  function snapshot(){
    const now=performance.now()
    sample(now,true)
    const previous={}
    let seen
    const timeline=states.map(({at,props,visible,...rest})=>{
      const changes={}
      for(const [id,v] of Object.entries(props)){
        if(v===previous[id])continue
        previous[id]=v
        changes[id]=v
      }
      const names=seen===visible?undefined:visible
      seen=visible
      return {t:Math.max(-10000,Math.round(at-now)),...rest,props:changes,visible:names}
    })
    return {timeline,doorIds:doors.list.map(d=>ids.get(d)),xr:state.immersive?game.xrMetrics?.report():undefined,
      errors:errors.filter(e=>e.at>=now-10000).map(e=>({t:Math.round(e.at-now),message:e.message}))}
  }
  function apply(s,doorIds){
    for(const [id,value] of Object.entries(s.props)){
      const b=bodies.get(id)
      if(!b)continue
      position(b.group,value)
      b.group.visible=value[7]
      if(value.length>=12)b.velocity?.fromArray(value,9)
      if(value.length>=15)b.spin?.fromArray(value,12)
    }
    doors.list.forEach((door,i)=>{
      const v=s.doors[doorIds?doorIds.indexOf(ids.get(door)):i]
      if(!v)return
      door.t=v[0]
      door.press=v[1]
      pose(door)
    })
    if(s.pool?.length===table.balls.length)table.preview(s.pool)
    if(s.ball){position(futbol.ball,s.ball);position(futbol.shaft,s.shaft)}
    if(s.coat!==undefined&&home.coat)home.coat.group.visible=s.coat
    if(s.basins)home.faucets?.filter(t=>t.basin).forEach((t,i)=>{
      if(Number.isFinite(s.basins[i]))t.basin.preview(s.basins[i])
    })
    if(s.water)home.faucets.flatMap(t=>t.valves).forEach((v,i)=>{if(Number.isFinite(s.water[i]))v.turn(s.water[i])})
    viewer.u.night.value=s.night
  }
  let undo,metrics,redraw
  function restore(){
    if(!undo)return
    apply(undo)
    undo=null
  }
  function preview(data,frame){
    restore()
    const timeline=data.world?.timeline
    const sample=timeline?.findLast(s=>s.t<=frame.t)??timeline?.[0]
    const props={}
    for(const s of timeline||[]){
      Object.assign(props,s.props)
      if(s===sample)break
    }
    const old={night:Number(data.night),doors:(data.doors||[]).map(t=>[t,0])}
    if(!sample){
      for(const f of data.frames){
        if(f.t>frame.t)break
        for(const event of f.events||[])if(Array.isArray(event?.doors)){
          old.doors=doors.list.map(()=>[0,0])
          for(let i=0;i<event.doors.length;i+=2)old.doors[event.doors[i]]=[event.doors[i+1],0]
        }
      }
    }
    undo=read(true)
    apply({...(sample||old),props},data.world?.doorIds)
    metrics={...metrics,level:floor(frame)}
  }
  function floor(frame){
    const [x,y,z]=frame.p
    return walker.height(x,y,frame.body?.level??Math.round(((frame.ground??z)-1.16)*25))
  }
  function beginFrame(){
    restore()
    redraw=false
    frameStart=performance.now()
    if(!state.active||state.immersive||document.hidden)return
    gpu??=gpuTimer(renderer.getContext())||false
    if(gpu){gpu.begin();measuring=true}
  }
  function finish(){
    if(measuring){gpu.end();measuring=false}
    metrics={level:metrics?.level,cpuMs:round(performance.now()-frameStart),calls:draws?.[0],triangles:draws?.[1]}
    history.metrics(metrics)
    restore()
  }
  return {get redraw(){return redraw},get metrics(){return metrics},registry,sample,snapshot,preview,restore,beginFrame,finish,
    clear(){states.length=0;last=-Infinity}}
}
