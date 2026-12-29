import assert from 'node:assert/strict'

// Keep a second real world online. Every new profile must recover its signed light change.
export async function stress({browser,page,server,errors,sample,cycles=50}) {
  const other=await browser.newPage({viewport:{width:680,height:400}})
  other.on('pageerror',e=>errors.push(e.message))
  await other.goto(server.url+'?multijugador=lifecycle')
  await other.waitForSelector('#join',{timeout:100000})
  await other.evaluate(async()=>{
    window.lab=crypta.multiplayer
    document.querySelector('#join').click()
    await document.querySelector('#simulate').onclick()
  })
  await other.waitForFunction(()=>lab.loaded)
  const head=await other.evaluate(()=>{
    lab.game.home.neon.value=1-lab.game.home.neon.value
    crypta.play.onLight()
    return lab.shared.log.head('garden/neon')
  })
  assert.ok(head)
  await other.waitForFunction(()=>!lab.pending)
  await page.bringToFront()
  await page.evaluate(()=>{window.released=[];window.releasedHandlers=[]})
  let warm
  for(let cycle=1;cycle<=cycles;cycle++){
    await page.evaluate(async()=>{
      // Cancel an extension prompt, then finish it in the next visit.
      if (!lab.dialog.open) document.querySelector('#join').click()
      let reject
      window.nostr={signEvent:()=>new Promise((_,fail)=>reject=fail)}
      const previous=document.querySelector('#extension').onclick()
      await Promise.resolve()
      if (!reject) throw Error('firma no iniciada')
      lab.logout()
      await enterLab()
      const current=lab.identity,notice=lab.dialog.querySelector('p')
      const text=notice.textContent
      await crypta.state.microphone.setMode('off')
      reject(Error('firma obsoleta'))
      await previous
      await window.finishOld?.()
      delete window.finishOld
      if (!current || current!==lab.identity || notice.textContent!==text || lab.voice.track) throw Error('resultado obsoleto')
    })
    await page.waitForFunction(id=>lab.loaded && lab.shared.log.head('garden/neon')===id &&
      [...lab.mesh.peers.values()].some(p=>p.pose && p.channel?.readyState==='open'),head)
    await page.evaluate(async()=>{
      document.querySelector('#open-appearance').click()
      document.querySelector('#appearance-cloth button[value="#b28ad4"]').click()
      document.querySelector('#appearance [type=submit]').click()
      document.querySelector('#appearance-back').click()
      const mode=document.querySelector('#voice')
      mode.value='open'
      await mode.onchange()
      if (!lab.voice.track) throw Error('sin audio')
    })
    await page.waitForFunction(()=>[...lab.mesh.peers.values()].some(p=>p.sender?.track?.enabled))
    await other.waitForFunction(()=>[...lab.avatars.values()].some(a=>a.colors?.cloth==='#b28ad4') && lab.voice.sources.size===1)
    await page.evaluate(async cycle=>{
      const {mesh,voice,lifecycle,avatars}=lab
      const [{pc,channel,motion}]=mesh.peers.values()
      // Detached buttons may lose their JS wrapper while a callback
      // remains reachable. Watch the actual session functions as well.
      const handlers=[lab.interact,...Array.from(document.querySelectorAll('#talk button'),b=>b.onclick).filter(Boolean)]
      for(const handler of handlers)releasedHandlers.push(new WeakRef(handler))
      const track=voice.track
      const chair=crypta.bottles.chairs[0]
      crypta.bottles.take(chair)
      if (crypta.bottles.held!==chair) throw Error('silla sin reservar')
      // Alternate closing during actual transmission and during a new request.
      if (cycle%3) {
        const media=navigator.mediaDevices,original=media.getUserMedia
        const copy=track.clone()
        let finish
        media.getUserMedia=()=>new Promise((resolve,reject)=>{
          finish=()=>cycle%3===1?resolve(new MediaStream([copy])):reject(Error('permiso tardío'))
        })
        const pending=document.querySelector('#voice').onchange()
        media.getUserMedia=original
        window.finishOld=async()=>{
          finish()
          await pending
          if (cycle%3===1 && copy.readyState!=='ended') throw Error('permiso tardío')
          copy.stop()
        }
      } else if (!track.enabled) throw Error('voz inactiva')
      await lab.logout()
      await lifecycle.dispose()
      if(lifecycle.errors.length || mesh.peers.size || mesh.sockets.size || avatars.size || voice.sources.size ||
        pc.connectionState!=='closed' || [channel,motion].some(c=>c.readyState==='open') ||
        track.readyState!=='ended' || crypta.bottles.held || lab.frame) throw Error('recursos vivos')
      released.push(new WeakRef(mesh))
    },cycle)
    await other.waitForFunction(()=>!lab.mesh.peers.size && !lab.voice.sources.size && !lab.avatars.size)
    if([1,5,10,25,50,cycles].includes(cycle)){
      // Sample quiescent visits. Between samples, resolve the old request
      // only after the next login, exercising both success and rejection.
      await page.evaluate(async()=>{await window.finishOld?.();delete window.finishOld})
      await page.waitForTimeout(1000)
      // World audio keeps playing in solo mode. A car lasts 16 s and
      // birds use short oscillator bursts. Require their handlers to drain.
      let m=await sample()
      const deadline=Date.now()+22000
      // A source may start between queryObjects and getDOMCounters, or
      // keep an ended handler in Blink after its JS wrapper disappears.
      // Never use an incomplete listener census as the warm reference.
      for(;;){
        const counted=Object.values(m.byTarget).reduce((sum,n)=>sum+n,0)
        const audio=(m.byTarget['OscillatorNode.ended']||0)+(m.byTarget['AudioBufferSourceNode.ended']||0)
        if(!audio && counted===m.jsEventListeners) break
        assert.ok(Date.now()<deadline,
          `cycle ${cycle}: listeners did not settle (audio ${audio}, counted ${counted}, CDP ${m.jsEventListeners})`)
        await page.waitForTimeout(500)
        m=await sample()
      }
      const [retained,retainedHandlers]=await page.evaluate(()=>[released,releasedHandlers].map(
        refs=>refs.filter(ref=>ref.deref()).length))
      const {byTarget,...summary}=m
      console.log(JSON.stringify({cycle,...summary,retained,retainedHandlers}))
      assert.deepEqual(errors,[])
      assert.equal(m.sockets,2)
      assert.equal(m.nodes,0)
      assert.deepEqual(m.refs,[])
      assert.equal(m.hooks,false)
      assert.equal(retained,0,'old meshes retained')
      assert.equal(retainedHandlers,0,'old session handlers retained')
      if(cycle===5) warm=m
      if(warm){
        assert.deepEqual(m.intervals,warm.intervals)
        assert.deepEqual(m.listeners,warm.listeners)
        assert.deepEqual(byTarget,warm.byTarget)
        assert.equal(m.dom,warm.dom)
        assert.deepEqual(m.gpu,warm.gpu)
        assert.ok(m.jsEventListeners<=warm.jsEventListeners)
        assert.ok(m.allNodes<=warm.allNodes)
      }
    }
  }
  await other.evaluate(()=>lab.logout())
  await other.close()
}
