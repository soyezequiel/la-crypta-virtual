import * as T from 'three'
import {objectRoom} from './acoustics.js'

export function boilerAmbience(ctx,rooms,spatial){
  let boiler
  const boilerPoint=new T.Vector3(9.48,14.23,1.67)
  // A narrow, wandering resonance in the old boiler room. Reuse one
  // spatial source across visits, with a smooth fade outside the door.
  return (p,t)=>{
    const distance=p.distanceTo(boilerPoint)
    if(distance>3.8&&!boiler)return
    if(!boiler){
      const source=spatial(boilerPoint,.92)
      source.connect(rooms.route(objectRoom(boilerPoint),'outside'))
      const level=ctx.createGain()
      level.gain.value=0
      level.connect(source)
      const filter=ctx.createBiquadFilter()
      filter.type='bandpass'
      filter.Q.value=16
      filter.connect(level)
      const frame=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
      const noise=frame.getChannelData(0)
      for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1
      const draft=ctx.createBufferSource()
      draft.buffer=frame
      draft.loop=true
      draft.connect(filter)
      draft.start()
      boiler={level,filter}
    }
    if(distance>3.8&&boiler.muted)return
    boiler.muted=distance>3.8
    const near=1-T.MathUtils.smoothstep(distance,1.21,3.8)
    const breath=.72+.18*Math.sin(.81*t)+.1*Math.cos(t*2.33)
    boiler.level.gain.setTargetAtTime(.73*near*breath,t,.26)
    boiler.filter.frequency.setTargetAtTime(319+51*Math.sin(.43*t)+19*Math.cos(.97*t),t,.14)
  }
}
