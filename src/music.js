import {aimRay} from './interactions/ray.js'
import {houseInstrument} from './house-instrument.js'
import {samples} from './samples.js'
import layers from './audio/ensemble.json' with {type:'json'}
import tracks from './audio/music.json' with {type:'json'}
import * as T from 'three'

export function eventLocations(){
  const stage=new T.Vector3(5.55,34.14,2.19),coin=new T.Vector3(8.145,34.335,2.016)
  const obelisk=new T.Vector3(.664,8.784,4.62)
  const rest={stage:stage.clone(),coin:coin.clone(),obelisk:obelisk.clone()}
  const inverse=new T.Matrix4(),axis=new T.Vector3(1,0,0),hidden={}
  return {stage,coin,obelisk,axis,hidden,inverse,
    move(id,matrix,concealed){
      this[id].copy(rest[id]).applyMatrix4(matrix)
      hidden[id]=concealed
      if(id==='stage'){
        inverse.copy(matrix).invert()
        axis.set(1,0,0).transformDirection(matrix)
      }
    }}
}
const platform=new T.Box3(new T.Vector3(3.48,33.16,1.35),new T.Vector3(7.39,35.78,2.86))

export function stageTarget(camera,{stage,inverse,hidden}=eventLocations()){
  const ray=new T.Raycaster()
  return function aimed(event){
    const p=camera.position
    if(hidden.stage||p.distanceToSquared(stage)>42)return false
    if(event)aimRay(ray,camera,event)
    else {
      camera.getWorldDirection(ray.ray.direction)
      ray.ray.origin.copy(p)
    }
    return ray.ray.applyMatrix4(inverse).intersectsBox(platform)
  }
}

export const concertDuration=tracks.stage[0][1]
const levels={stage:.35,night:.061,coin:.17,obelisk:.19,discover:.104,still:.064,transition:.049}

export function music(ctx,walker,rooms,spatial,night,refresh,budget,decoder=ctx,cross=()=>0,locations=eventLocations()){
  const {stage,coin,hidden,axis}=locations
  const {camera}=walker
  const recordings=samples(ctx,new URL('./audio/music.mp3',import.meta.url),tracks,{lazy:true,budget,decoder})
  const ensemble=samples(ctx,new URL('./audio/ensemble.mp3',import.meta.url),layers,{lazy:true,budget,decoder})
  const instrument=houseInstrument(ctx,rooms,spatial,budget,decoder,cross)
  const found=new Set(),actions=new Map()
  let lastGesture=-Infinity,responseAfter=0,visitedAt=0,lastRoom,nextQuiet=30
  function quietHouse(){
    instrument.hush()
    actions.clear()
  }
  function gesture(kind,point,strength,room){
    if(!enabled||!exploring||video&&!video.paused)return
    // A tread is local to the climber, even with shared playback available.
    if(player.request){
      if(kind==='tread'&&!current)instrument.gesture(kind,point,strength,room)
      return
    }
    if(current&&['stage','coin','obelisk'].includes(current.kind))return
    const t=ctx.currentTime
    const family=instrument.gesture(kind,point,strength,room)
    if(!family&&(kind==='tread'||kind==='open'||kind.startsWith('floor:')))return
    if(current&&(!['discover','transition'].includes(current.kind)||family))stop(.42)
    if(kind==='switch')return
    lastGesture=t
    for(const [key,event] of actions)if(t-event.t>9)actions.delete(key)
    // Remember the physical location at contact, not a ball's later position.
    if(point){
      actions.delete(kind)
      actions.set(kind,{t,point:{x:point.x,y:point.y,z:point.z},room})
    }
  }
  const anchor=new T.Vector3(),look=new T.Vector3(),toCoin=new T.Vector3()
  let current=null,lastMove=0,nightAfter=0,coinSince=null,quietUntil=0
  let reception
  let exploring=false,enabled=true,video=null,still=false

  function stop(fade){
    if(!current)return
    const phrase=current
    current=null
    phrase.cancel(fade)
    quietUntil=ctx.currentTime+6
    if(phrase.kind==='stage')refresh()
  }
  function start(kind,offset=0,answer){
    if(hidden[kind])return
    stop(.38)
    if(!answer)quietHouse()
    const point=answer?.point??locations[kind]
    const speaker=point?spatial(point,kind==='stage'?4.6:1.7):null
    let detach
    if(answer)detach=rooms.connect(speaker,point,'instrument',answer.room)
    const phrase={kind,time:ctx.currentTime-offset}
    current=phrase
    const extras=[]
    if(locations[kind]?.isVector3){
      const sources=[[speaker,0]]
      phrase.relocate=()=>{
        for(const [node,delta] of sources){
          const pos=point.clone().addScaledVector(axis,delta)
          node.setPosition?.(pos.x,pos.y,pos.z)
          node.disconnect()
          node.connect(rooms.eventBus?.(point)??rooms.stage)
        }
      }
      phrase.sources=sources
    }
    if(kind==='stage'){
      const balance=[]
      // The transport and recorded phrases stay intact. Movement brings
      // forward the mallets, stillness exposes the bowed layer.
      phrase.balance=moving=>{
        if(phrase.moving===moving)return
        phrase.moving=moving
        balance[0].gain.setTargetAtTime(moving?1.18:.38,ctx.currentTime,.32)
        balance[1].gain.setTargetAtTime(moving?.32:1.48,ctx.currentTime,.56)
      }
      for(const [key,level] of [['mallets',.105],['bow',.046]]){
        const source=spatial(stage,4)
        phrase.sources.push([source,key==='bow'?1:-1])
        const fader=ctx.createGain()
        balance.push(fader)
        fader.connect(source)
        extras.push(ensemble.play(key,fader,level,{offset,sync:true,priority:7,end(){
          fader.disconnect();source.disconnect()
        }}))
      }
    }
    phrase.relocate?.()
    const halt=recordings.play(kind,speaker??rooms.music,levels[kind],{
      offset,sync:true,priority:8,end(){
        if(detach)detach()
        else speaker?.disconnect()
        for(const cancel of extras)cancel(.09)
        if(current!==phrase)return
        current=null
        quietUntil=ctx.currentTime+6
        if(kind==='stage')refresh()
      }
    })
    phrase.cancel=fade=>{halt(fade);for(const cancel of extras)cancel(fade)}
    if(kind==='stage')refresh()
  }
  function discover(kind){
    if(!enabled||found.has(kind)||(video&&!video.paused)||['stage','coin','obelisk'].includes(current?.kind))return
    found.add(kind)
    if(player.request)return player.request(kind)
    start(kind)
  }
  function update(now){
    const p=camera.position
    const free=enabled&&exploring&&(!reception||reception.paused)&&(!video||video.paused)
    if(!free&&(instrument.active||actions.size))quietHouse()
    instrument.update(now)
    if(!free&&!player.request&&['still','discover','transition'].includes(current?.kind))stop(.55)
    const inGarden=free&&night.value&&p.y>18.34&&p.y<38.2&&p.z<4&&walker.level>=42
    const moved=walker.lift||walker.vz||anchor.distanceToSquared(p)>.035**2
    if(current?.balance&&exploring)current.balance(!!moved||now-lastMove<.8)
    if(rooms.listener!==lastRoom){
      // Do not answer from a room the visitor has already left.
      if(lastRoom&&now-lastGesture>.25)actions.clear()
      if(['still','discover','transition'].includes(current?.kind))stop(.75)
      lastRoom=rooms.listener;visitedAt=now
    }
    if(!current){
      ensemble.unloadAfter(50)
      recordings.unloadAfter(84)
    }
    if(free&&!player.request&&!current&&now>quietUntil&&now>responseAfter&&
        actions.size>=3&&now-lastGesture>1.7&&now-lastGesture<6&&!moved){
      const answer=[...actions.values()].at(-1)
      actions.clear();responseAfter=now+78
      start('discover',0,answer)
    }
    if((!free||moved)&&current?.kind==='still')stop(1.1)
    if(free&&!player.request&&!current&&now>Math.max(nextQuiet,quietUntil)&&
        now-visitedAt>22&&now-lastGesture>10&&now-lastMove>18&&
        ['studio','library','salon','office'].includes(rooms.listener)){
      nextQuiet=now+115;start('still')
    }
    if(!inGarden||moved){
      if(moved||!free){anchor.copy(p);lastMove=now}
      still=false
      if(current?.kind==='night')stop(1.25)
    }
    if(free&&!hidden.coin&&walker.doors?.party?.value!==0&&!found.has('coin')&&p.distanceToSquared(coin)<2.8**2&&
      camera.getWorldDirection(look).dot(toCoin.subVectors(coin,p).normalize())>.974){
      coinSince??=now
      if(now-coinSince>1.15)discover('coin')
    }else coinSince=null
    if(inGarden&&!still&&!current&&!instrument.active&&now-Math.max(lastMove,visitedAt,lastGesture)>9&&now>Math.max(quietUntil,nightAfter)){
      still=true;nightAfter=now+48
      if(player.request)player.request('night')
      else start('night')
    }
  }
  function toggleStage(){
    if(current?.kind==='stage'){stop(.65);return}
    if(!enabled)return
    video?.pause()
    reception?.pause()
    start('stage')
  }
  function attach(player){
    video=player
    player.addEventListener('play',()=>{reception?.pause();quietHouse();stop(.48)})
  }
  function volume(v){
    enabled=v>0
    rooms.music.gain.setTargetAtTime(v,ctx.currentTime,.045)
    if(!enabled){quietHouse();stop(.24)}
  }
  function align(kind,position){
    if(!kind){
      if(current)stop(.12)
      return
    }
    if(!enabled)return
    // A decoded recording runs on the audio clock. Seek only for real drift.
    if(current?.kind===kind&&Math.abs(ctx.currentTime-current.time-position)<.35)return
    if(Object.hasOwn(tracks,kind))start(kind,position)
  }
  const player={attachReception(audio){
      reception=audio
      audio.addEventListener('play',()=>{video?.pause();quietHouse();stop(.12)})
    },get ready(){return Promise.all([recordings.ready,ensemble.ready])},
    get bytes(){return ensemble.bytes+recordings.bytes+instrument.bytes},gesture,
    relocate(kind){
      if(current?.kind!==kind)return
      if(hidden[kind])stop(.12)
      else current.relocate?.()
    },
    changeLight(){
      const now=ctx.currentTime
      if(enabled&&exploring&&!current&&!player.request&&(!reception||reception.paused)&&(!video||video.paused)&&now>Math.max(quietUntil,responseAfter,30)){
        responseAfter=now+72;start('transition')
      }
    },update,toggleStage,discover,attach,volume,align,explore(v){
      exploring=v
      if(!v){
        quietHouse()
        if(!player.request&&['still','discover','transition','night'].includes(current?.kind))stop(.42)
      }
    },
    get position(){return current?ctx.currentTime-current.time:null},
    get playing(){return current?.kind==='stage'}}
  return player
}
