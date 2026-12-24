import {samples} from './samples.js'
import tracks from './audio/music.json'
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

export const concertDuration=tracks.stage[0][1]
const levels={stage:.42,night:.061,coin:.17,obelisk:.19}

export function music(ctx,walker,rooms,spatial,night,refresh){
  const {camera}=walker
  const recordings=samples(ctx,new URL('./audio/music.mp3',import.meta.url),tracks)
  const found=new Set()
  const anchor=new T.Vector3(),look=new T.Vector3(),toCoin=new T.Vector3()
  let current=null,lastMove=0,nightAfter=0,coinSince=null,quietUntil=0
  let exploring=false,enabled=true,video=null,still=false

  function stop(fade){
    if(!current)return
    const phrase=current
    current=null
    phrase.cancel(fade)
    quietUntil=ctx.currentTime+6
    if(phrase.kind==='stage')refresh()
  }
  function start(kind,offset=0){
    stop(.38)
    const point={stage,coin,obelisk:miniature}[kind]
    const speaker=point?spatial(point,kind==='stage'?4.6:1.7):null
    speaker?.connect(kind==='obelisk'?rooms.souvenir:rooms.stage)
    const phrase={kind,time:ctx.currentTime-offset}
    current=phrase
    phrase.cancel=recordings.play(kind,speaker??rooms.music,levels[kind],{
      offset,sync:true,end(){
        speaker?.disconnect()
        if(current!==phrase)return
        current=null
        quietUntil=ctx.currentTime+6
        if(kind==='stage')refresh()
      }
    })
    if(kind==='stage')refresh()
  }
  function discover(kind){
    if(!enabled||found.has(kind)||(video&&!video.paused)||(current&&current.kind!=='night'))return
    found.add(kind)
    if(player.request)return player.request(kind)
    start(kind)
  }
  function update(now){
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
      else start('night')
    }
  }
  function toggleStage(){
    if(current?.kind==='stage'){stop(.65);return}
    if(!enabled)return
    video?.pause()
    start('stage')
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
    // A decoded recording runs on the audio clock. Seek only for real drift.
    if(current?.kind===kind&&Math.abs(ctx.currentTime-current.time-position)<.35)return
    if(Object.hasOwn(tracks,kind))start(kind,position)
  }
  const player={ready:recordings.ready,update,toggleStage,discover,attach,volume,align,explore:v=>exploring=v,
    get position(){return current?ctx.currentTime-current.time:null},
    get playing(){return current?.kind==='stage'}}
  return player
}
