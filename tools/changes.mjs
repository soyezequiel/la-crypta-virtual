import {chromium} from 'playwright'
import {preview} from 'vite'
import assert from 'node:assert/strict'
const server=await preview({preview:{host:'127.0.0.1',port:5190,strictPort:true}})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const errors=[]
try{
 const p=await b.newPage({viewport:{width:1440,height:810}})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,1200))}})
 await p.goto('http://127.0.0.1:5190/')
 await p.waitForSelector('#enter',{timeout:80000})
 await p.addStyleTag({content:'body>*:not(canvas){display:none!important}'})
 console.log('missing',await p.evaluate(()=>crypta.doors.list.flatMap(d=>d.parts.filter(p=>!p.meshes.length).map(p=>p.id))))
 const shots=[
 [14,57],[6,[1.6,5.54,1.56],[1.6,3.35,1.23]], [8,60],[9,59],[4,58],
 [5,[2.53,-3.1,1.56],[4,-2,.41]],[2,61],
 [11,[2.05,17.42,2.92],[3.57,14.78,1.53]], [12,[.98,13.85,4.956],[1,12,4.92]],
 [13,[3.54,12.11,4.96],[3.54,14.1,4.96]], [1,[3.41,2.38,1.56],[4.08,2.99,1.138]],
 [15,58,null,true], [16,59,null,true], [18,60], [19,61]
 ]
 for(const [id,pos,look,night=false,key,open] of shots){
  if(process.argv.length>2&&!process.argv.slice(2).includes(String(id)))continue
  console.log(id,await p.evaluate(([pos,look,night,key,open,zoom])=>{
    const {walker,doors,camera,go,viewer}=crypta
    if(key){doors.list.find(d=>d.parts[0].id===key).open=open;doors.step(2,{z:100});viewer.refreshShadows()}
    viewer.u.night.value=+night
    go(typeof pos==='number'?pos:1)
    if(look)walker.place(['review',null,pos,look,0])
    camera.fov=zoom?16:65
    window.dispatchEvent(new Event('resize'))
    return camera.position.toArray()
  },[pos,look,night,key,open,id===18||id===19]))
  if(pos===58)await p.waitForTimeout(1100)
  else await p.waitForFunction(()=>crypta.viewer.u.frame.value>=14)
  await p.waitForTimeout(100)
  await p.screenshot({path:'review/new-'+id+'.jpg',quality:93})
 }
 assert(!errors.length)
}finally{await b.close();server.httpServer.close()}
