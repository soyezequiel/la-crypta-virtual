import {floorAt} from './acoustics.js'

const weights={wood:.21,timber:.23,tile:.19,stone:.19,concrete:.18,rug:.105,grass:.14}
const volumes={shatter:.53,shard:.21,embers:.28,switch:.25,chairSlide:.23,chairScrape:.21,caster:.21}
const slides=new Set(['caster','chairSlide','chairScrape'])

export function foley(ctx,clips,ambient,spatial,walker){
  const feet=[-1,0,1].map(side=>{
    const p=ctx.createStereoPanner()
    p.pan.value=side*.14;p.connect(ambient)
    return p
  })
  let lastLanding=-Infinity
  function step(pace,side,landing){
    if(ctx.state!=='running')return
    if(landing)lastLanding=ctx.currentTime
    else if(ctx.currentTime-lastLanding<.14)return
    const {x,y}=walker.camera.position,h=walker.level/25-.4
    const material=floorAt(x,y,h,walker.doors?.party?.value!==0)
    const power=weights[material]*(landing?1+landing*.27:.55+Math.min(4,pace)*.24)
    const rate=(landing?.89:.96)+Math.random()*.08+side*.018
    clips.play(material,feet[side+1],Math.min(.48,power),{rate})
  }

  const hinges=new Map()
  function motion(d,event){
    hinges.get(d)?.()
    if(ctx.state!=='running')return
    const part=d.parts[0],id=part.id
    const gate=id==='left'||id==='streetL'
    const glass=['glass','gardenL','terraceL','miniL'].includes(id)
    const rate=(id==='main'?.88:1)+(part.x%1)*.045
    const latch=event==='close'||event==='unlatch'
    const theta=(d.t*d.t*(3-2*d.t)-part.rest)*part.turn*Math.PI/2
    const r=latch?.9:event==='blocked'?.72:.18
    const point={x:part.x+r*(part.dx*Math.cos(theta)-part.dy*Math.sin(theta)),
      y:part.y+r*(part.dx*Math.sin(theta)+part.dy*Math.cos(theta)),z:d.floor+1.04}
    const pan=spatial(point,1.3)
    pan.connect(ambient)
    if(event==='unlatch'||event==='swing'){
      if(latch)clips.play('latch',pan,.21,{rate})
      const stop=clips.play(gate?'gate':glass?'glass':'swing',pan,.18,{
        rate,delay:latch?.055:0,end(){
          if(hinges.get(d)===stop)hinges.delete(d)
          pan.disconnect()
        }
      })
      hinges.set(d,stop)
    }else{
      const close=gate?'gateClose':glass?'glassClose':'close'
      const level=event==='close'?.4:event==='blocked'?.24:.12
      clips.play(event==='close'?close:'stop',pan,level,{rate,end:()=>pan.disconnect()})
    }
  }
  const last=new Map()
  function contact(kind,point,level){
    // Limit repeated scrapes and simultaneous clacks during a break shot.
    const interval=slides.has(kind)?.26:kind==='resin'?.023:.01
    if(ctx.currentTime-last.get(kind)<interval)return
    last.set(kind,ctx.currentTime)
    const pan=spatial(point,1.25)
    pan.connect(ambient)
    const rate=(kind==='candleGlass'?.8:.95)+Math.random()*.1
    clips.play(kind,pan,(volumes[kind]??.36)*level,{
      rate,end:()=>pan.disconnect()
    })
  }
  return {step,motion,contact}
}
