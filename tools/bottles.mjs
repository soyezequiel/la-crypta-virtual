import {serving} from '../src/fluid-physics.js'
import {preview,createServer} from 'vite'
import {launchTestBrowser} from './test-browser.mjs'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'

const listen={host:'127.0.0.1',port:Number(process.env.CRYPTA_BOTTLES_PORT||5193),strictPort:true}
const kitchenOnly=process.argv.includes('--kitchen')
const server=process.argv.includes('--source')?
  await (await createServer({server:{...listen,hmr:false},cacheDir:'work/bottles-qa/vite'})).listen():
  await preview({build:{outDir:process.env.CRYPTA_TEST_DIST||'dist'},preview:listen})
const browser=await launchTestBrowser()
const dir='work/bottles-qa/current'
mkdirSync(dir,{recursive:true})
async function offline(page){
 await page.routeWebSocket('wss://**/*',()=>{})
 await page.route('**/*',route=>{
   const u=new URL(route.request().url())
   return u.origin===new URL(server.resolvedUrls.local[0]).origin&&u.pathname!=='/wall/info'?
     route.continue():route.fulfill({json:{}})
 })
}
async function jarTest(page,mobile,eye){
 const action=(key,name)=>mobile?page.tap('#bottles [data-action='+name+']'):page.keyboard.press(key)
 const snap=name=>page.screenshot({path:dir+'/frasco-'+name+(mobile?'-movil':'')+'.jpg',quality:94})
 const look=(eye,at)=>page.evaluate(([eye,at])=>crypta.walker.place(['test',null,eye,at]),[eye,at])
 await page.evaluate(()=>{window.jar=crypta.bottles.items.find(b=>b.name==='Frasco')})
 if(!mobile)await look(eye,[8.754,15.25,4.5295])
 await page.waitForTimeout(420)
 await snap('barra')
 assert.equal(await page.locator('#bottles span').innerText(),'Agarrar frasco')
 const highlighted=()=>page.evaluate(()=>crypta.bottles.items.filter(b=>
   b.group.userData.focus?.value??b.group.children.some(mesh=>mesh.material?.uniforms?.pickupFocus?.value)).map(b=>b.name))
 assert.deepEqual(await highlighted(),['Frasco'])
 assert(await page.evaluate(()=>{
   const sight=document.querySelector('#grip-aim'),box=sight.getBoundingClientRect()
   return Math.abs(box.x+box.width/2-innerWidth/2)<1&&Math.abs(box.y+box.height/2-innerHeight/2)<1&&
     getComputedStyle(sight,'::before').opacity==='1'
 }))
 await action('e','pickup')
 await page.waitForFunction(()=>crypta.bottles.held===jar)
 await page.waitForTimeout(650)
 await snap('mano')
 assert.deepEqual(await highlighted(),[])
 assert(await page.evaluate(()=>{
   const bar=document.querySelector('#interaction').getBoundingClientRect()
   return getComputedStyle(document.querySelector('#grip-aim'),'::before').opacity==='0'&&
     (bar.bottom<innerHeight*.35||bar.top>innerHeight*.75)&&bar.left>=0&&bar.right<=innerWidth
 }))
 if(!mobile){
   await look([8.76,16.4,4.96],[8.76,15.78,4.49])
   await page.waitForFunction(()=>jar.group.position.y>16&&jar.velocity.length()<.01)
   await action('g','drop')
   await page.waitForFunction(()=>jar.mode==='rest'||jar.mode==='broken',null,{timeout:6500})
   await snap('mesada')
   assert(await page.evaluate(()=>jar.mode==='rest'&&jar.group.position.z>4.46))
   await look([8.76,16.4,4.96],await page.evaluate(()=>jar.group.position.toArray()))
   await action('e','pickup')
   assert(await page.evaluate(()=>crypta.bottles.held===jar))
   console.log('Gentle counter drop and pickup OK')
   await look([8.76,16.4,4.96],[8.63,15.81,4.402])
   await page.waitForTimeout(820)
   await action('e','place')
   await page.waitForFunction(()=>jar.mode==='rest'||document.querySelector('.grip-help').classList.contains('notice')&&!document.querySelector('.grip-help').textContent.includes('Apoyando'),null,{timeout:5000})
   await snap('apoyado')
   assert(await page.evaluate(()=>jar.mode==='rest'&&Math.abs(jar.group.position.z-4.53)<.006&&
     Math.abs(jar.group.position.x-8.63)<.005&&Math.abs(jar.group.position.y-15.81)<.005))
   await look([8.76,16.4,4.96],await page.evaluate(()=>jar.group.position.toArray()))
   await action('e','pickup')
   await page.waitForTimeout(650)
   assert(await page.evaluate(()=>crypta.bottles.held===jar))
 }
 await look([7.85,14.28,4.96],[7.82,14.98,3.4])
 await page.waitForFunction(()=>jar.group.position.y<15&&jar.velocity.length()<.02)
 const input=await page.context().newCDPSession(page)
 const finger=(type,x,y)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
 if(mobile)await action(null,'inspect')
 else await page.mouse.down({button:'right'})
 await page.waitForFunction(()=>crypta.bottles.inspecting,null,{timeout:3000})
 await page.waitForTimeout(400)
 await page.evaluate(()=>{
   window.initialAngle=jar.group.quaternion.clone()
   window.initialView=crypta.camera.quaternion.clone()
   window.initialDistance=jar.group.position.distanceTo(crypta.camera.position)
 })
 if(mobile){
   await finger('touchStart',120,450)
   await finger('touchMove',225,520)
   await finger('touchEnd')
   const box=await page.locator('.reach input').boundingBox()
   await page.touchscreen.tap(box.x+box.width*.42,box.y+box.height/2)
 }else{
   await page.mouse.move(610,430,{steps:4})
   await page.mouse.wheel(0,150)
 }
 await page.waitForTimeout(600)
 await snap('inspeccion')
 const checks=await page.evaluate(()=>[
   jar.group.quaternion.angleTo(initialAngle),
   crypta.camera.quaternion.angleTo(initialView),
   jar.group.position.distanceTo(crypta.camera.position)-initialDistance
 ])
 console.log('Object rotation, view rotation, reach delta',checks)
 assert(checks[0]>.1&&checks[1]<.005&&checks[2]>.08)
 if(mobile){
   await action(null,'inspect')
   const box=await page.locator('#bottles [data-action=throw]').boundingBox()
   await finger('touchStart',box.x+box.width/2,box.y+box.height/2)
 }else{
   await page.mouse.up({button:'right'})
   await page.mouse.down()
 }
 await page.waitForFunction(()=>document.querySelector('#grip-aim').classList.contains('charging'),null,{timeout:3000})
 await page.waitForTimeout(620)
 await snap('fuerza')
 assert.equal(await page.locator('#interaction').evaluate(el=>getComputedStyle(el).opacity),'0')
 assert(await page.evaluate(()=>crypta.bottles.held===jar&&parseFloat(document.querySelector('#grip-aim').style.getPropertyValue('--power'))>180))
 if(mobile)await finger('touchEnd')
 else await page.mouse.up()
 await page.waitForFunction(()=>jar.mode==='broken',null,{timeout:5000})
 await page.waitForSelector('#grip-aim:not(.charging)')
 try{
   await page.waitForFunction(()=>jar.parts.every(p=>p.mode==='rest'),null,{timeout:10000})
 }catch(error){
   await snap('restos')
   console.log(await page.evaluate(()=>jar.parts.filter(p=>p.mode!=='rest').map(p=>[p.group.name,p.mode,p.group.position.toArray(),p.velocity.toArray(),p.spin.toArray()])))
   throw error
 }
 assert(await page.evaluate(()=>!jar.group.visible&&jar.parts.length===17&&
   jar.parts.every(p=>p.group.visible&&p.group.position.z>3.39)))
 await snap('piso')
 await action('r','return')
 assert(await page.evaluate(()=>jar.mode==='home'&&jar.group.visible&&jar.group.position.equals(jar.home)
   &&jar.parts.every(p=>!p.group.visible)))
 console.log('Jar pickup, rotation, distance, charge, break, debris and restore OK',mobile?'touch':'mouse and keyboard')
}
try{
 const p=await browser.newPage({viewport:{width:980,height:740}})
 await offline(p)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(-1300))}})
 await p.goto(server.resolvedUrls.local[0]+'#cocina')
 await p.waitForSelector('#enter',{timeout:60000})
 await p.click('#enter')
 await p.waitForFunction(()=>crypta.state.active)
 const snap=async name=>p.screenshot({path:dir+'/'+name+'.jpg',quality:93})
 const aim=async(pos,target)=>p.evaluate(async ([pos,target])=>{
   const {walker:w,camera:c,bottles}=crypta
   if(pos)c.position.fromArray(pos)
   const to=typeof target==='number'?bottles.items[target].group.position:c.position.clone().fromArray(target)
   const d=to.clone().sub(c.position)
   w.yaw=Math.atan2(d.x,d.y);w.pitch=Math.atan2(d.z,Math.hypot(d.x,d.y));w.aim()
   await new Promise(requestAnimationFrame)
   await new Promise(requestAnimationFrame)
 },[pos,target])
 const items=await p.evaluate(()=>crypta.bottles.items.map(b=>[b.name,...b.home.toArray(),b.liquid?.volume??0]))
 if(kitchenOnly){
   for(const [name,eye,target] of [
     ['horno',[7.83,15.94,4.934],[7.18,15.46,4.849]],
     ['heladera',[8.19,14.22,4.94],[9.186,14.7,4.397]],
     ['ventana',[7.74,14.23,4.94],[6.813,14.124,4.994]],
     ['hornallas',[8.18,16.11,4.94],[9.76,15.52,4.46]],
     ['paraguas',[8.44,14.05,4.92],[8.698,13.151,3.92]],
     ['despensa',[5.52,1.95,1.46],[5.17,.60,.91]],
     ['vasos',[4.95,2.81,1.56],[4.77,3.29,.39]],
     ['paquetes',[3.9,13.17,4.83],[4.1,14.11,4.65]],
     ['fibras',[1.36,8.45,4.98],[.68,8.59,4.52]]
   ]){
     await p.evaluate(([eye,target])=>crypta.walker.place(['test',null,eye,target]),[eye,target])
     await aim(null,target)
     if(['horno','heladera','ventana'].includes(name)){
       const open=await p.evaluate(()=>{
         const {house}=crypta
         const hit=house.target()
         return hit?.kitchen&&house.use(hit)
       })
       if(!open)await snap(name+'-fallo')
       assert.ok(open,name)
       await p.waitForTimeout(530)
     }
     await snap(name)
   }
   assert.ok(await p.evaluate(()=>crypta.resetLocal()))
 }
 await aim([7.9,16.32,4.94],[7.993,16.605,4.247])
 await p.evaluate(()=>{
   const {house,bottles}=crypta
   const stock=bottles.items.filter(b=>b.neck&&b.home.y===16.817)
   const target=house.target()
   if(stock.length!==3||!stock.every(b=>b.covered())||target?.kitchen?.key!=='freezer'||!house.use(target))
     throw Error('El freezer no ofrece sus tres botellas al abrir la tapa')
 })
 await p.waitForFunction(()=>crypta.bottles.items.every(b=>b.home.y!==16.817||!b.covered()))
 await snap('freezer-abierto')
 const poses=await p.evaluate(kitchenOnly=>{
  const {bottles,walker:w,camera:c}=crypta
  if(!kitchenOnly)crypta.chulengo.lid.rotation.x=-1.46
  const poses=bottles.items.map((b,i)=>{
    const {x,y,z}=b.home
    if(kitchenOnly&&!(b.crate||b.carrier||b.dish||b.handheld||b.mounted||b.table==='obelisk'||
      ['Cuchara','Pava eléctrica','Olla de tres patas','Frasco'].includes(b.name)))return null
    const lifted=[]
    if(b.crate&&b.covered?.()){
      for(const above of bottles.items){
        if(above.crate&&above.home.x===x&&above.home.y===y&&above.home.z>z){
          above.group.position.x+=1.05;lifted.push(above)
          for(const item of bottles.items)if(item.carrier===above){
            item.group.position.x+=1.05;lifted.push(item)
          }
        }
      }
    }
    try{
      if(b.covered?.())return ['unreachable',i]
      const preferred=x>8.4?-1:1
      const floor=z<3?(y>16.8?2.92:1.56):z>6?7.64:4.96
      for(const sign of [preferred,-preferred])for(const d of [.94,1.29,.64,1.55]){
       for(const off of [0,.34,-.34,.66,-.66,1.03,-1.03]){
         const eye=[x+sign*d,y+off,floor]
         if(!w.height(eye[0],eye[1],Math.round((floor-1.16)*25)))continue
         w.place(['test',null,eye,[x,y,z]])
         if(bottles.aim()===b&&bottles.use()){
           const correct=bottles.held===b
           bottles.release('return')
           if(correct)return [i,...eye]
         }
       }
      }
      for(const height of [0,-.49,-.86])for(const d of [.48,.82,1.25,1.62])for(let k=0;k<16;k++){
        const eye=[x+d*Math.cos(k*Math.PI/8),y+d*Math.sin(k*Math.PI/8),floor+height]
        if(!w.height(eye[0],eye[1],Math.round((floor-1.16)*25)))continue
        for(const offset of [0,b.h*.32]){
          const point=b.home.clone().setZ(z+offset)
          c.position.fromArray(eye)
          const direction=point.sub(c.position)
          w.yaw=Math.atan2(direction.x,direction.y);w.pitch=Math.atan2(direction.z,Math.hypot(direction.x,direction.y));w.aim()
          if(bottles.aim()!==b)continue
          if(!bottles.use())continue
          const ok=bottles.held===b
          bottles.release('return')
          if(ok)return [i,...eye]
        }
      }
      return ['unreachable',i]
    }finally{for(const o of lifted)o.group.position.copy(o.home)}
  })
  return poses
 },kitchenOnly)
 for(const [status,i] of poses.filter(Boolean))if(status==='unreachable')console.error('Unreachable',i,items[i])
 assert(poses.every((v,i)=>v===null?kitchenOnly:v[0]===i))
 console.log('Containers reachable:',poses.filter(Boolean).length)
 const jarEye=poses[items.findIndex(([name])=>name==='Frasco')].slice(1)
 console.log('Jar viewpoint',jarEye)
 await jarTest(p,false,jarEye)
 await p.evaluate(()=>crypta.go(32))
 for(const [kind,count] of Object.entries({'Paquete de café':3,'Café':4,Mate:1,'Cajón':7,'Vaso':23,'Cuenco':3}))
   assert.equal(items.filter(([name])=>name===kind).length,count,kind)
 if(!kitchenOnly)for(const [kind,count] of Object.entries({'Vela del patio':2,Matafuego:1,Bife:2,Chorizo:3,Maceta:20}))
   assert.equal(items.filter(([name])=>name===kind).length,count,kind)
 assert(await p.evaluate(()=>{
   const b=crypta.bottles.items.find(b=>b.wine)
   b.onHit(6,'stone')
   const shattered=b.mode==='broken'&&b.parts.every(p=>p.mode==='free'&&p.group.visible)
   b.reassemble()
   b.mode='home'
   return shattered&&b.group.visible
 }))
 if(!kitchenOnly)assert.equal(await p.evaluate(()=>crypta.bottles.items.filter(b=>b.figurine).length),9)
 assert.equal(items.filter(([name])=>name==='Vela').length,5)
 assert.equal(items.filter(([name])=>name==='Frasco').length,1)
 const act=key=>p.keyboard.press(key)
 const wait=async ms=>p.waitForTimeout(ms)
 const status=()=>p.evaluate(()=>[crypta.cafe.state,crypta.bottles.items.indexOf(crypta.bottles.held)])
 const thermos=items.findIndex(([name])=>name==='Termo')
 const mounted=items.findIndex(([name,x,y])=>name==='Bidón'&&y===14.82)
 await aim([7.39,13.11,4.96],thermos)
 await wait(420)
 await snap('termos')
 await act('e')
 await wait(600)
 assert.deepEqual(await status(),['empty',thermos])
 await snap('mano')
 await aim([8.07,13.8,4.96],[9,14.06,4.38])
 await wait(220)
 await act('f')
 await wait(140)
 await snap('vuelo')
 const detail=i=>p.evaluate(i=>{
   const b=crypta.bottles.items[i]
   return [b.mode,b.group.position.toArray(),b.velocity.toArray(),b.liquid.plane.toArray(),b.liquid.motion.toArray()]
 },i)
 const air=await detail(thermos)
 assert.equal(air[0],'free')
 assert(air[4][1]>.02)
 assert(Math.hypot(...air[3].slice(0,2))>.01)
 await wait(3300)
 const rest=await detail(thermos)
 assert.equal(rest[0],'rest')
 assert(rest[1][2]>3.395&&rest[1][2]<4.45)
 assert(Math.abs(Math.hypot(...rest[3].slice(0,3))-1)<1e-6)
 console.log('Throw and rest:',rest[1])
 await aim(null,thermos)
 await wait(300)
 await snap('piso')
 await act('e')
 await wait(430)
 assert.deepEqual(await status(),['empty',thermos])
 await act('r')
 await aim([7.86,14.52,4.96],[7.1,14.86,4.17])
 await wait(410)
 await snap('cocina')
 await act('e')
 await wait(1810)
 assert.deepEqual(await status(),['fill',-1])
 await snap('llenando')
 await wait(1960)
 assert.deepEqual(await status(),['rest',-1])
 const volumes=await p.evaluate(()=>crypta.bottles.items.map(b=>b.liquid?.volume??0))
 for(const [i,b] of items.entries())assert(Math.abs(b.at(-1)-volumes[i]-(i===mounted?serving:0))<1e-9)
 assert.equal(await p.evaluate(()=>crypta.cafe.sips),3)
 await aim(null,mounted)
 await act('e')
 await wait(500)
 assert.deepEqual(await status(),['rest',mounted])
 await aim([7.52,14.56,4.96],[6.995,14.65,4.72])
 await p.waitForFunction(i=>{
   const b=crypta.bottles.items[i]
   return b.group.position.distanceTo(b.home)<.30&&b.velocity.length()<.32
 },mounted,{timeout:4000})
 await snap('bidon')
 await act('g')
 await p.waitForFunction(i=>crypta.bottles.items[i].mode==='home',mounted,{timeout:3000})
 await aim([7.86,14.52,4.96],mounted)
 await act('e')
 await wait(500)
 assert.deepEqual(await status(),['rest',mounted])
 await aim([7.86,14.52,4.96],[8.63,14.11,4.31])
 await p.waitForFunction(i=>{
   const b=crypta.bottles.items[i]
   return b.group.position.distanceTo(b.home)>.51&&b.velocity.length()<.32
 },mounted,{timeout:4000})
 await act('g')
 await p.waitForFunction(i=>crypta.bottles.items[i].mode==='rest',mounted,{timeout:8500})
 assert.equal((await detail(mounted))[0],'rest')
 await aim(null,[7.12,14.88,4.12])
 await act('e')
 await wait(350)
 assert.equal((await detail(mounted))[0],'home')
 await p.evaluate(()=>crypta.go(73))
 await wait(500)
 await snap('palier')
 console.log('Kitchen water, independent reservoirs and jug replacement OK')
 // Use a real patio slot. The whole plant travels, settles against the
 // authored yard and can be returned to the same network slot.
 if(!kitchenOnly){
   const planter=items.findIndex(([name,x,y])=>name==='Maceta'&&x<1&&y>22)
   const slot=poses[planter]
   await p.evaluate(([i,...eye])=>{
     const {walker,bottles}=crypta
     const pot=bottles.items[i]
     walker.place(['test',null,eye,pot.home.toArray()])
     bottles.use()
   },slot)
   await p.waitForFunction(i=>crypta.bottles.held===crypta.bottles.items[i],planter,{timeout:3000})
   await p.waitForTimeout(620)
   await p.evaluate(()=>{
     const {bottles}=crypta
     const b=bottles.held
     bottles.release('release',0,{velocity:b.velocity.clone().set(1.43,.6,.4),spin:b.spin.clone().set(.8,1,1.6)})
   })
   await p.waitForFunction(i=>crypta.bottles.items[i].mode==='rest',planter,{timeout:9000})
   assert(await p.evaluate(i=>{
     const {bottles}=crypta
     const b=bottles.items[i]
     const moved=b.group.position.distanceTo(b.home)>.1&&b.group.position.z>1.3
     bottles.reset(b)
     return moved&&b.group.visible&&b.group.position.equals(b.home)&&b.group.quaternion.equals(b.rotation)
   },planter))
   console.log('Patio planter throw, collision and restore OK')
 }
 await p.close()
 const touch=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 await offline(touch)
 touch.on('pageerror',e=>errors.push(e.message))
 touch.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await touch.goto(server.resolvedUrls.local[0]+'#frasco')
 await touch.waitForSelector('#enter',{timeout:60000})
 await touch.tap('#enter')
 await jarTest(touch,true,jarEye)
 await touch.evaluate(()=>{
   const {walker:w}=crypta
   w.place(['test',null,[7.819,13.573,4.96],[6.879,13.573,4.407]])
 })
 const button=name=>touch.tap('[data-action='+name+']',{timeout:6000})
 await button('pickup')
 await touch.waitForTimeout(650)
 assert.equal(await touch.evaluate(()=>crypta.bottles.held?.name),'Botella')
 await touch.screenshot({path:dir+'/mobile.jpg',quality:93})
 await button('throw')
 assert.equal(await touch.evaluate(()=>!!crypta.bottles.held),false)
 console.log('Touch pickup and throw OK')
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
