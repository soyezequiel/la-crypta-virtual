import {preview} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const server=await preview({preview:{host:'127.0.0.1',port:5213}})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const p=await b.newPage({viewport:{width:1120,height:794}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1200))})
 await p.goto(server.resolvedUrls.local[0]+'#balcon')
 await p.waitForFunction(()=>window.crypta?.frames>=3,null,{timeout:80000})
 assert.equal(await p.textContent('#name'),'Balcón')
 await p.addStyleTag({content:'body>*:not(canvas){display:none!important}'})
 for(const [name,eye,at,fov] of [
 ['jardin',[2.94,20.83,2.94],[6.66,17.13,5.07],66],
 ['frente',[6.77,30.8,4.57],[5.79,17.5,5.33],39],
 ['lado',[2.4,17.72,3.22],[7.14,17.34,5.22],65],
 ['esquina',[4.98,21.53,4.37],[8.11,17.47,5.38],61],
 ['arriba',[5.9,22.6,11.31],[8.31,16.85,6.59],50],
 ['vista',13],['sillas',63],['bandera',60],['acceso',[8.37,13.71,7.64],[8.38,16.8,7.08],68],
 ['umbral',[8.37,14.93,7.64],[8.41,16.95,6.65],73],
 ['lateral',[9.41,15.64,7.64],[6.56,16.43,7.05],68],
 ['oficina',14],['escritorio',64],
 ['retorno',[8.42,16.83,7.64],[8.38,14.82,7.11],70],
 ['ventana',[8.12,16.38,4.96],[8.29,17.35,4.88],68],
 ['hacia-abajo',[8.36,16.96,7.64],[6.12,23.39,1.55],74]
 ]){
 const pos=await p.evaluate(([eye,at,fov])=>{
 const {camera:c,viewer:v,go,views}=crypta
 if(typeof eye==='number'){
  go(eye)
  if(Math.hypot(...views[eye-1][2].map((x,i)=>x-c.position.toArray()[i]))>.06)throw new Error('Desplazamiento en vista '+eye+' '+c.position.toArray())
 }else{c.position.set(...eye);c.up.set(0,0,1);c.lookAt(...at)}
 c.fov=fov||65;v.resetView()
 window.dispatchEvent(new Event('resize'))
 return c.position.toArray()
 },[eye,at,fov])
 console.log(name,pos)
 await p.waitForFunction(()=>crypta.viewer.settled,null,{timeout:30000})
 await p.screenshot({path:'review/balcon-'+name+'.jpg',quality:95})
 }
 assert.deepEqual(errors,[])
}finally{await b.close();await server.close()}
