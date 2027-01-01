import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Ray,Raycaster,Scene,Vector3} from 'three'
import {streetHardware} from '../src/street-hardware.js'
import {streetWalk} from '../src/street-layout.js'

registerHooks({
  resolve(id,ctx,next){
    return next(id==='./house'?'./house.js':id,ctx)
  },
  load(url,ctx,next){
    if(url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')}
    if(url.endsWith('/house.js'))return {format:'module',shortCircuit:true,
      source:"import {readFileSync} from 'node:fs';export async function get(name){return new Response(readFileSync(new URL('../public/'+name,import.meta.url)))}"}
    if(url.endsWith('/street-shade.js'))return {format:'module',shortCircuit:true,source:'export const treeProjection={}'}
    if(url.endsWith('.glsl?raw'))return {format:'module',shortCircuit:true,source:'export default ""'}
    return next(url,ctx)
  }
})
const {streetActions}=await import('../src/street-actions.js')

test('005 · soltar cada tapa a mitad de camino y volver a apuntar al tirador para cerrarla',()=>{
  const camera=new PerspectiveCamera(),scene=new Scene()
  const actions=streetActions(camera,{enable(){},contact(){}})
  const handles=new Map()
  let handle
  streetHardware({scene,actions,add(){},pole(){},box(x,y,z,w,d){
    if(w===.052&&d===.667)handle=new Vector3(x,y,z)
  },flush(name,lid){if(lid)handles.set(lid,handle)}})
  assert.equal(handles.size,2)
  function settle(){for(let i=0;i<24;i++)actions.update(1/30)}
  for(const [lid,local] of handles){
    const side=Math.sign(local.x),base=lid.position.clone()
    camera.position.set(base.x+side*1.44,base.y,1.58)
    const position=lid.localToWorld(local.clone())
    const ray=new Ray(camera.position.clone(),position.clone().sub(camera.position).normalize())
    const grab=actions.grab({position,ray})
    assert.ok(grab)
    position.z+=.3
    grab.move()
    settle()
    assert.ok(Math.abs(Math.abs(lid.rotation.y)-.86)<1e-6)
    grab.release()
    settle()
    assert.ok(Math.abs(lid.rotation.y+side*1.72)<1e-6)
    assert.ok(lid.position.equals(base))
    for(const other of handles.keys())if(other!==lid)assert.equal(Math.abs(other.rotation.y),0)
    camera.lookAt(lid.localToWorld(local.clone()))
    camera.updateMatrixWorld()
    const target=actions.target()
    assert.ok(target?.pivot===lid,'La tapa abierta debe poder seleccionarse desde el mismo lugar')
    actions.toggle(target)
    settle()
    assert.equal(Math.abs(lid.rotation.y),0)
  }
})

test('078 · cada pasada alterna el auto y su voz, incluso tras detenerse dos veces',async()=>{
  const {fleet,vehicles}=await import('../src/vehicles.js')
  const models=await fleet(),road=streetWalk(models),passing=new Scene()
  const roll=vehicles(models,new Scene(),null,{value:0},passing,()=>{},null,null)
  const player={x:12,y:-14.2},voices=[]
  road.complain=(x,id)=>voices.push(id)
  for(const id of [3,4,3]){
    const x=road.traffic(player.x-4.35,player,.05)
    roll(x,road.model)
    const cars=passing.children.filter(m=>m.visible)
    assert.equal(cars.length,1)
    assert.equal(cars[0].geometry,models[id].near)
    assert.equal(cars[0].children[0].geometry,models[id].glass)
    assert.equal(cars[0].material.uniforms.spin.value,x)
    for(let i=0;i<30;i++)road.traffic(null,player,.05)
    player.y=-11
    road.traffic(null,player,.05)
    player.y=-14.2
    for(let i=0;i<40;i++)road.traffic(-72,player,.05)
    assert.equal(road.model,id)
    player.y=-11
    for(let i=0;i<260;i++)road.traffic(null,player,.1)
    assert.equal(road.car,null)
    player.y=-14.2
  }
  assert.deepEqual(voices,[3,3,4,4,3,3])
})

test('106 · la chapa de ambas puertas traseras se desplaza con el vidrio y el panel interior',async()=>{
  const {fleet,vehicles}=await import('../src/vehicles.js')
  const camera=new PerspectiveCamera(),scene=new Scene(),models=await fleet()
  const actions=streetActions(camera,{enable(){},contact(){}})
  vehicles(models,scene,null,{value:0},new Scene(),()=>{},null,null,actions)
  const car=scene.children.find(m=>m.position.x===6.6)
  const original=car.geometry,cast=new Raycaster()
  cast.layers.set(1)
  const marks=[new Vector3(6.16037,-10.19822,.89151),new Vector3(6.16524,-10.13457,.75991)]
  for(const side of [1,-1]){
    const eye=car.worldToLocal(new Vector3(4.92453,-8.98657,1.56))
    eye.y*=side
    camera.position.copy(car.localToWorld(eye))
    const points=marks.map(mark=>{
      const p=car.worldToLocal(mark.clone())
      p.y*=side
      return car.localToWorld(p)
    })
    function hit(point){
      cast.set(camera.position,point.clone().sub(camera.position).normalize())
      return cast.intersectObject(car,false).some(h=>h.point.distanceTo(point)<.004)
    }
    assert.ok(points.every(hit))
    const item=actions.target({ray:cast.ray})
    assert.equal(item.side,side)
    function toggle(){
      actions.toggle(item)
      for(let i=0;i<24;i++)actions.update(1/30)
      car.updateMatrixWorld()
    }
    toggle()
    assert.equal(item.amount,1)
    assert.ok(points.every(p=>!hit(p)),'No debe quedar chapa fija en el hueco')
    const panel=item.pivot.children.find(m=>!m.material.transparent)
    assert.equal(panel.name,side>0?'Door_Left_1':'Door_Right_1')
    assert.ok(item.pivot.children.some(m=>m.material.transparent))
    // The rubber strip underneath the glass must travel with the door too.
    const seal=panel.localToWorld(new Vector3(-.72,side,1.018))
    cast.set(seal,panel.localToWorld(new Vector3(-.72,0,1.018)).sub(seal).normalize())
    assert.ok(cast.intersectObject(panel,false).some(h=>h.distance>.34&&h.distance<.36))
    // Probe across the panel normal in its new pose, including the lower skin.
    for(const x of [-.44,-.73,-.92])for(const z of [.55,.75,.93]){
      const start=panel.localToWorld(new Vector3(x,side,z))
      const end=panel.localToWorld(new Vector3(x,0,z))
      cast.set(start,end.sub(start).normalize())
      const [first]=cast.intersectObject(panel,false)
      assert.equal(panel.geometry.attributes.finish.getW(first.face.a),1)
    }
    toggle()
    assert.equal(item.amount,0)
    assert.equal(car.geometry,original)
    assert.ok(points.every(hit))
  }
})

test('106 · las molduras delanteras acompañan a las puertas sin cruzar el acceso',async()=>{
  const {fleet,vehicles}=await import('../src/vehicles.js')
  const camera=new PerspectiveCamera(),scene=new Scene(),actions=streetActions(camera,{enable(){},contact(){}})
  vehicles(await fleet(),scene,null,{value:0},new Scene(),()=>{},null,null,actions)
  const car=scene.children.find(m=>m.position.x===6.6)
  const cast=new Raycaster()
  cast.layers.set(1)
  const probes=[[-.19,.992],[.02,.978],[.31,.958],[.48,.947]]
  for(const side of [1,-1]){
    camera.position.copy(car.localToWorld(new Vector3(-.46,side*2.16,1.64)))
    const point=car.localToWorld(new Vector3(.12,side*.66,.95))
    const item=actions.target({ray:new Ray(camera.position,point.sub(camera.position).normalize())})
    assert.equal(item.side,side)
    actions.toggle(item)
    for(const steps of [9,15]){
      for(let i=0;i<steps;i++)actions.update(1/30)
      car.updateMatrixWorld(true)
      const trim=car.children.find(m=>m.name==='Interior_Static')
      const door=item.pivot.children.find(m=>!m.material.transparent)
      assert.equal(door.name,side>0?'Door_Left_0':'Door_Right_0')
      for(const [x,z] of probes){
        function hasSeal(mesh){
          const a=mesh.localToWorld(new Vector3(x,side,z))
          const b=mesh.localToWorld(new Vector3(x,0,z))
          cast.set(a,b.sub(a).normalize())
          return cast.intersectObject(mesh,false).some(h=>h.distance>.33&&h.distance<.354)
        }
        assert.ok(!hasSeal(trim),'La moldura sigue fija en el vano')
        assert.ok(hasSeal(door),'Falta la moldura en la puerta')
      }
    }
    assert.equal(item.amount,1)
    actions.toggle(item)
    for(let i=0;i<24;i++)actions.update(1/30)
    assert.equal(item.amount,0)
  }
})
