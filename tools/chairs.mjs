import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {launchTestBrowser} from './test-browser.mjs'
import {preview} from 'vite'

const dir='work/chairs-qa'
mkdirSync(dir,{recursive:true})
const server=await preview({preview:{host:'127.0.0.1',port:0}})
const browser=await launchTestBrowser()
try{
 for(const mobile of [false,true]){
   const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1100,height:750},isMobile:mobile,hasTouch:mobile})
   const url=server.resolvedUrls.local[0],errors=[]
   p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
   p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(-600));errors.push(m.text())}})
   await p.routeWebSocket('wss://**/*',()=>{})
   await p.route('**/*',r=>r.request().url().startsWith(url)&&!r.request().url().includes('/wall/')?
     r.continue():r.fulfill({json:{}}))
   const wait=fn=>p.waitForFunction(fn,null,{timeout:8000})
   const snap=name=>p.screenshot({path:dir+'/'+name+(mobile?'-movil':'')+'.jpg',quality:94})
   const action=(key,name)=>mobile?p.tap('#bottles [data-action='+name+']',{timeout:5000}):p.keyboard.press(key)
   await p.goto(url+'#sillas')
   await p.waitForSelector('#enter',{timeout:90000})
   if(mobile)await p.tap('#enter')
   else await p.click('#enter')
   await wait(()=>crypta.state.active)
   await p.evaluate(()=>{
     window.seats=crypta.bottles.chairs
     crypta.layout.apply(false)
     const {plan}=crypta
     plan.apply(new Map(['pool','dining','bench'].map(id=>[id,plan.items.get(id).origin])),false)
     for(const b of seats)if(b.type==='dining'){
       b.concealed=false
       b.mode='home'
       b.group.visible=true
     }
     window.middle=seats[1]
     window.inspectSeats=()=>[crypta.camera.position.toArray(),crypta.bottles.held?.name,
       ...seats.filter(b=>b.mode!=='home'||b===middle).map(b=>[b.type,b.mode,...b.group.position.toArray(),b.velocity.length(),b.spin.length(),b.faces?.length])]
   })
   try{
     await p.waitForTimeout(550)
     console.log(await p.evaluate(()=>[seats.length,...inspectSeats()]))
     await snap('comedor')
     const sit=()=>mobile?p.tap('[data-action=sit]'):p.keyboard.press('q')
     await sit()
     await wait(()=>crypta.walker.seated?.body===middle)
     assert(await p.evaluate(()=>Math.abs(crypta.camera.position.z-4.63)<.03&&!crypta.bottles.held))
     await sit()
     await wait(()=>!crypta.walker.seated&&crypta.bottles.aim()===middle)
     assert.equal(await p.evaluate(()=>seats.length),40)
     await action('e','pickup')
     await wait(()=>crypta.bottles.held===middle)
     await p.waitForTimeout(680)
     await snap('mano')
     if(mobile)await action(null,'inspect')
     else await p.mouse.down({button:'right'})
     await wait(()=>crypta.bottles.inspecting)
     if(mobile){
       const touch=await p.context().newCDPSession(p)
       for(const [type,x] of [['touchStart',120],['touchMove',250],['touchEnd']])
         await touch.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:445}]:[]})
     }
     else await p.mouse.move(680,380,{steps:4})
     await p.waitForTimeout(600)
     await snap('giro')
     assert(await p.evaluate(()=>middle.rotation.angleTo(middle.group.quaternion)>.45))
     if(mobile)await action(null,'inspect')
     else await p.mouse.up({button:'right'})
     await action('r','return')
     await wait(()=>middle.mode==='home')
     await action('e','pickup')
     await wait(()=>crypta.bottles.held===middle)
     if(mobile){
       await action(null,'place')
       await wait(()=>middle.mode==='rest')
     }
     if(!mobile){
       await p.keyboard.down('s')
       await wait(()=>crypta.camera.position.y>12.76)
       await p.keyboard.up('s')
       await wait(()=>middle.group.position.y>11.66&&middle.velocity.length()<.06)
       await action('e','place')
       await wait(()=>middle.mode==='rest')
       await snap('desplazada')
       assert(await p.evaluate(()=>{
         const {walker:w}=crypta,{home,group}=middle
         return w.height(home.x,home.y,95)!==null&&w.height(group.position.x,group.position.y,95)===null
       }))
       await action('e','pickup')
       await wait(()=>crypta.bottles.held===middle)
       await p.keyboard.down('f')
       await wait(()=>document.querySelector('#grip-aim.full'))
       await p.keyboard.up('f')
       await wait(()=>middle.mode==='free')
       await wait(()=>middle.mode==='rest')
       await snap('lanzada')
       console.log('Dynamic passage, throw and settling OK',await p.evaluate(()=>inspectSeats()))
       await p.evaluate(()=>{
         middle.group.position.copy(middle.home)
         middle.group.quaternion.copy(middle.rotation)
         middle.mode='home'
       })
       const access=await p.evaluate(()=>{
         const {walker:w,camera:c,bottles}=crypta
         return seats.map((b,i)=>{
           if(b.concealed)return null
           if(b.stack&&seats.some(o=>o.stack===b.stack&&o.tier>b.tier))return null
           const {x,y,z}=b.home
           const level=Math.round((z-b.h/2+.4)*25)
           for(const d of [1.35,1.04,1.7,.78])for(let j=0;j<16;j++){
             const a=j*Math.PI/8,px=x+d*Math.sin(a),py=y+d*Math.cos(a)
             if(!w.height(px,py,level))continue
             const eye=[px,py,level/25+1.16]
             w.place(['test',null,eye,[x,y,z]])
             if(bottles.use()){
               const correct=bottles.held===b
               bottles.release('return')
               if(correct)return [i,b.type,...eye]
             }
           }
           return [i,b.type,'miss']
         }).filter(Boolean)
       })
       console.log('Seat access',access.length,access.filter(row=>row[2]==='miss'))
       assert.deepEqual(await p.evaluate(()=>seats.flatMap((b,i)=>b.concealed&&b.mode==='stored'&&!b.group.visible?[i]:[])),[19,20,21,22,23,24,25,26,27,28,29,30])
       assert.equal(access.length,16)
       assert(access.every(row=>row[2]!=='miss'))
       // Exercise the four-chair pile in the office. Both archive piles are stored.
       const pile=access.find(row=>row[0]===34)
       await p.evaluate(([i,type,...eye])=>{
         const {walker:w,bottles}=crypta
         w.place(['Pila',null,eye,seats[i].home.toArray()])
         bottles.use()
       },pile)
       await wait(()=>crypta.bottles.held===seats[34])
       await p.waitForTimeout(850)
       await snap('pila')
       await p.keyboard.down('s')
       await wait(()=>!seats[34].unstacking)
       await p.keyboard.up('s')
       // Give the backrest room to descend clear of the pictures on the wall.
       await p.mouse.move(610,380,{steps:6})
       await wait(()=>seats[34].group.position.z<seats[34].home.z+.15)
       assert(await p.evaluate(()=>seats.filter(b=>b.stack===seats[34].stack&&b.mode==='home').length===3))
       await snap('separada')
       await action('r','return')
       await wait(()=>seats[34].mode==='home')
       await p.evaluate(()=>crypta.layout.apply(true))
       await wait(()=>seats[39].mode==='stored'&&!seats[39].group.visible)
       await p.evaluate(()=>crypta.layout.apply(false))
       await wait(()=>seats[39].mode==='home'&&seats[39].group.visible)
       const fixed=await p.evaluate(()=>{
         const {walker,camera,bottles,layout}=crypta
         const used=new Set()
         for(const party of [false,true]){
           layout.apply(party)
           for(const seat of bottles.seats.all.values()){
             if(seat.mode==='stored'||used.has(seat.place))continue
             const {position,rotation}=seat.group,{x,y,z}=position
             for(const delta of [0,.5,-.5,1,-1,1.6,-1.6,2.35,-2.35,Math.PI]){
               const angle=rotation.z+delta
               const eye=[x+Math.sin(angle),y-Math.cos(angle),z+1.56]
               try{walker.place(['Asiento',null,eye,[x,y,z+seat.seat]])}catch{continue}
               const pos=camera.position
               walker.yaw=Math.atan2(x-pos.x,y-pos.y)
               walker.pitch=Math.atan2(z+seat.seat-pos.z,Math.hypot(x-pos.x,y-pos.y))
               walker.aim()
               if(bottles.seatTarget(bottles.aim())!==seat)continue
               if(!bottles.toggleSeat(seat)||walker.seated.body!==seat||!walker.stand())throw Error(seat.place)
               used.add(seat.place)
               break
             }
           }
         }
         return {count:used.size,missed:[...bottles.seats.all.keys()].filter(id=>!used.has(id))}
       })
       console.log('Plazas de muebles',fixed)
       assert.deepEqual(fixed,{count:32,missed:[]})
     }
     console.log(mobile?'Touch OK':'Desktop OK')
     assert.deepEqual(errors,[])
   }catch(e){console.log(await p.evaluate(()=>inspectSeats()));await snap('error');throw e}
   await p.close()
 }
}finally{await browser.close();await server.close()}
