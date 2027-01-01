import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {MeshoptDecoder} from 'meshoptimizer'
import * as T from 'three'
import {wallOpenings} from '../src/wall-openings.js'
import {Doors,pose} from '../src/doors.js'
import {Walker} from '../src/walk.js'
import {boilerAmbience} from '../src/boiler-ambience.js'
import {objectRoom,portals} from '../src/acoustics.js'
import {depotSeats,depotHinge} from '../src/depot-layout.js'

const read=path=>readFileSync(new URL('../'+path,import.meta.url))
const house=JSON.parse(read('public/house.json'))
const V=T.Vector3
test('058, 061, 066, 102 y 103 · huecos en las dos mallas y fachada conservada',async()=>{
  await MeshoptDecoder.ready
  const data=gunzipSync(read('public/house.bin'))
  const motion=gunzipSync(read('src/compact/motion.bin'))
  assert.equal(motion.readUInt32LE(0),house.bytes)
  let offset=0,cursor=4+8*house.chunks.length
  const rays=[
    [[9.49,3.39,2.02],[0,1,0],.2],
    [[6.32,6.24,1.785],[1,0,0],.2],
    [[1.956,12.80,1.91],[0,1,0],.41],
    [[2.38,12.80,2.26],[0,1,0],.41],
    [[9.522,.385,4.41],[0,-1,0],.39],
    [[.89,5.63,3.74],[-1,0,0],.39]
  ].map(([p,d,t])=>new T.Raycaster(new V(...p),new V(...d),0,t))
  const samples=[0,0]
  for(const [id,c] of house.chunks.entries()){
    const from=offset,fast=cursor,count=motion.readUInt32LE(4+id*8),len=motion.readUInt32LE(8+id*8)
    offset+=c.v+c.i+(c.mask||0)
    cursor+=len
    const stream={},hi=c.lo.map((v,j)=>v+c.size[j])
    const cut=wallOpenings(c,hi,stream)
    if(!cut||!c.count)continue
    stream.array=new Uint16Array(c.n*10)
    stream.count=c.n
    MeshoptDecoder.decodeVertexBuffer(new Uint8Array(stream.array.buffer),c.n,20,data.subarray(from,from+c.v))
    const refit=refitEntrance(c,hi,stream.array)
    for(const moving of [0,1]){
      if(moving&&!len)continue
      const index=new Uint32Array(moving?count:c.count)
      MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer),index.length,4,
        moving?motion.subarray(fast,cursor):data.subarray(from+c.v,from+c.v+c.i))
      const source=refit?refit(index):index
      const out=cut(source)
      if(out===source)continue
      samples[moving]++
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(stream.array,10),3,0,true))
      g.setIndex(new T.BufferAttribute(out,1))
      const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
      mesh.position.fromArray(c.lo)
      mesh.scale.fromArray(c.size)
      mesh.updateMatrixWorld()
      for(const [i,ray] of rays.entries()){
        const hits=ray.intersectObject(mesh)
        if(i===4&&hits.length)assert.ok(Math.abs(hits[0].point.y)<.001,JSON.stringify([id,moving,hits[0].point,stream.array[hits[0].face.a*10+3]]))
        else assert.equal(hits.length,0,'malla '+id+' rayo '+i+' movimiento '+moving)
      }
    }
  }
  assert.ok(samples.every(n=>n>=5))
})

registerHooks({
  resolve(id,ctx,next){
    if(id.startsWith('.')&&!/\.[a-z0-9]+(?:\?.*)?$/.test(id))id+='.js'
    return next(id,ctx)
  },
  load(url,ctx,next){
    if(url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')}
    if(/\.(webp|png|jpg)|\?url/.test(url))return {format:'module',shortCircuit:true,source:'export default ""'}
    if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(readFileSync(new URL(url),'utf8'))}
    return next(url,ctx)
  }
})
globalThis.Path2D=class{}
const ctx=new Proxy({},{get(_,key){return key==='measureText'?()=>({width:77}):()=>ctx}})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new T.Scene(),home={clusters:[],night:{value:0},openings:house.openings,bottles:[],controls:[]}
const fixture=name=>home.clusters.filter(c=>c.m.name.includes(name)).map(c=>c.m)
const bounds=name=>fixture(name).reduce((bounds,m)=>bounds.expandByObject(m),new T.Box3())
const hit=(meshes,o,d,t)=>new T.Raycaster(new V(...o),new V(...d),0,t).intersectObjects(meshes)
const mod=file=>import('../src/'+file+'.js')
;(await mod('depot')).depot(scene,home,{walls:new T.Texture()})
const spinExtractor=(await mod('bedroom')).bedroom(scene,home)
;(await mod('lower-passage')).lowerPassage(scene,home)
;(await mod('passage')).passage(scene,home,{})
const wood=new T.Texture(),brazier=new T.Texture()
;(await mod('heritage')).heritage(scene,home,new Proxy({},{get:()=>()=>{}}),{},{wood,brazier})
const reception=(await mod('reception')).reception(scene)
const {cupboardDepth,coatCloset,refitEntrance}=await mod('vestibule')
const cupboard=home.openings.find(d=>d[3][0][0]==='cupboard')[3][0]
cupboard[1]+=cupboard[3];cupboard[2]+=cupboardDepth;cupboard[3]*=-1;cupboard[5]=101
const doors=new Doors(home.clusters,home.openings,read('public/sight.bin'))
const door=id=>doors.list.find(d=>d.parts[0].id===id)
coatCloset(scene,home,doors)
scene.updateMatrixWorld(true)

test('052 · la caldera conserva una sola fuente local al salir y volver',()=>{
  const sources=[],routes=[],gain=[],frequency=[]
  const param=events=>({setTargetAtTime(value,at,time){events.push({value,at,time})}})
  const node={connect(){}}
  const audio={
    sampleRate:100,
    createBuffer(){return {getChannelData:()=>new Float32Array(400)}},
    createGain(){return {...node,gain:param(gain)}},
    createBiquadFilter(){return {...node,frequency:param(frequency),Q:{}}},
    createBufferSource(){return {...node,start(){sources.push(this)}}}
  }
  const rooms={route(room,bus){routes.push([room,bus]);return node}}
  let point
  const update=boilerAmbience(audio,rooms,p=>{point=p;return node})
  const inside=new V(9.45,14.21,1.6),outside=new V(7.2,14.27,1.6),hall=new V(6.9,10.84,1.6)
  update(hall,0)
  assert.equal(sources.length,0)
  update(inside,1);update(outside,2);update(hall,3);update(inside,4)
  assert.equal(sources.length,1)
  assert.ok(sources[0].loop&&inside.distanceTo(point)<.12)
  assert.deepEqual(routes,[[objectRoom(inside),'outside']])
  assert.ok(gain[0].value>gain[1].value&&gain[2].value===0&&gain[3].value>0)
  assert.ok(gain.every(v=>v.time>0)&&frequency[0].value!==frequency[1].value)
  const local=new Doors([],home.openings),levels=portals(local)
  const gate=local.list.find(d=>d.parts[0].id==='boiler')
  const source=routes[0][0]
  gate.t=0
  assert.equal(levels(objectRoom(inside)).get(source),1)
  const closed=levels(objectRoom(outside)).get(source)
  gate.t=1;local.revision++
  assert.ok(levels(objectRoom(outside)).get(source)>closed)
})

test('056, 063, 064 y 085 · perfiles, cielorraso y piso continuos, umbral libre',()=>{
  const windows=bounds('ventanas de la esquina')
  assert.ok(windows.min.x<4.34&&windows.max.y>9.66)
  const run=fixture('damero y arrimaderos')
  for(const [x,y] of [[3.6,7.42],[3.6,7.67],[4.3,8.06],[5.5,8.23]]){
    const floor=hit(run,[x,y,.1],[0,0,-1],.15)[0]
    assert.ok(Math.abs(floor.point.z-.006)<.0001)
    if(x>4.2)assert.ok(Math.abs(hit(run,[x,y,2.45],[0,0,1],.6)[0].point.z-2.825)<.001)
  }
  assert.ok(bounds('tableros del cuarto').max.y<1)
})

test('058 · las aspas giran dentro del aro sin arrastrar las rejillas ni mantener activa la vista lejana',()=>{
  const [rotor]=fixture('aspas del extractor'),[frame]=fixture('extractor con rejilla')
  const fixed=frame.matrix.clone(),initial=rotor.matrix.clone()
  const eye=new V(9.49,4.2,2)
  for(let t=50;t<=2000;t+=50){
    assert.ok(spinExtractor(t,eye))
    assert.equal(rotor.matrix.equals(initial),t===2000)
    assert.ok(frame.matrix.equals(fixed))
    const b=new T.Box3().setFromObject(rotor,true)
    assert.ok(home.clusters.find(c=>c.m===rotor).bounds.containsBox(b))
  }
  assert.equal(spinExtractor(550,new V(7,25,3)),false)
  rotor.visible=false
  assert.equal(spinExtractor(550,eye),false)
  rotor.visible=true
})

test('058 y 059 · conducto abierto y ropa blanca fuera del giro de la puerta',()=>{
  const vent=bounds('extractor con rejilla')
  assert.ok(vent.min.y<3.41&&vent.max.y>3.57)
  const press=bounds('ropa blanca')
  assert.ok(press.min.x>7.8&&press.max.x<8.634&&press.min.y>5.884&&press.max.y<6.49)
  assert.ok(press.max.z>2.1)
})

test('060, 061 y 062 · seis paños, abertura alta y barrido libre hasta la jamba',()=>{
  const d=door('storage'),panes=fixture('Depósito · puerta')
  assert.equal(panes.filter(m=>m.material.transparent).length,1)
  d.t=0;pose(d);scene.updateMatrixWorld(true)
  for(const x of [5.22,5.46,5.68])for(const z of [1.32,1.72]){
    const hits=hit(panes,[x,7.12,z],[0,1,0],.45)
    assert.ok(hits.length&&hits.every(h=>h.object.material.transparent))
  }
  for(const z of [1.257,1.766]){
    const hits=hit(fixture('murales y ventana'),[5.86,6.16,z],[1,0,0],.68)
    assert.ok(hits.length&&hits.every(h=>h.object.material.transparent))
  }
  for(const {name} of depotSeats){
    const seat=bounds(name)
    assert.ok(seat.distanceToPoint(new V(...depotHinge))>.836,JSON.stringify([name,seat.min,seat.max,seat.distanceToPoint(new V(...depotHinge))]))
  }
  assert.ok(depotHinge[0]-5.042<.005)
  d.t=1;pose(d)
})

test('065, 066 y 136 · prolongación del muro y ocho vidrios transparentes',()=>{
  const meshes=reception.children
  assert.ok(hit(meshes,[.7,6.41,2],[-1,0,0],.4).length)
  for(const x of [.97,1.394,1.956,2.38])for(const z of [1.97,2.29]){
    const hits=hit(meshes,[x,12.53,z],[0,1,0],.82)
    assert.ok(hits.length&&hits.every(h=>h.object.material.transparent&&!h.object.material.depthWrite))
  }
})

test('087, 088, 089 y 094 · techo, paso de servicio y laterales de la galería',()=>{
  const entry=fixture('Antesala')
  assert.ok(hit(entry,[9.34,11.56,4.65],[0,0,1],1.3).length)
  assert.equal(hit(entry,[8.2,12.13,4.72],[-1,0,0],.48).length,0)
  const kitchen=door('kitchen'),service=door('serviceTop')
  for(const a of [-1,-.5,0,.5,1])for(const b of [0,.25,.5,.75,1]){
    kitchen.t=a;service.t=b;pose(kitchen);pose(service)
    scene.updateMatrixWorld(true)
    const k=bounds('ocho vidrios'),s=bounds('cuatro vidrios')
    assert.ok(k.max.x<s.min.x,'cruce de hojas '+a+' '+b)
  }
  const jamb=fixture('vano a la galería')
  for(const x of [2.04,5.026])for(const z of [3.53,4.6,5.35])
    assert.ok(hit(jamb,[x,12.69,z],[0,1,0],.56).length)
  assert.ok(hit(jamb,[3.52,13.06,4.84],[0,0,1],.8).length)
  assert.equal(hit(jamb,[3.52,12.61,4.84],[0,1,0],.77).length,0)
})

test('102 y 103 · profundidad y alcance del perchero y de la leña',()=>{
  const wardrobe=bounds('Guardarropa del zaguán')
  assert.ok(wardrobe.min.y<.13&&wardrobe.max.y<1.05)
  assert.ok(Math.abs(home.coat.hook.y-cupboardDepth-.043)<.001)
  const fire=fixture('Hogar tallado')
  const back=hit(fire,[1.18,5.57,3.94],[-1,0,0],.82)
  assert.ok(back.length&&back[0].point.x<.56)
  const logs=hit(fire,[.684,5.72,4.03],[0,0,-1],.58)
  assert.ok(logs.length&&logs[0].point.z>3.57)
  assert.ok(doors.visible({floor:3.392},1.81,5.6,.681-1.81,.028))
})

test('102 · abrir, entrar al guardarropa y salir sin cruzar la repisa',()=>{
  const {door:d,hook}=home.coat
  const camera=new T.PerspectiveCamera()
  const walker=new Walker(camera,read('public/walk.bin'),doors,read('public/clearance.bin'))
  assert.equal(walker.height(9.33,.92,95),null,'la hoja cerrada impide el acceso')
  const pos=new V(8.37,2.3,4.96)
  assert.ok(doors.operate(d))
  doors.step(1,pos)
  assert.equal(d.t,1)
  for(let x=9.315;x<9.35;x+=.02)for(let y=2.16;y>.42;y-=.035){
    assert.equal(walker.height(x,y,95),95,'paso libre '+x+' '+y)
  }
  assert.equal(walker.height(9.5,.21,95),null,'fondo del armario')
  assert.equal(walker.height(9.64,1.83,95),null,'repisa')
  assert.ok(doors.visible(d,9.33,.68,hook.x-9.33,hook.y-.68))
  for(const dir of [-1,1]){
    walker.place(['Guardarropa',null,[9.33,dir<0?2.16:.46,4.96],[9.33,dir<0?.46:2.16,4.96]])
    walker.keys.add('KeyW')
    for(let i=0;i<62;i++)walker.tick(1/60)
    assert.ok(Math.abs(camera.position.y-(dir<0?.46:2.16))<.06,JSON.stringify(camera.position))
    walker.keys.clear()
  }
  doors.operate(d)
  doors.step(1,pos)
  assert.equal(d.t,0)
})

test('102 y 107 · la esquina de la repisa queda fuera del barrido completo de la hoja',async()=>{
  await MeshoptDecoder.ready
  const data=gunzipSync(read('public/house.bin'))
  const p=home.coat.door.parts[0]
  let offset=0,corner=Infinity,maxY=0
  for(const c of house.chunks){
    const from=offset
    offset+=c.v+c.i+(c.mask||0)
    if(c.leaf||!c.count||c.lo[0]>9.562||c.lo[0]+c.size[0]<9.562||c.lo[1]>1.28||c.lo[1]+c.size[1]<2.9)continue
    const v=new Uint16Array(c.n*10)
    MeshoptDecoder.decodeVertexBuffer(new Uint8Array(v.buffer),c.n,20,data.subarray(from,from+c.v))
    refitEntrance(c,c.lo.map((x,j)=>x+c.size[j]),v)
    for(let i=0;i<v.length;i+=10){
      if(v[i+3]!==135)continue
      const [x,y,z]=c.lo.map((a,j)=>a+c.size[j]*v[i+j]/65535)
      if(x<9.55||x>10.02||y<1.26||y>3.45||z<4.54||z>4.61)continue
      corner=Math.min(corner,Math.hypot(x-p.x,y-p.y))
      maxY=Math.max(maxY,y)
    }
  }
  assert.ok(Number.isFinite(corner)&&corner>Math.hypot(p.dx,p.dy)+.01,'radio libre de '+corner+' m')
  assert.ok(maxY<3.35)
})

test('108 · el pie de los atizadores apoya en el parquet, fuera de la tarima',()=>{
  const stand=fixture('Hogar tallado')
  for(const [x,y] of [[.81737,4.58803],[.839,4.648],[.782,4.632],[.894,4.591]]){
    const base=hit(stand,[x,y,3.08],[0,0,1],.05)[0]
    assert.ok(base&&Math.abs(base.point.z-3.112032)<.0001)
  }
  assert.ok(hit(stand,[.839,4.606,3.88],[0,0,-1],.2).length)
})

test('109 · leña sobre la parrilla, caras cortadas, corteza y brasas en una malla',()=>{
  const logs=fixture('leña y brasas')
  assert.equal(logs.length,1)
  const {material,geometry}=logs[0]
  assert.ok(geometry.index.count/3<3500,'presupuesto de geometría para Quest')
  assert.equal(material.uniforms.wood.value,wood)
  assert.equal(material.uniforms.brazier.value,brazier)
  const {position,uv,paint}=geometry.attributes
  let bottom=Infinity,top=-Infinity
  const tiles=new Set()
  for(let i=0;i<position.count;i++){
    if(paint.getW(i)!==0)continue
    bottom=Math.min(bottom,position.getZ(i))
    top=Math.max(top,position.getZ(i))
    assert.ok(position.getY(i)>-.02&&position.getY(i)<.34)
    tiles.add(Math.floor(uv.getX(i)*2)+2*Math.floor(uv.getY(i)*2))
  }
  assert.ok(Math.abs(bottom+.867)<.0001&&top>-.7)
  assert.equal(tiles.size,4)
})

test('109 · un dibujo de llamas, modo simple por perfil, distancia o carga y apagado completo',async()=>{
  const {hearthFire}=await mod('hearth')
  const camera=new T.PerspectiveCamera(72,1,.05,45)
  camera.up.set(0,0,1)
  const fire=hearthFire(scene,camera,home)
  const mesh=scene.getObjectByName('Llamas del hogar')
  const {geometry:g}=mesh
  const look=(x,aim=fire.target)=>{
    camera.position.set(x,5.54,4.74)
    camera.lookAt(aim)
    camera.updateMatrixWorld()
  }
  look(1.92)
  assert.ok(fire.update(100,true,'high'))
  assert.ok(mesh.visible&&home.hearth.detail.value&&g.instanceCount>4)
  assert.equal(fixture('leña y brasas')[0].material.uniforms.lit,home.hearth.lit)
  for(let i=0;i<g.instanceCount;i++)assert.ok(mesh.position.z+g.attributes.tongue.getZ(i)<4.1)
  fire.update(130,true,'performance')
  assert.equal(g.instanceCount,4)
  assert.equal(home.hearth.detail.value,false)
  assert.equal(fire.update(145,true,'performance'),false)
  fire.update(160,true,'balanced')
  assert.ok(home.hearth.detail.value)
  for(let t=210;t<1500;t+=50)fire.update(t,true,'high')
  assert.equal(g.instanceCount,4)
  for(let t=1500;t<3500;t+=16)fire.update(t,true,'high')
  assert.ok(home.hearth.detail.value)
  look(7)
  fire.update(3550,true,'high')
  assert.equal(g.instanceCount,4)
  look(1.92,new V(4,5.54,4.74))
  fire.update(3600,true,'high')
  assert.equal(mesh.visible,false)
  assert.equal(fire.update(3700,true,'high'),false)
  look(1.92)
  fire.update(3800,false,'high')
  assert.ok(!mesh.visible&&home.hearth.lit.value===0)
  fire.update(3900,true,'high')
  assert.ok(mesh.visible&&home.hearth.lit.value===1)
})

test('109 y 115 · el matafuego apaga una sola vez y permite volver a encender el hogar',async()=>{
  const {houseActions}=await mod('house-actions')
  const room=new T.Scene(),camera=new T.PerspectiveCamera()
  const local={clusters:[],night:{value:0},wcs:[],bottles:[],frames:[]}
  const sounds=[]
  const actions=houseActions(room,local,{camera,doors},{enable(){},contact:(kind,p)=>sounds.push([kind,p])})
  camera.position.set(1.81,5.6,4.62)
  camera.lookAt(local.hearthTarget)
  camera.updateMatrixWorld()
  actions.update(100,.016,'high')
  assert.equal(actions.target().label,'Apagar el hogar')
  assert.ok(local.extinguishHearth())
  assert.equal(local.extinguishHearth(),false)
  actions.update(160,.016,'high')
  assert.equal(local.hearth.lit.value,0)
  const hit=actions.target()
  assert.equal(hit.label,'Encender el hogar')
  assert.ok(actions.use(hit))
  actions.update(220,.016,'high')
  assert.equal(local.hearth.lit.value,1)
  assert.deepEqual(sounds,[['embers',local.hearthTarget]])
})
