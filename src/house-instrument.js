import {samples} from './samples.js'
import cues from './audio/instrument.json' with {type:'json'}

// Short responses identify a cause. Their overlap and position come from the
// visitor and the physics clock. Long layers follow the actual passage of air
// and the pace of the climb. None of the voices loop or change pitch.
const families={
  'floor:wood':'woodVoice','floor:timber':'woodVoice','floor:grass':'woodVoice',
  'floor:stone':'bronzeVoice','floor:concrete':'bronzeVoice','floor:tile':'glassVoice',
  cue:'woodVoice',kick:'woodVoice',stoke:'woodVoice',
  pocket:'glassVoice',cabinet:'glassVoice',ready:'glassVoice',filled:'glassVoice',
  neon:'bronzeVoice',laundry:'bronzeVoice',brew:'bronzeVoice'
}
const levels={woodVoice:.125,glassVoice:.098,bronzeVoice:.105,windVoice:.093,stairVoice:.105}
const flight=new Set(['stairs','hall','landing'])

export function houseInstrument(ctx,rooms,spatial,budget,decoder,cross){
  const bank=samples(ctx,new URL('./audio/instrument.mp3',import.meta.url),cues,{lazy:true,budget,decoder})
  const live=new Map(),next=new Map()
  let lastStep=-Infinity,height,steps=0,rest=0
  const recent=[]

  function release(key,fade){
    const part=live.get(key)
    if(!part)return
    live.delete(key)
    part.cancel(fade)
  }
  function hush(){
    for(const key of live.keys())release(key,.29)
    lastStep=-Infinity
    next.clear();rest=0
    steps=recent.length=0
  }
  function expression(part,value){
    if(Math.abs(part.level-value)<.025)return
    part.level=value
    part.bus.gain.setTargetAtTime(value,ctx.currentTime,.135)
  }
  function enter(key,point,strength,room){
    const t=ctx.currentTime
    if(t<(next.get(key)??0)||t<rest||live.has(key)||live.size>=3)return false
    // Let the physical transient speak first. One admission per family,
    // including while the first decode is still in flight.
    const sustained=key==='windVoice'||key==='stairVoice'
    const speaker=spatial(point,sustained?3.6:2.2)
    const detach=rooms.connect(speaker,point,'instrument',room)
    const bus=ctx.createGain()
    bus.gain.value=strength
    bus.connect(speaker)
    const part={bus,level:strength}
    live.set(key,part)
    part.cancel=bank.play(key,bus,levels[key],{
      delay:sustained?.04:.135,priority:sustained?3:5,sync:key==='stairVoice',
      end(){
        if(live.get(key)===part)live.delete(key)
        bus.disconnect()
        detach()
      }
    })
    next.set(key,t+(sustained?9:2.8))
    while(recent.length&&recent[0]<t-12)recent.shift()
    recent.push(t)
    if(recent.length>=5){rest=t+5;recent.length=0}
    return true
  }
  function gesture(kind,point,strength=1,room){
    if(!point)return
    if(kind==='tread'){
      const t=ctx.currentTime
      if(t-lastStep>1.25)steps=0
      if(steps&&Math.abs(height-point.z)<.075)return
      height=point.z;lastStep=t;steps++
      // Load on the first tread so the second can play on the audio clock.
      if(steps===1)void bank.ready
      if(steps>=2&&enter('stairVoice',point,.68,'stairs'))return 'stairVoice'
      return
    }
    if(kind==='open'){
      if(cross()>.88&&enter('windVoice',point,.94,room))return 'windVoice'
      return
    }
    const key=families[kind]
    if(key&&enter(key,point,.68+.32*Math.min(1,strength),room))return key
  }
  function update(t){
    if(!live.size){bank.unloadAfter(42);return}
    const air=live.get('windVoice')
    if(air){
      const flow=cross()
      if(flow<.09)release('windVoice',.32)
      else expression(air,flow)
    }
    const bow=live.get('stairVoice')
    if(bow){
      const since=t-lastStep
      if(since>1.32||!flight.has(rooms.listener))release('stairVoice',.72)
      else expression(bow,Math.min(1,.54+steps*.09)*Math.max(.28,1-since*.65))
    }
  }
  return {gesture,update,hush,get bytes(){return bank.bytes},get active(){return live.size}}
}
