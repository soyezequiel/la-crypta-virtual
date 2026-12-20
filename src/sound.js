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
  let ctx,ambient,air,rumble,outside,media,speaker,coals,buffer,rooms
  let nextBird=0,nextCar=0,nextPop=0,volume=.48,wind=1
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
  function noise(destination,hz,type='lowpass',loop=true){
    const n=ctx.createBufferSource(),f=ctx.createBiquadFilter()
    n.buffer=buffer;n.loop=loop
    f.type=type;f.frequency.value=hz;f.Q.value=.72
    n.connect(f);f.connect(destination)
    n.start(ctx.currentTime,Math.random()*4)
    return n
  }
  function init(){
    ctx=new AudioContext()
    buffer=ctx.createBuffer(1,ctx.sampleRate*6,ctx.sampleRate)
    const samples=buffer.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
    ambient=gain(ctx.destination,0)
    rooms=roomAudio(ctx,walker,ambient)
    score=music(ctx,walker,rooms,spatial,night,refresh)
    rooms.music.gain.value=musicVolume
    score.volume(musicVolume)
    effects=foley(ctx,buffer,ambient,spatial,walker)
    walker.onFootfall=effects.step
    doors.onMotion=effects.motion
    outside=rooms.exterior
    air=gain(outside,.036);noise(air,610,'bandpass')
    rumble=gain(rooms.street,.051);noise(rumble,134)
    fireLevel=gain(rooms.garden,eventOn?1:0)
    coals=spatial(fire,.9);coals.connect(fireLevel)
    noise(gain(coals,.042),1920,'bandpass')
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
  function chirp(t,cricket){
    // Keep the call at a fixed tree or hedge while the listener turns or crosses a door.
    const rear=camera.position.y>7,left=Math.random()<.5
    const point=rear?{x:left?-.5:10.6,y:21+Math.random()*13,z:cricket?1.7:5.6}:
      {x:left?-3:13,y:-8.5,z:cricket?.5:6}
    const pan=spatial(point,8)
    pan.connect(rear?rooms.garden:rooms.street)
    const root=cricket?4020+Math.random()*300:1670+Math.random()*870
    const n=cricket?5:2+Math.floor(Math.random()*3)
    for(let j=0;j<n;j++){
      const g=gain(pan,0),o=ctx.createOscillator()
      const start=t+j*(cricket?.088:.208),end=start+(cricket?.059:.147)
      g.gain.setValueAtTime(0,start)
      g.gain.linearRampToValueAtTime(cricket?.006:.013,start+.016)
      g.gain.exponentialRampToValueAtTime(.00001,end)
      o.frequency.setValueAtTime(root,start)
      o.frequency.exponentialRampToValueAtTime(root*(cricket?1.04:1.17+Math.random()*.31),start+.046)
      o.frequency.exponentialRampToValueAtTime(root*(cricket?.99:.94),end)
      o.connect(g);o.start(start);o.stop(end)
      o.onended=()=>{g.disconnect();if(j===n-1)pan.disconnect()}
    }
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
      chirp(t,night.value)
      nextBird=t+(night.value?1+Math.random()*2.7:4+Math.random()*11)
    }
    if(t>nextCar){
      carStart=t
      const car=spatial(new T.Vector3(-67,-14.2,.69),5)
      car.connect(rooms.street)
      car.positionX.linearRampToValueAtTime(77,t+16)
      const g=gain(car,0),n=noise(g,344)
      g.gain.linearRampToValueAtTime(.29,t+8)
      g.gain.linearRampToValueAtTime(0,t+16)
      n.stop(t+16);n.onended=()=>car.disconnect()
      nextCar=t+19+Math.random()*19
    }
    if(t>nextPop&&p.distanceToSquared(fire)<64){
      const g=gain(coals,0),pop=noise(g,760+Math.random()*3000,'bandpass')
      g.gain.linearRampToValueAtTime(.07+.14*Math.random(),t+.002)
      g.gain.exponentialRampToValueAtTime(.0001,t+.085)
      pop.stop(t+.09);pop.onended=()=>g.disconnect()
      nextPop=t+.04+Math.random()*.54
    }
  }
  let machine
  const dispensers=new Map()
  function coffee(event,point,surface){
    if(!ctx)return
    if(!machine){
      machine=spatial(new T.Vector3(2.561,13.35,4.55),1.45)
      machine.connect(rooms.dining)
    }
    let dest=ambient
    if(event==='brew'||event==='ready')dest=machine
    if(event==='water'){
      if(!dispensers.has(point)){
        const emitter=spatial(point,1.25)
        emitter.connect(point.z>6?rooms.landing:rooms.dining)
        dispensers.set(point,emitter)
      }
      dest=dispensers.get(point)
    }
    if(event==='grab'||event==='put'||event==='impact'){
      dest=spatial(point,1.02)
      dest.connect(ambient)
    }
    const t=ctx.currentTime+.01
    function envelope(start,length,peak,attack){
      const g=gain(dest,0),a=t+start
      g.gain.setValueAtTime(0,a)
      g.gain.linearRampToValueAtTime(peak,a+attack)
      g.gain.exponentialRampToValueAtTime(.0001,a+length)
      return g
    }
    function note(start,hz,length,level,end=hz,type='sine'){
      const g=envelope(start,length,level,.009),o=ctx.createOscillator()
      o.type=type
      o.frequency.setValueAtTime(hz,t+start)
      o.frequency.exponentialRampToValueAtTime(end,t+start+length*.78)
      o.connect(g);o.start(t+start);o.stop(t+start+length)
      o.onended=()=>g.disconnect()
      return o
    }
    function rush(start,hz,length,level){
      const g=envelope(start,length,level,Math.min(.13,length*.22))
      const n=noise(g,hz,'bandpass')
      n.stop(t+start+length);n.onended=()=>g.disconnect()
    }
    function porcelain(){
      const power=event==='grab'?.42:1
      const hit=(s,hz,d,v)=>note(s,hz,d,v*power)
      const ring=hit(0,1466,.33,.071)
      hit(0,2318,.19,.039);hit(0,3640,.12,.018)
      rush(0,740,.095,.14*power)
      let tail=ring
      if(surface==='glass'){
        hit(.002,2860,.31,.037)
        tail=hit(.001,3844,.62,.041)
      }else if(surface==='metal'){
        hit(.006,847,.24,.059);hit(.026,1960,.15,.031)
        tail=hit(.003,1276,.46,.046)
      }else if(surface==='wood'){
        note(0,235,.14,.106*power,99)
        rush(.01,419,.12,.21*power)
      }
      tail.addEventListener('ended',()=>dest.disconnect())
    }
    if(event==='impact'){
      const hz=surface==='metal'?843:surface==='glass'?1470:128
      rush(0,465,.082,.14)
      const tail=note(0,hz,.27,.065,hz*.94)
      tail.addEventListener('ended',()=>dest.disconnect())
    }else if(event==='paid'){
      // Two confirmation pings, then a rising major ninth and a short applause.
      for(const [i,f] of [659,988,1319,1568,1976,2349].entries()){
        const s=[0,.105,.32,.402,.48,.59][i]
        note(s,f,.74,.11-i*.01);note(s,2*f,.23,.021)
      }
      note(.32,196,.85,.14,196,'triangle')
      for(let i=0;i<26;i++)rush(.42+Math.random()*.85,800+Math.random()*1700,.16,.05)
    }else if(event==='brew'){
      note(.04,200,.11,.12,75);rush(.07,700,1.65,.27)
      note(.09,86,1.13,.067,155,'triangle')
      for(let i=0;i<6;i++){
        note(1.1+i*.5,61,.83,.053,64,'triangle')
        rush(1.13+i*.5,1300+i*80,1.2,.086)
        // The tray resonates briefly with each pump stroke.
        note(1.12+i*.5,847,.14,.012,829)
        note(1.14+i*.5,1276,.102,.008,1266)
      }
      for(let i=0;i<34;i++){
        const f=355+6*i+Math.random()*160
        note(1.22+i*.085,f,.087,.025,f*1.52)
      }
      rush(3.92,3600,1.1,.15)
    }else if(event==='water'){
      note(0,580,.095,.053,274)
      rush(.15,2100,2.36,.19)
      for(let i=0;i<28;i++){
        const f=310+i*13+Math.random()*110
        note(.19+i*.074,f,.114,.016,f*1.42)
      }
      for(const s of [.48,1.06,1.21,1.86])note(s,130,.18,.059,248)
      note(2.34,423,.108,.046,208)
    }else if(event==='ready'){
      note(0,880,.31,.067);note(.12,1320,.48,.068)
    }else if(event==='sip'){
      rush(.24,1450,.6,.18);rush(.36,760,.48,.19)
      note(.53,294,.21,.075,132);note(.68,176,.22,.05,95)
    }else porcelain()
  }
  function marker(length,point){
    if(!ctx||camera.position.distanceTo(point)>6)return
    const pan=spatial(point,1.8)
    pan.connect(ambient)
    const env=gain(pan,0),start=ctx.currentTime
    const n=noise(env,2150,'bandpass',false)
    for(let x=0;x<length-.03;x+=.036)
      env.gain.linearRampToValueAtTime(.016+Math.random()*.052,start+x+.018)
    env.gain.linearRampToValueAtTime(0,start+length)
    n.stop(start+length+.01)
    n.onended=()=>pan.disconnect()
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
