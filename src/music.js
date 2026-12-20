import * as T from 'three'

const stage=new T.Vector3(5.55,34.14,2.19)
const coin=new T.Vector3(8.145,34.335,2.016)
const miniature=new T.Vector3(.664,8.784,4.62)
const platform=new T.Box3(new T.Vector3(3.48,33.16,1.35),new T.Vector3(7.39,35.78,2.86))

export function stageTarget(camera){
  const ray=new T.Raycaster()
  return function aimed(event){
    const p=camera.position
    if(p.y<27.8||p.y>35.9||p.z>4.1||p.distanceToSquared(stage)>42)return false
    if(event)ray.setFromCamera({x:event.clientX/innerWidth*2-1,y:1-event.clientY/innerHeight*2},camera)
    else {
      camera.getWorldDirection(ray.ray.direction)
      ray.ray.origin.copy(p)
    }
    return ray.ray.intersectsBox(platform)
  }
}

// A short acoustic set in D minor. The first three notes recur at the miniature
// and, reversed and raised an octave, at the coin. Times are in quarter notes.
const beat=60/76
const bars=[
  [38,[53,57,64],[[0,69],[1.5,76],[2,74]]],
  [34,[53,57,62],[[.5,65],[2.5,69],[3.5,72]]],
  [41,[57,60,67],[[0,76],[1,72],[2.5,67]]],
  [36,[52,58,62],[]],
  [38,[53,57,64],[[.5,69],[1,76],[1.75,74],[3,77]]],
  [43,[53,58,62],[[0,79],[1.5,77],[2,74]]],
  [34,[53,57,62],[[.5,72],[1.5,69]]],
  null,
  [41,[52,57,60],[[0,67],[1.5,72],[2,76]]],
  [36,[52,55,62],[[0,74],[.75,72],[2,67],[3.5,64]]],
  [43,[53,58,62],[[0,65],[1.5,69],[2.5,72]]],
  [38,[53,57,64],[[0,69],[1.5,76],[2,74]]]
]
function performanceNotes(){
  const score=[]
  for(const [i,bar] of bars.entries()){
    if(!bar)continue
    const [root,chord,melody]=bar
    const last=i===bars.length-1
    const play=(at,key,duration,level,tone)=>score.push([(4*i+at)*beat,key,duration,level,tone])
    play(0,root,last?4:1.75,.093,'bass')
    if(!last&&i!==6)play(2.52,root+7,.74,.044,'bass')
    chord.forEach((key,j)=>play(.09+j*.036,key,last?4:1.9,.036,'felt'))
    if(i%4!==3&&!last)chord.slice(1).forEach((key,j)=>play(1.53+j*.032,key,.88,.021,'felt'))
    for(const [at,key] of melody)play(at+.025,key,last?3.8:1.68,.062,'bell')
  }
  return score.sort((a,b)=>a[0]-b[0])
}
const concert=performanceNotes()
export const concertDuration=Math.max(...concert.map(([at,,duration])=>at+duration))
const nocturne=[
  [0,50,10,.012,'air'],[1.35,57,9,.009,'air'],[3,64,7,.006,'air'],
  [9,53,8,.009,'air'],[10.5,60,7,.008,'air'],[12.4,69,6,.004,'air']
]
const discoveries={
  obelisk:[[0,69,1.15,.043,'felt'],[.25,76,1.3,.034,'bell'],[.69,74,2,.031,'bell']],
  coin:[[0,86,1.25,.03,'bell'],[.22,88,1.1,.021,'bell'],[.57,81,1.9,.03,'felt']]
}

export function music(ctx,walker,rooms,spatial,night,refresh){
  const {camera}=walker
  const waves={}
  for(const [name,partials] of Object.entries({
    bass:[1,.35,.16,.072,.046],felt:[1,.3,.12,.09,.034],bell:[1,.09,.012,.23,.045,.021],air:[1,.11,.042]
  })){
    waves[name]=ctx.createPeriodicWave(new Float32Array(partials.length+1),Float32Array.of(0,...partials))
  }
  const found=new Set()
  const anchor=new T.Vector3(),look=new T.Vector3(),toCoin=new T.Vector3()
  let current=null,lastMove=0,nightAfter=0,coinSince=null,quietUntil=0
  let exploring=false,enabled=true,video=null,still=false

  function note(phrase,start,key,duration,level,tone){
    const air=tone==='air',attack=air?duration*.35:tone==='bass'?.021:.009
    const pitch=440*2**((key-69)/12)
    const envelope=ctx.createGain(),gain=envelope.gain
    gain.setValueAtTime(0,start)
    gain.linearRampToValueAtTime(level,start+attack)
    if(air)gain.linearRampToValueAtTime(level*.77,start+duration*.58)
    else gain.exponentialRampToValueAtTime(level*.27,start+duration*.26)
    gain.exponentialRampToValueAtTime(.00001,start+duration)
    envelope.connect(phrase.bus)
    for(const cents of air?[-4,4]:[0]){
      const o=ctx.createOscillator()
      o.setPeriodicWave(waves[tone])
      o.detune.value=cents
      o.frequency.setValueAtTime(pitch*(tone==='bass'?1.03:1),start)
      o.frequency.exponentialRampToValueAtTime(pitch,start+.064)
      o.connect(envelope)
      o.start(start);o.stop(start+duration)
      phrase.voices.add(o)
      o.onended=()=>{
        o.disconnect()
        phrase.voices.delete(o)
        if(!phrase.voices.size&&current!==phrase)phrase.release()
      }
    }
  }
  function stop(fade){
    if(!current)return
    const {bus,voices,kind,release}=current,t=ctx.currentTime
    current=null
    bus.gain.setTargetAtTime(0,t,fade/6)
    for(const o of voices)o.stop(t+fade)
    if(!voices.size)release()
    quietUntil=t+6
    if(kind==='stage')refresh()
  }
  function start(kind,score,point,range,offset=0){
    stop(.38)
    const bus=ctx.createGain(),speaker=point?spatial(point,range):null
    if(speaker){
      bus.connect(speaker)
      speaker.connect(kind==='obelisk'?rooms.souvenir:rooms.stage)
    }else bus.connect(rooms.music)
    const time=ctx.currentTime+.025-offset
    current={kind,score,time,bus,index:0,voices:new Set(),
      release(){bus.disconnect();speaker?.disconnect()}}
    schedule(ctx.currentTime)
    if(kind==='stage')refresh()
  }
  function schedule(now){
    const phrase=current
    if(!phrase)return
    // Schedule only a short lookahead. Pausing or moving cannot leave queued bars behind.
    while(phrase.index<phrase.score.length){
      const event=phrase.score[phrase.index]
      const at=phrase.time+event[0]
      if(at>now+.24)return
      phrase.index++
      if(at>=now-.08)note(phrase,Math.max(at,now+.005),...event.slice(1))
    }
    if(!phrase.voices.size)stop(.12)
  }
  function discover(kind){
    if(!enabled||found.has(kind)||(video&&!video.paused)||(current&&current.kind!=='night'))return
    found.add(kind)
    if(player.request)return player.request(kind)
    start(kind,discoveries[kind],kind==='coin'?coin:miniature,1.7)
  }
  function update(now){
    schedule(now)
    const p=camera.position
    const free=enabled&&exploring&&(!video||video.paused)
    const inGarden=free&&night.value&&p.y>18.34&&p.y<38.2&&p.z<4&&walker.level>=42
    if(!inGarden||walker.lift||walker.vz||anchor.distanceToSquared(p)>.035**2){
      anchor.copy(p);lastMove=now;still=false
      if(current?.kind==='night')stop(1.25)
    }
    if(free&&walker.doors?.party?.value!==0&&!found.has('coin')&&p.distanceToSquared(coin)<2.8**2&&
      camera.getWorldDirection(look).dot(toCoin.subVectors(coin,p).normalize())>.974){
      coinSince??=now
      if(now-coinSince>1.15)discover('coin')
    }else coinSince=null
    if(inGarden&&!still&&!current&&now-lastMove>9&&now>Math.max(quietUntil,nightAfter)){
      still=true;nightAfter=now+48
      if(player.request)player.request('night')
      else start('night',nocturne)
    }
  }
  function toggleStage(){
    if(current?.kind==='stage'){stop(.65);return}
    if(!enabled)return
    video?.pause()
    start('stage',concert,stage,4.6)
  }
  function attach(player){
    video=player
    player.addEventListener('play',()=>stop(.48))
  }
  function volume(v){
    enabled=v>0
    rooms.music.gain.setTargetAtTime(v,ctx.currentTime,.045)
    if(!enabled)stop(.24)
  }
  function align(kind,position){
    if(!kind){
      if(current)stop(.12)
      return
    }
    if(!enabled)return
    const error=ctx.currentTime-position-current?.time
    if(current?.kind===kind&&Math.abs(error)<.65){
      current.time+=Math.max(-.06,Math.min(.06,error))
    }else if(kind==='stage')start(kind,concert,stage,4.6,position)
    else if(kind==='obelisk')start(kind,discoveries.obelisk,miniature,1.7,position)
    else if(kind==='coin')start(kind,discoveries.coin,coin,1.7,position)
    else if(kind==='night')start(kind,nocturne,null,0,position)
  }
  const player={update,toggleStage,discover,attach,volume,align,explore:v=>exploring=v,
    get position(){return current?ctx.currentTime-current.time:null},
    get playing(){return current?.kind==='stage'}}
  return player
}
