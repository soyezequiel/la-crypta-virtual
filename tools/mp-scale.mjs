import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {startLab,loopback} from './mp-lab.mjs'

const server = await startLab()
const browser = await chromium.launch({channel:'chrome',args:[...loopback,'--autoplay-policy=no-user-gesture-required']})
const p = await browser.newPage()
const errors = []
p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
try {
  await p.goto(server.url+'tools/mp-drill.html')
  await p.waitForFunction(()=>window.drill)
  const continuity=process.argv.includes('--continuity')
  if (!continuity) await p.evaluate(()=>{
    const real=Date.now
    window.skew=0
    Date.now=()=>real()+window.skew
  })
  const sizes=process.argv.includes('--switch')?[2,4]:process.argv.includes('--margin')?[16]:[2,4,8,15]
  for (const size of sizes) {
    const start = Date.now()
    await p.evaluate(async size=>{
      while(drill.clients.length<size) {
        await drill.join()
        await new Promise(resolve=>setTimeout(resolve,350))
      }
    },size)
    try {
      await p.waitForFunction(n=>drill.count().every(v=>v===n-1),size,{timeout:60000})
    } catch(e) {
      console.error(await p.evaluate(()=>drill.count()))
      console.error(await Promise.race([p.evaluate(()=>{
        const c=drill.clients.at(-1)
        return [c.loaded,c.lastDisconnect,[...c.mesh.sockets.values()].map(s=>s.readyState),
          [...c.mesh.peers.values()].map(p=>[p.pc?.connectionState,p.pc?.signalingState])]
      }),new Promise(resolve=>setTimeout(()=>resolve('Sin respuesta del navegador'),3000))]))
      throw e
    }
    await p.evaluate(()=>drill.clients.forEach(c=>{
      c.received=0
      c.mesh.broadcast({type:'pose',seq:1})
    }))
    await p.waitForFunction(n=>drill.clients.every(c=>c.received>=n-1),size)
    console.log(size,'sesiones',size*(size-1)/2,'enlaces',Date.now()-start,'ms')
    if (!continuity && size===4) {
      server.relays.get('second').reject=8744
      await p.evaluate(()=>{
        const c=drill.clients[0]
        c.chair.mode='rest'
        c.chair.group.position.x=5
        c.shared.begin('chair')
      })
      await p.waitForFunction(()=>drill.clients.every(c=>c.shared.log.head('chair')))
      await p.waitForTimeout(1800)
      assert(await p.evaluate(()=>drill.clients[0].pending))
      server.relays.get('second').reject=null
      await p.waitForFunction(()=>!drill.clients[0].pending)
      console.log('Rechazo temporal en segundo relé, pendiente y reintento OK')
    }
    if (!continuity && (size===8 || size===15)) {
      // Simulate 30 minutes of signed changes. Timers and RTP keep real time.
      await p.evaluate(async()=>{
        for (let step=0;step<60;step++) {
          window.skew+=30000
          const clients=drill.clients
          for (const [i,c] of clients.entries()) c.mesh.broadcast({
            type:'pose',x:3+i*.2,y:step<30?25:7,z:step<30?2.9:1.56+(i%3)*3.4,seq:step+3
          },true)
          const player=clients[step%clients.length]
          if(step%4===0){
            player.chair.group.position.y=step/3
            player.chair.mode='rest'
            player.shared.begin('chair')
          }
          await new Promise(resolve=>setTimeout(resolve,400))
        }
      })
      await p.waitForFunction(()=>drill.clients.every(c=>!c.pending && c.shared.log.head('chair')===drill.clients[0].shared.log.head('chair')))
      console.log(size,'sesiones, 30 minutos con reloj emulado OK')
      if (size===15) {
        const late=await browser.newPage()
        try {
          await late.goto(server.url+'tools/mp-drill.html')
          await late.evaluate(skew=>{
            const real=Date.now
            Date.now=()=>real()+skew
            return drill.join()
          },await p.evaluate(()=>window.skew))
          await late.waitForFunction(()=>drill.count()[0]===15,null,{timeout:45000})
          await p.waitForFunction(()=>drill.count().every(n=>n===15))
          const head=await p.evaluate(()=>drill.clients[0].shared.log.head('chair'))
          assert.equal(await late.evaluate(()=>drill.clients[0].shared.log.head('chair')),head)
          console.log('16 sesiones, 120 enlaces y recuperación tardía en perfil aislado OK')
          await late.evaluate(()=>drill.stop())
        } finally {await late.close()}
        await p.waitForFunction(()=>drill.count().every(n=>n===14))
      }
    }
    if (size===15 && continuity) {
      const cutoff=Date.now()
      server.online(false)
      await p.waitForFunction(()=>drill.clients.every(c=>!c.mesh.sockets.size))
      await p.evaluate(()=>{
        const [shooter,mover]=drill.clients
        drill.clients.forEach((c,i)=>c.hz=[5,12,24,30,60,90][i%6])
        mover.throwChair()
        mover.paused=true
        if (!shooter.game.table.shoot({x:2.77,y:5.76})) throw Error('Mesa ocupada')
      })
      await p.waitForFunction(()=>drill.clients.every(c=>c.flights.has('chair') &&
        c.shared.log.head('pool') && c.game.table.moving))
      await p.evaluate(()=>{
        drill.clients.shift().disconnect()
      })
      await p.waitForFunction(()=>drill.clients.every(c=>!c.flights.has('chair') &&
        c.chair.mode==='rest' && c.chair.group.position.x>1))
      await p.evaluate(()=>{drill.clients[0].paused=false})
      await p.waitForFunction(()=>drill.clients.every(c=>!c.game.table.moving && c.shared.log.head('chair')))
      assert.equal(await p.evaluate(()=>new Set(drill.clients.map(c=>c.shared.log.head('chair'))).size),1)
      const sample=()=>drill.clients.map(c=>JSON.stringify([c.chair.group.position.toArray(),c.game.table.balls]))
      const results=await p.evaluate(sample)
      assert.equal(new Set(results).size,1)
      console.log('Tacada sin tirador, silla con autor pausado y 14 mesas y sillas idénticas sin relés')
      await p.waitForTimeout(Math.max(0,120000-(Date.now()-cutoff)))
      server.online(true)
      const resume=Date.now()
      await p.waitForFunction(()=>drill.clients.every(c=>!c.pending),null,{timeout:55000})
      console.log('Recuperación después de dos minutos',Date.now()-resume,'ms')
      await p.evaluate(()=>drill.stop())
      const clean=await browser.newPage()
      await clean.goto(server.url+'tools/mp-drill.html')
      await clean.evaluate(()=>drill.join())
      await clean.waitForFunction(()=>drill.clients[0].shared.log.head('pool') && drill.clients[0].shared.log.head('chair'))
      assert.equal((await clean.evaluate(sample))[0],results[0])
      console.log('Perfil limpio, silla y siete bolas idénticas OK')
      await clean.close()
      assert.deepEqual(errors,[])
      break
    }
    if (size === 4) {
      await p.evaluate(()=>{
        const c = drill.clients[0]
        const peer = [...c.mesh.peers.values()][0]
        peer.pc.close()
      })
      await p.waitForFunction(()=>drill.count().some(v=>v<3))
      await p.waitForFunction(()=>drill.clients.some(c=>[...c.mesh.peers.values()].some(p=>p.limited)))
      await p.evaluate(()=>{
        for (const c of drill.clients) {
          c.received = 0
          for (const peer of c.mesh.peers.values()) {
            if (peer.limited) c.mesh.transmit(peer,{type:'pose',seq:2})
          }
        }
      })
      await p.waitForFunction(()=>drill.clients.some(c=>c.received>0))
      await p.waitForFunction(()=>drill.count().every(v=>v===3),null,{timeout:40000})
      console.log('Enlace perdido y renegociado')
    }
  }
  if (!continuity) {
  const count = await p.evaluate(()=>drill.clients.length)
  server.online(false)
  await p.waitForFunction(()=>drill.clients.every(c=>!c.mesh.sockets.size))
  await p.evaluate(()=>drill.clients.forEach(c=>c.mesh.broadcast({type:'pose',seq:3})))
  server.online(true)
  await p.waitForFunction(()=>drill.clients.every(c=>[...c.mesh.sockets.values()].filter(s=>s.readyState===1).length===2))
  await p.waitForFunction(()=>drill.clients.every(c=>[...c.mesh.peers.values()].every(p=>p.sender.track?.kind==='audio' && p.stream)))
  await p.evaluate(()=>drill.clients.shift().disconnect())
  await p.waitForFunction(n=>drill.clients.every(c=>c.mesh.peers.size===n-2 && c.received>=n-1),count)
  const stats = await p.evaluate(async()=>{
    const pc = [...drill.clients[0].mesh.peers.values()][0].pc
    const report = await pc.getStats()
    return [...report.values()].filter(r=>r.type==='outbound-rtp').map(r=>r.bytesSent)
  })
  console.log('Audio enviado',stats)
  assert(stats.some(n=>n>0))
  await p.evaluate(()=>drill.stop())
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
  await server.close()
}
