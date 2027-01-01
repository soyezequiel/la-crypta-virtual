import {portals,reflections,roomAt,objectRoom} from './acoustics.js'

// Predelay, high-frequency absorption and vertical return of each space.
// All reflections are delayed copies of actual recorded sound.
const profiles={
  salon:[.014,4900,.11],hall:[.022,6800,.21],stairs:[.012,4100,.18],
  kitchen:[.008,10800,.15],dining:[.011,5900,.09],garage:[.026,3700,.22],
  wash:[.012,8300,.17],checker:[.019,9100,.16],landing:[.018,6000,.14],
  garden:[.046,5200,.016],street:[.058,4400,.02],drive:[.033,6100,.06],
  bathA:[.006,11500,.2],bathB:[.007,10800,.18],wc:[.004,9900,.16],
  studio:[.011,3800,.06],study:[.009,3600,.05],office:[.01,4100,.065]
}

export function roomAudio(ctx,walker,ambient,output=ctx.destination){
  const transmit=portals(walker.doors)
  const input=ctx.createGain()
  function smooth(param,v,t,tau=.08){
    if(previous==null)param.value=v
    else param.setTargetAtTime(v,t,tau)
  }
  // Sparse early taps and two damped feedback paths. Bounded feedback never
  // produces sound on its own. Keep the tail alive while crossing a threshold.
  const returns=[.83,1.31,2.31,3.19].map((scale,i)=>{
    const tap=ctx.createDelay(.25),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    const pan=ctx.createStereoPanner()
    pan.pan.value=[-.57,.65,.36,-.37][i]
    filter.type='lowpass';filter.Q.value=-4
    gain.gain.value=0
    input.connect(tap);tap.connect(filter);filter.connect(gain);gain.connect(pan);pan.connect(output)
    const feedback=ctx.createGain()
    feedback.gain.value=0
    if(i>=2){filter.connect(feedback);feedback.connect(tap)}
    return (profile,wet,t)=>{
      const [delay,hz,strength]=profile
      smooth(tap.delayTime,delay*scale,t,.055)
      smooth(filter.frequency,hz*(i<2?1:.66),t)
      smooth(gain.gain,i<2?strength:wet[1]*.6,t,.11)
      smooth(feedback.gain,Math.min(.62,wet[1]*2.2),t)
    }
  })
  ambient.connect(input)
  const paths=[],tracked=new Set(),categories=new Map()
  const exteriorLevel=ctx.createGain()
  exteriorLevel.connect(ambient)
  function path(room,destination=ambient,speech=false,throughFloor=false){
    const filter=ctx.createBiquadFilter(),level=ctx.createGain()
    filter.type='lowpass';filter.Q.value=-3
    filter.connect(level);level.connect(destination)
    if(destination===ctx.destination&&!speech)level.connect(input)
    const p={room,filter,level,speech,throughFloor}
    paths.push(p)
    if(levels)adjust(p,ctx.currentTime,true)
    return filter
  }
  let previous,revision,levels
  const street=path('street',exteriorLevel),garden=path('garden',exteriorLevel)
  const screensOut=import.meta.env?.MODE==='director'?output:ctx.destination
  const exterior=path('outside',exteriorLevel),video=path('studio',screensOut)
  const screens=new Map([['studio',video]])
  function videoBus(point){
    const room=objectRoom(point)
    if(!screens.has(room))screens.set(room,path(room,screensOut))
    return screens.get(room)
  }
  const music=ctx.createGain()
  music.connect(output);music.connect(input)
  const garageMusic=()=>path('garage',music,false,true)
  const stage=path('garden',music),souvenir=path('dining',music)
  const buses={outside:exteriorLevel,instrument:music}
  for(const k of ['steps','objects','machines']){
    buses[k]=ctx.createGain()
    buses[k].connect(ambient)
  }
  function route(room,category){
    const id=room+'/'+category
    if(!categories.has(id))categories.set(id,path(room,buses[category]))
    return categories.get(id)
  }
  function adjust(p,t,initial){
    const amount=p.room==='outside'?Math.max(levels.get('garden'),levels.get('street'),levels.get('courtYard')):levels.get(p.room)
    // Sound also passes directly through the slab. The portal path alone
    // would take the long way via the stairwell and almost silence it.
    const floor=walker.level/25-.4
    const leak=p.throughFloor&&floor>2.9?(floor>5.94?.22:.39):0
    const transmission=Math.max(.04,amount??0,leak)
    const opening=levels.first.get(p.room)
    if(p.last===transmission&&p.opening===opening)return
    p.opening=opening;p.last=transmission
    const id=opening?.id
    const material=['glass','gardenL','miniL','terraceL'].includes(id)?1.1:
      ['left','streetL','garage'].includes(id)?.76:1
    const cutoff=p.speech?1400+18000*transmission**2:390+18900*transmission**3*material
    const set=(param,v)=>{if(initial)param.value=v;else smooth(param,v,t)}
    set(p.filter.frequency,Math.min(ctx.sampleRate*.47,Math.max(cutoff,leak*6200)))
    set(p.level.gain,p.speech?transmission**.8:transmission)
  }
  function locate(item,t,initial){
    const {node,room,point}=item
    const aperture=levels?.first.get(room)
    const blend=aperture?Math.min(.88,1.2-(levels.get(room)??1)):0
    for(const axis of ['X','Y','Z']){
      const a=axis.toLowerCase()
      const value=point[a]+(blend?(aperture[a]-point[a])*blend:0)
      if(initial)node['position'+axis].value=value
      else smooth(node['position'+axis],value,t,.065)
    }
  }
  function connect(node,point,category,room=objectRoom(point)){
    node.connect(route(room,category))
    const item={node,room,point:{x:point.x,y:point.y,z:point.z}}
    tracked.add(item)
    locate(item,ctx.currentTime,true)
    return ()=>{tracked.delete(item);node.disconnect()}
  }
  function update(t){
    const {x,y}=walker.camera.position
    const room=roomAt(x,y,walker.level/25-.4)
    if(previous===room&&revision===walker.doors.revision)return
    levels=transmit(room)
    if(previous!==room){
      const wet=reflections(room)
      const profile=profiles[room]??[.014,5600,wet[0]*.6]
      for(const set of returns)set(profile,wet,t)
    }
    for(const p of paths)adjust(p,t,!previous)
    for(const item of tracked)locate(item,t,false)
    previous=room;revision=walker.doors.revision
  }
  const voices=new Map()
  let speechBus
  function voice(room){
    if(!speechBus){
      speechBus=ctx.createDynamicsCompressor()
      speechBus.threshold.value=-12;speechBus.knee.value=8;speechBus.ratio.value=4
      speechBus.attack.value=.005;speechBus.release.value=.15
      speechBus.connect(ctx.destination)
    }
    if(!voices.has(room))voices.set(room,path(room,speechBus,true))
    return voices.get(room)
  }
  const eventBus=point=>{
    const room=objectRoom(point)
    return room==='garden'?stage:room==='dining'?souvenir:route(room,'instrument')
  }
  return {street,garden,exterior,video,videoBus,music,garageMusic,stage,souvenir,update,voice,buses,connect,route,eventBus,
    get listener(){return previous},get sources(){return tracked.size}}
}
