import {samples,voiceBudget} from './samples.js'
import cues from './audio/effects.json'
import environment from './audio/outdoors.json'
import neighborhood from './audio/barrio.json'
import machines from './audio/machines.json'
import * as T from 'three'
import {boilerAmbience} from './boiler-ambience.js'
import {roomAudio} from './room-audio.js'
import {foley} from './foley.js'
import {music,stageTarget,eventLocations} from './music.js'
import {objectRoom} from './acoustics.js'
import {airCurrent} from './cup-motion.js'

export function soundscape(walker,night,onTraffic,refresh){
  const {camera,doors}=walker
  const locations=eventLocations(),target=stageTarget(camera,locations),current=airCurrent(doors)
  const airFlow=new T.Vector2(),streetPoint={x:8,y:-10,z:1},washer={x:7.05,y:13.64,z:.54}
  const fire=new T.Vector3(2.56,26.57,2.02)
  const dir=new T.Vector3(),up=new T.Vector3()
  const lastPos=new T.Vector3(Infinity,0,0),lastRot=new T.Quaternion()
  const settings={steps:1,objects:1,machines:.85,outside:.75}
  let musicalSteps=false,eventOn=false,score,effects,ctx,ambient,air,rumble,media,clips,outdoors,block,devices,rooms,budget
  let coals,fireHidden=false,boilerDraft,drivers,voice
  let master,fireLevel,flames,volume=.48,musicVolume=.55,wind=1,lastVolume,lastNight
  let carStart=-Infinity,nextAmbient=0,nextBird=2,nextCar=4,nextNeighbor=14,nextLeaves=7,nextSpark=0
  let restAt=18,restEnd=0,stoked=-Infinity,nextSwirl=0,cycle,releaseDuck=0
  const atStage=e=>eventOn&&target(e)
  function at(node,{x,y,z}){node.setPosition(x,y,z);return node}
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
  function category(key,value){
    if(!Object.hasOwn(settings,key))return
    settings[key]=value
    if(rooms)rooms.buses[key].gain.setTargetAtTime(value,ctx.currentTime,.035)
  }
  function focus(kind,point,strength,room){
    score.gesture(kind,point,strength,room)
    const t=ctx.currentTime
    rooms.buses.outside.gain.setTargetAtTime(settings.outside*.54,t,.034)
    releaseDuck=t+.37
  }
  function fireRoom(){
    const room=objectRoom(fire)
    return room==='garden'?rooms.garden:rooms.route(room,'outside')
  }
  function init(){
    ctx=new AudioContext({latencyHint:'interactive'})
    const mobile=matchMedia('(pointer: coarse)').matches
    budget=voiceBudget(mobile?16:28)
    // Keep high-frequency transients on desktop. Decode the diffuse beds and
    // mobile Foley at lower rates without changing the device / video clock.
    const decoder=window.OfflineAudioContext?new OfflineAudioContext(1,1,mobile?24000:32000):ctx
    clips=samples(ctx,new URL('./audio/effects.mp3',import.meta.url),cues,{budget,decoder:mobile?decoder:ctx})
    outdoors=samples(ctx,new URL('./audio/outdoors.mp3',import.meta.url),environment,{budget,decoder})
    block=samples(ctx,new URL('./audio/barrio.mp3',import.meta.url),neighborhood,{lazy:true,budget,decoder})
    drivers={
      3:samples(ctx,new URL('./audio/conductor-corolla.mp3',import.meta.url),{complaint:[[0,2.68]]},{budget,decoder}),
      4:samples(ctx,new URL('./audio/conductor.mp3',import.meta.url),{complaint:[[0,2.7]]},{budget,decoder})
    }
    devices=samples(ctx,new URL('./audio/machines.mp3',import.meta.url),machines,{lazy:true,budget,decoder})
    master=ctx.createDynamicsCompressor()
    master.threshold.value=-8;master.knee.value=5;master.ratio.value=12
    master.attack.value=.003;master.release.value=.17;master.connect(ctx.destination)
    ambient=gain(master,0)
    rooms=roomAudio(ctx,walker,ambient,master)
    boilerDraft=boilerAmbience(ctx,rooms,spatial)
    for(const [key,v] of Object.entries(settings))rooms.buses[key].gain.value=v
    rooms.update(ctx.currentTime)
    score=music(ctx,walker,rooms,spatial,night,refresh,budget,mobile?decoder:ctx,current.cross,locations)
    rooms.music.gain.value=musicVolume
    score.volume(musicVolume)
    effects=foley(ctx,clips,rooms,spatial,walker,focus,score.gesture,budget)
    effects.musicalSteps=musicalSteps
    walker.onFootfall=effects.step
    doors.onMotion=effects.motion
    air=gain(rooms.exterior,.038);outdoors.play('air',air,.56,{loop:true,priority:10})
    rumble=gain(rooms.street,.06);outdoors.play('street',rumble,.52,{loop:true,priority:10})
    fireLevel=gain(fireRoom(),eventOn&&!fireHidden?1:0)
    coals=spatial(fire,1.13);coals.connect(fireLevel)
    flames=gain(coals,.13)
    outdoors.play('fire',coals,.32,{loop:true,priority:10})
    outdoors.play('flame',flames,.55,{loop:true,priority:10})
    setInterval(update,50)
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden&&ctx.state!=='running')ctx.resume().catch(()=>{})
    })
  }
  function moveVideo(center,angle,hidden){
    if(!media)return
    at(media,center)
    media.setOrientation(-.93*Math.cos(angle),-.93*Math.sin(angle),.38)
    media.disconnect()
    if(!hidden)media.connect(rooms.videoBus(center))
  }
  function enable(video,center,angle=0,hidden=false){
    if(!window.AudioContext)return
    if(!ctx)init()
    if(ctx.state==='suspended')ctx.resume()
    if(video&&!media){
      media=spatial(center,1.38)
      media.coneInnerAngle=115;media.coneOuterAngle=255;media.coneOuterGain=.32
      ctx.createMediaElementSource(video).connect(media)
      moveVideo(center,angle,hidden)
      score.attach(video)
    }
    update()
  }
  walker.street.horn=x=>{
    if(!ctx)return
    const panner=spatial({x:x+1.8,y:-14.2,z:.81},5),t=ctx.currentTime
    const horn=ctx.createOscillator(),level=ctx.createGain()
    horn.type='triangle'
    horn.frequency.value=422
    level.gain.setValueAtTime(0,t).linearRampToValueAtTime(.31,t+.022).setValueAtTime(.31,t+.21).linearRampToValueAtTime(0,t+.275)
    horn.connect(level).connect(panner).connect(rooms.street)
    horn.onended=()=>{level.disconnect();panner.disconnect()}
    horn.start(t);horn.stop(t+.28)
  }
  walker.street.complain=(x,model)=>{
    const driver=drivers?.[model]
    if(!driver||voice)return
    const speaker=voice=spatial({x:x+.38,y:-13.68,z:1.32},4)
    speaker.connect(rooms.street)
    driver.play('complaint',speaker,1,{priority:5,end:()=>{speaker.disconnect();voice=null}})
  }
  let reception
  function receptionPlayer(position){
    enable()
    if(!ctx)return
    if(!reception){
      reception=new Audio()
      // Keep the HRTF source at the laptop even across floors and doors.
      const speaker=spatial(position,1.75)
      ctx.createMediaElementSource(reception).connect(speaker)
      speaker.connect(rooms.garageMusic())
      score.attachReception(reception)
    }
    return reception
  }
  function outdoorsAt(key,point,room,level,range=6){
    effects.emit(key,point,level,{bank:block,room,category:'outside',priority:1,range})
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
    const elapsed=t-carStart
    onTraffic?.(elapsed<27?-72+elapsed*9:null)
    if(voice&&walker.street.car!=null)voice.positionX.setTargetAtTime(walker.street.car+.38,t,.025)
    if(t<nextAmbient)return
    nextAmbient=t+.04
    rooms.update(t)
    boilerDraft(p,t)
    score.update(t)
    const fade=(node,v,tau=.31)=>node.gain.setTargetAtTime(v,t,tau)
    if(lastVolume!==volume){fade(ambient,volume);lastVolume=volume}
    if(lastNight!==night.value){
      if(lastNight!=null)score.changeLight()
      fade(rumble,night.value?.044:.079)
      lastNight=night.value
    }
    if(releaseDuck&&t>=releaseDuck){fade(rooms.buses.outside,settings.outside,.22);releaseDuck=0}
    if(t>restAt){
      restEnd=t+5+Math.random()*4
      restAt=restEnd+21+Math.random()*18
    }
    const resting=t<restEnd
    wind=(resting?.29:1)*(1+.19*Math.sin(t*.36)+.2*Math.sin(t*.93))
    const gust=current(p,t,wind,airFlow).length()
    fade(air,.037*wind+Math.min(.05,gust*.37))
    if(eventOn&&!fireHidden){
      const energy=Math.exp(-Math.max(0,t-stoked)*.77)
      fade(flames,.14+energy*.62,.1)
      if(t>nextSpark){
        if(p.distanceToSquared(fire)<155)effects.emit('spark',fire,.085+energy*.12,{category:'outside',room:objectRoom(fire),priority:2})
        nextSpark=t+.21+Math.random()*(5.7-5.38*energy)
      }
    }
    if(!resting&&t>nextBird){
      // Source placement is independent of the observer's position.
      const rear=Math.random()<.68,left=Math.random()<.5
      const point=rear?{x:left?-.5:10.6,y:21+Math.random()*13,z:night.value?1.7:5.6}:
        {x:left?-3:13,y:-8.5,z:night.value?.5:6}
      outdoorsAt(night.value?'insect':'canopy',point,rear?'garden':'street',night.value?.041:.072,8)
      nextBird=t+(night.value?2+Math.random()*6:6+Math.random()*15)
    }
    if(!resting&&t>nextLeaves){
      const fabric=eventOn&&Math.random()<.45
      outdoorsAt(fabric?'flag':'leaves',fabric?{x:8.14,y:17.65,z:6.43}:{x:.45,y:21,z:4.5},'garden',.058*wind,4)
      nextLeaves=t+4+Math.random()*9
    }
    if(t>nextNeighbor){
      const rear=Math.random()<.4
      outdoorsAt('neighbor',rear?{x:-2,y:24,z:5}:{x:11,y:-5,z:2},rear?'garden':'street',.067)
      nextNeighbor=t+21+Math.random()*44
    }
    if(t>nextCar){
      if(Math.random()<.26)outdoorsAt('motor',streetPoint,'street',.16)
      else{
        carStart=t
        const car=spatial({x:-72,y:-14.2,z:.69},5)
        car.connect(rooms.street)
        car.positionX.linearRampToValueAtTime(171,t+27)
        block.play('car',car,.36,{delay:3.1,sync:true,priority:2,end:()=>car.disconnect()})
      }
      nextCar=t+24+Math.random()*(night.value?57:32)
    }
    if(cycle&&t>=cycle.end){cycle=null;refresh()}
    if(!cycle)devices.unloadAfter(38)
  }
  const cups={glass:'cupGlass',metal:'cupMetal',wood:'cupWood'}
  const impacts={glass:'jarGlass',metal:'jarMetal',wood:'jarWood'}
  function coffee(event,point,surface,fullness=0,speed=1.85,porcelain=false){
    if(!ctx)return
    if(event==='paid'){clips.play(event,ambient,.16,{priority:9});return}
    if(event==='sip'){clips.play(event,rooms.buses.objects,.15,{delay:.24,priority:5});return}
    const machine=event==='brew'||event==='ready'
    const position=machine?{x:2.561,y:13.35,z:4.55}:point
    if(machine||event==='water'){
      const opts={category:'machines',room:position.z>6?'landing':'dining',range:1.45,sync:true,priority:5}
      if(machine)score.gesture(event,position,1,opts.room)
      effects.emit(event,position,event==='ready'?.105:event==='brew'?.147:.196,{...opts,rate:1})
      if(event==='ready')effects.emit('device',position,.083,opts)
      if(event==='brew'){
        effects.emit('relay',position,.132,opts)
        effects.emit('steam',position,.085,{...opts,delay:3.74})
      }
      if(event==='water'){
        effects.emit('valve',position,.089,opts)
        effects.emit('bubble',position,.074,{...opts,delay:1.36})
        effects.emit('drop',position,.084,{...opts,delay:2.57})
      }
      return
    }
    const grab=event==='grab'
    const name=event==='impact'&&!porcelain?impacts[surface]??'impact':cups[surface]??'porcelain'
    const force=event==='impact'?Math.max(.04,Math.min(.37,.115*speed)):.219
    effects.emit(name,point,grab?.095:force,{rate:(grab?1.08:1)-fullness*.077,fullness,priority:5})
    if(fullness>.2&&!grab)effects.emit('slosh',point,.055*fullness,{delay:.06})
    if(!grab&&(event!=='impact'||force>.14))focus(name,point)
  }
  function slosh(point,strength){
    if(!ctx||ctx.currentTime<nextSwirl||strength<.0039)return
    nextSwirl=ctx.currentTime+.79
    effects.emit('slosh',point,Math.min(.066,strength*7),{priority:2})
  }
  function marker(length,point){
    if(!ctx||camera.position.distanceTo(point)>6)return
    effects.emit('marker',point,.12,{range:1.8,loop:true,length})
  }
  function machine(key,point,level,opts={}){
    return effects.emit(key,point,level,{bank:devices,category:'machines',priority:4,...opts})
  }
  function laundry(){
    enable()
    if(!ctx)return
    if(cycle){
      for(const cancel of cycle.cancel)cancel(.16)
      machine('brake',washer,.142,{room:'wash'})
      cycle=null;return
    }
    const opts={room:'wash',range:1.7,sync:true}
    cycle={end:ctx.currentTime+19,cancel:[
      machine('lock',washer,.165,opts),
      machine('wash',washer,.19,{...opts,delay:.63}),
      machine('spin',washer,.185,{...opts,delay:7.44,fadeIn:.6}),
      machine('floor',washer,.086,{room:'checker',range:3.3,delay:7.9,sync:true}),
      machine('brake',washer,.152,{...opts,delay:13.7})
    ]}
    focus('laundry',washer,1,'wash')
  }
  return {receptionPlayer,marker,enable,moveVideo,update,coffee,slosh,category,laundry,atStage,setVolume:v=>volume=v,
    setMusicalSteps(v){musicalSteps=v;if(effects)effects.musicalSteps=v},
    get audio(){return ctx&&{ctx,rooms,spatial,master}},
    get washing(){return !!cycle},
    get washTime(){return cycle?19+ctx.currentTime-cycle.end:0},
    get score(){return score},
    get stats(){return ctx&&{...budget.stats(),sources:rooms.sources,bytes:effects.bytes+clips.bytes+outdoors.bytes+block.bytes+devices.bytes+score.bytes}},
    contact:(...args)=>effects?.contact(...args),
    teleport(point){effects?.contact('teleport',point,1)},
    roll:balls=>effects?.roll(balls),
    game:(key,point,level)=>{
      if(!effects)return
      const room=objectRoom(point)
      machine(key,point,level,{room,category:'objects'})
      if(key==='kick')score.gesture(key,point,1,room)
    },
    stoke(){
      if(!ctx)return
      stoked=ctx.currentTime;nextSpark=stoked+.16
      effects.emit('log',fire,.2,{room:objectRoom(fire)})
      effects.emit('embers',fire,.26,{room:objectRoom(fire),delay:.08})
      focus('stoke',fire,1,objectRoom(fire))
    },
    moveFire(point,hidden){
      fire.copy(point)
      fire.z-=.04
      fireHidden=hidden
      if(!coals)return
      at(coals,fire)
      fireLevel.disconnect()
      fireLevel.connect(fireRoom())
      fireLevel.gain.setTargetAtTime(Number(eventOn&&!hidden),ctx.currentTime,.063)
    },
    moveEventPiece(id,matrix,hidden){
      locations.move(id,matrix,hidden)
      score?.relocate(id)
    },
    setEvent(v){
      eventOn=v
      if(fireLevel)fireLevel.gain.setTargetAtTime(Number(v&&!fireHidden),ctx.currentTime,.063)
      if(!v&&score?.playing)score.toggleStage()
    },
    get wind(){return wind},
    get breeze(){return wind-1+Math.min(.33,airFlow.length()*1.7)},
    explore:v=>score?.explore(v),
    setMusic(v){musicVolume=v;score?.volume(v)},
    get playing(){return score?.playing},
    get muted(){return !musicVolume},
    toggleStage(){enable();score?.toggleStage()},
    discover(){enable();score?.discover('obelisk')}
  }
}
