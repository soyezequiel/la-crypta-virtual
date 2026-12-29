import assert from 'node:assert/strict'
import {launchTestBrowser} from './test-browser.mjs'
import {startLab} from './mp-lab.mjs'

const server=await startLab(0,process.env.LIFECYCLE_SITE)
const browser=await launchTestBrowser([
  '--allow-loopback-in-peer-connection','--disable-features=WebRtcHideLocalIpsWithMdns',
  '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader',
  '--disable-background-timer-throttling','--disable-renderer-backgrounding','--autoplay-policy=no-user-gesture-required'
])
const errors=[]
const page=await browser.newPage({viewport:{width:680,height:400}})
const cdp=await page.context().newCDPSession(page)
page.on('pageerror',e=>errors.push(e.message))
await page.addInitScript(()=>{
  localStorage.setItem('crypta.graphics.desktop','performance')
  const timers=new Map(),interval=window.setInterval,clear=window.clearInterval
  window.setInterval=(fn,ms,...args)=>{
    const id=interval(fn,ms,...args)
    timers.set(id,ms)
    return id
  }
  window.clearInterval=id=>{timers.delete(id);clear(id)}
  window.intervals=()=>[...timers.values()].sort((a,b)=>a-b)
})
async function ready(){
  await page.waitForFunction(()=>window.crypta?.multiplayer?.logout,null,{timeout:100000})
  await page.evaluate(()=>{
    window.lab=crypta.multiplayer
    window.enterLab=async()=>{
      if(!lab.dialog.open) document.querySelector('#join').click()
      await document.querySelector('#simulate').onclick()
    }
  })
}
async function login(){
  await page.evaluate(()=>enterLab())
  await page.waitForFunction(()=>lab.loaded && lab.mesh.sockets.size===2 && !lab.dialog.open)
}
async function sample(){
  await cdp.send('HeapProfiler.collectGarbage')
  let byTarget
  if (process.argv.includes('--stress')) {
    const objectGroup='listener-audit'
    const {result:proto}=await cdp.send('Runtime.evaluate',{expression:'EventTarget.prototype',objectGroup})
    const {objects}=await cdp.send('Runtime.queryObjects',{prototypeObjectId:proto.objectId,objectGroup})
    const {result:counter}=await cdp.send('Runtime.evaluate',{expression:'getEventListeners',includeCommandLineAPI:true,objectGroup})
    const {result}=await cdp.send('Runtime.callFunctionOn',{objectId:objects.objectId,arguments:[{objectId:counter.objectId}],functionDeclaration:`function(getEventListeners){
      const counts={}
      // queryObjects sees live JS wrappers. Blink can keep a connected
      // element and its listeners after the wrapper has been collected.
      // Include the DOM as well as detached and non-DOM targets, once each.
      const targets=new Set(this)
      for (const element of document.querySelectorAll('*')) targets.add(element)
      for (const item of targets) {
        for (const [type,list] of Object.entries(getEventListeners(item))) {
          // Ambient loops survive logout. Keep them in the listener census
          // and its stability checks, separate from sounds expected to end.
          const loop=item instanceof AudioBufferSourceNode && item.loop
          const key=item.constructor.name+(loop?'.loop':'')+'.'+type
          counts[key]=(counts[key]||0)+list.length
        }
      }
      return counts
    }`,returnByValue:true})
    await cdp.send('Runtime.releaseObjectGroup',{objectGroup})
    assert.ok(result.value,result.description)
    byTarget=result.value
    if (process.env.LIFECYCLE_LISTENERS) console.log('types',JSON.stringify(byTarget))
  }
  const {usedSize}=await cdp.send('Runtime.getHeapUsage')
  const {nodes,jsEventListeners}=await cdp.send('Memory.getDOMCounters')
  const {result}=await cdp.send('Runtime.evaluate',{expression:
    '[window,document,lab.dialog].map(x=>Object.values(getEventListeners(x)).flat().length)',
    includeCommandLineAPI:true,returnByValue:true})
  const metrics=await page.evaluate(()=>({
    intervals:intervals(),nodes:document.querySelectorAll('#talk,#presence,.visitor,#appearance,#open-appearance,#members>*').length,
    refs:['mesh','avatars','status','message','ready','left','resync','reconcile','event','ack','synced','frame','shared','voice','admin','environment'].filter(k=>lab[k]!=null),
    gpu:{...crypta.renderer.info.memory},dom:document.querySelectorAll('*').length,
    hooks:!!(crypta.bottles.reserve || crypta.play.sky || crypta.table.onShot || crypta.cafe.body.receipt)
  }))
  return {...metrics,byTarget,listeners:result.value,allNodes:nodes,jsEventListeners,
    sockets:server.sockets.clients.size,heapMB:+(usedSize/1e6).toFixed(2)}
}
async function solo(){
  await page.waitForFunction(()=>!lab.identity && !lab.frame)
  await page.evaluate(()=>crypta.go(8))
  const m=await sample()
  console.log(JSON.stringify(m))
  assert.deepEqual(m.refs,[])
  assert.equal(m.nodes,0)
  assert.equal(m.hooks,false)
  assert.equal(m.sockets,0)
  return m
}
try {
  await page.goto(server.url+'?multijugador=lifecycle')
  await ready()
  const initial=await sample()
  console.log('solo',{...initial,byTarget:undefined})
  if(process.argv.includes('--faults')){
    await login()
    const reports=await page.evaluate(async()=>{
      const {lifecycle,identity,shared}=lab
      const sign=identity.sign
      identity.sign=(kind,data)=>{
        if(data.leave) throw Error('leave')
        return sign(kind,data)
      }
      shared.adapters.get('pool').write=()=>{throw Error('restore')}
      lifecycle.add(()=>{lifecycle.dispose();throw Error('release')})
      lifecycle.add(async()=>{throw Error('async')})
      await lab.logout()
      await lifecycle.dispose()
      if(lab.disconnecting || document.querySelector('#night').disabled || lab.game.sound.score?.request)
        throw Error('restauración interrumpida')
      return lifecycle.errors.map(e=>e.message)
    })
    assert.deepEqual(reports,['release','leave','restore','async'])
    await solo()
    await page.evaluate(async()=>{
      const native=window.setInterval
      window.setInterval=(fn,ms,...args)=>{
        if(ms===8000) throw Error('fallo de reloj')
        return native(fn,ms,...args)
      }
      try {await enterLab()} finally {window.setInterval=native}
      if(!lab.dialog.textContent.includes('fallo de reloj') || lab.lifecycle.errors.length) throw Error('reloj')
    })
    await solo()
    await login()
    const session=await page.evaluate(()=>{
      const id=lab.identity.session
      window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
      if(lab.identity || lab.frame || !localStorage.getItem(lab.topic+':visit')) throw Error('pagehide')
      window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
      return id
    })
    await page.waitForFunction(id=>lab.loaded && lab.identity.session===id,session)
    const asset=Promise.withResolvers()
    await page.route(/basic-.*\.glb/,route=>asset.resolve(route),{times:1})
    await page.evaluate(()=>document.querySelector('#open-appearance').click())
    const route=await Promise.race([asset.promise,page.waitForTimeout(10000)])
    assert.ok(route,'preview request missing')
    await page.evaluate(()=>lab.logout())
    await login()
    const response=page.waitForResponse(route.request().url())
    await route.continue()
    await (await response).finished()
    await page.waitForTimeout(300)
    assert.equal(await page.locator('#appearance-preview canvas').count(),0)
    assert.ok(await page.evaluate(()=>lab.loaded && !lab.lifecycle.errors.length))
    await page.evaluate(()=>lab.logout())
    await solo()
  } else if(process.argv.includes('--stress')){
    const {stress}=await import('./mp-lifecycle-stress.mjs')
    await stress({browser,page,server,errors,sample,cycles:Number(process.env.CYCLES||50)})
  } else if(process.argv.includes('--quick')){
    const original=await page.evaluateHandle(()=>[crypta.walker.tick,crypta.monument.toggle,lab.game.sound.toggleStage])
    for(let i=0;i<2;i++){
      await login()
      const order=await page.evaluate(async original=>{
        const {table,walker,monument}=crypta,{sound,home}=lab.game
        const steps=[]
        const life=lab.lifecycle,network=lab.mesh
        await window.oldDisconnect?.()
        lab.connect()
        if (lab.lifecycle!==life || life.closed || lab.mesh!==network) throw Error('sesión reemplazada')
        window.oldDisconnect=lab.disconnect
        if(!table.onShot || !lab.shared || !lab.environment || !lab.frame) throw Error('inicio incompleto')
        const close=lab.mesh.close,restore=table.restore
        lab.mesh.close=()=>{
          if(table.onShot || lab.voice || lab.admin || lab.appearance || lab.environment || !lab.disconnecting)
            throw Error('orden de cierre')
          steps.push('red')
          return close()
        }
        table.restore=(...args)=>{steps.push('mundo');return restore(...args)}
        await lab.logout()
        table.restore=restore
        await window.oldDisconnect()
        if(life.errors.length) throw life.errors[0]
        if(walker.tick!==original[0] || monument.toggle!==original[1] || sound.toggleStage!==original[2] ||
           sound.score?.request || document.querySelector('#night').disabled ||
           home.night.value!==Number(document.querySelector('#night').checked)) throw Error('restauración')
        return steps
      },original)
      assert.deepEqual(order,['red','mundo'])
      await solo()
    }
  } else if(process.argv.includes('--partial')){
    await page.evaluate(async()=>{
      const native=window.WebSocket
      let count=0
      window.WebSocket=class extends native {
        constructor(...args){
          if(++count===2) throw Error('fallo de prueba en segundo relay')
          super(...args)
        }
      }
      try {await enterLab()} finally {window.WebSocket=native}
      if(count!==2 || !lab.dialog.textContent.includes('fallo de prueba')) throw Error('inyección no ejercida')
    })
    await solo()
    await login()
    await page.evaluate(()=>lab.logout())
    await solo()
  } else {
    await login()
    const session=await page.evaluate(()=>lab.identity.session)
    console.log('conectado',await sample())
    await page.reload({waitUntil:'domcontentloaded'})
    await ready()
    await page.waitForFunction(()=>lab.loaded)
    assert.equal(await page.evaluate(()=>lab.identity.session),session)
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,value:true})
      document.dispatchEvent(new Event('visibilitychange'))
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    server.online(false)
    await page.waitForFunction(()=>!lab.mesh.sockets.size)
    server.online(true)
    await page.waitForFunction(()=>[...lab.mesh.sockets.values()].filter(s=>s.caughtUp).length===2)
    await page.evaluate(async()=>{
      const mode=document.querySelector('#voice')
      mode.value='open'
      await mode.onchange()
      const track=lab.voice.track
      const chair=crypta.bottles.chairs[0]
      crypta.bottles.take(chair)
      if(crypta.bottles.held!==chair || track?.readyState!=='live') throw Error('silla / voz')
      await lab.logout()
      if(track.readyState!=='ended' || crypta.bottles.held || localStorage.getItem(lab.topic+':visit')) throw Error('logout')
    })
    await solo()
    await login()
    assert.notEqual(await page.evaluate(()=>lab.identity.session),session)
    await page.evaluate(async()=>{
      const media=navigator.mediaDevices,native=media.getUserMedia
      const stream=await media.getUserMedia({audio:true})
      let finish
      media.getUserMedia=()=>new Promise(resolve=>finish=resolve)
      const mode=document.querySelector('#voice')
      mode.value='open'
      const pending=mode.onchange()
      media.getUserMedia=native
      await lab.logout()
      await enterLab()
      await crypta.state.microphone.setMode('open')
      const fresh=lab.voice.track
      finish(stream)
      await pending
      if(stream.getAudioTracks()[0].readyState!=='ended' || !fresh || lab.voice.track!==fresh) throw Error('micrófono obsoleto')
    })
    await page.evaluate(()=>lab.logout())
    await solo()
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
  await server.close()
}
