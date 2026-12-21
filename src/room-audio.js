import {portals,reflections,roomAt} from './acoustics.js'

// Two fixed stereo impulse responses. Vary the sends, never swap a live impulse.
// This lets an impact's tail decay across a threshold without restarting it.
function impulse(ctx,seconds,delay,brightness){
  const ir=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate)
  for(let channel=0;channel<2;channel++){
    const data=ir.getChannelData(channel)
    let sample=0,energy=0
    const start=Math.round((delay+channel*.0013)*ctx.sampleRate)
    for(let i=start;i<data.length;i++){
      const t=(i-start)/(data.length-start)
      sample+=(Math.random()*2-1-sample)*brightness/(1+4*t)
      data[i]=sample*Math.exp(-6.9*t)
      energy+=data[i]*data[i]
    }
    const norm=1/Math.sqrt(energy)
    for(let i=start;i<data.length;i++)data[i]*=norm
  }
  return ir
}

export function roomAudio(ctx,walker,ambient){
  const transmit=portals(walker.doors)
  const sends=[[.24,.008,.89],[.91,.023,.62]].map(args=>{
    const send=ctx.createGain(),convolver=ctx.createConvolver()
    send.gain.value=0
    convolver.normalize=false;convolver.buffer=impulse(ctx,...args)
    send.connect(convolver);convolver.connect(ctx.destination)
    return send
  })
  function reflect(node){
    for(const send of sends)node.connect(send)
  }
  reflect(ambient)
  // Sources sharing the same origin room share one wall filter. The laptop
  // bypasses the ambience slider just as it did before room acoustics.
  const paths=[]
  function path(room,destination=ambient,speech=false){
    const filter=ctx.createBiquadFilter(),level=ctx.createGain()
    filter.type='lowpass';filter.Q.value=-3
    filter.connect(level);level.connect(destination)
    if(destination===ctx.destination)reflect(level)
    paths.push({room,filter,level,speech})
    return filter
  }
  const street=path('street'),garden=path('garden'),dining=path('dining'),landing=path('landing')
  const exterior=path('outside'),video=path('studio',ctx.destination)
  const music=ctx.createGain()
  music.connect(ctx.destination);reflect(music)
  const stage=path('garden',music),souvenir=path('dining',music)
  let previous,revision
  function update(t){
    const {x,y}=walker.camera.position
    const room=roomAt(x,y,walker.level/25-.4)
    if(previous===room&&revision===walker.doors.revision)return
    const levels=transmit(room)
    function smooth(param,value,tau){
      if(!previous)param.value=value
      else param.setTargetAtTime(value,t,tau)
    }
    if(previous!==room){
      const wet=reflections(room)
      sends.forEach((send,i)=>smooth(send.gain,wet[i],.125))
    }
    for(const p of paths){
      const amount=p.room==='outside'?Math.max(levels.get('garden'),levels.get('street'),levels.get('courtYard')):levels.get(p.room)
      const transmission=Math.max(.04,amount)
      if(p.last===transmission)continue
      p.last=transmission
      // Keep consonants audible through open doorways while muffling closed rooms.
      const cutoff=p.speech ? 1400+18000*transmission**2 : 390+18900*transmission**3
      smooth(p.filter.frequency,Math.min(ctx.sampleRate*.47,cutoff),.083)
      smooth(p.level.gain,p.speech ? transmission**.8 : transmission,.073)
    }
    previous=room;revision=walker.doors.revision
  }
  const voices=new Map()
  let speechBus
  function voice(room){
    if(!speechBus){
      // Keep the room's reverb out of the call. Limit overlapping voices
      // together so a nearby conversation stays clear over the ambience.
      speechBus=ctx.createDynamicsCompressor()
      speechBus.threshold.value=-12
      speechBus.knee.value=8
      speechBus.ratio.value=4
      speechBus.attack.value=.005
      speechBus.release.value=.15
      speechBus.connect(ctx.destination)
    }
    if(!voices.has(room)){
      voices.set(room,path(room,speechBus,true))
      previous=null
      update(ctx.currentTime)
    }
    return voices.get(room)
  }
  return {street,garden,dining,landing,exterior,video,music,stage,souvenir,update,voice}
}
