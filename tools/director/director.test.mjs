import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import * as T from 'three'
import {reviewTake,reviewSummary} from '../../src/director/related.js'
import {historyBuffer} from '../../src/director/motion.js'
import {inspect} from '../../src/director/inspection.js'
import {openStore} from './store.mjs'
import {serve} from './server.mjs'
import {PNG} from 'pngjs'
import {compare} from './compare.mjs'

test('la revisión del visor conserva la primera frase y corta por palabras',()=>{
  assert.equal(reviewSummary('Ajusté la hoja 1.5 cm. Probé el giro.'),'Ajusté la hoja 1.5 cm.')
  assert.equal(reviewSummary('Probá la tapa\nSegunda línea'),'Probá la tapa')
  assert.equal(reviewSummary('apertura '.repeat(11)),'apertura '.repeat(9).trimEnd()+'…')
})

const tmp=()=>mkdtemp(join(tmpdir(),'director-test-'))
const image=Buffer.from([255,216,255,217])
const header=Buffer.from([26,69,223,163])
const audio=Buffer.concat([header,Buffer.from('OpusHead'),Buffer.from('1f43b675','hex'),Buffer.alloc(240)])
const video=Buffer.concat([audio,Buffer.alloc(550)])
const f={t:0,p:[1,2,3],q:[0,0,0,1],gaze:[1,0,0],fov:65,aspect:1}
const data={device:'PC',place:'Salón',frames:[f],lines:[[{p:[1,4,3]}]]}

test('la profundidad del fotograma evita los rayos de diagnóstico y conserva el respaldo',async t=>{
  const original=globalThis.document
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document})
  const bitmap={width:100,height:100},map={}
  let source,rays=0
  const ctx={drawImage(value){source=value},fillRect(){}}
  globalThis.document={createElement:()=>({getContext:()=>ctx,toBlob:done=>done(source)})}
  const camera=new T.PerspectiveCamera()
  const game={doors:{list:[],barriers:[]},walker:{height:()=>0}}
  const pick=()=>{rays++;return null}
  const result=await inspect(bitmap,camera,0,[],pick,game,Promise.resolve(map))
  assert.equal(rays,0)
  assert.equal(result.depth,map)
  assert.equal(result.objects,bitmap)
  assert.equal(result.collision,bitmap)
  await inspect(bitmap,camera,0,[],pick,game,Promise.resolve(null))
  assert.equal(rays,32*32)
})

test('retiene diez segundos y conserva la pose previa al menú',()=>{
  const camera=new T.PerspectiveCamera(65,1)
  const history=historyBuffer({camera,doors:{list:[]},walker:{},bottles:{},state:{immersive:{}},views:[],viewer:{}})
  const controller={position:new T.Vector3(),quaternion:new T.Quaternion(),visible:true,ray:new T.Ray()}
  for(let i=0;i<=1150;i++){
    camera.position.x=i/100
    history.sample(i*10,controller,controller,[],i===300)
    history.renderTime(4)
  }
  const saved=history.snapshot({innerWidth:1200,innerHeight:900,devicePixelRatio:1,document:{getElementById:()=>({checked:false})}})
  history.clear()
  assert.equal(saved.frames.length,1001)
  assert.equal(saved.frames[0].t,-10000)
  assert.equal(saved.frames.at(-1).t,0)
  assert.equal(saved.frames.at(-1).renderMs,4)
  assert.ok(saved.frames.some(v=>v.events.includes('teletransporte')))
  assert.deepEqual(saved.frames.at(-1).right.p,[0,0,0])
  assert.equal(saved.frames.at(-1).p[0],11.5)
})

test('la revisión puede señalar una toma anterior sin cambiar las grabaciones',async()=>{
  const store=openStore(await tmp())
  const {id}=await store.save({data,image})
  await store.save({id,status:'Reabierto',data,image})
  await assert.rejects(store.save({id,status:'Para revisar',reviewTake:4}))
  const note=await store.save({id,status:'Para revisar',reviewTake:0})
  assert.equal(note.latest,1)
  assert.equal(reviewTake(note),0)
  assert.equal(reviewTake(await store.save({id,status:'Analizado'})),0)
  assert.equal(reviewTake(await store.save({id,status:'Reabierto',data,image})),4)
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

test('conserva la anotación al analizar, revisar y reabrir con evidencia',async()=>{
  const store=openStore(await tmp())
  const extras={clean:image,depth:image,objects:image,collision:image,before:Buffer.concat([video,Buffer.from('V_VP8')])}
  const note=await store.save({data,image,extras})
  const id=note.id
  const change={commit:'a'.repeat(40),files:['src/example.js'],tests:'npm test'}
  await store.save({id,status:'Analizado'})
  await store.save({id,status:'Para revisar',change})
  await store.save({id,status:'Reabierto'})
  const history=await store.get(id)
  assert.deepEqual(history.events.map(e=>e.status),['Pendiente','Analizado','Para revisar','Reabierto'])
  assert.deepEqual(history.events[2].change,change)
  assert.equal(history.latest,0)
  assert.deepEqual(await readFile(join(store.dir(id),'0.before.webm')),extras.before)
  await assert.rejects(store.save({id,status:'Analizado',change:{...change,commit:'incorrecto'}}))
  await assert.rejects(store.save({image,data,extras:{before:audio}}))
  await assert.rejects(store.save({image,data,extras:{'../file':image}}))
  await assert.rejects(store.save({image,data:{...data,frames:[{...f,t:-10002}]}}))
  assert.equal((await store.all()).length,1)
})

test('compara imagen, transitabilidad y tiempos de la misma muestra',()=>{
  const png=new PNG({width:2,height:1})
  png.data.fill(255)
  const before=PNG.sync.write(png)
  png.data[0]=0
  const result=compare({level:12,cpuMs:5},{level:null,cpuMs:15},before,PNG.sync.write(png))
  assert.equal(result.percent,50)
  assert.deepEqual(result.alerts,['Nueva obstrucción','Aumentó cpuMs'])
  assert.equal(PNG.sync.read(result.diff).width,2)
  assert.deepEqual(compare({},{},before,before).alerts,[])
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
  await writeFile(join(site,'track.m4a'),'audio')
  const {url,server,key}=await serve({site,store,port:0})
  t.after(()=>server.close())
  assert.equal(server.address().address,'127.0.0.1')
  const origin=new URL(url).origin
  const auth={Authorization:'Bearer '+key}
  const get=(path,headers)=>fetch(origin+path,{headers})
  assert.equal(await (await get('/')).text(),'Local')
  assert.equal((await get('/notes')).status,403)
  assert.equal((await get('/notes/tracks/0',auth)).status,404)
  const fragment=await get('/track.m4a',{Range:'bytes=1-3'})
  assert.equal(fragment.status,206)
  assert.equal(fragment.headers.get('content-type'),'audio/mp4')
  assert.equal(await fragment.text(),'udi')
  const checkSession=headers=>fetch(origin+'/notes',{method:'HEAD',headers})
  assert.equal((await checkSession()).status,403)
  assert.equal((await checkSession({Authorization:'Bearer expired'})).status,403)
  const session=await checkSession(auth)
  assert.equal(session.status,200)
  assert.equal(session.headers.get('content-type'),'application/json')
  assert.equal((await get('/notes',{...auth,Origin:'https://ejemplo.test'})).status,403)
  assert.equal((await get('/notes',{...auth,'Sec-Fetch-Site':'cross-site'})).status,403)
  assert.equal((await get('/notes/001/0.webm')).status,403)
  assert.equal((await get('/feedback/001/contexto.json')).status,404)
  assert.equal((await get('/notes/001/%2e%2e%2findex.html',auth)).status,404)
  const body=new FormData()
  body.set('audio',new Blob([audio]),'voz.webm')
  body.set('video',new Blob([video]),'vista.webm')
  body.set('before',new Blob([video,'V_VP8']),'previo.webm')
  body.set('depth',new Blob([image]),'depth.jpg')
  body.set('data',JSON.stringify(data))
  body.set('image',new Blob([image]),'../archivo.jpg')
  const post=headers=>fetch(origin+'/notes',{method:'POST',body,headers})
  assert.equal((await post(auth)).status,403)
  assert.equal((await post({...auth,Origin:origin})).status,200)
  assert.deepEqual(await (await get('/notes/001/0.json',auth)).json(),data)
  assert.equal((await get('/001/0.json',auth)).status,404)
  assert.equal((await get('/notes/001/0.video.webm')).status,403)
  assert.equal((await get('/notes/001/0.before.webm')).status,403)
  assert.equal((await get('/notes/001/0.before.webm',auth)).headers.get('Content-Type'),'video/webm')
  assert.equal((await get('/notes/001/0.depth.jpg',auth)).headers.get('Content-Type'),'image/jpeg')
  assert.equal((await get('/notes/001/0.custom.jpg',auth)).status,404)
  const clip=await get('/notes/001/0.video.webm',{...auth,Range:'bytes=0-3'})
  assert.equal(clip.status,206)
  assert.equal(clip.headers.get('Content-Type'),'video/webm')
  assert.deepEqual(Buffer.from(await clip.arrayBuffer()),video.subarray(0,4))
  assert.equal((await get('/notes/001/0.webm',auth)).headers.get('Content-Type'),'audio/webm')
  assert.equal((await get('/notes/001/0.jpg',{...auth,Range:'bytes=0-1'})).status,206)
})
