import {chromium} from 'playwright'
import {preview} from 'vite'
import assert from 'node:assert/strict'
const server=await preview({preview:{host:'127.0.0.1',port:5190,strictPort:true}})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const errors=[]
try{
 const p=await b.newPage({viewport:{width:900,height:470}})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,1200))}})
 await p.goto('http://127.0.0.1:5190/')
 await p.waitForSelector('#enter',{timeout:80000})
 await p.addStyleTag({content:'body>*:not(canvas){display:none!important}'})
 console.log('missing',await p.evaluate(()=>crypta.doors.list.flatMap(d=>d.parts.filter(p=>!p.meshes.length).map(p=>p.id))))
 const shots=[
 [1,[8.1,8.38,7.64],[7.45,10.9,7.28]],
 [2,[8.35,16.94,7.64],[8.4,14.54,7.08]],
 [3,33],[4,[1.05,7.75,7.64],[2.4,4.05,7.1]],
 [5,50],['5b',50,null,27],[6,34],
 [7,[3.86,1.84,1.56],[2.45,2.84,1.36],2],[8,51],
 ['8b',[2.04,10.55,1.56],[1.05,12.37,1.77]],
 ['4b',35],['1b',17]
 ]
 for(const [id,pos,look,index] of shots){
  if(process.argv.length>2&&!process.argv.slice(2).includes(String(id)))continue
  console.log(id,await p.evaluate(([pos,look,index])=>{
    const {walker,doors,camera,go}=crypta
    if(index!=null){doors.list[index].open=true;doors.step(2,{z:100});crypta.viewer.refreshShadows()}
    go(typeof pos==='number'?pos:1)
    if(look)walker.place(['review',null,pos,look,0])
    return camera.position.toArray()
  },[pos,look,index]))
  await p.waitForTimeout(570)
  await p.screenshot({path:'review/upper-'+id+'.jpg',quality:93})
 }
 assert(!errors.length)
}finally{await b.close();server.httpServer.close()}
