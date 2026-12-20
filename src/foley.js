import {floorAt} from './acoustics.js'

// Heel, sole, scrape and body resonance. Hz, seconds and linear amplitude.
const shoes={
  wood:     [610,2100,.14,135,.085],
  timber:   [460,1680,.20,104,.105],
  tile:     [1300,4600,.095,216,.09],
  stone:    [960,3200,.115,166,.087],
  concrete: [750,2700,.105,145,.078],
  rug:      [280,760,.125,86,.041],
  grass:    [430,3450,.19,74,.055]
}

export function foley(ctx,buffer,ambient,spatial,walker){
  // Short, independent voices. Each releases its source and filter at the end.
  function voice(out,start,length,level,hz,end=hz,q=0,attack=.004){
    const g=ctx.createGain(),stop=start+length
    const source=q?ctx.createBufferSource():ctx.createOscillator()
    const tone=q?ctx.createBiquadFilter():source
    if(q){
      source.buffer=buffer
      tone.type='bandpass';tone.Q.value=q
      source.connect(tone)
    }
    tone.frequency.setValueAtTime(hz,start)
    tone.frequency.exponentialRampToValueAtTime(end,stop)
    tone.connect(g);g.connect(out)
    g.gain.setValueAtTime(0,start)
    g.gain.linearRampToValueAtTime(level,start+attack)
    g.gain.exponentialRampToValueAtTime(.00001,stop)
    if(q)source.start(start,Math.random()*4)
    else source.start(start)
    source.stop(stop)
    source.onended=()=>{source.disconnect();if(q)tone.disconnect();g.disconnect()}
    return source
  }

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
    const [heel,sole,length,body,weight]=shoes[material]
    const out=feet[side+1],t=ctx.currentTime+.008
    const pitch=.93+Math.random()*.14+side*.018
    const power=weight*(landing?1+landing*.27:.55+Math.min(4,pace)*.24)*(.9+Math.random()*.18)
    const soft=material==='grass'||material==='rug'
    voice(out,t,length,power*2.2,heel*pitch,heel*.52,.82)
    voice(out,t,length*1.32,power*.65,body*pitch,body*.51)
    const toe=t+(landing?.025:.063)+Math.random()*.014
    voice(out,toe,length*1.12,power*(soft?2.8:.9),sole*pitch,sole*.6,.75,.013)
    if(material==='grass'){
      for(let i=0;i<6;i++)voice(out,t+.024*i,.065,power*.67,2300+Math.random()*3600,1050,1.1)
    }else if(material==='wood'||material==='timber'){
      // Fixed loose boards, so retracing a path gives the same creak.
      const board=Math.floor(x*2)+Math.floor(y*3)*7
      if(board%6===0||material==='timber'){
        const hz=340+(board%9)*29
        voice(out,toe,.28,power*.85,hz,hz*1.52,9,.044)
        voice(out,toe+.042,.22,power*.36,hz*2.1,hz*1.86,12,.025)
      }
    }else if(material==='tile')voice(out,t,.053,power*.85,3800*pitch,2350,1.3)
  }

  // Play only on a change of mechanical state, never once per collision substep.
  const hinges=new Map()
  function motion(d,event){
    const last=hinges.get(d)
    const now=ctx.currentTime
    if(last){
      last.gain.cancelScheduledValues(now)
      last.gain.setTargetAtTime(0,now,.012)
      hinges.delete(d)
    }
    if(ctx.state!=='running')return
    const part=d.parts[0],id=part.id
    const gate=id==='left'||id==='streetL'
    const glass=['glass','gardenL','terraceL','miniL'].includes(id)
    const pitch=(gate?.67:glass?1.26:id==='main'?.79:1)*(1+(part.x%1)*.13)
    const latch=event==='close'||event==='unlatch'
    const theta=(d.t*d.t*(3-2*d.t)-part.rest)*part.turn*Math.PI/2
    const r=latch?.9:event==='blocked'?.72:.18
    const point={x:part.x+r*(part.dx*Math.cos(theta)-part.dy*Math.sin(theta)),
      y:part.y+r*(part.dx*Math.sin(theta)+part.dy*Math.cos(theta)),z:d.floor+1.04}
    const p=spatial(point,1.3),out=ctx.createGain(),t=now+.008
    out.connect(p);p.connect(ambient)
    function click(offset,level){
      voice(out,t+offset,.066,level,3400*pitch,1640,1.4)
      voice(out,t+offset,.091,level*.54,1240*pitch,670,4)
    }
    let release
    if(event==='unlatch'||event==='swing'){
      if(latch){click(0,.2);click(.048,.12)}
      const hinge=ctx.createGain()
      hinge.connect(out);hinges.set(d,hinge)
      const a=t+(latch?.06:0),hz=(gate?610:425)*pitch
      release=voice(hinge,a,gate?.9:.61,.105,hz,d.open?hz*1.53:hz*.66,12,.13)
      voice(hinge,a,.55,.042,1440*pitch,760,1.2,.084)
      if(gate)for(let i=0;i<5;i++)voice(hinge,a+i*.126,.17,.082,280,175,2)
    }else{
      const impact=event==='close'?.21:event==='blocked'?.122:.073
      release=voice(out,t,.26,impact,210*pitch,94*pitch,1.2)
      voice(out,t,.22,impact*.45,118*pitch,59*pitch)
      if(event==='close')click(.018,.185)
      if(gate||glass)release=voice(out,t+.022,.38,impact*.51,gate?830:2410,gate?710:2380,8)
    }
    // Disconnect shared output on the audio clock, including across tab suspension.
    release.addEventListener('ended',()=>{out.disconnect();p.disconnect()})
  }
  const contacts={
    caster:[82,1160,.126],chairSlide:[176,912,.204],chairScrape:[355,1710,.178],
    chairWood:[112,736,.28],chairMetal:[294,1860,.32],
    candleGlass:[2360,4460,.22],candleLid:[385,1240,.13],wax:[134,520,.07],
    jarGlass:[1840,3990,.33],jarWood:[285,1060,.19],jarSoft:[167,580,.12],
    jarMetal:[915,2540,.37],shard:[3580,5160,.19],shatter:[1030,4620,.72],
    cue:[620,2100,.09],resin:[1740,3450,.06],rail:[165,580,.12],
    pocket:[125,420,.22],switch:[990,3300,.085],embers:[240,3160,.37]
  }
  function contact(kind,point,level){
    const [pitch,noise,length]=contacts[kind],p=spatial(point,1.25)
    const t=ctx.currentTime+.003
    p.connect(ambient)
    voice(p,t,length*.65,.32*level,noise,noise*.57,2,.001)
    if(kind==='shatter'){
      voice(p,t,.09,.38*level,5700,970,1,.001)
      for(let i=0;i<14;i++){
        const at=t+.007+i*i*.0026,hz=1700+Math.random()*4500
        voice(p,at,.15,.047*level*(1-i/18),hz,hz*.985,0,.001)
        voice(p,at,.055,.12*level,hz,2300,2,.001)
      }
    }else if(kind.startsWith('jar')&&kind!=='jarSoft'){
      voice(p,t,.145,.068*level,2730,2705,0,.001)
    }
    if(kind==='pocket')voice(p,t+.082,.12,.23,380,104,1.7)
    if(kind==='embers')for(let i=0;i<8;i++)
      voice(p,t+i*.038,.06,.15,1100+Math.random()*3200,870,1.2)
    const tail=voice(p,t,length,.12*level,pitch,pitch*.77,0,.001)
    tail.addEventListener('ended',()=>p.disconnect())
  }
  return {step,motion,contact}
}
