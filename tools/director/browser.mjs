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
const {server,url}=await serve({site:join(base,'site'),store,port:0,version:{commit:'test'}})
const browser=await launchTestBrowser(['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
const errors=[]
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
    await p.fill('#director textarea','Revisar la pared')
    await p.screenshot({path:join(root,'pc.png')})
    await p.route('**/notes',r=>r.request().method()==='POST'?r.fulfill({status:503}):r.continue())
    await p.keyboard.press('Enter')
    await p.waitForFunction(()=>document.querySelector('#director output').textContent.includes('Error local'))
    assert.ok(await p.evaluate(()=>crypta.state.director.active))
    assert.equal(await p.inputValue('#director textarea'),'Revisar la pared')
    await p.unroute('**/notes')
    await p.keyboard.press('Enter')
    await p.waitForFunction(()=>document.querySelector('#director output').textContent.includes('Guardado'))
    await p.waitForFunction(()=>!crypta.state.director.active&&crypta.state.director.visible&&document.pointerLockElement)
    await p.screenshot({path:join(root,'guardado.png')})
    await p.waitForFunction(()=>!crypta.state.director.visible)
    const note=await store.get('001')
    const data=JSON.parse(await readFile(join(root,'001','0.json')))
    console.log(note,data.frames.length,data.lines[0]?.length)
    assert.ok(data.lines[0]?.length>=2)
    assert.equal(data.lines[0][0].triangle.length,3)
    assert.ok(data.frames.length>1&&data.frames[0].t>=-5000)
    await p.keyboard.press('F9')
    await p.click('#director .list button')
    await p.waitForSelector('#director .actions')
    await p.screenshot({path:join(root,'panel.png')})
    await p.click('#director article button')
    await p.waitForSelector('#director dialog[open] img')
    await p.keyboard.press('Escape')
    await p.click('#director .actions button:first-child')
    await p.click('#director .actions button:last-child')
    await p.getByRole('button',{name:'Reproducir',exact:false}).last().click()
    await p.waitForSelector('#director .player')
    await p.click('#director .player button:nth-child(3)')
    await p.click('#director .player button:nth-last-child(2)')
    await p.click('#director .player button:last-child')
    await p.keyboard.press('F9')
    await p.click('#director .actions button:nth-child(6)')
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
    await p.evaluate(()=>{window.OfflineAudioContext=window.Decoder})
    await p.keyboard.down('m')
    await p.waitForFunction(()=>document.querySelector('#director .live'))
    await p.waitForTimeout(50)
    await p.keyboard.up('m')
    await p.waitForFunction(()=>document.querySelector('#director output').textContent.includes('#002'))
    assert.equal(await p.evaluate(()=>crypta.state.director.active),false)
    assert.equal((await store.get('002')).events[0].audio,true)
    assert.equal((await store.get('002')).events[0].video,true)
    await p.keyboard.press('F9')
    await p.click('#director .list button')
    await p.getByRole('button',{name:'Ver video'}).click()
    await p.waitForFunction(()=>document.querySelector('#director video').videoWidth>0)
    await p.keyboard.press('Escape')
    await p.close()
  }
  if(!process.argv.includes('--pc')){
    const p=await page(true)
    await p.click('#enter-vr')
    await p.waitForFunction(()=>window.xr?.ticks>4)
    const tick=async(n=3)=>p.waitForFunction(t=>xr.ticks>=t,await p.evaluate(()=>xr.ticks)+n)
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
    await press('right',5,true)
    assert.ok(await p.evaluate(()=>crypta.state.director.active),'B entra directamente sin elegir una opción')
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
    await press('right',5,true)
    await press('right',5,false)
    await press('right',0,true)
    await p.evaluate(()=>right.targetRaySpace=transform(.21,1.4,-.2,-27))
    await press('right',0,false)
    console.log('XR trazo',await p.evaluate(()=>crypta.state.director.hint()))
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
    await p.waitForTimeout(650)
    await press('right',4,false)
    await p.waitForFunction(()=>crypta.state.director.hint().includes('Guardado'))
    const note=(await store.all())[0]
    const data=JSON.parse(await readFile(join(root,note.id,'0.json')))
    console.log(note,data.frames.length,data.lines[0]?.length)
    assert.equal(note.events[0].video,true)
    assert.equal(note.events[0].audioFromVideo,true)
    assert.ok(data.device==='Quest'&&data.lines.length&&data.frames.some(f=>f.right&&f.left)&&note.events[0].audio)
    assert.ok(await p.evaluate(()=>!crypta.state.director.active&&crypta.state.director.visible))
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
    await choose(195,494)
    await p.waitForFunction(()=>crypta.state.director.hint().includes('Aprobado'))
    assert.equal((await store.get(note.id)).status,'Aprobado')
    await press('left',4,true);await press('left',4,false)
    await choose(825,587)
    assert.equal(await p.evaluate(()=>crypta.state.director.active),false)
    await press('left',5,true);await press('left',5,false)
    assert.equal(await p.evaluate(()=>crypta.state.director.active),false)
    await choose(512,215)
    assert.ok(await p.evaluate(()=>crypta.state.director.active),'Y conserva el acceso desde el menú del juego')
    await p.evaluate(()=>xr.end())
    await p.waitForFunction(()=>!crypta.state.immersive)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
