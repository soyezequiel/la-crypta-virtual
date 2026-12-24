// Each MP3 has a cue sheet in seconds. Load once per AudioContext, never per collision.
export function samples(ctx,url,cues){
  let buffer
  const ready=fetch(url).then(response=>{
    if(!response.ok)throw new Error(response.statusText)
    return response.arrayBuffer()
  }).then(bytes=>ctx.decodeAudioData(bytes)).then(audio=>buffer=audio).catch(error=>{
    console.warn('No se pudo cargar el audio',url,error)
  })
  const previous=new Map()
  function play(name,out,level,{rate=1,delay=0,loop=false,length,offset=0,sync=false,end}={}){
    const choices=cues[name]
    let index=Math.floor(Math.random()*choices.length)
    if(index===previous.get(name))index=(index+1)%choices.length
    previous.set(name,index)
    const [start,duration]=choices[index]
    const when=ctx.currentTime+delay
    let source,volume,closed=false
    function release(){
      if(closed)return
      closed=true
      source?.disconnect()
      volume?.disconnect()
      end?.()
    }
    function begin(){
      if(closed)return
      const now=ctx.currentTime,late=Math.max(0,now-when)
      // Sync long events to the scene. Discard stale impacts after a slow download.
      if(!buffer||(!sync&&!loop&&late>.35))return release()
      const from=offset+(sync?late*rate:0)
      if(from>=duration)return release()
      const time=Math.max(now,when)
      source=ctx.createBufferSource()
      source.buffer=buffer
      source.playbackRate.value=rate
      volume=ctx.createGain()
      volume.gain.value=level
      source.connect(volume);volume.connect(out)
      source.onended=release
      if(loop){
        source.loop=true;source.loopStart=start;source.loopEnd=start+duration
        source.start(time,start+from)
      }else source.start(time,start+from,duration-from)
      if(length!=null){
        const stop=time+length
        volume.gain.setValueAtTime(level,Math.max(time,stop-.035))
        volume.gain.linearRampToValueAtTime(0,stop)
        source.stop(stop)
      }
    }
    if(buffer)begin()
    else ready.then(begin)
    return (fade=.03)=>{
      if(closed)return
      if(!source)return release()
      const now=ctx.currentTime
      volume.gain.cancelScheduledValues(now)
      volume.gain.setTargetAtTime(0,now,fade/6)
      source.stop(now+fade)
    }
  }
  return {ready,play}
}
