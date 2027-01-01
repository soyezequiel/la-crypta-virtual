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
    if(url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')}
    if(/\.(webp|png|jpg)/.test(url))return {format:'module',shortCircuit:true,source:'export default ""'}
    if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(readFileSync(new URL(url),'utf8'))}
    return next(url,ctx)
  }
})

const {kitchen}=await import('../src/kitchen.js')
const {frontPassage}=await import('../src/front-passage.js')
const {rearBathroom}=await import('../src/rear-bathroom.js')
const {powderRoom}=await import('../src/powder-room.js')
const {bathProps}=await import('../src/bath-props.js')
const {houseActions}=await import('../src/house-actions.js')
const {Doors}=await import('../src/doors.js')
const {firstHit}=await import('../src/interaction-geometry.js')
const {indexWorld}=await import('../src/multiplayer/world.js')
const {advance,collider,surroundings}=await import('../src/bottle-collisions.js')
const {openings}=JSON.parse(readFileSync(new URL('../public/house.json',import.meta.url)))
const V=T.Vector3
// Skip rasterizing labels. Geometry, pose changes and contacts use Three.js.
globalThis.Path2D=class{}
const ctx=new Proxy({},{get(_,key){return key==='measureText'?()=>({width:77}):()=>ctx}})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
globalThis.matchMedia=()=>({matches:true})
const scene=new T.Scene(),home={clusters:[],controls:[],frames:[],taps:[],night:{value:0}}
powderRoom(scene,home)
frontPassage(scene,home)
rearBathroom(scene,home)
bathProps(scene,home)
home.bottles=home.portables
const doors=new Doors(home.clusters,openings)
doors.neon={}
const walker={camera:new T.PerspectiveCamera(),doors}
const sounds=[]
const actions=houseActions(scene,home,walker,{contact(k){sounds.push(k)},coffee(k){sounds.push(k)},enable(){}})
const tick=()=>actions.update(100,.05)
const hand={position:new V(),quaternion:new T.Quaternion(),indexTip:new V(),visible:true}

test('The three lids follow the hand and each flush fires once per stroke',()=>{
  assert.equal(home.wcs.length,3)
  for(const wc of home.wcs){
    const start=wc.progress
    const {cover}=wc
    walker.camera.position.copy(cover.position).add(new V(0,-.4,.7))
    const v=wc.offset.clone().applyQuaternion(cover.quaternion)
    hand.indexTip.copy(cover.position).add(v)
    const lift=actions.grab(hand)
    assert.ok(lift)
    const axis=new V()
    axis[wc.axis]=1
    v.applyAxisAngle(axis,wc.angle*(.5-start)*1.4)
    hand.indexTip.copy(cover.position).add(v)
    lift.move()
    assert.ok(Math.abs(wc.progress-(start?.3:.7))<1e-6)
    lift.release()
    for(let i=0;i<6;i++)tick()
    assert.equal(wc.progress,1-start)
    hand.indexTip.copy(wc.flush)
    walker.camera.position.copy(wc.flush).add(new V(0,-.4,.7))
    const flush=actions.grab(hand)
    const n=sounds.length
    flush.move()
    assert.equal(sounds.length,n)
    if(wc.button)hand.indexTip.x+=.018
    else hand.indexTip.z-=.08
    flush.move()
    flush.move()
    assert.deepEqual(sounds.slice(n),['water'])
    flush.release()
    assert.equal(wc.pulling,false)
    assert.equal(wc.time,2.6)
  }
})

test('La cadena admite un tirón a distancia y vuelve a la vertical',()=>{
  const wc=home.wcs.find(w=>w.chain)
  for(let i=0;i<60;i++)tick()
  const rest=wc.flush.clone(),pivot=wc.chain.position.clone()
  walker.camera.position.copy(rest).add(new V(0,-1.1,.72))
  const indexTip=rest.clone().add(new V(0,-.8,.03))
  const grip=actions.grab({indexTip,ray:new T.Ray(indexTip,rest.clone().sub(indexTip).normalize())})
  assert.ok(grip)
  const n=sounds.length
  indexTip.x-=.28
  indexTip.z-=.08
  grip.move()
  grip.move()
  assert.deepEqual(sounds.slice(n),['water'])
  assert.ok(wc.chain.position.equals(pivot))
  assert.ok(wc.flush.x<rest.x-.27)
  grip.release()
  tick()
  assert.ok(wc.flush.x<rest.x-.2)
  for(let i=0;i<120;i++)tick()
  assert.ok(wc.flush.distanceTo(rest)<.001)
})

test('La canilla sigue el mando real aunque el guante quede sujeto a la cruz',async()=>{
  const {turnValve}=await import('../src/plumbing.js')
  for(const tap of home.faucets){
    const v=tap.valves[0]
    const h={controllerOrientation:new T.Quaternion(),controllerPosition:v.point.clone()}
    const grip=turnValve(v,h),point=new V(),across=new V(),normal=new V()
    h.controllerOrientation.setFromAxisAngle(v.axis,-1.19)
    grip.move()
    h.fixtureGrip.gripPose(point,across,normal)
    assert.ok(point.equals(v.point)&&Math.abs(across.dot(normal))<1e-6)
    assert.ok(v.value>.99)
    h.controllerOrientation.identity()
    grip.move()
    grip.release()
    assert.equal(v.value,0)
    assert.equal(h.fixtureGrip,undefined)
  }
})

test('Upper valves are regulated by hand or touch. A glass fills only beneath the stream',()=>{
  assert.equal(home.faucets.length,6)
  const tap=home.faucets[0],valve=tap.valves[0]
  walker.camera.position.copy(valve.point).add(new V(-.4,0,.7))
  hand.indexTip.copy(valve.point)
  const grip=actions.grab(hand)
  hand.quaternion.setFromAxisAngle(valve.axis,-.59)
  grip.move()
  grip.release()
  assert.ok(Math.abs(valve.value-.5)<.01)
  const b=home.bottles.find(b=>b.glass)
  b.group.position.copy(tap.outlet).add(new V(.15,0,-.07))
  tick()
  assert.equal(b.liquid.volume,0)
  b.group.position.x-=.15
  tick()
  const half=b.liquid.volume
  assert.ok(half>0)
  const drag=actions.touchValve(valve,{clientX:80,clientY:130})
  drag.move({clientX:80,clientY:5})
  drag.release()
  assert.equal(valve.value,1)
  tick()
  assert.ok(b.liquid.volume>half*2.9)
  const full=b.liquid.volume
  actions.use({valve})
  tick()
  assert.equal(b.liquid.volume,full)
  assert.equal(tap.stream.visible,false)
  assert.equal(valve.control.set(2),false)
})

const room={clusters:[],night:home.night,bottles:[],taps:[],chairs:[],frames:[],wcs:[]}
kitchen(scene,room,{})

test('The metal wall plate, kitchen tile trim and appliance edges have separate depth planes',()=>{
  // Probe the former overlapping surfaces over an 8 mm span, away from shared triangle edges.
  for(const [name,axis,x,y,z] of [
    ['Baño de cortesía',0,9.987,8.601,4.716],
    ['Cocina · azulejos',0,7.665,15.085,3.43],
    ['Puerta de microondas',0,7.147,15.32,4.835],
    ['Cocina y hornos',1,9.8,15.172,3.444]
  ]){
    const d=new V().setComponent(axis,-1)
    const ray=new T.Raycaster(new V(x,y,z).addScaledVector(d,-.004),d,0,.008)
    const meshes=home.clusters.concat(room.clusters).map(c=>c.m).filter(m=>m.name.startsWith(name))
    meshes.forEach(m=>m.updateWorldMatrix(true,false))
    const hits=ray.intersectObjects(meshes,false)
    assert.ok(hits.length,name)
    for(let i=1;i<hits.length;i++)assert.ok(hits[i].distance-hits[i-1].distance>.0004,name)
  }
})

test('Each kitchen glass clears the counter, reaches the faucet and fills from either side',()=>{
  assert.equal(room.faucets.length,2)
  assert.equal(room.panes.length,6)
  const sink=houseActions(scene,room,walker,{contact(){},coffee(){},enable(){}})
  const wall=room.panes.find(p=>!p.side)
  const ball={group:new T.Group(),mode:'free',h:.056,r:.028,mass:.42,
    strike:room.strikeProp,spin:new V(),velocity:new V(0,5,0)}
  ball.group.position.copy(wall.m.position).add(new V(.08,-.34,0))
  collider(ball)
  advance(ball,.08,surroundings(room.clusters,doors),[],()=>{})
  assert.equal(wall.broken,true)
  assert.equal(room.panes.filter(p=>p.broken).length,1)
  room.resetFixtures()
  assert.equal(wall.broken,false)
  const glasses=home.portables.filter(b=>b.glass)
  room.bottles.push(...glasses)
  for(const [i,tap] of room.faucets.entries()){
    const glass=glasses[i]
    const ray=new T.Raycaster(glass.home,new V(0,0,-1),0,.1)
    const support=firstHit(ray,room.clusters)
    assert.ok(Math.abs(support.distance-glass.h/2)<.003)
    const valve=tap.valves[0]
    walker.camera.position.copy(valve.point).add(new V(.76,0,.5))
    hand.quaternion.identity()
    hand.indexTip.copy(valve.point)
    const grip=sink.grab(hand)
    hand.quaternion.setFromAxisAngle(new V(1,0,0),-1.4)
    grip.move()
    grip.release()
    assert.equal(valve.value,1)
    for(const side of [-1,1]){
      const p=glass.group.position.copy(tap.outlet).add(new V(0,side*.013,-.085))
      for(const z of [-.05,0,.05]){
        ray.ray.origin.copy(p)
        ray.ray.origin.z+=z
        ray.ray.direction.set(1,0,0)
        ray.far=.48
        assert.ok(!firstHit(ray,room.clusters))
      }
      const initial=glass.liquid.volume
      sink.update(100,.05)
      assert.ok(glass.liquid.volume>initial)
    }
    sink.use({valve})
  }
})

test('Window opening reaches the outside, panes break individually, and reset restores collision',()=>{
  assert.equal(home.panes.length,8)
  const nearby=surroundings(home.clusters,doors)
  for(const pane of home.panes){
    const p=pane.m.position.clone()
    p.z=pane.side||p.y<1?7.755:7.564
    p[pane.side?'y':'x']+=.063
    const n=pane.side?new V(1,0,0):new V(0,p.y>10?-1:1,0)
    const ray=new T.Raycaster(p.clone().addScaledVector(n,.28),n.clone().negate(),0,.68)
    const body={group:{position:p},mode:'free',h:.14,r:.033,mass:.3}
    assert.ok(nearby(body).some(f=>f.surface==='glass'&&f.bounds.intersectsBox(pane.bounds)))
    assert.ok(firstHit(ray,home.clusters))
    assert.equal(home.strikeProp(body,2,p,n),false)
    assert.equal(home.strikeProp(body,5,p,n),true)
    assert.equal(home.panes.filter(x=>x.broken).length,1)
    assert.equal(home.strikeProp(body,5,p,n),false)
    assert.equal(nearby(body).some(f=>f.surface==='glass'&&f.bounds.intersectsBox(pane.bounds)),false)
    assert.ok(!firstHit(ray,home.clusters),pane.control.id)
    home.resetFixtures()
    assert.ok(firstHit(ray,home.clusters))
  }
  assert.equal(sounds.filter(s=>s==='shatter').length,8)
})

test('Soap pump returns, paper extends and tears. Stock is restored locally',()=>{
  const {soap,paper}=home
  hand.indexTip.copy(soap.point())
  assert.equal(actions.press(hand),true)
  assert.equal(soap.push(),false)
  for(let i=0;i<12;i++)tick()
  assert.equal(soap.push(),true)
  hand.indexTip.copy(paper.point())
  const start=hand.indexTip.clone()
  assert.ok(actions.press(hand))
  hand.indexTip.z-=.09
  actions.press(hand)
  assert.ok(paper.point().z<start.z-.1)
  hand.indexTip.z-=.16
  actions.press(hand)
  assert.ok(paper.point().distanceTo(start)<1e-7)
  home.resetFixtures()
  assert.equal(soap.push(),true)
})

test('Five independent double doors have separate world IDs, travel and gate light',()=>{
  const pairs=doors.list.filter(d=>d.legacyId)
  assert.equal(pairs.length,5)
  const {ids}=indexWorld({doors,home,bottles:{items:home.portables,chairs:[]},cafe:{body:{}},
    table:{},pc:{},monument:{},layout:{},smoke:{},sound:{}})
  for(const c of home.controls)assert.ok(ids.get(c)?.startsWith('fixture/'))
  for(const d of pairs){
    assert.equal(ids.get(d),'door/'+d.legacyId)
    assert.notEqual(ids.get(d),ids.get(d.twin))
    const initial=d.twin.t
    doors.operate(d)
    doors.step(2,new V(-5,-5,0))
    assert.equal(d.twin.t,initial)
    assert.equal(d.t,1-initial)
    if(d===doors.list[1])assert.equal(doors.light.value[1],.5)
  }
})

test('Both gloves stay on the moving street lever while the controller drives the hinge',async()=>{
  const {trackedHand}=await import('../src/xr/tracking.js')
  const {fixture}=await import('../src/pieces.js')
  for(const side of ['left','right']){
    const scene=new T.Scene(),gates=new Doors([],openings)
    gates.handles(scene,{clusters:[]},fixture)
    const d=gates.list.find(d=>d.parts[0].id==='streetL')
    const lever=d.parts[0].meshes.find(m=>m.lever).m
    const camera={position:new V(1.67,-5.15,1.56)}
    const hand=trackedHand(scene,side,{camera,doors:gates,solids:[]})
    const source={gripSpace:{},targetRaySpace:{},gamepad:{buttons:[{pressed:true}]}}
    const matrix=new T.Matrix4(),origin=new T.Matrix4()
    const frame={getPose:()=>({transform:{matrix:matrix.elements}})}
    const update=(x,y,z,t)=>{
      matrix.makeTranslation(x,y,z)
      hand.update(frame,null,origin,source,t)
    }
    update(1.62,-5.66,1.045,0)
    assert.ok(gates.grasp(camera,hand))
    for(const [i,y] of [-5.38,-5.38,-5.57].entries()){
      update(1.49,y,.945,i*50+10)
      gates.drag.move()
      gates.step(.05,camera.position)
      update(1.49,y,.945,i*50+30)
      assert.ok(d.t>.05&&d.press>.6)
      const centre=new V(-.063,.111,0).applyMatrix4(lever.matrix)
      const palm=new V(side==='left'?.018:-.018,0,-.033).applyQuaternion(hand.quaternion).add(hand.position)
      assert.ok(centre.distanceTo(palm)<1e-6)
      assert.ok(hand.position.distanceTo(hand.controllerPosition)>.05)
      const stop=d.stop
      gates.drag.move()
      assert.equal(d.stop,stop)
    }
    gates.releaseGrip()
    update(1.49,-5.57,.945,180)
    assert.ok(hand.position.equals(hand.controllerPosition))
    hand.dispose()
  }
})

test('The handle follows the wrist, springs back, and a freed gate accepts a shoulder push',()=>{
  const gates=new Doors(),d=gates.list[1],p=d.parts[0],far=new V(0,0,1.56)
  const h={position:new V(p.x+p.dx-.116,p.y-p.radius+.143,1.045),side:'right',ray:new T.Ray()}
  const start=h.position.clone()
  const eye=start.clone().add(new V(0,-.41,.4))
  assert.ok(gates.grasp({position:eye},h))
  h.position.z-=.042
  h.position.y+=.27
  gates.drag.move()
  gates.step(.08,eye)
  assert.ok(d.press>.75)
  assert.ok(d.t>.1)
  gates.releaseGrip()
  gates.step(.3,eye)
  assert.equal(d.press,0)
  const parked=d.t,angle=parked*parked*(3-2*parked)*Math.PI/2
  const edge=new V(p.x+.66*Math.cos(angle),p.y+.66*Math.sin(angle),0)
  const n=new V(Math.sin(angle),-Math.cos(angle),0)
  const from=edge.clone().addScaledVector(n,p.radius+.002)
  const into=edge.addScaledVector(n,p.radius-.018)
  gates.push(from,into.x,into.y,10)
  const stop=d.stop
  assert.ok(stop>parked)
  gates.step(.04,far)
  assert.ok(d.t>parked&&d.t<stop)
  for(let i=0;i<20;i++)gates.step(.04,far)
  assert.equal(d.t,stop)
  assert.equal(d.twin.t,0)
})

test('Concurrent opposite grips and late join replay independent angles and the valve setting',async()=>{
  const {beginSession}=await import('../src/multiplayer/session.js')
  const {generateSecretKey,finalizeEvent}=await import('nostr-tools/pure')
  const {authorize}=await import('../src/multiplayer/identity.js')
  const {share}=await import('../src/multiplayer/shared.js')
  const {control}=await import('../src/plumbing.js')
  const topic='test-house-fixtures'
  async function create(){
    const key=generateSecretKey()
    const identity=await authorize(topic,{signEvent:e=>finalizeEvent(e,key)})
    const gates=new Doors(),home={taps:[],night:{}},bottles={chairs:[],items:[]}
    gates.neon={}
    const valve=control(home,'valve',0,n=>Number.isFinite(n)&&n>=0&&n<=1,n=>{home.flow=n})
    const game={doors:gates,home,bottles,viewer:{resetView(){}},wake(){}}
    const index=indexWorld({...game,cafe:{body:{}},table:{},pc:{},monument:{},layout:{},smoke:{},sound:{}})
    const lab={topic,identity,game,valve,generation:'initial',mesh:{broadcast(){},publish(){}},
      ...index,status(){},trace(){}}
    beginSession(lab)
    share(lab)
    lab.synced('first')
    return lab
  }
  const clients=await Promise.all([create(),create(),create()])
  try{
    const [a,b,late]=clients
    const left=a.game.doors.list[1],right=b.game.doors.list[1].twin
    for(const [client,d,t] of [[a,left,.22],[b,right,.77]]){
      assert.ok(client.game.doors.reserve(d))
      client.game.doors.drag={door:d}
      d.t=d.stop=t
      d.open=t>=.5
      const id=client.ids.get(d)
      client.shared.push(id,client.shared.adapters.get(id).read())
    }
    for(const [from,to,d] of [[a,b,left],[b,a,right]]){
      const peer=from.identity
      to.message({id:peer.session,account:peer.account},from.shared.leases.get(from.ids.get(d)).frame)
      assert.equal(to.shared.leases.size,2)
    }
    a.game.doors.drag=b.game.doors.drag=null
    assert.equal(a.game.doors.onIntent(left),true)
    assert.equal(b.game.doors.onIntent(right),true)
    assert.ok(a.valve.set(.67))
    const replay=[...a.shared.log.events.values(),...b.shared.log.events.values()]
    for(const lab of [a,b,late]){
      for(const event of replay.toReversed())lab.shared.log.receive(event)
      const gate=lab.game.doors.list[1]
      assert.equal(gate.stop,.22)
      assert.equal(gate.twin.stop,.77)
      assert.equal(lab.game.home.flow,.67)
      lab.shared.restore(true)
      assert.equal(lab.game.home.flow,0)
      assert.equal(gate.stop,.22)
    }
  }finally{clients.forEach(l=>l.disconnect())}
})
