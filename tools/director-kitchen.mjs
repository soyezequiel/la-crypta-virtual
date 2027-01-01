import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import * as T from 'three'
registerHooks({
  resolve(id,ctx,next){
    if(id.startsWith('.')&&!/\.[a-z0-9]+(?:\?.*)?$/.test(id))id+='.js'
    return next(id,ctx)
  },
  load(url,ctx,next){
    if(url.endsWith('/wall-network.js'))return {format:'module',shortCircuit:true,source:'export const guest=()=>null'}
    if(url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')}
    if(/\.(webp|png|jpg)/.test(url))return {format:'module',shortCircuit:true,source:'export default ""'}
    if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(readFileSync(new URL(url),'utf8'))}
    return next(url,ctx)
  }
})

const V=T.Vector3
// Skip rasterizing labels. Geometry, pose changes and contacts use Three.js.
globalThis.Path2D=class{}
const ctx=new Proxy({},{get(_,key){return key==='measureText'?()=>({width:77}):()=>ctx}})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
globalThis.matchMedia=()=>({matches:true})

const {kitchen}=await import('../src/kitchen.js')
const {kitchenActions,useKitchenHand}=await import('../src/kitchen-actions.js')
const {coffeeProps,onTable}=await import('../src/loose-props.js')
const {bathProps}=await import('../src/bath-props.js')
const {lowerPassage}=await import('../src/lower-passage.js')
const {advance,collider}=await import('../src/bottle-collisions.js')
const {Walker}=await import('../src/walk.js')
const {bottleControls}=await import('../src/bottles.js')
const {effectSamples}=await import('../src/contact-sounds.js')
const {firstHit}=await import('../src/interaction-geometry.js')
const {fixture}=await import('../src/pieces.js')

const home={clusters:[],controls:[],bottles:[],taps:[],night:{value:0},chairs:[]}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),doors={revision:0}
lowerPassage(scene,home)
kitchen(scene,home,{})
coffeeProps(scene,home)
bathProps(scene,home)
home.bottles.push(...home.portables)
const sounds=[],sound={enable(){},contact(k){sounds.push(k)},coffee(k){sounds.push(k)}}
const walker={camera,doors,yaw:0,pitch:0,turn:0,level:95}
const kitchenKit=kitchenActions(scene,home,walker,sound)
const api=key=>home.kitchenParts.find(p=>p.key===key)
const tick=(n=11)=>{for(let i=0;i<n;i++)kitchenKit.update(.04)}
const toggle=key=>{assert.ok(api(key).activate());tick()}
const pc=point=>{
  const ray=new T.Ray(camera.position.clone(),point.clone().sub(camera.position).normalize())
  return kitchenKit.target((p,r)=>ray.distanceToPoint(p)<r)
}
const hand=(b,side)=>({side,position:b.group.position.clone(),quaternion:new T.Quaternion(),
  velocity:new V(),spin:new V(),ray:new T.Ray(b.group.position.clone(),new V(0,1,0)),resetMotion(){}})
const byName=name=>home.bottles.filter(o=>o.name===name)
const cup=byName('Taza roja')[0]
const bottles=home.bottles.filter(b=>b.neck&&b.home.z<1.5)
const stock=home.bottles.filter(b=>b.neck&&b.home.y===16.817)
const glasses=byName('Vaso').filter(o=>o.home.z<1)
const tray=home.racks[2]
function element(){
  return {dataset:{},classList:{toggle(){}},toggleAttribute(){},append(){},firstElementChild:{},lastChild:{},firstChild:{},
    getAttribute(){},setAttribute(){},style:{setProperty(){}},children:Array.from({length:8},()=>({firstElementChild:{}}))}
}
document.querySelector=element
document.createElement=element
const cafe={state:'empty',body:{h:.088,r:.04,shape:[[0,.04]],group:new T.Group()},atCup(){return false}}
const controls=bottleControls(home,walker,sound,()=>{},cafe,home.clusters)
scene.updateMatrixWorld(true)

test('#025 apertura, carga y ciclo del microondas con interrupción',()=>{
  const start=api('heat'),door=api('microwave')
  camera.position.set(7.69,15.456,4.96)
  assert.equal(pc(door.point).kitchen,door)
  assert.equal(pc(start.point).kitchen,start)
  assert.equal(start.activate(),false)
  toggle('microwave')
  assert.ok(home.putAway(cup,new T.Ray(camera.position,new V(-1,0,-.15).normalize()),camera.position))
  assert.equal(start.activate(),false)
  toggle('microwave')
  assert.ok(cup.covered())
  assert.ok(start.activate())
  tick(18)
  assert.ok(cup.temperature>20)
  toggle('microwave')
  const interrupted=cup.temperature
  tick(20)
  assert.equal(cup.temperature,interrupted)
  toggle('microwave')
  assert.ok(start.activate())
  tick(130)
  assert.ok(cup.temperature>interrupted+45)
  toggle('microwave')
  assert.equal(cup.covered(),false)
  assert.equal(controls.aim(hand(cup,'left'),true),cup)
  controls.reset(cup)
  toggle('microwave')
})

test('#026 tapa de freezer, botellas iniciales e intercambio con la despensa',()=>{
  assert.equal(stock.length,3)
  camera.position.set(7.81,16.391,4.9)
  assert.ok(stock[0].covered())
  toggle('freezer')
  assert.equal(controls.aim(hand(stock[0],'right'),true),stock[0])
  stock[0].group.position.set(7.89,16.41,4.462)
  const other=bottles[0]
  other.group.position.set(7.98,16.86,4.32)
  assert.ok(home.putAway(other,null,camera.position))
  toggle('freezer')
  assert.equal(stock[0].covered(),false)
  assert.ok(other.covered())
  toggle('freezer')
  assert.equal(other.covered(),false)
  assert.ok(other.group.position.distanceTo(stock[1].group.position)>.1)
  assert.equal(home.bottles.filter(b=>b===other).length,1)
  controls.reset(stock[0])
  assert.ok(stock[0].group.position.distanceTo(other.group.position)>.1,'R superpuso dos botellas')
  controls.reset(other);controls.reset(stock[0]);toggle('freezer')
})

test('#025 y #026 operar con la mano libre sin accionar con una mano ocupada',()=>{
  const house={
    target(hand,touch){
      return kitchenKit.target((p,r)=>(touch?hand.indexTip.distanceTo(p):hand.ray.distanceToPoint(p))<r)
    },
    use(hit){return kitchenKit.use(hit.kitchen)}
  }
  for(const [key,body] of [['microwave',cup],['freezer',bottles[0]]]){
    const part=api(key)
    for(const side of ['left','right']){
      const hand1=hand(body,side),hand2=hand(body,side==='left'?'right':'left')
      hand1.source={};hand2.source={}
      walker.xrGrip=hand1
      const holding={hand:hand1,source:hand1.source,body}
      assert.ok(controls.take(body))
      hand1.indexTip=hand2.indexTip=part.point.clone()
      assert.equal(useKitchenHand(house,holding,hand1,true),false)
      assert.equal(useKitchenHand(house,holding,{...hand1},true),false)
      assert.equal(useKitchenHand(house,{...holding,secondary:{hand:hand2}},hand2,true),false)
      assert.equal(part.open,false)
      assert.ok(useKitchenHand(house,holding,hand2,true));tick()
      assert.ok(part.open&&controls.held===body)
      hand2.ray.origin.copy(part.point).add(new V(.26,0,0));hand2.ray.direction.set(-1,0,0)
      assert.ok(useKitchenHand(house,holding,hand2,false));tick()
      assert.ok(!part.open&&controls.held===body)
      controls.reset(body);walker.xrGrip=null
    }
  }
})

test('#027 profundidad en el costado de la cubierta y borde de las bandejas',()=>{
  const meshes=home.clusters.filter(c=>c.m.name==='Cocina y hornos').map(c=>c.m)
  for(const dx of [-.04,0,.04]){
    const ray=new T.Raycaster(new V(9.771+dx,15.12,4.476),new V(0,1,0),0,.07)
    const hits=ray.intersectObjects(meshes,false)
    assert.ok(hits.length>=2)
    assert.ok(hits[1].distance-hits[0].distance>.0007)
  }
})

test('#028 las dos puertas conservan despejado el recorrido de sus manijas',()=>{
  const shelf=new T.Box3(new V(8.746,14.88,3.42),new V(9.043,15.02,4.828))
  for(const key of ['fridge1','fridge-1']){
    const part=api(key)
    part.activate()
    for(let i=0;i<45;i++){
      part.move(.01)
      assert.ok(shelf.distanceToPoint(part.point)>.064)
      for(const {cluster:{m}} of part.pieces){
        const p=new V(),v=m.geometry.attributes.position
        for(let j=0;j<v.count;j++)assert.ok(!shelf.containsPoint(p.fromBufferAttribute(v,j).applyMatrix4(m.matrixWorld)))
      }
    }
    toggle(key)
  }
})

test('#029 el rincón queda libre también al cargar el mapa anterior',()=>{
  assert.equal(home.clusters.some(({m})=>/Frigobar|Cafetera de cocina/.test(m.name)),false)
  const nav=new Walker(camera,readFileSync(new URL('../public/walk.bin',import.meta.url)),doors)
  doors.blocks=()=>false
  assert.equal(nav.height(9.34,13.77,95),95)
  assert.ok(nav.headroom(9.34,13.77,95)>1.9)
  assert.equal(nav.height(9.88,13.77,95),null)
})

test('#030 los dos termos sirven desde el pico, solo acertando al mate',()=>{
  const {mate}=home
  assert.equal(byName('Termo').length,2)
  for(const b of byName('Termo')){
    const volume=b.liquid.volume,fill=mate.fill
    b.mode='held';b.group.rotation.x=1.43
    b.group.position.copy(mate.home).sub(b.spout.clone().applyQuaternion(b.group.quaternion))
    b.group.position.z+=.19
    tick(1)
    assert.ok(mate.water.visible&&mate.fill>fill)
    b.liquid.update(.04,b.group.quaternion,b.velocity,0,b.draw)
    assert.ok(b.liquid.volume<volume)
    const after=mate.fill
    b.group.position.y+=.25;tick(1)
    assert.equal(mate.fill,after)
    b.group.rotation.x=0;b.draw=0;tick(1)
    assert.equal(b.draw,0)
    controls.reset(b)
  }
})

test('#031 cada hoja arrastra el vidrio y deja libre su vano sin bajar sobre la canilla',()=>{
  const center=new V(6.73,14.055,5.11)
  for(const s of [-1,1]){
    const leaf=api('window'+s)
    const {cluster}=leaf.pieces[0]
    const p=cluster.m.position.clone()
    const ray=new T.Raycaster(center.clone().add(new V(.35,s*.245,0)),new V(-1,0,0),0,.48)
    assert.ok(firstHit(ray,home.clusters))
    toggle('window'+s)
    assert.ok(cluster.m.position.x>p.x+.22)
    assert.ok(cluster.bounds.min.z>4.52)
    assert.ok(!firstHit(ray,home.clusters))
  }
  for(const s of [-1,1])toggle('window'+s)
})

test('#033 y #034 escurridor independiente, utensilios portátiles y paraguas apoyado',()=>{
  for(const name of ['Pava eléctrica','Taza del escurridor','Cuchara','Taza roja','Cuenco','Olla de tres patas']){
    const items=byName(name)
    assert.equal(items.length,name==='Cuenco'?3:1)
    for(const b of items){
      assert.ok(controls.take(b));assert.equal(b.mode,'held')
      assert.ok(controls.release('throw',.76));assert.equal(b.mode,'free')
      controls.reset(b)
    }
  }
  const glass=home.bottles.find(b=>b.glass&&b.home.y>16)
  glass.onHit(.95,'stone');assert.equal(glass.mode,'home')
  glass.onHit(5.4,'stone');assert.equal(glass.mode,'broken')
  controls.reset(glass)
  const beam=new T.Raycaster(new V(8.698,13.151,3.36),new V(0,0,1),0,.095)
  const entry=home.clusters.filter(c=>c.m.name==='Rincón de entrada')
  assert.ok(firstHit(beam,entry))
})

test('#083 dos manos independientes, dos superficies detalladas, cambio de botella y materiales',()=>{
  assert.ok(bottles.length>=28)
  const [a,b,c]=bottles.filter(b=>b.surface==='plastic'&&b.home.y<.52)
  const glass=bottles.find(o=>o.surface==='glass')
  assert.ok(!!glass.parts&&!a.parts)
  assert.equal(home.racks.length,7)
  camera.position.set(4.53,1.05,1.4)
  const h=walker.xrGrip=hand(a,'left')
  const second=hand(b,'right')
  assert.ok(controls.take(a))
  assert.equal(controls.takeSecond(second,true)?.name,b.name)
  assert.equal(b.mode,'held')
  assert.equal(controls.takeSecond(hand(c,'right'),true),undefined)
  const volume=b.liquid.volume
  let details=0
  for(const o of [a,b,c]){
    const update=o.liquid.update
    o.liquid.update=(...args)=>{details++;return update(...args)}
    o.moving=true
  }
  controls.update(.012,false,true)
  assert.equal(details,2)
  controls.releaseHand(false,true)
  assert.equal(controls.carrying,b)
  assert.equal(walker.xrGrip,second)
  assert.equal(a.mode,'free')
  assert.equal(controls.takeSecond(hand(c,'left'),true)?.name,c.name)
  assert.equal(b.liquid.volume,volume)
  controls.releaseHand(true,true)
  assert.equal(controls.carrying,b)
  assert.equal(c.mode,'free')
  controls.release('release',0,second)
  for(const o of [a,b,c])controls.reset(o)
  walker.xrGrip=null
  const rack=home.racks[3]
  assert.ok(rack.store(a,new T.Ray(rack.home,new V(0,0,1))))
  assert.equal(a.carrier,rack)
  rack.group.position.x-=.35;rack.mode='held';rack.onMotion()
  assert.ok(a.group.position.distanceTo(rack.group.position)<.29)
  assert.ok(controls.take(a))
  assert.equal(a.carrier,null)
  controls.reset(a);controls.reset(rack)
  assert.equal(h.side,'left')
})

test('#084 devolver cada vaso al único hueco libre, también con el cajón trasladado',()=>{
  for(const [i,g] of glasses.entries()){
    camera.position.set(4.68,2.92,1.4)
    const initial=g.group.position.clone()
    assert.equal(g.carrier,tray)
    assert.ok(controls.take(g))
    if(i%2){
      walker.xrGrip=hand(g,'left')
      assert.ok(controls.release('release',0,walker.xrGrip))
      walker.xrGrip=null
    }else{
      camera.lookAt(tray.group.position)
      camera.updateMatrixWorld()
      assert.ok(controls.release('interact'))
    }
    assert.ok(g.carrier===tray,'faltó el hueco '+i)
    assert.ok(g.group.position.distanceTo(initial)<.0001)
  }
  tray.mode='held'
  tray.group.position.x+=.25
  tray.group.rotation.z=.7
  tray.onMotion()
  const g=glasses[3],p=g.group.position.clone()
  tray.mode='rest'
  assert.ok(controls.take(g))
  assert.ok(controls.release('release',0,hand(g,'right')))
  assert.ok(g.carrier===tray&&g.group.position.distanceTo(p)<.0001)
  controls.reset(tray)
  for(const g of glasses)controls.reset(g)
  const [a,b]=glasses
  tray.removeItem(a);tray.removeItem(b)
  a.group.position.x+=.36
  b.group.position.copy(a.home)
  assert.ok(tray.store(b))
  controls.reset(a)
  assert.ok(a.group.position.distanceTo(b.group.position)>.064,'R superpuso dos vasos')
  controls.reset(tray)
  for(const g of glasses)controls.reset(g)
})

test('#084 dieciocho vasos comparten geometría, se levantan y vuelcan sin duplicados',()=>{
  assert.equal(glasses.length,18)
  assert.equal(new Set(glasses.map(b=>b.group.children[0].geometry)).size,1)
  assert.equal(new Set(glasses.map(b=>b.group.children[0].material)).size,1)
  const glass=glasses[4]
  camera.position.set(4.719,2.915,1.367)
  assert.ok(controls.take(glass))
  glass.onHit(.7,'tile')
  assert.ok(glass.group.visible)
  controls.reset(glass)
  tray.mode='held';tray.group.rotation.x=1.51
  tray.onMotion()
  assert.ok(glasses.every(b=>!b.carrier&&b.mode==='free'))
  glass.onHit(5.1,'tile')
  assert.equal(glass.mode,'broken')
  assert.ok(glass.parts.every(p=>p.group.visible))
  controls.reset(tray)
  for(const b of glasses)controls.reset(b)
  assert.equal(glasses.filter(b=>b.carrier===tray).length,18)
  assert.ok(glass.parts.every(p=>!p.group.visible))
})

test('#092 se ve el derrame hasta la mesa y la taza duerme sin giro de pie y de lado',()=>{
  const mug=byName('Café')[0]
  const top=fixture(scene,home,'Mesa',[0,0,0],0,5,[1,1,1],[1,1,1])
  top.box([3.478,13.913,4.465],[1,1,.04],0xddbf82)
  top.build()
  const volume=mug.liquid.volume
  mug.group.position.z=4.8;mug.group.rotation.x=1.76
  for(let i=0;i<7;i++)mug.liquid.update(.016,mug.group.quaternion,mug.velocity)
  const jet=scene.children.find(o=>o.visible&&o.material?.color?.getHex()===0x692e13&&o.scale.z<1)
  assert.ok(jet)
  assert.ok(Math.abs(jet.position.z-jet.scale.z/2-4.485)<.003)
  assert.ok(mug.liquid.volume<volume&&mug.liquid.volume>0)
  mug.group.rotation.x=0
  tick(5)
  assert.equal(jet.visible,false)
  mug.group.rotation.x=Math.PI
  for(let j=0;j<180;j++)mug.liquid.update(.016,mug.group.quaternion,mug.velocity)
  assert.equal(mug.liquid.volume,0)
  for(const hz of [72,90,120])for(const angle of [0,Math.PI/2]){
    controls.reset(mug)
    mug.group.rotation.x=angle;mug.group.position.z=4.556
    mug.velocity.x=.084;mug.spin.x=.77;mug.mode='free'
    for(let i=0;i<hz*2&&mug.mode==='free';i++)advance(mug,1/hz,controls.nearby,[],()=>{})
    assert.equal(mug.mode,'rest')
    const p=mug.group.position.clone(),q=mug.group.quaternion.clone()
    for(let i=0;i<hz*10;i++)controls.update(1/hz,false,true)
    assert.ok(mug.group.position.equals(p)&&mug.group.quaternion.equals(q))
    assert.equal(mug.spin.lengthSq()+mug.velocity.lengthSq(),0)
  }
})

test('#093 bolsa flexible, etiqueta aplicada y tres respuestas sonoras',()=>{
  const bags=byName('Paquete de café')
  assert.equal(bags.length,3)
  for(const b of bags){
    const label=b.group.children.find(m=>m.material.uniforms.hasDecal.value)
    assert.ok(label.geometry.attributes.position.count>50)
    b.mode='held'
    b.onMotion(.1,b,walker)
    assert.ok(b.group.scale.y<.93)
    b.mode='rest';b.onMotion(.1,b,walker)
    assert.equal(b.group.scale.y,1)
    b.onHit(1,'wood')
    assert.equal(sounds.at(-1),'bagSet')
    const count=sounds.length
    b.onMotion(.1,b,walker)
    assert.equal(sounds.length,count)
  }
  for(const k of ['bagSet','bagRustle','coffeeBeans']){
    const samples=effectSamples(k)
    assert.ok(Math.abs(samples.at(-1))<1e-7)
    assert.ok(samples.some(x=>Math.abs(x)>.03))
  }
})

test('#095 tres vasos independientes fuera de la bandeja, incluso tras mover y reponer la mesa',()=>{
  const table=onTable(home,'obelisk')
  const items=byName('Vaso').filter(b=>b.table==='obelisk')
  assert.equal(items.length,3)
  const safe=()=>items.every(b=>b.group.position.y-b.r>8.719&&b.group.position.distanceTo(new V(.664,8.784,4.542))>.086)
  assert.ok(safe())
  table.move(new T.Matrix4().makeTranslation(.204,.363,0),0,false)
  for(const b of items){
    assert.ok(controls.take(b))
    assert.ok(controls.release('return'))
    assert.ok(b.home.equals(b.group.position))
  }
  table.move(new T.Matrix4(),0,false)
  assert.ok(safe())
})

test('#095 las seis fibras y los cuatro botones responden sin agarrar vasos al dibujar',async()=>{
  const {markers}=await import('../src/xr/markers.js')
  const room=new T.Scene(),sent=[]
  const mural={latest:[],publish:async({lines})=>sent.push(lines.map(line=>line[0]))}
  const create=document.createElement
  document.createElement=()=>({getContext:()=>ctx})
  camera.position.set(1.17,8.58,4.93)
  const kit=markers({mural,camera},room)
  document.createElement=create
  const tray=room.getObjectByName('Bandeja de fibras'),ink=room.children.find(m=>m!==tray)
  const h={position:new V(),indexTip:new V(),forward:new V(-1,0,0),quaternion:new T.Quaternion(),
    ray:new T.Ray(),pulse(){},side:'right'}
  const point=p=>{
    h.indexTip.copy(p);h.position.copy(p)
    h.ray.origin.copy(p).setZ(p.z+.16);h.ray.direction.set(0,0,-1)
    assert.ok(!controls.aim(h,true)&&!controls.aim(h))
  }
  const press=async key=>{
    const i=['draw','undo','publish','cancel'].indexOf(key)
    point(tray.localToWorld(new V((i-1.5)*.1035,-.09,.014)))
    assert.equal(kit.button(h,true),key)
    assert.equal(kit.button(h,false),key)
    await kit.use(key)
  }
  try{
    await press('draw')
    for(let i=1;i<=6;i++){
      point(tray.getObjectByName('Fibra '+i).getWorldPosition(new V()))
      const pen=kit.grab(h,false)
      assert.ok(pen)
      h.position.copy(ink.position).setX(.397);h.indexTip.copy(h.position)
      pen.move()
      h.position.y+=.05;h.indexTip.copy(h.position)
      pen.move();pen.release()
    }
    await press('undo');await press('publish')
    assert.equal(sent.length,0)
    await press('publish')
    assert.deepEqual(sent,[[0,1,2,3,4]])
    await press('cancel')
  }finally{kit.dispose()}
})

test('#023 reinstalar el bidón dos veces y soltarlo lejos',()=>{
  const tank=home.taps.find(s=>s.tank.home.y===14.82).tank
  camera.position.set(7.53,14.32,4.94)
  for(let i=0;i<2;i++){
    walker.xrGrip=hand(tank,i?'left':'right')
    assert.ok(controls.take(tank))
    tank.group.position.x+=.16;tank.group.rotation.y=.38
    controls.release('release',0,walker.xrGrip)
    assert.equal(tank.mode,'home')
    assert.ok(tank.group.position.equals(tank.home)&&tank.group.quaternion.equals(tank.rotation))
  }
  controls.take(tank)
  tank.group.position.x+=.61
  controls.release('release',0,walker.xrGrip)
  assert.equal(tank.mode,'free')
  controls.reset(tank);walker.xrGrip=null
})

test('#024 ambas manos regulan cada cruz de las dos piletas sin deslizarse',async()=>{
  const {turnValve}=await import('../src/plumbing.js')
  for(const tap of home.faucets)for(const v of tap.valves)for(const side of ['left','right']){
    const h={side,controllerOrientation:new T.Quaternion(),controllerPosition:v.point.clone()}
    const grip=turnValve(v,h)
    for(const angle of [-.56,-1.21,0]){
      h.controllerOrientation.setFromAxisAngle(v.axis,angle)
      grip.move()
      const point=new V(),across=new V(),normal=new V()
      h.fixtureGrip.gripPose(point,across,normal)
      assert.ok(point.equals(v.point)&&Math.abs(across.dot(normal))<1e-6)
      if(angle===-.56)assert.ok(v.value>0&&v.value<1)
      else if(angle===-1.21)assert.ok(v.value>.99)
      else assert.equal(v.value,0)
    }
    grip.release()
    assert.equal(h.fixtureGrip,undefined)
  }
})

test('Alcance de los 18 vasos, botellas superiores e inferiores y utensilios desde el piso',()=>{
  const nav=new Walker(camera,readFileSync(new URL('../public/walk.bin',import.meta.url)),doors)
  doors.blocks=()=>false
  const missing=[]
  for(const b of [...glasses,...bottles,...home.bottles.filter(o=>o.dish||o.table==='obelisk'||
    ['Cuchara','Pava eléctrica','Olla de tres patas'].includes(o.name))]){
    const {x,y,z}=b.home
    const floor=z<2?10:95
    let ok=false
    outer:for(const height of [1.53,1.04,.67]){
      for(const r of [.48,.82,1.25,1.62]){
        for(let k=0;k<16;k++){
          const a=k*Math.PI/8
          camera.position.set(x+r*Math.cos(a),y+r*Math.sin(a),floor/25-.4+height)
          if(nav.height(camera.position.x,camera.position.y,floor)!==floor)continue
          for(const shift of [0,b.h*.32]){
            const aim=b.home.clone().add(new V(0,0,shift))
            const pointer={ray:new T.Ray(camera.position,aim.sub(camera.position).normalize())}
            if(controls.aim(pointer)===b){ok=true;break outer}
          }
        }
      }
    }
    if(!ok)missing.push([b.name,...b.home.toArray()])
  }
  assert.deepEqual(missing,[])
})
