import {chromium} from 'playwright'
import {preview} from 'vite'
import assert from 'node:assert/strict'
const server=process.env.URL?null:await preview({preview:{host:'127.0.0.1',port:5190,strictPort:true}})
const url=process.env.URL||'http://127.0.0.1:5190/'
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const errors=[]
try{
 const p=await b.newPage({viewport:{width:960,height:480}})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,1000))}})
 await p.goto(url)
 await p.waitForSelector('#enter',{timeout:80000})
 await p.click('#enter')
 await p.waitForFunction(()=>document.pointerLockElement!==null)
 async function look(x,y,tx,ty,tz=1.42,z=1.56){
   await p.evaluate(args=>{
     const [x,y,tx,ty,tz,z]=args
     crypta.walker.place(['test',null,[x,y,z],[tx,ty,tz],0])
     crypta.state.prompt()
   },[x,y,tx,ty,tz,z])
 }
 async function shot(id){
   await p.waitForTimeout(480)
   await p.screenshot({path:'review/crossing-'+id+'.jpg',quality:93})
 }
 async function operate(id,value,click=false){
   await p.waitForSelector('#use',{timeout:3000})
   console.log('Action',await p.innerText('#use'))
   if(click)await p.mouse.click(450,220)
   else await p.keyboard.press('e')
   await p.waitForFunction(([id,value])=>crypta.doors.list[id].t===value,[id,value],{timeout:3500})
 }
 await look(4.45,8.05,2.8,8.05,1.26);await shot(1)
 await look(3.54,5.66,3.54,4.19,1.25);await shot(2)
 await operate(0,0);await shot('2b')
 await look(3.53,3.38,4.1,4.57);await operate(0,1,true)
 await look(1.63,5.32,1.6,3.32,1.14);await shot(3);await operate(1,1);await shot('3b')
 await look(1.57,1.72,1.57,3.33,1.16);await shot('3c');await operate(1,0)
 await look(7.44,24.16,6.46,22.51,1.22,2.91);await shot(4)
 await look(3.12,18.08,1.27,18.05,1.63,2.92);await shot(5)
 await look(1.5,1.95,2.96,2.24,1.16);await shot(6);await operate(2,1);await shot('6b')
 // This spot is inside the new inward swing. Back away to finish closing.
 await look(3.68,2.01,2.6,2.25,1.23)
 await p.keyboard.press('e')
 await p.waitForFunction(()=>crypta.doors.list[2].blocked)
 assert.match(await p.innerText('#use'),/espacio/)
 await look(3.57,3.06,3.05,2.23,1.23)
 await p.waitForFunction(()=>crypta.doors.list[2].t===0)
 await look(3.5,2.92,6.87,2.92,1.22);await shot(7)
 await look(7.35,2.91,3.54,2.92,1.25);await shot('7b')
 const byId=await p.evaluate(()=>Object.fromEntries(crypta.doors.list.map((d,i)=>[d.parts[0].id,i])))
 await look(1.81,4.99,1.82,3.5,7.28,7.64)
 await operate(byId.miniL,1);await shot('mini')
 await look(1.81,3.02,1.81,4.92,7.4,8)
 await operate(byId.miniL,0,true)
 await look(8.36,15.75,8.36,14.81,7.11,7.64)
 await operate(byId.terraceL,0);await shot('terraza');await operate(byId.terraceL,1,true)
 await look(8.09,2.26,8.09,.31,4.68,4.95)
 await operate(byId.main,0);await shot('portal');await operate(byId.main,1)
 assert.deepEqual(errors,[])
 console.log('OK')
}finally{await b.close();await server?.close()}
