import assert from 'node:assert/strict'
import {generateSecretKey,finalizeEvent} from 'nostr-tools/pure'
import {authorize,kinds} from '../src/multiplayer/identity.js'
import {startLab} from './mp-lab.mjs'
import {launchTestBrowser} from './test-browser.mjs'

// A relay sends snapshots first, then the same changes individually.
const topic='drill',key=generateSecretKey()
const actor=await authorize(topic,{signEvent:e=>finalizeEvent(e,key)})
const changes=[],snapshots=[]
for (let i=0;i<480;i++) {
  changes.push(actor.sign(kinds.change,{
    grant:actor.grant,generation:'initial',object:'chair',previous:changes.at(-1)?.id??null,
    value:{mode:'rest',p:[i/100,0,0],q:[0,0,0,1]}
  }))
  if (changes.length%24===0)
    snapshots.push(actor.sign(kinds.snapshot,{grant:actor.grant,changes:changes.slice(-24)}))
}
const next=JSON.parse(changes.at(-1).content)
next.previous=changes.at(-1).id
const extra=actor.sign(kinds.change,next)
const invalidGrant=actor.sign(kinds.change,{...next,grant:{...actor.grant,sig:'0'.repeat(128)}})
const invalidSnapshot={...actor.sign(kinds.snapshot,{grant:actor.grant,changes:[extra]}),sig:'0'.repeat(128)}
const mixed=actor.sign(kinds.snapshot,{grant:actor.grant,changes:[
  {...extra,sig:'0'.repeat(128)},invalidGrant,changes.at(-1)
]})
actor.close()
const server=await startLab(0,process.env.BURST_SITE)
const browser=await launchTestBrowser()
try {
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const fallback=process.argv.includes('--fallback')
  if (fallback) await page.addInitScript(()=>{window.Worker=undefined})
  await page.goto(server.url+'tools/mp-drill.html')
  await page.evaluate(()=>drill.join())
  await page.waitForFunction(()=>drill.clients[0].loaded && [...drill.clients[0].mesh.sockets.values()].every(ws=>ws.caughtUp))
  await page.evaluate(()=>{
    const lab=drill.clients[0]
    window.metrics={gaps:[],start:performance.now(),counts:[],longest:0}
    for (const ws of lab.mesh.sockets.values()) {
      const receive=ws.onmessage
      ws.onmessage=message=>{
        const start=performance.now()
        receive(message)
        metrics.longest=Math.max(metrics.longest,performance.now()-start)
      }
    }
    let last=metrics.start
    function sample(){
      const now=performance.now()
      metrics.gaps.push(now-last)
      last=now
      if(metrics.counts.length<2) requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
    // The two EOSE markers must be applied after all preceding changes.
    let loaded=lab.loaded
    Object.defineProperty(lab,'loaded',{
      get:()=>loaded,
      set(value){
        loaded=value
        if(value) metrics.counts.push(lab.shared.log.events.size)
      }
    })
  })
  for (const ws of server.sockets.clients) {
    for (const event of [...snapshots,invalidSnapshot,mixed,...changes]) ws.sendJSON('EVENT','house',event)
    ws.sendJSON('EOSE','house')
  }
  await page.waitForFunction(()=>metrics.counts.length>=2)
  const result=await page.evaluate(()=>{
    const lab=drill.clients[0]
    const {gaps,start,longest}=metrics
    return {head:lab.shared.log.head('chair'),counts:metrics.counts,incomplete:lab.incomplete,
      elapsed:Math.round(performance.now()-start),maxGap:Math.round(Math.max(...gaps)),
      maxMessageMs:+longest.toFixed(2),frames:gaps.length}
  })
  console.log(result)
  assert.equal(result.head,changes.at(-1).id)
  assert.deepEqual(result.counts,[changes.length,changes.length])
  assert.ok(!result.incomplete)
  assert.equal(page.workers().length,fallback ? 0 : 1)
  assert.deepEqual(errors,[])
  const stopped=page.workers()[0]?.waitForEvent('close')
  await page.evaluate(()=>drill.stop())
  await stopped
} finally {await browser.close();await server.close()}
