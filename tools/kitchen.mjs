import {createServer} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const server=process.env.URL?null:await createServer({server:{host:'127.0.0.1',port:5204}})
await server?.listen()
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const p=await b.newPage({viewport:{width:1280,height:810}})
 const errors=[]
 p.on('pageerror',e=>{console.error(e);errors.push(e)})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,1600));errors.push(m.text())}})
 await p.goto(new URL('#cocina',process.env.URL||server.resolvedUrls.local[0]).href)
 await p.waitForFunction(()=>window.crypta?.frames>=3,null,{timeout:60000})
 assert.equal(await p.textContent('#name'),'Cocina')
 for(const title of ['Pileta de entrada','Cocina del fondo','Barra y hornos']){
   await p.click('#next')
   assert.equal(await p.textContent('#name'),title)
 }
 await p.click('#enter')
 await p.waitForFunction(()=>crypta.state.active)
 await p.addStyleTag({content:'body>*:not(canvas){display:none!important}'})
 async function look(eye,at,name){
   await p.evaluate(([eye,at])=>{
     const {walker,state,viewer}=crypta
     walker.place(['Cocina',null,eye,at])
     state.prompt()
     viewer.resetView()
   },[eye,at])
   if(name)await shot(name)
 }
 async function shot(name){
   await p.waitForFunction(()=>crypta.viewer.settled,null,{timeout:30000})
   await p.screenshot({path:'review/cocina-'+name+'.jpg',quality:95})
 }
 const leaves=await p.evaluate(()=>crypta.doors.list.flatMap(d=>d.parts.map(part=>part.id)))
 assert(leaves.includes('kitchen'))
 assert(!leaves.includes('swingKitchen'))
 async function toggle(open){
   assert.match(await p.textContent('#use'),open?/Abrir puerta de la cocina/:/Cerrar puerta de la cocina/)
   await p.keyboard.press('e')
   await p.waitForFunction(open=>crypta.doors.list.find(d=>d.parts[0].id==='kitchen').t===Number(open),open,{timeout:7000})
 }
 await look([7.65,13.95,4.96],[6.73,14.055,4.93],'ventana')
 await look([8.21,15.67,4.96],[7.28,16.78,4.86],'ventanas-fondo')
 const fov=await p.evaluate(()=>crypta.camera.fov)
 await p.evaluate(()=>crypta.camera.fov=76)
 await look([7.32,11.34,4.96],[7.48,12.84,4.64],'pasillo')
 await toggle(false)
 await shot('cerrada')
 await look([7.64,13.7,4.96],[7.37,12.84,4.62])
 await toggle(true)
 await look([6.68,12.29,4.96],[7.85,12.39,4.58],'abierta')
 await look([8.06,13.82,4.96],[8.06,15.5,4.58],'marco-interior')
 for(const [key,sign] of [['w',1],['s',-1]]){
   await p.keyboard.down(key)
   try{
     await p.waitForFunction(sign=>sign*(crypta.camera.position.y-15.09)>.26,sign,{timeout:6000})
   }finally{await p.keyboard.up(key)}
 }
 await look([7.98,16.27,4.96],[8.19,15.09,4.52],'marco-desde-fondo')
 await look([7.64,13.7,4.96],[7.37,12.84,4.62],'hacia-pasillo')
 await p.evaluate(fov=>crypta.camera.fov=fov,fov)
 await p.keyboard.press('Escape')
 await p.waitForFunction(()=>!crypta.state.active)
 await p.evaluate(()=>crypta.views.push(
   ['Regreso',null,[7.975,14.717,4.96],[8.72,13.02,4.57]],
   ['Paso',null,[7.677,13.41,4.96],[8.22,15.33,4.71]],
   ['Desde la barra',null,[8.026,16.376,4.96],[6.81,15.998,4.733]],
   ['Fondo',null,[7.82,15.674,4.96],[8.52,17.17,4.745]]
 ))
 for(const id of [32,86,87,88,89,90,91,92,19,-88]){
   console.log(id,await p.evaluate(i=>{
     const {go,walker,camera,viewer,views}=crypta
     if(i<0){document.querySelector('#night').checked=true;document.querySelector('#night').dispatchEvent(new Event('input',{bubbles:true}))}
     go(Math.abs(i))
     if(Math.abs(i)>=86||i===32){
       const [x,y]=views[Math.abs(i)-1][2]
       if(Math.hypot(x-camera.position.x,y-camera.position.y)>.05)throw Error('Cámara desplazada '+i)
     }
     viewer.resetView()
     walker.aim()
     return camera.position.toArray()
   },id))
   await shot(id)
 }
 assert.equal(errors.length,0)
}finally{await b.close();await server?.close()}
