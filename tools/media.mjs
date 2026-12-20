import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const url=process.env.URL||'http://127.0.0.1:5188/'
try{
 const p=await b.newPage({viewport:{width:960,height:540}})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,480))}})
 await p.addInitScript(()=>{
   const native=AudioContext.prototype.createPanner
   window.nodes=[]
   AudioContext.prototype.createPanner=function(){
     const node=native.call(this)
     const analyser=this.createAnalyser()
     node.connect(analyser)
     const split=this.createChannelSplitter(2)
     node.connect(split)
     const channels=[0,1].map(i=>{
       const a=this.createAnalyser()
       split.connect(a,i)
       return a
     })
     nodes.push({node,analyser,channels})
     return node
   }
 })
 await p.goto(url)
 await p.waitForSelector('#enter',{timeout:60000})
 await p.click('#places')
 await p.getByText('Laptop del estudio').click()
 await p.waitForTimeout(600)
 await p.mouse.click(480,270)
 await p.waitForFunction(()=>crypta.pc.video.currentTime>.35)
 await p.waitForFunction(()=>crypta.camera.zoom>2)
 const data=await p.evaluate(()=>{
   const v=crypta.pc.video
   return [v.videoWidth,v.videoHeight,v.duration,crypta.camera.zoom,nodes.map(({node})=>[node.positionX.value,node.context.state])]
 })
 console.log('media',data)
 assert.equal(data[0],1920)
 await p.waitForFunction(()=>{
   const a=nodes.find(({node})=>node.coneInnerAngle===115).analyser
   const d=new Float32Array(a.fftSize)
   a.getFloatTimeDomainData(d)
   return d.some(x=>Math.abs(x)>.01)
 })
 await p.waitForTimeout(700)
 await p.screenshot({path:'review/video.jpg',quality:95})
 await p.mouse.click(480,270)
 await p.waitForFunction(()=>crypta.pc.video.paused)
 await p.click('#enter')
 await p.waitForFunction(()=>crypta.state.active)
 await p.keyboard.press('e')
 await p.waitForFunction(()=>!crypta.pc.video.paused)
 await p.waitForTimeout(1300)
 await p.screenshot({path:'review/movie.jpg',quality:95})
 const levels=await p.evaluate(async()=>{
   const {walker,camera}=crypta
   const {channels}=nodes.find(({node})=>node.coneInnerAngle===115)
   const sample=new Float32Array(2048)
   const results=[]
   for(const yaw of [0,Math.PI]){
     walker.yaw=yaw;walker.pitch=0;walker.aim()
     await new Promise(r=>setTimeout(r,340))
     const energy=[0,0]
     for(let j=0;j<14;j++){
       await new Promise(r=>setTimeout(r,36))
       channels.forEach((a,i)=>{
         a.getFloatTimeDomainData(sample)
         energy[i]+=sample.reduce((s,v)=>s+v*v,0)
       })
     }
     results.push(energy)
   }
   return results
 })
 console.log('left and right channel energy after turn',levels)
 assert(levels[0][1]>levels[0][0]&&levels[1][0]>levels[1][1])
 await p.evaluate(()=>crypta.go(57))
 await p.keyboard.press('e')
 await p.evaluate(()=>crypta.go(58))
 await p.keyboard.press('Space')
 await p.waitForFunction(()=>crypta.walker.lift>.19)
 console.log('lift',await p.evaluate(()=>crypta.walker.lift))
 await p.waitForFunction(()=>crypta.walker.lift===0)
 await p.keyboard.press('Escape')
 assert.deepEqual(errors,[])
 console.log('ok')
}finally{await b.close()}
