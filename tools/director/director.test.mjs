import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import * as T from 'three'
import {historyBuffer} from '../../src/director/motion.js'
import {openStore} from './store.mjs'
import {serve} from './server.mjs'

const tmp=()=>mkdtemp(join(tmpdir(),'director-test-'))
const image=Buffer.from([255,216,255,217])
const header=Buffer.from([26,69,223,163])
const audio=Buffer.concat([header,Buffer.from('OpusHead'),Buffer.from('1f43b675','hex'),Buffer.alloc(240)])
const video=Buffer.concat([audio,Buffer.alloc(550)])
const f={t:0,p:[1,2,3],q:[0,0,0,1],gaze:[1,0,0],fov:65,aspect:1}
const data={device:'PC',place:'Salón',frames:[f],lines:[[{p:[1,4,3]}]]}

test('retiene cinco segundos y conserva la pose previa al menú',()=>{
  const camera=new T.PerspectiveCamera(65,1)
  const history=historyBuffer({camera,doors:{list:[]},walker:{},bottles:{},state:{immersive:{}},views:[],viewer:{}})
  const controller={position:new T.Vector3(),quaternion:new T.Quaternion(),visible:true,ray:new T.Ray()}
  for(let i=0;i<=650;i++){
    camera.position.x=i/100
    history.sample(i*10,controller,controller,[],i===300)
    history.renderTime(4)
  }
  const saved=history.snapshot({innerWidth:1200,innerHeight:900,devicePixelRatio:1,document:{getElementById:()=>({checked:false})}})
  history.clear()
  assert.equal(saved.frames.length,501)
  assert.equal(saved.frames[0].t,-5000)
  assert.equal(saved.frames.at(-1).t,0)
  assert.equal(saved.frames.at(-1).renderMs,4)
  assert.ok(saved.frames.some(v=>v.events.includes('teletransporte')))
  assert.deepEqual(saved.frames.at(-1).right.p,[0,0,0])
  assert.equal(saved.frames.at(-1).p[0],6.5)
})

test('las respuestas y la transcripción conservan el contexto y los estados',async()=>{
  const root=await tmp()
  const store=openStore(root,async()=> 'Esta pared parpadea')
  const notes=await Promise.all([store.save({data,image,audio}),store.save({data,image})])
  assert.deepEqual(notes.map(n=>n.id),['001','002'])
  await store.save({id:'001',status:'Para revisar',text:'Se corrigió el material',image})
  await store.idle()
  const n=await store.get('001')
  assert.equal(n.events[0].transcript,'Esta pared parpadea')
  assert.equal(n.latest,0)
  assert.equal(n.status,'Para revisar')
  assert.equal(n.events.length,2)
  assert.deepEqual(JSON.parse(await readFile(join(root,'001','0.json'))),data)
  await assert.rejects(store.save({data:{...data,frames:[]},image}))
  await assert.rejects(store.save({id:'../001',status:'Aprobado'}))
  await assert.rejects(store.save({data,image,audio:image}))
  await assert.rejects(store.save({data,image,audio:Buffer.concat([header,Buffer.alloc(106)])}))
  await assert.rejects(store.save({data,image,audio:Buffer.concat([header,Buffer.from('OpusHead'),Buffer.alloc(400)])}))
  await assert.rejects(store.save({data,image,video}))
  await assert.rejects(store.save({data,image,audio,video:Buffer.alloc(560)}))
  await store.save({id:'001',status:'Pendiente',audio,video})
  await store.idle()
  const reply=await store.get('001')
  assert.equal(reply.events[2].video,true)
  assert.equal(reply.latest,0)
  assert.deepEqual(await readFile(join(root,'001','2.video.webm')),video)
  assert.equal((await store.all()).length,2)
})

test('la voz recuperada del video se transcribe y admite reintentos',async()=>{
  const seen=[]
  const store=openStore(await tmp(),async path=>{seen.push(path);return 'ok'})
  const note=await store.save({data,image,video,audioFromVideo:true})
  await store.idle()
  assert.ok(note.events[0].audio&&note.events[0].video&&note.events[0].audioFromVideo)
  const path=join(store.dir(note.id),'0.video.webm')
  assert.deepEqual(await readFile(path),video)
  await store.retry(note.id,0)
  await store.idle()
  assert.deepEqual(seen,[path,path])
  await assert.rejects(store.save({data,image,audioFromVideo:true}))
})

test('sólo loopback, origen autorizado y clave efímera, datos fuera del sitio',async t=>{
  const site=await tmp(),store=openStore(await tmp(),async()=>'Prueba')
  await writeFile(join(site,'index.html'),'Local')
  const {url,server,key}=await serve({site,store,port:0})
  t.after(()=>server.close())
  assert.equal(server.address().address,'127.0.0.1')
  const origin=new URL(url).origin
  const auth={Authorization:'Bearer '+key}
  const get=(path,headers)=>fetch(origin+path,{headers})
  assert.equal(await (await get('/')).text(),'Local')
  assert.equal((await get('/notes')).status,403)
  assert.equal((await get('/notes',{...auth,Origin:'https://ejemplo.test'})).status,403)
  assert.equal((await get('/notes',{...auth,'Sec-Fetch-Site':'cross-site'})).status,403)
  assert.equal((await get('/notes/001/0.webm')).status,403)
  assert.equal((await get('/feedback/001/contexto.json')).status,404)
  assert.equal((await get('/notes/001/%2e%2e%2findex.html',auth)).status,404)
  const body=new FormData()
  body.set('audio',new Blob([audio]),'voz.webm')
  body.set('video',new Blob([video]),'vista.webm')
  body.set('data',JSON.stringify(data))
  body.set('image',new Blob([image]),'../archivo.jpg')
  const post=headers=>fetch(origin+'/notes',{method:'POST',body,headers})
  assert.equal((await post(auth)).status,403)
  assert.equal((await post({...auth,Origin:origin})).status,200)
  assert.deepEqual(await (await get('/notes/001/0.json',auth)).json(),data)
  assert.equal((await get('/001/0.json',auth)).status,404)
  assert.equal((await get('/notes/001/0.video.webm')).status,403)
  const clip=await get('/notes/001/0.video.webm',{...auth,Range:'bytes=0-3'})
  assert.equal(clip.status,206)
  assert.equal(clip.headers.get('Content-Type'),'video/webm')
  assert.deepEqual(Buffer.from(await clip.arrayBuffer()),video.subarray(0,4))
  assert.equal((await get('/notes/001/0.webm',auth)).headers.get('Content-Type'),'audio/webm')
  assert.equal((await get('/notes/001/0.jpg',{...auth,Range:'bytes=0-1'})).status,206)
})
