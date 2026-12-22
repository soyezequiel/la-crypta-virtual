// Differential replay. Both builds use a spy instead of starting a video.
import assert from 'node:assert/strict'
import {scene} from './interaction-scene.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
const [dir='dist',filename,mode]=process.argv.slice(2)
const results=[]
for(const mobile of [false,true])await scene({dir,mobile},async page=>{
 const sample=await page.evaluate(()=>{
  const {pc,go,camera,walker,state,bottles}=crypta
  let calls=0
  pc.intent=()=>{calls++}
  go(57)
  const position=camera.position.clone(),yaw=walker.yaw,pitch=walker.pitch
  const rows=[]
  for(const offset of [0,.45,1.2,2,3]){
   for(const turn of [0,-.12,.18,.6,1.8,Math.PI]){
    camera.position.copy(position)
    camera.position.x-=offset
    walker.yaw=yaw+turn
    walker.pitch=pitch
    walker.aim()
    camera.updateMatrixWorld()
    bottles.update(0,true,false)
    state.prompt()
    const use=document.querySelector('#use')
    const row={position:camera.position.toArray(),turn,near:pc.nearby(),label:use.hidden?null:use.textContent,hits:[]}
    for(const x of [.1,.3,.5,.7,.9])for(const y of [.3,.5,.7]){
     const event={clientX:x*innerWidth,clientY:y*innerHeight}
     const before=calls
     const hit=pc.hit?pc.hit(event):pc.click(event)
     if(calls-before!==(pc.hit?0:Number(hit)))throw Error('unexpected execution')
     row.hits.push(!!hit)
    }
    rows.push(row)
   }
  }
  go(57)
  camera.updateMatrixWorld()
  const t=performance.now()
  for(let i=0;i<20000;i++)pc.nearby()
  return {rows,us:(performance.now()-t)/20}
 })
 console.log({mobile,views:sample.rows.length,us:sample.us})
 results.push(sample.rows)
})
if(mode==='record')writeFileSync(filename,JSON.stringify(results))
else assert.deepEqual(results,JSON.parse(readFileSync(filename)))
