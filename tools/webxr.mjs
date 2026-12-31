import {generateSecretKey,getPublicKey,finalizeEvent} from 'nostr-tools/pure'
import {template,topic,slots} from '../src/wall-event.js'
import assert from 'node:assert/strict'
import {launchTestBrowser} from './test-browser.mjs'
import {startLab} from './mp-lab.mjs'

import {headset} from './xr-headset.mjs'

const lab=await startLab(0,process.argv[2])
const browser=await launchTestBrowser(['--allow-loopback-in-peer-connection','--disable-features=WebRtcHideLocalIpsWithMdns',
  '--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
const errors=[]
function optionsFor(a){
  const choose=async(x,y)=>{
    await a.evaluate(([x,y])=>{
      const angle=-.13,dy=(.375-y/1024)*.74
      right.targetRaySpace=transform(xr.x+(x/1024-.5)*.74,xr.y+dy*Math.cos(angle),-dy*Math.sin(angle),angle*180/Math.PI)
      xr.select(right)
    },[x,y])
    await a.waitForFunction(t=>xr.ticks>t+2,await a.evaluate(()=>xr.ticks))
  }
  return choose
}

async function immersiveVisit(a){
  const secret=generateSecretKey()
  await a.exposeFunction('signVisit',event=>finalizeEvent(event,secret))
  await a.evaluate(key=>{
    window.nostr={getPublicKey:()=>key,signEvent:window.signVisit}
    window.world=crypta.multiplayer
    crypta.walker.place(['Servicio',null,[9.11,16.374,1.56],[10,16.374,1.56]])
  },getPublicKey(secret))
  const hideDOM=await a.addStyleTag({content:'body>:not(#world):not(#enter-vr){visibility:hidden}'})
  await a.click('#enter-vr')
  await a.waitForFunction(()=>window.xr?.ticks>3&&crypta.viewer.mirrors.active==='Espejo · Servicio'&&
    world.game.scene.getObjectByName('Visitante local')?.count===1)
  await a.screenshot({path:'work/vr-mirror.png'})
  await a.evaluate(()=>{right.gamepad.buttons[5].pressed=true})
  const advance=async()=>a.waitForFunction(t=>xr.ticks>t+2,await a.evaluate(()=>xr.ticks))
  await advance()
  const choose=optionsFor(a)
  // Touch Grupo with the index, hold across the page change, then retract.
  // A repeated press here would log in as a guest.
  await a.evaluate(()=>{right.gripSpace=transform(0,1.56,-.57)})
  await advance()
  await a.evaluate(()=>{right.gripSpace=transform(.24,1.29,-.31)})
  await advance()
  await choose(195,215)
  await a.waitForFunction(()=>world.xrAccess.code?.naturalWidth>0)
  await choose(827,215)
  assert(await a.evaluate(()=>!world.xrAccess.pending&&!world.identity))
  await choose(512,215)
  await choose(195,308)
  await a.waitForFunction(()=>world.loaded&&world.identity)
  assert(await a.evaluate(key=>world.identity.account===key&&!world.dialog.open&&!!crypta.state.immersive&&!xr.ended,getPublicKey(secret)))
  assert.deepEqual(await a.evaluate(()=>{
    const {pay}=crypta
    return [0,0,0,2].map(row=>{pay.select(row);return pay.xrStep})
  }),['contacts','amount','confirm','idle'])
  assert(await a.evaluate(()=>!xr.ended&&crypta.state.active))
  console.log('Espejo, ingreso y cancelación del postnet dentro del visor OK')
  await a.evaluate(()=>{
    right.gamepad.buttons[5].pressed=false
    window.placeVR=(eye,at)=>{
      crypta.walker.place(['Ensayo',null,eye,at])
      xr.space.dispatchEvent(new Event('reset'))
      const {pitch}=crypta.walker
      right.targetRaySpace=transform(0,1.56,0,pitch*180/Math.PI)
    }
    placeVR([2.15,10.06,4.96],[.352,10.06,4.76])
    xr.pitch=-24
  })
  await advance()
  await a.evaluate(()=>{right.gamepad.buttons[5].pressed=true})
  await advance()
  await a.evaluate(()=>xr.select(right))
  await advance()
  assert.equal(await a.evaluate(()=>crypta.mural.page.filter(Boolean).length),slots.length)
  await a.screenshot({path:'work/vr-wall.png'})
  const actions=await a.evaluate(()=>{
    const {house,walker}=crypta
    const check=(eye,at)=>{
      walker.place(['Prueba',null,eye,at])
      walker.camera.lookAt(...at)
      const item=house.target()
      if(!item)return null
      house.use(item)
      house.update(performance.now(),.6)
      return item.label
    }
    return [
      check([9.47,7.94,4.96],[9.47,8.54,3.846]),
      check([9.47,7.94,4.96],[9.787,8.797,4.30]),
      check([5.31,12.35,7.64],[6.23,12.354,6.73]),
      check([5.31,12.35,7.64],[6.215,12.354,7.087]),
      check([8.88,2.28,4.96],[9.905,2.278,4.887]),
      check([1.86,5.628,4.96],[1.04,5.628,3.79])]
  })
  assert.deepEqual(actions,['Levantar la tapa','Tirar la cadena','Bajar la tapa','Tirar la cadena','Acercar cuadro','Apagar el hogar'])
  await advance()
  assert(await a.evaluate(()=>!xr.ended&&crypta.state.active))
  console.log('Baños, cuadros y hogar OK')
  await a.evaluate(()=>{
    window.jar=crypta.bottles.items.find(b=>b.name==='Frasco')
    const {x,y,z}=jar.home
    placeVR([x-.94,y,4.96],[x,y,z])
    left.targetRaySpace=right.targetRaySpace
    left.gamepad.buttons[1].pressed=true
  })
  await advance()
  assert(await a.evaluate(()=>crypta.bottles.carrying===jar&&crypta.walker.xrGrip.side==='left'))
  await a.screenshot({path:'work/vr-grip.png'})
  await a.waitForFunction(()=>crypta.walker.xrGrip.position.distanceTo(jar.group.position)<.11)
  await a.evaluate(()=>{
    right.gripSpace=transform(-.24,1.29,-.31)
    right.gamepad.buttons[1].pressed=true
    left.gamepad.buttons[1].pressed=false
  })
  await advance()
  assert(await a.evaluate(()=>crypta.walker.xrGrip.side==='right'&&crypta.bottles.carrying===jar&&jar.mode==='held'))
  await a.evaluate(()=>{
    left.gamepad.buttons[1].pressed=true
    right.gamepad.buttons[1].pressed=false
  })
  await advance()
  assert(await a.evaluate(()=>crypta.walker.xrGrip.side==='left'&&crypta.bottles.carrying===jar&&jar.mode==='held'))
  await a.evaluate(()=>{right.gripSpace=transform(.24,1.29,-.31)})
  console.log('Traspaso entre los dos mandos sin soltar el frasco OK')
  await a.evaluate(()=>{
    const {bottles}=crypta,release=bottles.released
    bottles.released=(b,thrown)=>{
      window.toss={speed:b.velocity.length(),spin:b.spin.length(),thrown}
      bottles.released=release
      return release(b,thrown)
    }
    left.gripSpace.speed={x:0,y:1,z:-3.5}
    left.gripSpace.spin={x:3,y:0,z:0}
  })
  await a.waitForFunction(()=>crypta.walker.xrGrip.velocity.length()>3)
  await a.evaluate(()=>{left.gamepad.buttons[1].pressed=false})
  await advance()
  assert(await a.evaluate(()=>!crypta.bottles.carrying&&jar.mode!=='held'))
  assert(await a.evaluate(()=>toss.thrown&&toss.speed>1&&toss.spin>1))
  console.log('Páginas del muro, agarre y lanzamiento con la izquierda OK')
  await a.evaluate(()=>{
    placeVR([1.5,2.52,1.56],[1.5,3.194,1.045])
    right.gamepad.buttons[1].pressed=true
  })
  await advance()
  const leaf=await a.evaluate(()=>crypta.doors.list.indexOf(crypta.doors.drag?.door))
  assert.equal(await a.evaluate(i=>crypta.doors.list[i]?.label,leaf),'portón')
  await a.evaluate(()=>{right.gripSpace=transform(.09,1.235,-.68)})
  await advance()
  const drag=await a.evaluate(()=>{
    const {door,pointer}=crypta.doors.drag
    return {at:pointer.position.toArray(),goal:door.stop,press:door.pressTarget,position:door.t,blocked:door.blocked}
  })
  await a.evaluate(()=>{right.gamepad.buttons[1].pressed=false})
  await advance()
  const stop=await a.evaluate(i=>crypta.doors.list[i].stop,leaf)
  assert(stop>.1&&stop<.85,JSON.stringify({leaf,stop,drag}))
  await a.waitForFunction(i=>crypta.doors.list[i].t===crypta.doors.list[i].stop,leaf)
  assert.equal(await a.evaluate(i=>crypta.doors.list[i].t,leaf),stop)
  console.log('Portón entreabierto con el mando derecho OK')
  await a.evaluate(()=>xr.end())
  await a.waitForFunction(()=>!crypta.state.active)
  await hideDOM.evaluate(node=>node.remove())
}

async function client(vr){
  const page=await browser.newPage({viewport:{width:960,height:480},isMobile:vr,hasTouch:vr})
  page.setDefaultTimeout(45000)
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('console',m=>{
    if(/Shader Error|GL_INVALID|WebGLProgram|^WebXR /.test(m.text())){
      errors.push(m.text())
      console.log(m.text())
    }
  })
  await page.addInitScript(()=>{
    for(const platform of ['desktop','mobile'])localStorage.setItem('crypta.graphics.'+platform,'performance')
    if('xr' in navigator)Object.defineProperty(navigator,'xr',{value:null,configurable:true})
  })
  await page.routeWebSocket('wss://**/*',()=>{})
  if(vr){
    await page.addInitScript(headset)
    const events=Array.from({length:slots.length+1},(_,i)=>finalizeEvent(template({
      name:'Ensayo',slot:i%slots.length,lines:[[1,2,10,10,300,290,590,10]]
    }),generateSecretKey()))
    await page.addInitScript(([topic,events])=>localStorage.setItem(topic+'-cache',JSON.stringify(events)),[topic,events])
  }
  await page.goto(lab.url+'?multijugador=visor')
  await page.waitForSelector('#join',{timeout:100000})
  if(vr)await immersiveVisit(page)
  else{
    await page.click('#join')
    await page.click('#simulate')
    await page.waitForFunction(()=>crypta.state.active&&crypta.multiplayer.loaded)
  }
  await page.evaluate(vr=>{
    window.world=crypta.multiplayer
    const x=vr?4.65:6.75
    crypta.walker.place(['Ensayo',0,[x,25.3,2.92],[vr?6.75:4.65,25.3,2.82]])
    world.flushPose()
    world.game.wake()
  },vr)
  return page
}
try{
  const a=await client(true)
  const b=await client(false)
  await b.waitForFunction(()=>[...world.mesh.peers.values()].some(p=>p.channel?.readyState==='open'))
  assert.equal(await b.locator('#enter-vr').count(),0)
  await b.waitForFunction(stop=>crypta.doors.list[1].stop===stop,await a.evaluate(()=>crypta.doors.list[1].stop))
  const id=await a.evaluate(()=>world.identity.session)
  await a.evaluate(()=>{window.deny=true})
  await a.click('#enter-vr')
  await a.waitForSelector('#enter-vr:enabled')
  assert.match(await a.textContent('#enter-vr'),/reintentar/)
  await a.evaluate(()=>{window.deny=false})
  await a.click('#enter-vr')
  await a.waitForFunction(()=>window.xr?.ticks>=4&&crypta.walker.xrPose?.right)
  assert(await a.evaluate(()=>xr.projection))
  assert(await a.evaluate(()=>['left','right'].every(side=>world.game.scene.getObjectByName('Dedos · '+side)?.visible)&&
    !world.game.scene.getObjectByName('Manos locales')))
  await b.waitForFunction(id=>world.avatars.get(id)?.root.gesture?.right,id)
  console.log('Dos ojos, mandos y visitante conectados')
  await a.addStyleTag({content:'body>:not(#world):not(#enter-vr){visibility:hidden}'})
  await a.screenshot({path:'work/vr-eyes.png'})
  const pixels=await a.evaluate(()=>{
    const gl=crypta.renderer.getContext()
    return new Promise(resolve=>requestAnimationFrame(()=>{
      const values=[0,1].map(i=>{
        const data=new Uint8Array(480*480*4)
        gl.readPixels(i*480,0,480,480,gl.RGBA,gl.UNSIGNED_BYTE,data)
        return data
      })
      resolve([values[0].some(v=>v>0&&v<255),values[1].some(v=>v>0&&v<255),values[0].some((v,i)=>v!==values[1][i])])
    }))
  })
  assert.deepEqual(pixels,[true,true,true])
  await a.evaluate(()=>{xr.pitch=18})
  await b.waitForFunction(id=>{
    const pose=world.avatars.get(id)?.root.gesture
    return pose?.pitch>.3&&Math.abs(pose.roll)<.001
  },id)
  const original=await a.evaluate(()=>{
    right.gripSpace=transform(.33,1.92,-.22)
    left.gripSpace=transform(-.3,1.87,-.31)
    xr.pitch=-25
    xr.x=.1
    return crypta.camera.position.y
  })
  await a.waitForFunction(y=>crypta.camera.position.y<y-.08,original)
  await b.waitForFunction(id=>{
    const pose=world.avatars.get(id)?.root.gesture
    return pose?.right?.[1]>1.86&&pose.left[1]>1.8&&pose.pitch<-.4
  },id)
  await b.screenshot({path:'work/vr-visitor.png'})
  await a.evaluate(()=>{xr.y=1.06;left.gamepad.axes[3]=-1})
  await a.waitForFunction(()=>crypta.walker.xrCrouch>.7&&crypta.camera.position.x>4.85)
  await a.evaluate(()=>{xr.y=1.56;left.gamepad.axes[3]=0;right.gamepad.axes[2]=1;left.gamepad.buttons[5].pressed=true})
  await a.waitForFunction(()=>world.voice.track?.enabled&&Math.abs(crypta.walker.yaw-Math.PI*2/3)<.001)
  await a.evaluate(()=>{right.gamepad.buttons[5].pressed=true})
  await a.waitForFunction(()=>{window.lastTick??=xr.ticks;return xr.ticks>lastTick+3})
  await a.screenshot({path:'work/vr-menu.png'})
  assert(await a.evaluate(()=>Math.abs(crypta.walker.yaw-Math.PI*2/3)<.001))
  // Aim the controller at Lugares, then select the first stop (pool).
  const choose=optionsFor(a)
  await choose(827,401)
  await a.screenshot({path:'work/vr-places.png'})
  await choose(195,215)
  assert(await a.evaluate(()=>{
    const eye=crypta.camera.position.clone().applyMatrix4(crypta.table.inverse)
    return document.getElementById('name').textContent==='Mesa de billar'&&
      eye.distanceTo({x:1.32,y:5.638,z:4.6725})<.5
  }))
  const paused=await a.evaluate(()=>{
    xr.visibilityState='visible-blurred'
    xr.dispatchEvent(new Event('visibilitychange'))
    left.gamepad.axes[3]=-1
    return {ticks:xr.ticks,frames:crypta.frames,gl:crypta.renderer.info.render.frame}
  })
  await a.waitForTimeout(350)
  assert.deepEqual(await a.evaluate(()=>({ticks:xr.ticks,frames:crypta.frames,gl:crypta.renderer.info.render.frame})),paused)
  assert(await a.evaluate(()=>!crypta.walker.walking&&!crypta.walker.xrPose))
  await a.evaluate(()=>{
    xr.visibilityState='visible'
    left.gamepad.axes[3]=0
    xr.dispatchEvent(new Event('visibilitychange'))
  })
  await a.waitForFunction(()=>crypta.walker.xrPose?.right)
  await a.evaluate(()=>xr.end())
  await a.waitForFunction(()=>!crypta.state.active&&!crypta.walker.xrPose)
  await b.waitForFunction(id=>!world.avatars.get(id).root.gesture,id)
  console.log('Movimiento, brazos remotos, giro, micrófono y salida OK')
  await a.evaluate(()=>{window.XRWebGLBinding=undefined})
  await a.click('#enter-vr')
  await a.waitForFunction(()=>xr.ticks>2)
  assert.equal(await a.evaluate(()=>xr.projection),false)
  await a.evaluate(()=>{
    right.hand=new Map([['wrist',transform(.26,1.45,-.25)]])
    right.targetRaySpace=transform(0,1.35,-.2,-24)
    xr.pitch=-23
  })
  await a.waitForFunction(()=>crypta.table.aim.shot)
  await b.waitForFunction(()=>crypta.table.match.preview)
  await a.evaluate(()=>{right.gamepad.axes[3]=-1})
  await b.waitForFunction(()=>crypta.table.match.preview?.power===7)
  await a.screenshot({path:'work/vr-pool.png'})
  await a.evaluate(()=>xr.select(right))
  await b.waitForFunction(()=>crypta.table.moving||[...world.actions.values()].some(action=>action.object==='pool'))
  const before=await a.evaluate(()=>{
    xr.visibilityState='hidden'
    xr.dispatchEvent(new Event('visibilitychange'))
    return {frames:crypta.frames,x:crypta.table.balls[0].x}
  })
  await a.waitForFunction(({frames,x})=>crypta.frames===frames&&crypta.table.balls[0].x!==x,before,{timeout:4000})
  await a.evaluate(()=>xr.end())
  assert.equal(await a.evaluate(()=>world.identity.session),id)
  assert.deepEqual(errors,[])
  console.log('Reingreso, pinza, guía y tiro compartido OK')
}finally{
  await browser.close()
  await lab.close()
}
