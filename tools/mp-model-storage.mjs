import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtemp,rmdir,unlink} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {finalizeEvent,generateSecretKey,getPublicKey} from 'nostr-tools/pure'
import {WebSocket} from 'ws'
import {authority} from '../src/multiplayer/admin.js'
import {kinds,template} from '../src/multiplayer/identity.js'
import {startLab} from './mp-lab.mjs'

const avatarDir=await mkdtemp(join(tmpdir(),'crypta-avatars-'))
const topic='crypta:test:asignaciones:1:villanueva-1'
const secret=generateSecretKey(),owner=getPublicKey(secret)
const guest=getPublicKey(generateSecretKey()),other=getPublicKey(generateSecretKey())
const signed=(op,order,fields)=>finalizeEvent(template(topic,kinds.admin,
  {op,order,generation:'initial',...fields}),secret)
const first=signed('avatar',1,{target:guest,value:'tigre'})
const second=signed('avatar',2,{target:other,value:'oso'})
const remove=signed('avatar',3,{target:guest,value:''})
const role=signed('role',4,{target:other,value:'Oso'})

async function withRelay(server,name,run) {
  const origin=new URL(server.url).origin
  const socket=new WebSocket(new URL('/relay/'+name,origin.replace(/^http/,'ws')),{origin})
  const timer=setTimeout(()=>socket.terminate(),4000)
  const events=[]
  socket.on('message',data=>{
    const [type,id,event]=JSON.parse(data)
    if(type==='EVENT') events.push(event)
  })
  async function send(message,done) {
    const response=new Promise((resolve,reject)=>{
      socket.once('close',closed)
      socket.on('message',read)
      function closed() {
        socket.off('message',read)
        reject(Error('El relé cerró antes de responder'))
      }
      function read(data) {
        const frame=JSON.parse(data)
        if (!done(frame)) return
        socket.off('close',closed)
        socket.off('message',read)
        resolve(frame)
      }
    })
    socket.send(JSON.stringify(message))
    return response
  }
  try {
    await once(socket,'open')
    await run({
      publish:async event=>{
        const [,id,ok]=await send(['EVENT',event],frame=>frame[0]==='OK')
        assert.equal(id,event.id)
        assert(ok)
      },
      read:async ()=>{
        await send(['REQ','saved',{kinds:[kinds.admin],'#t':[topic]}],frame=>frame[0]==='EOSE')
        return events
      }
    })
  } finally {
    clearTimeout(timer)
    socket.terminate()
  }
}

let lab
try {
  lab=await startLab(undefined,undefined,{avatarDir})
  await withRelay(lab,'first',async ({publish})=>{
    for(const event of [first,second,remove,role,second]) await publish(event)
  })
  await withRelay(lab,'second',({publish})=>publish(first))
  await lab.close()
  lab=await startLab(undefined,undefined,{avatarDir})
  await withRelay(lab,'first',async ({read})=>{
    const restored=await read()
    const auth=authority({topic,owner,reconcile(){}})
    assert.equal(restored.length,3)
    assert.deepEqual(new Set(restored),new Set(structuredClone([first,second,remove])))
    for (const event of restored) assert(auth.receive(event))
    assert.equal(auth.modelFor(guest),'')
    assert.equal(auth.modelFor(other),'oso')
    assert.equal(auth.animal(other),undefined)
  })
  await withRelay(lab,'second',async ({read})=>assert.deepEqual(await read(),[structuredClone(first)]))
  console.log('OK · recuperación de firmas y retiro de avatar tras reiniciar los relés locales')
} finally {
  await lab?.close()
  for (const name of ['first','second']) {
    try { await unlink(join(avatarDir,name+'.ndjson')) }
    catch (error) { if (error.code!=='ENOENT') throw error }
  }
  await rmdir(avatarDir)
}
