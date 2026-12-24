import {samples} from './samples.js'
import cues from './audio/effects.json'
import environment from './audio/outdoors.json'
import * as T from 'three'
import {roomAudio} from './room-audio.js'
import {foley} from './foley.js'
import {music,stageTarget} from './music.js'

// Build one audio graph per visit, on the first gesture. World coordinates are in metres.
export function soundscape(walker,night,onTraffic,refresh){
  const {camera,doors}=walker
  const target=stageTarget(camera)
  let eventOn=false,fireLevel,effects
  const atStage=e=>eventOn&&target(e)
  let score,musicVolume=.55,restAt=18,restEnd=0
  let carStart=-Infinity
  let ctx,ambient,air,rumble,outside,media,speaker,coals,clips,outdoors,rooms
  let nextBird=0,nextCar=0,volume=.48,wind=1
  const dir=new T.Vector3(),up=new T.Vector3()
  const lastPos=new T.Vector3(Infinity,0,0),lastRot=new T.Quaternion()
  let lastVolume,lastNight,nextAmbient=0
  const fire=new T.Vector3(2.56,26.57,2.02)
  function at(node,position){
    const {x,y,z}=position
    node.setPosition(x,y,z)
    return node
  }
  function spatial(position,range){
    const node=at(ctx.createPanner(),position)
    node.panningModel='HRTF'
    node.refDistance=range;node.rolloffFactor=1.42
    return node
  }
  function gain(destination,value){
    const g=ctx.createGain()
    g.gain.value=value;g.connect(destination)
    return g
  }
  function init(){
    ctx=new AudioContext()
    clips=samples(ctx,new URL('./audio/effects.mp3',import.meta.url),cues)
    outdoors=samples(ctx,new URL('./audio/outdoors.mp3',import.meta.url),environment)
    ambient=gain(ctx.destination,0)
    rooms=roomAudio(ctx,walker,ambient)
    score=music(ctx,walker,rooms,spatial,night,refresh)
    rooms.music.gain.value=musicVolume
    score.volume(musicVolume)
    effects=foley(ctx,clips,ambient,spatial,walker)
    walker.onFootfall=effects.step
    doors.onMotion=effects.motion
    outside=rooms.exterior
    air=gain(outside,.036);outdoors.play('air',air,.44,{loop:true})
    rumble=gain(rooms.street,.051);outdoors.play('street',rumble,.49,{loop:true})
    fireLevel=gain(rooms.garden,eventOn?1:0)
    coals=spatial(fire,.9);coals.connect(fireLevel)
    outdoors.play('fire',coals,.38,{loop:true})
    // Keep environmental sounds running independently of the render loop.
    setInterval(update,50)
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)ctx.suspend()
      else ctx.resume()
    })
  }
  function enable(video,center){
    if(!window.AudioContext)return
    if(!ctx)init()
    if(ctx.state==='suspended')ctx.resume()
    if(video&&!media){
      speaker=spatial(center,1.38)
      speaker.setOrientation(-.93,0,.38)
      speaker.coneInnerAngle=115;speaker.coneOuterAngle=255;speaker.coneOuterGain=.32
      media=ctx.createMediaElementSource(video)
      media.connect(speaker);speaker.connect(rooms.video)
      score.attach(video)
    }
    update()
  }
  function chirp(cricket){
    // Keep the call at a fixed tree or hedge while the listener turns or crosses a door.
    const rear=camera.position.y>7,left=Math.random()<.5
    const point=rear?{x:left?-.5:10.6,y:21+Math.random()*13,z:cricket?1.7:5.6}:
      {x:left?-3:13,y:-8.5,z:cricket?.5:6}
    const pan=spatial(point,8)
    pan.connect(rear?rooms.garden:rooms.street)
    clips.play(cricket?'cricket':'bird',pan,cricket?.043:.075,{
      rate:.93+Math.random()*.14,end:()=>pan.disconnect()
    })
  }
  function update(){
    if(!ctx||ctx.state!=='running')return
    const t=ctx.currentTime,p=camera.position
    if(!lastPos.equals(p)||!lastRot.equals(camera.quaternion)){
      camera.getWorldDirection(dir)
      up.set(0,1,0).applyQuaternion(camera.quaternion)
      at(ctx.listener,p).setOrientation(dir.x,dir.y,dir.z,up.x,up.y,up.z)
      lastPos.copy(p);lastRot.copy(camera.quaternion)
    }
    const fade=(node,v)=>node.gain.setTargetAtTime(v,t,.31)
    if(lastVolume!==volume){fade(ambient,volume);lastVolume=volume}
    if(lastNight!==night.value){
      fade(rumble,night.value?.06:.093)
      lastNight=night.value
    }
    const elapsed=t-carStart
    onTraffic?.(elapsed<16?-67+elapsed*9:null)
    if(t<nextAmbient)return
    nextAmbient=t+.04
    rooms.update(t)
    score.update(t)
    // Gaps in the wind and calls leave the street, coals and physical sounds audible.
    if(t>restAt){
      restEnd=t+5+Math.random()*4
      restAt=restEnd+21+Math.random()*18
    }
    const resting=t<restEnd
    wind=(resting?.29:1)*(1+.19*Math.sin(t*.36)+.2*Math.sin(t*.93))
    fade(air,.059*wind)
    if(!resting&&t>nextBird){
      chirp(night.value)
      nextBird=t+(night.value?1+Math.random()*2.7:4+Math.random()*11)
    }
    if(t>nextCar){
      carStart=t
      const car=spatial(new T.Vector3(-67,-14.2,.69),5)
      car.connect(rooms.street)
      car.positionX.linearRampToValueAtTime(77,t+16)
      // The sedan passes the centre of the street about eight seconds into its route.
      outdoors.play('car',car,.42,{delay:3.1,sync:true,end:()=>car.disconnect()})
      nextCar=t+19+Math.random()*19
    }
  }
  const levels={paid:.16,ready:.12,water:.22,brew:.17,sip:.15}
  const cups={glass:'cupGlass',metal:'cupMetal',wood:'cupWood'}
  const impacts={glass:'jarGlass',metal:'jarMetal',wood:'jarWood'}
  function coffee(event,point,surface){
    if(!ctx)return
    if(event==='paid'||event==='sip'){
      clips.play(event,ambient,levels[event],{delay:event==='sip'?.24:0})
      return
    }
    const machine=event==='brew'||event==='ready'
    const pan=spatial(machine?{x:2.561,y:13.35,z:4.55}:point,machine?1.45:event==='water'?1.25:1.02)
    pan.connect(machine?rooms.dining:event==='water'?(point.z>6?rooms.landing:rooms.dining):ambient)
    let name=event
    if(event==='impact')name=impacts[surface]??'impact'
    if(event==='put'||event==='grab')name=cups[surface]??'porcelain'
    clips.play(name,pan,levels[event]??(event==='grab'?.1:.23),{
      rate:event==='grab'?1.09:1,sync:machine||event==='water',end:()=>pan.disconnect()
    })
  }
  function marker(length,point){
    if(!ctx||camera.position.distanceTo(point)>6)return
    const pan=spatial(point,1.8)
    pan.connect(ambient)
    clips.play('marker',pan,.12,{loop:true,length,end:()=>pan.disconnect()})
  }
  return {marker,enable,update,coffee,atStage,setVolume:v=>volume=v,
    get audio(){return ctx&&{ctx,rooms,spatial}},
    get score(){return score},
    contact:(...args)=>effects?.contact(...args),
    setEvent(v){
      eventOn=v
      if(fireLevel)fireLevel.gain.setTargetAtTime(Number(v),ctx.currentTime,.063)
      if(!v&&score?.playing)score.toggleStage()
    },
    get wind(){return wind},
    explore:v=>score?.explore(v),
    setMusic(v){musicVolume=v;score?.volume(v)},
    get playing(){return score?.playing},
    get muted(){return !musicVolume},
    toggleStage(){enable();score?.toggleStage()},
    discover(){enable();score?.discover('obelisk')}
  }
}
