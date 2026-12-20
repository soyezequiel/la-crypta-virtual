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
 [1,[7.68,-1.865,4.4],[8.09,.05,4.64],false,'main',false],
 [2,52],
 [3,53],
 [4,[7.47,17.925,1.56],[7.78,20.26,1.21]],
 [5,[7.52,18.49,1.56],[7.481,15.9,1.19]],
 [6,55],[7,54],
 [8,[7.125,2.949,4.96],[8.735,1.093,4.48],false,'main',true],
 [9,[3.59,3.41,1.56],[3.515,1.65,1.164],false,'side',true],
 [10,56,null,true],[11,56],[12,53,null,true],
 [13,[2.582,-4.94,1.56],[6.236,-4.41,1.517],true],
 [14,[1.75,2.32,1.56],[3.047,2.178,1.08],false,'side',false]
 ]
 for(const [id,pos,look,night=false,key,open] of shots){
  if(process.argv.length>2&&!process.argv.slice(2).includes(String(id)))continue
  console.log(id,await p.evaluate(([pos,look,night,key,open])=>{
    const {walker,doors,camera,go,viewer}=crypta
    if(key){doors.list.find(d=>d.parts[0].id===key).open=open;doors.step(2,{z:100});viewer.refreshShadows()}
    viewer.u.night.value=+night
    go(typeof pos==='number'?pos:1)
    if(look)walker.place(['review',null,pos,look,0])
    return camera.position.toArray()
  },[pos,look,night,key,open]))
  await p.waitForFunction(()=>crypta.viewer.u.frame.value>=14)
  await p.waitForTimeout(100)
  await p.screenshot({path:'review/upper-ref'+id+'.jpg',quality:93})
 }
 assert(!errors.length)
}finally{await b.close();server.httpServer.close()}
