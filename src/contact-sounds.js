// Small, original one-shots. Noise, resonators and envelopes are synthesized
// once on demand. Each voice uses the same spatial bus and budget as Foley.
const durations={teleport:.31,mateSip:.48,pinRattle:.175,coffeeBeans:.23,bagSet:.17,bagRustle:.135,sizzle:.49}
export function effectSamples(kind,rate=24000){
 const values=new Float32Array(Math.ceil(durations[kind]*rate))
 let seed=773
 function noise(){seed=1664525*seed+1013904223>>>0;return seed/2147483648-1}
 let bass=0,air=0,tail=0,pop=0,phase=0
 for(let i=0;i<values.length;i++){
   const t=i/rate,f=i/values.length,n=noise()
   bass+=.045*(n-bass)
   air+=.41*(n-air)
   let v
   if(kind==='teleport'){
     // A brief intake folds into a soft, lower-pressure arrival.
     const u=Math.max(0,t-.087)
     const intake=Math.sin(Math.min(1,t/.115)*Math.PI)**2
     const release=Math.min(1,u*85)*Math.exp(-u*19)
     phase+=Math.PI*2*(115+360*Math.exp(-u*32))/rate
     v=(air-bass)*.67*intake+(bass+.28*Math.sin(phase))*release
   }else if(kind==='mateSip'){
     phase+=Math.PI*2*(550+340*Math.sin(t*103)+110*noise())/rate
     const bubble=Math.sin(phase)*Math.max(0,Math.sin(43*t)**3-.47)
     v=(.56*(air-bass)+.28*bubble)*Math.sin(Math.PI*f)**.45
   }else if(kind==='bagSet'){
     v=(.46*Math.sin(t*665)+.54*bass)*Math.exp(-t*36)+.16*air*Math.exp(-t*21)
   }else if(kind==='bagRustle'){
     v=(n-air)*(.25+.1*Math.sin(340*t))*Math.sin(Math.PI*f)**.5
   }else if(kind==='coffeeBeans'){
     // Individual grains arrive in short clusters after each reversal.
     if(noise()>.974)pop=Math.abs(noise())
     pop*=.952
     tail+=.22*(air-tail)
     v=(.38*tail+.98*air*pop)*(.83+.17*Math.sin(178*t))*Math.sin(Math.PI*f)**.32
   }else if(kind==='pinRattle'){
     const u=t<.036?t:t<.09?t-.036:t-.09
     v=(.20*Math.sin(u*19320)+.25*Math.sin(u*26453)+.14*Math.sin(u*8760)+.21*n)*Math.exp(-u*61)
   }else{
     const grill=kind==='sizzle'
     if(noise()>(grill?.994:.963))pop=Math.abs(noise())
     pop*=grill?.978:.931
     tail+=.18*(n-tail)
     v=(grill?(n-air)*(.17+.62*pop):(air+tail)*(.13+.77*pop))*Math.sin(Math.PI*f)**.45
   }
   values[i]=Math.max(-1,Math.min(1,v))*Math.min(1,i/45,(values.length-i-1)/100)
 }
 return values
}

export function contactSounds(ctx,budget){
 const cache=new Map()
 return {
   has:key=>Object.hasOwn(durations,key),
   get bytes(){let n=0;for(const b of cache.values())n+=b.length*4;return n},
   play(key,out,level,{rate,priority,end}){
     let buffer=cache.get(key)
     if(!buffer){
       const data=effectSamples(key)
       buffer=ctx.createBuffer(1,data.length,24000)
       buffer.getChannelData(0).set(data)
       cache.set(key,buffer)
     }
     let finished=false
     const gain=ctx.createGain(),voice=ctx.createBufferSource()
     const cancel=()=>{
       if(finished)return
       gain.gain.setTargetAtTime(0,ctx.currentTime,.004)
       voice.stop(ctx.currentTime+.02)
     }
     if(budget&&!budget.add(cancel,priority)){end?.();return}
     voice.buffer=buffer
     voice.playbackRate.value=rate
     gain.gain.value=level
     voice.connect(gain);gain.connect(out)
     voice.onended=()=>{
       finished=true;budget?.remove(cancel);voice.disconnect();gain.disconnect();end?.()
     }
     voice.start()
     return cancel
   }
 }
}
