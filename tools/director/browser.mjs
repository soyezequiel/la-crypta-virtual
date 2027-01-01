import assert from 'node:assert/strict'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdtemp,readFile} from 'node:fs/promises'
import {launchTestBrowser} from '../test-browser.mjs'
import {headset} from '../xr-headset.mjs'
import {base,openStore} from './store.mjs'
import {serve} from './server.mjs'

const root=await mkdtemp(join(tmpdir(),'crypta-director-'))
console.log(root)
const store=openStore(root,async()=>'Mensaje de prueba')
const {server,url}=await serve({site:process.env.DIRECTOR_BROWSER_SITE||join(base,'site'),store,port:0,version:{commit:'test'}})
const browser=await launchTestBrowser(['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
const errors=[]
// Detect a regression to full-frame synchronous reads or ray-sampled depth
// without tying the test to a particular GPU's frame rate.
async function watchCapture(p){
  await p.evaluate(()=>{
    const {renderer}=crypta,gl=renderer.getContext()
    const read=gl.readPixels,asyncRead=renderer.readRenderTargetPixelsAsync
    const stats=window.captureStats={sync:0,depth:false}
    gl.readPixels=function(...args){
      if(args[2]*args[3]>100000&&ArrayBuffer.isView(args[6]))stats.sync++
      return read.apply(this,args)
    }
    renderer.readRenderTargetPixelsAsync=async function(...args){
      const pixels=await asyncRead.apply(this,args)
      if(args[3]===128&&pixels[3]===255)
        stats.depth=pixels.some((v,i)=>i%4===0&&Math.abs(v-pixels[0])>5)
      return pixels
    }
  })
}
async function checkCapture(p){
  assert.deepEqual(await p.evaluate(()=>window.captureStats),{sync:0,depth:true})
  assert.equal(await p.evaluate(()=>crypta.renderer.getContext().getError()),0)
}
async function page(xr=false){
  const p=await browser.newPage({viewport:{width:1280,height:760}})
  p.setDefaultTimeout(60000)
  if(xr)await p.addInitScript(headset)
  p.on('pageerror',e=>{console.log(e);errors.push(e)})
  p.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,130))})
  p.on('response',r=>{if(!r.ok()&&r.status()!==304)console.log(r.status(),r.url().split('#')[0])})
  await p.goto(url)
  await p.waitForFunction(()=>document.body.classList.contains('ready'))
  assert.equal(await p.evaluate(()=>!!crypta.multiplayer),false)
  return p
}
try{
  if(!process.argv.includes('--xr')){
    const p=await page()
    await p.evaluate(()=>document.getElementById('enter').click())
    await p.waitForFunction(()=>crypta.state.active)
    await p.waitForTimeout(10500)
    await p.keyboard.down('w')
    await p.waitForTimeout(650)
    await p.keyboard.up('w')
    await p.keyboard.press('F8')
    await p.waitForSelector('#director')
    await p.mouse.move(585,360)
    await p.mouse.down()
    await p.mouse.move(640,410,{steps:10})
    await p.mouse.up()
    console.log('PC',await p.locator('#director output').textContent())
    for(const tool of ['measure','move']){
      await p.selectOption('#director .bar select',tool)
      await p.mouse.move(585,370)
      await p.mouse.down()
      await p.mouse.move(650,390,{steps:3})
      await p.mouse.up()
    }
    await p.fill('#director textarea','Revisar la pared')
    await p.screenshot({path:join(root,'pc.png')})
    await watchCapture(p)
    let failUpload
    const waitForUpload=new Promise(resolve=>{failUpload=resolve})
    await p.route('**/notes',async r=>{
      if(r.request().method()!=='POST')return r.continue()
      await waitForUpload
      return r.fulfill({status:503})
    })
    await p.keyboard.press('Enter')
    try{
      await p.waitForSelector('#director-save-status')
      assert.equal(await p.evaluate(()=>crypta.state.director.active),false,'La PC debe poder volver al juego antes de recibir la respuesta')
    }finally{failUpload()}
    await p.waitForFunction(()=>document.querySelector('#director output').textContent.includes('Error local'))
    assert.ok(await p.evaluate(()=>crypta.state.director.active))
    assert.equal(await p.inputValue('#director textarea'),'Revisar la pared')
    await p.unroute('**/notes')
    await p.keyboard.press('Enter')
    await p.waitForFunction(()=>document.querySelector('#director output').textContent.includes('Guardado'))
    await p.waitForFunction(()=>!crypta.state.director.active&&crypta.state.director.visible&&document.pointerLockElement)
    await checkCapture(p)
    await p.screenshot({path:join(root,'guardado.png')})
    await p.waitForFunction(()=>!crypta.state.director.visible)
    const note=await store.get('001')
    const data=JSON.parse(await readFile(join(root,'001','0.json')))
    console.log(note,data.frames.length,data.lines[0]?.length)
    assert.ok(data.world.timeline.length&&data.frames.some(f=>f.cpuMs&&f.calls))
    assert.ok(data.focus.id&&data.targets.length)
    for(const kind of ['objects','depth','collision','before','clean'])assert.ok(note.events[0][kind],kind)
    assert.ok(data.preRoll.duration>8500&&data.preRoll.duration<=10000)
    assert.ok(data.proposals[0].meters>0)
    assert.notDeepEqual(data.proposals[1].from,data.proposals[1].to)
    assert.ok(data.lines[0]?.length>=2)
    assert.equal(data.lines[0][0].triangle.length,3)
    assert.ok(data.frames.length>1&&data.frames[0].t>=-10000)
    await p.keyboard.press('F9')
    await p.click('#director .list button')
    await p.waitForSelector('#director .actions')
    await p.screenshot({path:join(root,'panel.png')})
    await p.click('#director article button')
    await p.waitForSelector('#director dialog[open] img')
    await p.keyboard.press('Escape')
    await p.getByRole('button',{name:'10 s previos'}).click()
    await p.waitForFunction(()=>document.querySelector('#director video').videoWidth>0)
    await p.keyboard.press('Escape')
    await p.click('#director .actions button:first-child')
    await p.click('#director .actions button:last-child')
    await p.getByRole('button',{name:'Reproducir',exact:false}).last().click()
    await p.waitForSelector('#director .player')
    await p.click('#director .player button:nth-child(3)')
    await p.click('#director .player button:nth-last-child(2)')
    await p.click('#director .player button:last-child')
    await p.keyboard.press('F9')
    await p.click('#director .actions button:nth-child(5)')
    await p.waitForFunction(()=>document.querySelector('#director .list small').textContent.includes('Para revisar'))
    await p.getByRole('button',{name:'Revisar cambios'}).click()
    await p.click('#director .review button:first-of-type')
    await p.waitForSelector('#director dialog[open] img')
    await p.keyboard.press('Escape')
    await p.click('#director .review button:nth-of-type(2)')
    await p.waitForSelector('#director .review',{state:'hidden'})
    await p.keyboard.press('F9')
    await p.waitForFunction(()=>document.querySelector('#director .list small').textContent.includes('Aprobado'))
    await p.keyboard.press('F8')
    await p.waitForFunction(()=>!!document.pointerLockElement)
    await p.keyboard.press('F8')
    // A failed take must not silently save just the drawing or text.
    await p.fill('#director textarea','Borrador')
    await p.evaluate(()=>{
      document.activeElement.blur()
      window.Decoder=window.OfflineAudioContext
      window.OfflineAudioContext=class extends OfflineAudioContext{
        decodeAudioData(){return Promise.reject(Error('WebM inválido'))}
      }
    })
    await p.keyboard.down('m')
    await p.waitForSelector('#director .live')
    await p.keyboard.up('m')
    await p.waitForFunction(()=>document.querySelector('#director output').textContent.includes('Volvé a grabar'))
    assert.ok(await p.evaluate(()=>crypta.state.director.active))
    assert.equal(await p.inputValue('#director textarea'),'Borrador')
    assert.equal((await store.all()).length,1)
    await p.evaluate(()=>{
      window.OfflineAudioContext=class extends window.Decoder{
        decodeAudioData(){return Promise.resolve(this.createBuffer(1,16000,16000))}
      }
    })
    await p.keyboard.down('m')
    await p.waitForSelector('#director .live')
    await p.keyboard.up('m')
    await p.waitForFunction(()=>document.querySelector('#director output').textContent.includes('Volvé a grabar'))
    assert.equal((await store.all()).length,1)
    assert.equal(await p.inputValue('#director textarea'),'Borrador')
    await p.evaluate(()=>{
      window.OfflineAudioContext=window.Decoder
      window.MediaRecorder=class extends MediaRecorder{
        stop(){
          if(this.stream.getVideoTracks().length)window.directorVideoStopped=true
          return super.stop()
        }
      }
    })
    await p.keyboard.down('m')
    await p.waitForFunction(()=>document.querySelector('#director .live'))
    await p.waitForTimeout(1000)
    await p.keyboard.up('m')
    assert.equal(await p.evaluate(()=>window.directorVideoStopped),true,'El video se corta al soltar M')
    await p.waitForFunction(()=>document.querySelector('#director output').textContent.includes('#002'))
    assert.equal(await p.evaluate(()=>crypta.state.director.active),false)
    for(const kind of ['audio','game','mix'])assert.equal((await store.get('002')).events[0][kind],true,kind)
    assert.equal((await store.get('002')).events[0].video,true)
    await p.keyboard.press('F9')
    await p.click('#director .list button')
    await p.getByRole('button',{name:'Ver video'}).click()
    await p.waitForFunction(()=>document.querySelector('#director video').videoWidth>0)
    await p.keyboard.press('Escape')
    // Preserve the review cursor when a skipped item is still in the queue.
    // Play the chosen recording, even when newer evidence exists.
    const image=await readFile(join(root,'001','0.jpg'))
    await store.save({data,image,text:'Tercera nota'})
    await store.save({id:'002',status:'Reabierto',data,image})
    for(const id of ['001','002','003'])await store.save({id,status:'Para revisar',reviewTake:0})
    const review=p.locator('#director .review')
    const expectNote=id=>p.waitForFunction(id=>document.querySelector('#director .review strong')?.textContent.startsWith('#'+id),id)
    await p.getByRole('button',{name:'Revisar cambios'}).click()
    await expectNote('001')
    await review.getByText('Siguiente').click()
    await expectNote('002')
    const audioRequest=p.waitForRequest(r=>r.url().endsWith('/notes/002/0.webm'))
    await p.evaluate(()=>crypta.state.director.command('director:audio'))
    await audioRequest
    await review.getByText('Aprobar').click()
    await expectNote('003')
    assert.equal((await store.get('001')).status,'Para revisar')
    for(const id of ['001','003'])await store.save({id,status:'Pendiente'})
    await p.close()
  }
  if(!process.argv.includes('--pc')){
    const p=await page(true)
    await p.click('#enter-vr')
    await p.waitForFunction(()=>window.xr?.ticks>4)
    const tick=async(n=3)=>p.waitForFunction(t=>xr.ticks>=t,await p.evaluate(()=>xr.ticks)+n)
    assert.equal(await p.evaluate(()=>crypta.renderer.getContext().getError()),0,
      'La instrumentación del Director debe permitir dibujar los dos ojos sin errores de WebGL')
    async function press(which,i,value){
      await p.evaluate(([which,i,value])=>window[which].gamepad.buttons[i].pressed=value,[which,i,value])
      await tick()
    }
    async function choose(x,y){
      await p.evaluate(([x,y])=>{
        const angle=-.13,dy=(.375-y/1024)*.74
        right.targetRaySpace=transform(xr.x+(x/1024-.5)*.74,xr.y+dy*Math.cos(angle),-dy*Math.sin(angle),angle*180/Math.PI)
        xr.select(right)
      },[x,y])
      await tick()
    }
    // Put an actual loose glass at the controller in this isolated world.
    // Keep the game's normal hit tests, grip solver and release handling.
    async function grabGlass(side){
      await p.evaluate(side=>{
        const glass=crypta.bottles.items.find(b=>b.name==='Vaso'&&b.mode==='home'&&b.group.visible)
        glass.carrier?.removeItem(glass)
        const {x,y,z}=window[side].gripSpace.position
        glass.group.position.set(x-xr.x,y-xr.y,z).applyQuaternion(crypta.camera.quaternion).add(crypta.camera.position)
        glass.area=null
        window.glass=glass
      },side)
      await press(side,1,true)
      await checkGlass(side)
    }
    async function checkGlass(side){
      const result=await p.evaluate(()=>({
        grabbed:crypta.bottles.carrying===glass&&glass.mode==='held',
        side:crypta.walker.xrGrip?.side,trace:crypta.xrMetrics.report().lastGrab
      }))
      assert.ok(result.grabbed&&result.side===side,JSON.stringify(result))
    }
    async function dropGlass(side){
      await press(side,1,false)
      await p.waitForFunction(()=>!crypta.bottles.carrying&&glass.mode!=='held')
    }
    await grabGlass('right')
    await press('right',5,true)
    assert.ok(await p.evaluate(()=>crypta.state.director.active),'B entra directamente sin elegir una opción')
    await press('right',5,false)
    await checkGlass('right')
    await dropGlass('right')
    // X must close its own menu. Otherwise B would dismiss the menu
    // instead of exiting the Director, and a held X would keep toggling.
    for(let i=0;i<2;i++){
      await press('left',4,true)
      await tick(6)
      await press('left',4,false)
    }
    await press('right',5,true)
    await press('right',5,false)
    assert.equal(await p.evaluate(()=>crypta.state.director.active),false,'X debe cerrar el menú del Director')
    await press('right',5,true)
    await press('right',5,false)
    console.log('XR activo',await p.evaluate(()=>crypta.state.director.active))
    assert.ok(await p.evaluate(()=>crypta.state.director.active))
    await p.evaluate(()=>right.targetRaySpace=transform(.15,1.4,-.2,-28))
    await press('right',0,true)
    await press('right',0,false)
    await press('right',5,true)
    await p.waitForFunction(()=>!crypta.state.director.active)
    await press('right',5,false)
    assert.equal(await p.evaluate(()=>crypta.state.director.visible),false)
    await tick(12)
    await press('right',5,true)
    await press('right',5,false)
    await press('left',4,true);await press('left',4,false)
    await choose(195,680)
    await choose(825,215)
    assert.ok(await p.evaluate(()=>crypta.state.director.hint().includes('Medir')))
    await grabGlass('left')
    assert.equal(await p.evaluate(()=>crypta.walker.xrPointer.side),'right')
    await p.evaluate(()=>right.targetRaySpace=transform(.15,1.4,-.2,-28))
    await press('right',0,true)
    await p.evaluate(()=>right.targetRaySpace=transform(.21,1.4,-.2,-27))
    await press('right',0,false)
    console.log('XR trazo',await p.evaluate(()=>crypta.state.director.hint()))
    await checkGlass('left')
    // Simulate a headset returning a standalone WebM header without audio.
    await p.evaluate(()=>{
      window.MediaRecorder=class extends MediaRecorder{
        constructor(stream,options){
          super(stream,options)
          let first=true
          if(!stream.getVideoTracks().length)this.addEventListener('dataavailable',event=>{
            event.stopImmediatePropagation()
            if(first)this.ondataavailable({data:event.data.slice(0,110)})
            first=false
          })
        }
      }
    })
    await press('right',4,true)
    await p.waitForFunction(()=>crypta.state.director.hint().includes('Grabando'))
    await dropGlass('left')
    await grabGlass('left')
    await p.evaluate(()=>{
      window.initialGlass=glass.group.position.clone()
      left.gripSpace=transform(-.18,1.53,-.42)
    })
    await p.waitForFunction(()=>glass.group.position.distanceTo(initialGlass)>.12)
    await checkGlass('left')
    assert.ok(await p.evaluate(()=>crypta.state.director.hint().includes('Grabando')))
    await p.waitForTimeout(650)
    await watchCapture(p)
    await press('right',4,false)
    await p.waitForFunction(()=>crypta.state.director.hint().includes('Guardado'))
    await checkCapture(p)
    const note=(await store.all())[0]
    const data=JSON.parse(await readFile(join(root,note.id,'0.json')))
    console.log(note,data.frames.length,data.lines[0]?.length)
    assert.equal(note.events[0].video,true)
    assert.equal(note.events[0].audioFromVideo,true)
    for(const kind of ['clean','depth','objects','collision'])assert.ok(note.events[0][kind],kind)
    assert.ok(data.world?.timeline.length&&data.focus?.id)
    assert.equal(data.frames.at(-1).right.buttons[5],1)
    assert.ok(data.proposals[0].tool==='measure'&&data.proposals[0].meters>0)
    assert.equal(note.events[0].before,true)
    assert.ok(data.device==='Quest'&&data.lines.length&&data.frames.some(f=>f.right&&f.left)&&note.events[0].audio)
    assert.ok(await p.evaluate(()=>!crypta.state.director.active&&crypta.state.director.visible))
    await checkGlass('left')
    await dropGlass('left')
    console.log('XR #130 · agarre al entrar, al marcar, durante la grabación y al salir OK')
    const toggleB=async()=>{await press('right',5,true);await press('right',5,false)}
    await toggleB()
    await toggleB()
    assert.equal(await p.evaluate(()=>crypta.state.director.active),false)
    await toggleB()
    await press('left',4,true);await press('left',4,false)
    await choose(512,308)
    await p.waitForFunction(()=>crypta.state.director.hint().includes('#'))
    await press('left',4,true);await press('left',4,false)
    await choose(512,400)
    await tick(5)
    await p.waitForFunction(()=>crypta.state.director.hint().includes('Trayectoria'))
    await press('left',4,true);await press('left',4,false)
    await choose(825,215)
    await press('left',4,true);await press('left',4,false)
    await choose(512,587)
    await p.waitForFunction(()=>crypta.state.director.hint().includes('Para revisar'))
    await press('left',4,true);await press('left',4,false)
    await choose(512,680)
    await p.waitForFunction(()=>crypta.state.director.buttons()[0][1]==='director:approve')
    await press('left',4,true);await press('left',4,false)
    await choose(195,215)
    await p.waitForFunction(()=>crypta.state.director.hint().includes('Aprobado'))
    assert.equal((await store.get(note.id)).status,'Aprobado')
    await press('left',4,true);await press('left',4,false)
    await choose(825,587)
    assert.equal(await p.evaluate(()=>crypta.state.director.active),false)
    await press('left',5,true);await press('left',5,false)
    assert.equal(await p.evaluate(()=>crypta.state.director.active),false)
    const xMenu=async()=>{await press('left',4,true);await press('left',4,false)}
    const yMenu=async()=>{await press('left',5,true);await press('left',5,false)}
    await choose(195,400)
    const beforeExposure=await p.evaluate(()=>+document.querySelector('#exposure').value)
    await choose(825,400)
    assert.ok(await p.evaluate(old=>+document.querySelector('#exposure').value>old,beforeExposure))
    await toggleB()
    assert.ok(await p.evaluate(()=>crypta.state.director.active))
    await xMenu()
    await choose(512,215)
    await p.waitForFunction(()=>!crypta.state.director.active&&crypta.state.director.hint().includes('Guardado'))
    const menu=(await store.all())[0]
    assert.equal(JSON.parse(await readFile(join(root,menu.id,'0.json'))).focus.id,'xr/menu')
    await toggleB()
    await xMenu()
    await choose(195,680)
    await choose(825,587)
    assert.ok(await p.evaluate(()=>crypta.state.director.hint().includes('brazos')))
    await toggleB()
    console.log('XR #141 y #145 · ajuste, captura del menú y selección del cuerpo OK')
    const start=await p.evaluate(()=>{
      const state=crypta.state
      const places=state.xrPlaces().slice(0,2)
      window.originalPlaces=state.xrPlaces
      state.xrPlaces=()=>places
      return crypta.camera.position.toArray()
    })
    await yMenu()
    await choose(825,680)
    await choose(512,215)
    await choose(195,215)
    await p.waitForFunction(()=>localStorage.getItem('crypta.xr.benchmark.1'))
    const run=await p.evaluate(()=>{
      crypta.state.xrPlaces=originalPlaces
      return {report:JSON.parse(localStorage.getItem('crypta.xr.benchmark.1')),end:crypta.camera.position.toArray()}
    })
    assert.equal(run.report.rows.length,2)
    assert.ok(run.report.rows.every(row=>row.frames>0&&row.peak[1]>0))
    assert.ok(run.end.every((n,i)=>Math.abs(n-start[i])<.01))
    console.log('XR #148 · dos destinos, informe y regreso al origen OK')
    await yMenu()
    await yMenu()
    await choose(512,215)
    assert.ok(await p.evaluate(()=>crypta.state.director.active),'Y conserva el acceso desde el menú del juego')
    await p.evaluate(()=>xr.end())
    await p.waitForFunction(()=>!crypta.state.immersive)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
