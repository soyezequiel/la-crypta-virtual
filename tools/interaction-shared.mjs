import assert from 'node:assert/strict'
import {scene} from './interaction-scene.mjs'

await scene({dir:process.argv[2]||'work/multiplayer/site',shared:true,mobile:true},async page=>{
 await page.waitForFunction(()=>crypta.state.active)
 // A tap from across the room reveals the board without joining a team.
 const across=()=>page.evaluate(()=>crypta.walker.place(['pool',null,[3.3,9.1,4.96],[6.16,10.71,4.93]]))
 await across()
 await page.waitForFunction(()=>crypta.table.board.target()?.op==='show')
 await page.touchscreen.tap(400,225)
 await page.waitForFunction(()=>crypta.table.board.target()?.op==='join')
 assert.equal(await page.evaluate(()=>crypta.table.match.game.phase),'open')
 assert(await page.isHidden('#use'))
 const frame=await page.evaluate(()=>{crypta.go(49);return crypta.frames})
 await page.waitForFunction(f=>crypta.frames>f&&!crypta.table.board.target(),frame)
 await across()
 assert.equal(await page.evaluate(()=>crypta.table.board.target()?.op),'show')
 await page.evaluate(()=>crypta.walker.place(['pool',null,[5.18,10.43,4.96],[6.16,10.15,4.93]]))
 await page.waitForFunction(()=>crypta.table.board.target()?.side===1)
 assert(await page.isHidden('#use'))
 console.log('Pool sign, first tap, automatic close and close-up aim OK')
 const result=await page.evaluate(async()=>{
  const {multiplayer:lab,bottles,walker,state,doors}=crypta
  const {adapters,leases,log}=lab.shared
  const jar=bottles.items.find(b=>b.name==='Frasco')
  const id=lab.ids.get(jar),adapter=adapters.get(id)
  const key=(code='KeyE',event='keydown')=>window.dispatchEvent(new KeyboardEvent(event,{code}))
  const aim=()=>{
   walker.place(['test',null,[7.814,15.59,4.96],jar.home.toArray()])
   bottles.update(0,true,false)
   state.prompt()
  }
  aim()
  const pure=bottles.focused&&!leases.has(id)
  // Simulate delivery to the real adapter and lease receiver, without a public peer.
  const peer={id:'0'.repeat(64),account:'1'.repeat(64),channel:{readyState:'open'},
   pose:walker.camera.position.clone(),name:'Test'}
  const packets=[]
  const transmit=lab.mesh.transmit
  lab.mesh.transmit=(p,m)=>{if(p===peer)packets.push(m);else transmit(p,m)}
  const move={type:'move',generation:lab.generation,id,previous:log.head(id),sequence:1,stamp:10,
    value:{...adapter.read(),mode:'held'}}
  lab.message(peer,move)
  key()
  const refused=!bottles.held&&leases.get(id)?.owner===peer.id
  const offer={type:'offer',id,nonce:'test'}
  lab.interact(peer,offer)
  key('KeyJ')
  key('KeyJ')
  lab.interact(peer,{...offer,nonce:'next'})
  key('KeyH')
  const answered=packets.length===2&&!packets[0].yes&&packets[1].yes
  lab.left(peer)
  const recovered=jar.mode==='free'&&leases.get(id)?.owner===lab.identity.session
  lab.interact(peer,{type:'take',id,nonce:'next',head:log.head(id)})
  const taken=bottles.held===jar
  lab.mesh.transmit=transmit
  lab.shared.restore()
  aim()
  adapter.write({...adapter.read(),p:[1,1,1]},true)
  key()
  const moved=bottles.held!==jar
  lab.shared.restore()
  aim()
  key()
  const acquired=bottles.held===jar
  key('KeyF')
  lab.reconcile({generation:'2'.repeat(64),party:false})
  key('KeyF','keyup')
  lab.message(peer,move)
  const reset=!bottles.held&&jar.mode==='home'&&!leases.has(id)
  walker.place(['door',null,[1.62,5,1.56],[1.62,3.3,1.16]])
  const door=doors.nearby(walker.camera,walker.yaw)
  const original=door.open
  state.prompt()
  adapters.get(lab.ids.get(door)).write(!original,true)
  key()
  const remoteDoor=door.open===original
  aim()
  key()
  const held=bottles.held===jar
  await lab.logout()
  const release=state.interactions.register({id:'handoff',execute(){}})
  release()
  const restored=held&&!bottles.held&&jar.mode==='home'&&!doors.onIntent&&!bottles.reserve&&!lab.lifecycle.errors.length
  aim()
  key()
  const solo=bottles.held===jar
  return {pure,refused,answered,taken,recovered,moved,acquired,reset,remoteDoor,restored,solo}
 })
 console.log(result)
 for(const [name,ok] of Object.entries(result))assert.equal(ok,true,name)
})
