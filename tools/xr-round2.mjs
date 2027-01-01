import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,PlaneGeometry,Object3D,Vector3,TubeGeometry,LineCurve3} from 'three'
import {cableDetail} from '../src/motion-detail.js'
import {frameBudget,multisamples,reducedDetail,gpuTimer,mirrorScale} from '../src/xr/performance.js'
import {handContacts} from '../src/xr/hand-contacts.js'
import {studioFloor,studioMonitors} from '../src/monitor-layout.js'

test('Presupuesto XR según la frecuencia real, escala, pausa y recuperación',()=>{
  let time=0
  const session={frameRate:90}
  const metrics=frameBudget(session,()=>time)
  function run(fps,n){
    for(let i=0;i<n;i++){
      metrics.begin(time)
      time+=2
      metrics.mark('tracking')
      time+=1
      metrics.finish()
      time+=1000/fps-3
    }
  }
  run(90,380)
  assert.equal(metrics.scale,1)
  assert.equal(metrics.report().appFPS,90)
  assert.equal(metrics.report().ms.tracking.p95,2)
  assert.equal(metrics.report().ms.cpu.p99,3)
  time+=10000
  run(90,2)
  assert.equal(metrics.report().estimatedMisses,0)
  run(45,40)
  assert.equal(metrics.pressure,1)
  assert.equal(metrics.scale,1)
  run(45,300)
  assert.equal(metrics.pressure,2)
  assert.equal(metrics.scale,.84)
  session.frameRate=72
  run(72,1950)
  assert.equal(metrics.scale,1)
  assert.equal(metrics.pressure,0)
  assert.equal(metrics.report().appFPS,72)
  assert.equal(frameBudget({}).report().assumedHz,true)
})

test('#099 · responde a los intervalos del jardín y recupera la resolución sin reaccionar a pausas aisladas',()=>{
  for(const hz of [72,90]){
    let t=0
    const m=frameBudget({frameRate:hz},()=>t)
    function frame(dt){m.begin(t+=dt);m.finish()}
    frame(0)
    frame(100.319)
    assert.equal(m.scale,.99)
    m.pause()
    frame(100)
    frame(100.319)
    assert.equal(m.scale,.99)
    frame(99.59)
    assert.equal(m.pressure,2)
    assert.equal(m.scale,.72)
    for(let i=0;i<60;i++)frame(2000/hz)
    assert.equal(m.scale,.72)
    for(let i=0;i<hz*40;i++)frame(1000/hz)
    assert.equal(m.scale,1)
    assert.equal(m.pressure,0)
  }
})

test('Temporizadores opcionales, sin espera de GPU y con descarte ante discontinuidad',()=>{
  let created=0,deleted=0,available=false,disjoint=false
  const gl={getExtension:()=>({}),getParameter:()=>disjoint,getQuery:()=>null,
    QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,createQuery:()=>++created,deleteQuery:()=>deleted++,
    beginQuery(){},endQuery(){},getQueryParameter:(q,k)=>k===1?available:7200000}
  const timer=gpuTimer(gl)
  for(let i=0;i<10;i++){timer.begin();timer.end()}
  assert.equal(created,6)
  assert.equal(timer.report(),undefined)
  available=true
  timer.begin();timer.end()
  assert.equal(timer.report().p95,7.2)
  disjoint=true
  timer.begin();timer.end()
  assert.equal(timer.report(),undefined)
  timer.dispose()
  assert.equal(created,deleted)
  assert.equal(gpuTimer({getExtension:()=>null}),undefined)
})

test('MSAA solo utiliza muestras compatibles con color y profundidad',()=>{
  const gl={R11F_G11F_B10F:1,RGBA16F:2,DEPTH_COMPONENT24:3,
    getInternalformatParameter:(target,format)=>[[0],[4,2],[4],[2]][format]}
  assert.equal(multisamples(gl,true,4),2)
  assert.equal(multisamples(gl,false,4),0)
  assert.equal(multisamples(gl,true,0),0)
  gl.getInternalformatParameter=()=>null
  assert.equal(multisamples(gl,true,4),0)
})

test('Los cables conservan ambos extremos y todos los anillos al reducir la sección en XR',()=>{
  for(const n of [5,6]){
    const g=new TubeGeometry(new LineCurve3(new Vector3(),new Vector3(20,0,0)),12,.012,n)
    const full=g.index.array.slice()
    const fast=cableDetail(g)
    assert.deepEqual(g.index.array.slice(0,fast.start),full)
    assert.equal(g.drawRange.count,full.length)
    assert.equal(fast.count,12*3*6)
    const rings=new Set(g.index.array.slice(fast.start).map(i=>Math.floor(i/(n+1))))
    assert.equal(rings.size,13)
    const item={fast,m:{userData:{}},bounds:{distanceToPoint:n=>n}}
    assert(!reducedDetail(item,6,600,2))
    assert(reducedDetail(item,8,600,0))
  }
})

test('El espejo ajusta la resolución con histéresis y recupera el tamaño completo al acercarse',()=>{
  let scale=1
  for(const [pixels,expected] of [[520,1],[300,.75],[330,.75],[175,.5],[220,.5],[265,.75],[390,1]]){
    scale=mirrorScale(pixels,576,scale)
    assert.equal(scale,expected)
  }
})

test('El detalle depende de la proyección, con histéresis y protección de puertas y carteles',()=>{
  const item={fast:{},m:{userData:{}},bounds:{distanceToPoint:n=>n}}
  assert(!reducedDetail(item,1,600,2))
  assert(reducedDetail(item,3,600,0))
  assert(reducedDetail(item,2.45,600,0))
  assert(!reducedDetail(item,2.27,600,0))
  assert(!reducedDetail(item,2.45,600,0))
  assert(reducedDetail(item,2.45,600,0,true))
  assert(!item.xrLow)
  item.fast.error=.001
  assert(reducedDetail(item,1.6,600,0))
  assert(!reducedDetail(item,1,600,0))
  assert(!reducedDetail(item,1.6,1500,0))
  item.leaf=true
  assert(!reducedDetail(item,20,600,2))
  item.leaf=false
  item.m.userData.keepDetail=true
  assert(!reducedDetail(item,20,600,2))
})

test('Barrido del índice en notebook, POS e Ideas, con bordes y pantalla móvil',()=>{
  const screen=new Mesh(new PlaneGeometry(.4,.3))
  const eye=new Vector3(0,-.8,1)
  screen.position.set(0,0,1)
  screen.rotation.x=Math.PI/2
  for(const obj of [{pc:{screen}},{pay:{screens:[screen]}},{ideas:{screenXR:screen}}]){
    const hit=handContacts({camera:{position:eye},...obj})
    const finger=new Vector3(0,.13,1)
    const result=hit(finger,.01,new Vector3(0,-.1,1))
    assert.equal(result.object.userData.surface,'glass')
    assert(Math.abs(result.point.y+.01)<1e-6)
    assert.equal(hit(new Vector3(.22,.13,1),.01,eye),null)
    assert.equal(hit(new Vector3(0,-.15,1),.01,finger),null)
    screen.position.x=.3
    assert.equal(hit(finger,.01,eye),null)
    screen.position.x=0
  }
})

test('Contacto con los dos monitores del estudio en la cara del vidrio',()=>{
  for(const [x,y,a] of studioMonitors){
    const p=new Vector3(x,y,studioFloor+1.139),front=new Vector3(Math.cos(a),Math.sin(a),0)
    const eye=p.clone().addScaledVector(front,.7)
    const hit=handContacts({camera:{position:eye}})
    const result=hit(p.clone().addScaledVector(front,-.21),.01,eye)
    assert(Math.abs(result.point.distanceTo(p)-.043)<1e-6)
  }
})

test('Una mano rápida se detiene en el pecho y la cabeza, y se libera al retirarse',()=>{
  const root=new Object3D(),eye=new Vector3(0,-.7,1.56)
  const hit=handContacts({camera:{position:eye},multiplayer:{avatars:new Map([['otra',{root}]])}})
  for(const [crouch,z] of [[0,1.56],[0,1.17],[1,.94],[1,.58]]){
    root.crouch=crouch
    const from=new Vector3(0,-.3,z),through=new Vector3(0,.2,z)
    const result=hit(through,.04,from)
    assert.equal(result.object.userData.surface,'cloth')
    assert(result.point.y<-.14)
    assert.equal(hit(from,.04,result.point.clone()),null)
    assert.equal(hit(new Vector3(.55,0,z),.04,from),null)
    root.visible=false
    assert.equal(hit(through,.04,from),null)
    root.visible=true
  }
})
