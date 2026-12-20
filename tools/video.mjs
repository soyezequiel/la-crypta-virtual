import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 for(const stalled of [false,true]){
  const p=await b.newPage({viewport:{width:1024,height:600}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(stall=>{
   if(stall)HTMLVideoElement.prototype.requestVideoFrameCallback=()=>1
   const audio=AudioContext.prototype.createMediaElementSource
   AudioContext.prototype.createMediaElementSource=function(video){
    window.source=audio.call(this,video)
    return window.source
   }
  },stalled)
  await p.goto(process.env.URL||'http://127.0.0.1:5189/')
  await p.waitForSelector('#enter')
  p.setDefaultTimeout(6000)
  await p.evaluate(()=>{
   const {pc,renderer,camera}=crypta,draw=renderer.render.bind(renderer)
   window.framesSeen=[]
   renderer.render=(scene,cam)=>{
    draw(scene,cam)
    if(cam!==camera||!pc.visible)return
    const movie=scene.children.find(x=>x.material?.uniforms?.isMovie?.value)?.material.uniforms.picture.value
    if(movie&&movie.version!==framesSeen.at(-1)?.version){
     const time=pc.video.currentTime
     framesSeen.push({time,version:movie.version,upload:renderer.properties.get(movie).__version})
    }
   }
   crypta.go(57)
  })
  await p.waitForFunction(()=>crypta.pc.nearby()&&crypta.viewer.settled)
  await p.mouse.click(512,300)
  await p.waitForFunction(()=>crypta.pc.video.currentTime>.9)
  async function check(label){
   const result=await p.evaluate(async()=>{
    const video=crypta.pc.video
    framesSeen.length=0
    const start=video.currentTime,audio=source.context.currentTime
    await new Promise(resolve=>setTimeout(resolve,1100))
    return {start,end:video.currentTime,clock:source.context.currentTime-audio,
      attached:source.mediaElement===video,uploads:framesSeen.filter(x=>x.version===x.upload).length,
      lag:video.currentTime-(framesSeen.at(-1)?.time??start)}
   })
   console.log(stalled?'fallback':'normal',label,result)
   assert(result.attached&&result.uploads>6&&result.lag<.25)
   assert(Math.abs(result.end-result.start-result.clock)<.2)
  }
  await check('watch')
  await p.click('#enter')
  await p.waitForFunction(()=>crypta.state.active)
  await p.keyboard.down('a')
  await p.waitForTimeout(140)
  await p.keyboard.up('a')
  await p.mouse.move(524,290,{steps:3})
  await check('walk and look')
  await p.evaluate(()=>{crypta.go(79)})
  await p.waitForFunction(()=>crypta.monument.nearby())
  await p.keyboard.press('e')
  console.log(await p.evaluate(()=>[crypta.monument.active,crypta.pc.visible,crypta.state.active]))
  await p.waitForFunction(()=>crypta.monument.active)
  await p.evaluate(()=>crypta.go(80))
  await p.waitForFunction(()=>!crypta.pc.visible)
  await p.evaluate(()=>{crypta.go(57)})
  await check('return from Obelisco')
  await p.evaluate(()=>{document.exitPointerLock();crypta.pc.video.currentTime=19})
  await p.waitForFunction(()=>!crypta.pc.video.seeking&&!crypta.state.active)
  await check('seek')
  await p.evaluate(()=>{crypta.pc.toggle()})
  await p.waitForFunction(()=>crypta.pc.video.paused&&crypta.camera.zoom===1)
  await p.evaluate(()=>{crypta.pc.toggle();crypta.camera.position.z=6.15;crypta.camera.lookAt(4.77,1.334,3.815)})
  await check('resume outside former bounds')
  assert.deepEqual(errors,[])
  await p.close()
 }
}finally{await b.close()}