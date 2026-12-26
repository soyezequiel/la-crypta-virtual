import trims from './sample-levels.json' with {type:'json'}

// Per-take calibration is measured offline, before distance and user faders.
const gains=new Map(Object.entries(trims).map(([name,db])=>[name,db.map(v=>10**(v/20))]))

// Sources share one decode. Keep short sounds on the audio clock, including a slow first load.
export function samples(ctx,url,cues,{lazy=false,budget,decoder=ctx,maxLate=.35}={}){
  let buffer,pending,used=0
  const last=new Map()
  function load(){
    used=ctx.currentTime
    return pending??=fetch(url).then(response=>{
      if(!response.ok)throw new Error(response.statusText)
      return response.arrayBuffer()
    }).then(bytes=>decoder.decodeAudioData(bytes)).then(audio=>buffer=audio).catch(error=>{
      pending=null
      console.warn('No se pudo cargar el audio',url,error)
    })
  }
  if(!lazy)load()
  function play(name,out,level,{rate=1,delay=0,loop=false,length,offset=0,sync=false,end,
    priority=3,fadeIn=0,fadeOut=.035,fullness}={}){
    const choices=cues[name]
    if(!choices?.length){end?.();return ()=>{}}
    let fromIndex=0,n=choices.length
    if(fullness!=null&&n>=4){
      if(fullness>=.5)fromIndex=Math.floor(n/2)
      n=fromIndex?n-fromIndex:Math.floor(n/2)
    }
    const prev=last.get(name)
    const avoid=prev>=fromIndex&&prev<fromIndex+n&&n>1
    let index=fromIndex+Math.floor(Math.random()*(n-Number(avoid)))
    if(avoid&&index>=prev)index++
    last.set(name,index)
    const [start,duration]=choices[index]
    level*=gains.get(name)?.[index]??1
    const when=ctx.currentTime+delay
    used=ctx.currentTime
    let source,volume,closed=false,stopping=false
    function release(){
      if(closed)return
      closed=true
      budget?.remove(cancel)
      source?.disconnect()
      volume?.disconnect()
      end?.()
    }
    function cancel(fade=.03){
      if(closed||stopping)return
      if(!source)return release()
      stopping=true
      const now=ctx.currentTime
      volume.gain.cancelScheduledValues(now)
      volume.gain.setTargetAtTime(0,now,Math.max(.001,fade/6))
      source.stop(now+fade)
    }
    function begin(){
      if(closed)return
      const now=ctx.currentTime,late=Math.max(0,now-when)
      if(!buffer||(!sync&&!loop&&late>maxLate))return release()
      const from=offset+(sync?late*rate:0)
      if(from>=duration||budget&&!budget.add(cancel,priority))return release()
      const time=Math.max(now,when)
      source=ctx.createBufferSource()
      source.buffer=buffer
      source.playbackRate.value=rate
      volume=ctx.createGain()
      const gain=volume.gain
      gain.value=level
      if(fadeIn){
        gain.setValueAtTime(0,time)
        gain.linearRampToValueAtTime(level,time+fadeIn)
      }
      source.connect(volume);volume.connect(out)
      source.onended=release
      if(loop){
        source.loop=true;source.loopStart=start;source.loopEnd=start+duration
        source.start(time,start+from)
      }else source.start(time,start+from,duration-from)
      if(length!=null){
        const stop=time+length
        gain.setValueAtTime(level,Math.max(time,stop-fadeOut))
        gain.linearRampToValueAtTime(0,stop)
        source.stop(stop)
      }
    }
    if(buffer)begin()
    else load().then(begin)
    return cancel
  }
  return {get ready(){return load()},play,
    get bytes(){return buffer?buffer.length*buffer.numberOfChannels*4:0},
    unloadAfter(seconds){
      // Playing sources keep their own AudioBuffer reference.
      if(buffer&&ctx.currentTime-used>seconds){buffer=null;pending=null}
    }}
}

export function voiceBudget(limit){
  const live=new Map()
  let peak=0,stolen=0
  return {
    add(cancel,priority){
      if(live.size>=limit){
        let candidate,lowest=priority
        for(const [voice,p] of live)if(p<=lowest&&(!candidate||p<lowest)){
          lowest=p;candidate=voice
        }
        if(!candidate)return false
        live.delete(candidate);candidate(.018);stolen++
      }
      live.set(cancel,priority)
      peak=Math.max(live.size,peak)
      return true
    },
    remove:cancel=>live.delete(cancel),
    stats:()=>({active:live.size,peak,stolen,limit})
  }
}
