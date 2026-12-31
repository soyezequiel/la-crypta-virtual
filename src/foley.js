import {contactSounds} from './contact-sounds.js'
import {floorAt,roomAt,doorRoom,objectRoom} from './acoustics.js'

const weights={wood:.19,timber:.21,tile:.19,stone:.16,concrete:.18,rug:.115,grass:.135}
const volumes={shatter:.46,shard:.19,embers:.28,switch:.23,chairSlide:.21,chairScrape:.19,caster:.19}
const touch={wood:'cupWood',metal:'jarMetal',glass:'candleGlass',ceramic:'porcelain',cloth:'cloth',stone:'stone'}
const rub={wood:'chairSlide',metal:'chairScrape',glass:'marker',ceramic:'marker',cloth:'cloth',stone:'concrete'}
const slides=new Set(['caster','chairSlide','chairScrape'])
const cabinet={x:6.75,y:1.86,z:4.85}

export function foley(ctx,clips,rooms,spatial,walker,focus,playMusic,budget){
  const generated=contactSounds(ctx,budget)
  const feet=[-1,0,1].map(side=>{
    const p=ctx.createStereoPanner()
    p.pan.value=side*.14;p.connect(rooms.buses.steps)
    return p
  })
  function emit(key,point,level,{room,category='objects',range=category==='objects'?1.5:1.25,bank=clips,...options}={}){
    const pan=spatial(point,range)
    const end=rooms.connect(pan,point,category,room)
    return bank.play(key,pan,level*(.935+Math.random()*.12),{
      rate:.965+Math.random()*.07,...options,end
    })
  }
  let lastLanding=-Infinity,relief,previousTread,previousFloor,musicalSteps=false
  function step(pace,side,landing){
    if(ctx.state!=='running')return
    if(landing)lastLanding=ctx.currentTime
    else if(ctx.currentTime-lastLanding<.14)return
    const {x,y}=walker.camera.position,h=walker.level/25-.4
    const material=floorAt(x,y,h,walker.doors?.party?.value!==0)
    const power=weights[material]*(landing?1+landing*.22:.56+Math.min(4,pace)*.22)
    const rate=(landing?.89:.96)+Math.random()*.08+side*.018
    clips.play(material,feet[side+1],Math.min(.41,power),{rate,priority:5})
    if(musicalSteps&&(landing||material!==previousFloor)){
      playMusic('floor:'+material,{x,y,z:h+.08},landing?1:.55,roomAt(x,y,h))
    }
    previousFloor=material
    if(material==='timber'){
      const tread=Math.round(h*6)
      if(tread!==previousTread||landing){
        const point={x,y,z:h+.07}
        if(!landing)playMusic('tread',point)
        emit('creak',point,power*.66,{room:'stairs',category:'steps',rate:.91+(tread%5)*.035,delay:.047})
        relief?.()
        relief=emit('relief',point,.051,{room:'stairs',category:'steps',delay:.43+Math.random()*.23})
      }
      previousTread=tread
    }else previousTread=null
    if(!landing)return
    clips.play('land',feet[1],Math.min(.175,landing*.037),{rate,priority:5})
    const distance=Math.hypot(x-cabinet.x,y-cabinet.y)
    if(distance<2.75&&roomAt(x,y,h)==='hall'&&Math.abs(h-3.4)<.22){
      emit('cabinet',cabinet,.19*Math.min(1,landing/3)*(1-distance/2.75),{room:'hall',delay:.079,range:2})
      focus('cabinet',cabinet,Math.min(1,landing/3),'hall')
    }
  }

  const hinges=new Map()
  function motion(d,event){
    hinges.get(d)?.()
    hinges.delete(d)
    if(ctx.state!=='running')return
    const part=d.parts[0],id=part.id
    const gate=id==='left',iron=id==='streetL'
    const glass=['glass','gardenL','terraceL','miniL'].includes(id)
    const rate=(id==='main'?.88:1)+(part.x%1)*.045
    const theta=(d.t*d.t*(3-2*d.t)-part.rest)*part.turn*Math.PI/2
    function position(r){
      return {x:part.x+r*(part.dx*Math.cos(theta)-part.dy*Math.sin(theta)),
        y:part.y+r*(part.dx*Math.sin(theta)+part.dy*Math.cos(theta)),z:d.floor+1.04}
    }
    const point=position(.9),room=doorRoom(part,d.floor,rooms.listener)
    if(event==='unlatch'||event==='swing'){
      if(event==='unlatch'){
        if(iron||gate||id==='main')emit('key',point,.085,{rate,room})
        emit('handle',point,.15,{rate,room})
        emit('latch',point,.16,{rate,delay:.049,room})
      }
      d.audioStart=d.t
      hinges.set(d,emit('hinge',position(.18),gate?.24:.13,{rate:gate?.74:rate,delay:.065,room}))
      return
    }
    if(event==='open'&&['main','dining','gardenL'].includes(id))playMusic('open',point,1,room)
    if(event==='close'){
      const force=(.48+.52*(d.audioStart??1))*(gate?1.18:iron?1.08:1)
      emit(gate?'gateClose':iron?'iron':glass?'glassClose':'close',point,.28*force,{rate,room,priority:6})
      if(glass)emit('pane',point,.12*force,{delay:.034,room})
      if(force>.75)emit('frame',position(.13),.122*force,{room,rate:gate?.72:.88,delay:.05,range:2.5})
      focus('door',point)
    }else emit('stop',point,event==='blocked'?.21:.1,{rate,room})
  }
  // Follow only the dominant ball with a soft textile contact. At 240 Hz
  // the simulation already knows the speed. Sample that state after each frame.
  let nextRoll=0
  function roll(balls){
    const t=ctx.currentTime
    if(t<nextRoll||ctx.state!=='running')return
    let ball,squared=.16
    for(const b of balls){
      const speed=b.vx*b.vx+b.vy*b.vy
      if(!b.fall&&speed>squared){squared=speed;ball=b}
    }
    if(!ball)return
    const room=objectRoom(ball)
    if(rooms.listener!==room&&!(room==='salon'&&rooms.listener==='dining'))return
    const speed=Math.sqrt(squared)
    nextRoll=t+.31
    emit('cloth',ball,Math.min(.042,speed*.018),{
      room,rate:.56+.087*speed,priority:2,range:1.13
    })
  }
  const last=new Map()
  function contact(kind,point,level){
    const interval=slides.has(kind)?.26:kind==='resin'?.023:.01
    if(ctx.currentTime-last.get(kind)<interval)return
    last.set(kind,ctx.currentTime)
    if(generated.has(kind)){
      emit(kind,point,level*(kind==='teleport'?.46:.39),{bank:generated,priority:kind==='sizzle'?1:5})
      return
    }
    if(kind.startsWith('touch-')||kind.startsWith('rub-')){
      const drag=kind.startsWith('rub-'),label=kind.slice(drag?4:6)
      const key=(drag?rub:touch)[label]??'stone'
      emit(key,point,level*(drag?.19:.25),{priority:drag?1:3,
        rate:(drag?.8:.92)+Math.random()*.18,length:drag?.175:.23,fadeOut:.05})
      return
    }
    const rate=(kind==='candleGlass'?.8:kind==='resin'?.86+.18*level:.95)+Math.random()*.1
    emit(kind,point,(volumes[kind]??.32)*level,{rate,priority:kind==='cue'?6:4})
    if(kind==='rail'||kind==='pocket')emit('frame',point,.057*level,{delay:.03,rate:.9+level*.22})
    if(kind==='neon')playMusic(kind,point,level,'garden')
    if(kind==='pocket'||kind==='cue'||kind==='switch'||kind==='shatter')focus(kind,point,level)
  }
  return {step,motion,contact,emit,roll,get bytes(){return generated.bytes},
    set musicalSteps(value){musicalSteps=value;previousFloor=null}}
}
