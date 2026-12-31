// Run with node tools/xr-reach-audit.mjs. Synthetic poses, no headset or server.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Quaternion,Ray,Vector3} from 'three'
import {Doors} from '../src/doors.js'
import {Walker} from '../src/walk.js'
import {tracking} from '../src/xr/tracking.js'

const asset=name=>readFileSync(new URL('../public/'+name,import.meta.url))
const {openings}=JSON.parse(asset('house.json'))
const spans=asset('walk.bin'),sight=asset('sight.bin'),clearance=asset('clearance.bin')
const points=[
  ['Notebook del estudio',[4.04,2.09,4.96],[4.538,1.124]],
  ['WC de planta baja',[9.47,7.94,4.96],[9.47,8.54]],
  ['Lavatorio de planta baja',[9.30,7.36,4.96],[9.93,7.36]],
  ['Lavatorio de arriba',[4.87,11.28,7.64],[4.19,11.28]],
  ['WC del fondo',[5.31,12.35,7.64],[6.23,12.354]],
  ['Pileta de cocina',[7.67,14.05,4.96],[6.82,14.05]]
]

function reach([lugar,eye,at],lean){
  const camera=new PerspectiveCamera()
  const walker=new Walker(camera,spans,new Doors([],openings,sight),clearance)
  walker.bodycam=false
  walker.place([lugar,null,eye,[...at,eye[2]]])
  const head=tracking({camera,walker,solids:[]})
  const transform={orientation:new Quaternion(),position:new Vector3()}
  function step(i){
    transform.position.set(0,1.56-.55*i/36,-lean*i/36)
    head.move({transform},0)
    walker.advance(1/72)
    head.track()
  }
  step(0)
  const start=camera.position.clone(),origin=new Vector3().setFromMatrixPosition(head.origin)
  for(let i=1;i<=36;i++)step(i)
  const shift=origin.distanceTo(new Vector3().setFromMatrixPosition(head.origin))
  for(let i=35;i>=0;i--)step(i)
  assert.ok(start.distanceTo(camera.position)<=.01,lugar+' excede un centímetro de deriva')
  const cm=m=>Number((100*m).toFixed(1))
  return {lugar,inicio:start.toArray().map(n=>n.toFixed(2)).join(', '),
    avance:cm(lean),origenAlBajar:cm(shift),derivaAlVolver:cm(start.distanceTo(camera.position))}
}

// Open the closed office door from both sides with a stationary player.
// Use an ideal grip at the handle centre to isolate the sweep from aim errors.
function office(side){
  const camera=new PerspectiveCamera()
  const doors=new Doors([],openings,sight),walker=new Walker(camera,spans,doors,clearance)
  const door=doors.list.find(d=>d.parts.some(p=>p.id==='office'))
  const p=door.parts.find(p=>p.id==='office')
  const a=Math.atan2(p.dy,p.dx)-p.rest*p.turn*Math.PI/2
  const tangent=new Vector3(Math.cos(a),Math.sin(a),0)
  const normal=new Vector3(-side*tangent.y,side*tangent.x,0)
  const handle=new Vector3(p.x,p.y,door.floor+1.045)
    .addScaledVector(tangent,Math.hypot(p.dx,p.dy)-.116)
    .addScaledVector(normal,p.radius-.143)
  const level=Math.round((door.floor+.4)*25)
  const result={lado:side>0?'oficina':'pasillo',transitables:0,agarres:0,bloqueos:0,liberadosAlRetroceder:0}
  for(let depth=20;depth<=76;depth+=4)for(let offset=-30;offset<=30;offset+=5){
    Object.assign(door,{t:0,stop:0,open:false,blocked:false})
    const eye=camera.position.copy(handle).addScaledVector(normal,depth/100)
      .addScaledVector(tangent,offset/100).setZ(door.floor+1.56)
    if(walker.height(eye.x,eye.y,level)===null)continue
    result.transitables++
    const hand={position:handle.clone(),ray:new Ray(eye,handle.clone().sub(eye).normalize()),side:'right'}
    if(!doors.grasp(camera,hand))continue
    if(doors.drag.door!==door)throw Error('Agarre en otra puerta')
    result.agarres++
    door.stop=1
    doors.step(1/72,eye)
    if(door.blocked){
      result.bloqueos++
      walker.level=level
      for(let step=0;step<20&&door.blocked;step++){
        walker.travel(normal.x*.04,normal.y*.04)
        doors.step(1/72,eye)
      }
      assert.equal(doors.drag.door,door)
      if(!door.blocked&&door.t===1)result.liberadosAlRetroceder++
    }
    doors.drag=null
  }
  assert.equal(result.transitables,result.agarres)
  assert.equal(result.bloqueos,result.liberadosAlRetroceder)
  return result
}

console.log('Simulación a 72 Hz sin mandos ni mobiliario dinámico. Inicio en metros y desplazamientos en cm.')
console.log('Bajar de 1,56 a 1,01 m en 36 pasos y volver igual. Avance de cabeza de 0 o 25 cm.')
const notebook=reach(points[0],.55)
assert.ok(notebook.origenAlBajar<1,'La vista retrocede al inclinarse sobre la notebook')
console.table([notebook])
console.table(points.flatMap(point=>[reach(point,0),reach(point,.25)]))
console.log('Oficina con cuerpo quieto. 195 puntos por lado, a 20–76 cm y ±30 cm del picaporte.')
console.log('Un bloqueo indica que el cuerpo intersecta el barrido hasta la apertura completa. Luego se retrocede hasta 80 cm con la manija tomada.')
console.table([-1,1].map(office))
