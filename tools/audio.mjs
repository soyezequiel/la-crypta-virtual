import assert from 'node:assert/strict'
import {launchTestBrowser} from './test-browser.mjs'
import {createServer} from 'vite'

const server=await createServer({server:{host:'127.0.0.1',port:5196,strictPort:true}})
await server.listen()
const browser=await launchTestBrowser()
try{
  const page=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/audio-test',r=>r.fulfill({contentType:'text/html',body:'<title>Audio</title>'}))
  const url=server.resolvedUrls.local[0]
  await page.goto(url+'audio-test')
  const banks=await page.evaluate(async()=>{
    const {samples}=await import('/src/samples.js')
    const ctx=new OfflineAudioContext(1,48000,48000)
    const result={}
    for(const name of ['effects','outdoors','barrio','machines','music','ensemble','instrument','avisos']){
      const path='/src/audio/'+name
      const cues=await (await fetch(path+'.json')).json()
      const buffer=await samples(ctx,path+'.mp3',cues).ready
      const pcm=buffer.getChannelData(0)
      let end=0,count=0
      for(const [clip,variants] of Object.entries(cues)){
        for(const [offset,duration] of variants){
          if(offset<end||duration<=0||offset+duration>buffer.duration)throw Error(clip+' timing')
          end=offset+duration
          let peak=0
          for(let i=Math.round(offset*48000);i<Math.round(end*48000);i++)
            peak=Math.max(peak,Math.abs(pcm[i]))
          if(!(peak>.08&&peak<1))throw Error(clip+' peak '+peak)
          ++count
        }
      }
      result[name]=count
    }
    return result
  })
  console.log('Decoded samples',banks)
  const data=await page.evaluate(async()=>{
    const {seed}=await import('/src/artwork.js')
    Math.random=seed(313)
    const {roomAudio}=await import('/src/room-audio.js')
    const {Doors}=await import('/src/doors.js')
    const {openings}=await (await fetch('/house.json')).json()
    const rate=48000
    function setup(seconds,x,y,level){
      const ctx=new OfflineAudioContext(2,rate*seconds,rate)
      const doors=new Doors([],openings)
      const walker={doors,camera:{position:{x,y}},level}
      const ambient=ctx.createGain()
      ambient.connect(ctx.destination)
      const rooms=roomAudio(ctx,walker,ambient)
      rooms.update(0)
      return {rooms,ambient,walker,ctx,doors}
    }
    function rms(signal,start,end){
      let sum=0
      for(let i=Math.round(rate*start);i<Math.round(rate*end);i++)sum+=signal[i]**2
      return Math.sqrt(sum/((end-start)*rate))
    }
    async function sweep(hz,source='garden'){
      const {ctx,doors,rooms,walker}=setup(4,8.33,15,162)
      const oscillator=ctx.createOscillator()
      oscillator.frequency.value=hz
      oscillator.connect(rooms[source])
      oscillator.start()
      const door=doors.list.find(d=>d.parts[0].id==='terraceL')
      for(let i=1;i<80;i++){
        if(i===6)door.open=false
        if(i===35)door.open=true
        if(i>=55)walker.camera.position.y+=.09
        doors.step(.05,{x:0,y:0,z:0})
        rooms.update(i*.05)
      }
      const wave=(await ctx.startRendering()).getChannelData(0)
      const samples=Array.from({length:399},(_,i)=>rms(wave,i*.01,(i+1)*.01))
      const jump=Math.max(...samples.slice(1).map((v,i)=>Math.abs(v-samples[i])))
      const open=rms(wave,.17,.29)
      return {jump:jump/open,closed:rms(wave,1.48,1.72)/open,
        reopened:rms(wave,2.66,2.75)/open,outside:rms(wave,3.8,3.95)/open}
    }
    async function tail(...coords){
      const {ctx,ambient}=setup(1,...coords)
      const pulse=ctx.createBufferSource()
      pulse.buffer=ctx.createBuffer(1,128,rate)
      pulse.buffer.getChannelData(0)[0]=1
      pulse.connect(ambient);pulse.start()
      const wave=(await ctx.startRendering()).getChannelData(0)
      return rms(wave,.14,.56)
    }
    return {low:await sweep(200),high:await sweep(5000),stage:await sweep(5000,'stage'),
      garage:await tail(1.4,8,10),office:await tail(8.4,14,162),garden:await tail(4,28,44)}
  })
  console.log('48 kHz, relative RMS and max 10 ms change',data)
  assert(data.high.closed<data.low.closed*.15)
  assert(data.stage.closed<.08)
  for(const s of [data.low,data.high,data.stage]){
    assert(s.closed<.5&&s.jump<.16)
    assert(s.reopened>.88&&s.reopened<1.12&&s.outside>1)
  }
  assert(data.garage>data.office*2&&data.office>data.garden*2)

  // Run the actual controls with output metering, without browser audio capture permissions.
  await page.addInitScript(()=>{
    const original=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(target,...args){
      if(target===this.context.destination){
        if(!window.meter)window.meter=this.context.createAnalyser()
        original.call(this,window.meter)
      }
      return original.call(this,target,...args)
    }
  })
  await page.goto(url)
  await page.waitForSelector('#enter',{timeout:90000})
  await page.click('#enter')
  await page.waitForFunction(()=>crypta.state.active&&window.meter?.context.state==='running')
  await page.evaluate(()=>{
    const {walker}=crypta
    walker.place(['',null,[8.31,13.69,7.64],[8.31,17.5,7.64]])
    window.sounds=[]
    for(const [object,key] of [[walker,'onFootfall'],[walker.doors,'onMotion']]){
      const fn=object[key]
      object[key]=(...args)=>{sounds.push(key==='onMotion'?args[1]:args[2]?'landing':'step');fn(...args)}
    }
    const samples=new Float32Array(meter.fftSize)
    window.peak=0
    setInterval(()=>{
      meter.getFloatTimeDomainData(samples)
      for(const sample of samples)peak=Math.max(peak,Math.abs(sample))
    },12)
  })
  await page.keyboard.press('e')
  await page.waitForFunction(()=>sounds.includes('close'))
  await page.keyboard.press('e')
  await page.waitForFunction(()=>sounds.includes('open'))
  await page.keyboard.down('w')
  await page.waitForFunction(()=>sounds.includes('step'))
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>sounds.includes('landing'))
  await page.keyboard.up('w')
  await page.waitForTimeout(500)
  const live=await page.evaluate(()=>({sounds,peak}))
  console.log('Live output',live)
  assert(live.peak>.015&&live.peak<1)
  await page.evaluate(()=>{
    const control=document.querySelector('#ambience')
    control.value=0;control.dispatchEvent(new Event('input',{bubbles:true}))
  })
  await page.waitForTimeout(2200)
  await page.evaluate(()=>window.peak=0)
  await page.keyboard.press('Space')
  await page.waitForTimeout(950)
  assert(await page.evaluate(()=>peak<.001))
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
