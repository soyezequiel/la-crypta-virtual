import * as T from 'three'
import {Line2} from 'three/examples/jsm/lines/Line2.js'
import {LineMaterial} from 'three/examples/jsm/lines/LineMaterial.js'
import {LineGeometry} from 'three/examples/jsm/lines/LineGeometry.js'
import {identity,inspect} from './inspection.js'
import {eyeReader} from './video.js'
import {reviewTake} from './related.js'
import {proposals} from './proposals.js'
import {firstHit} from '../interaction-geometry.js'

export const colors={'Analizado':'#ba9dff','Reabierto':'#ff91cf','Pendiente':'#ff6359','En progreso':'#ffba55','Para revisar':'#63c1ff','Aprobado':'#59e3a1'}
const vector=p=>new T.Vector3().fromArray(p)
function dispose(group){
  for(const m of [...group.children]){
    m.removeFromParent()
    if(!m.isSprite)m.geometry.dispose()
    m.material.map?.dispose()
    m.material.dispose()
  }
}
function label(id,color,point,saved=false,warning=false){
  const c=document.createElement('canvas')
  c.width=saved?512:256;c.height=120
  const ctx=c.getContext('2d')
  ctx.fillStyle=color
  ctx.beginPath();ctx.roundRect(3,3,c.width-6,114,55);ctx.fill()
  ctx.fillStyle='#151819';ctx.font='bold 65px system-ui'
  ctx.textAlign='center'
  if(saved){
    ctx.font='bold 48px system-ui'
    ctx.fillText('Guardado · #'+id,256,warning?55:77,458)
    if(warning){
      ctx.font='bold 28px system-ui'
      ctx.fillText('Solo voz · sin video',256,93,440)
    }
  }else ctx.fillText('#'+id,128,82,220)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  sprite.position.fromArray(point)
  sprite.userData.note=id
  sprite.renderOrder=2
  return sprite
}
function line(group,points,color,width=4){
  if(points.length===1){
    const dot=new T.Mesh(new T.SphereGeometry(.018,12,8),new T.MeshBasicMaterial({color,depthTest:false}))
    dot.position.fromArray(points[0].p)
    group.add(dot)
    return
  }
  const geometry=new LineGeometry().setPositions(points.flatMap(v=>v.p))
  group.add(new Line2(geometry,new LineMaterial({color,linewidth:width,depthTest:false,depthWrite:false})))
}

export function spatial(game,scene,materials,registry){
  const {camera,solids}=game
  const ids=new Map(solids.map(({m},i)=>[m,i]))
  const ray=new T.Raycaster()
  ray.layers.enableAll()
  ray.near=.07;ray.far=70
  const root=new T.Scene(),pins=new T.Group(),ink=new T.Group(),past=new T.Group()
  const dot=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({color:0xffcb78,depthTest:false}))
  const beam=new T.Mesh(new T.CylinderGeometry(.001,.002,1,6),new T.MeshBasicMaterial({color:0xffbf65,depthTest:false}))
  const wire=new T.Group()
  root.add(pins,past,ink,dot,beam,wire)
  dot.visible=beam.visible=false
  const edit=proposals(scene,root,(m,i)=>identity(registry,m,m.name,i,ids.get(m)).id)
  let stroke,lines=[],objects=[],hit,panel
  // Keep the indexed ray test for the house and test other visible props separately.
  function targets(){
    objects=[]
    scene.traverseVisible(m=>{
      if(!m.isMesh||ids.has(m)||!m.geometry.attributes.position||m.userData.concealed||
         m.userData.stored||m.material.opacity===0||m.material.visible===false||
         !m.material.depthTest||m.layers.isEnabled(2))return
      objects.push(m)
    })
  }
  function pick(pointer,x,y){
    camera.updateMatrixWorld()
    if(pointer)ray.ray.copy(pointer.ray)
    else ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
    return intersect()
  }
  function sample(p,eye){
    ray.setFromCamera(p,eye)
    return intersect()
  }
  function intersect(){
    const menu=panel&&ray.intersectObject(panel,false)[0]
    const main=menu||firstHit(ray,solids)
    ray.far=main?.distance??70
    const extra=ray.intersectObjects(objects,false)[0]
    ray.far=70
    const found=!menu&&extra&&(!main||extra.distance<main.distance)?extra:main
    if(!found?.face)return null
    const {object:m,point,face,faceIndex,instanceId}=found
    const materialId=m.geometry.attributes.materialId?.getX(face.a)
    const material=Array.isArray(m.material)?m.material[face.materialIndex]:m.material
    const matrix=m.matrixWorld.clone()
    if(m.isInstancedMesh&&instanceId!=null){
      const instance=new T.Matrix4()
      m.getMatrixAt(instanceId,instance)
      matrix.multiply(instance)
    }
    const path=[]
    for(let child=m;child.parent;child=child.parent)path.unshift(child.parent.children.indexOf(child))
    const triangle=[face.a,face.b,face.c].map(i=>new T.Vector3().fromBufferAttribute(m.geometry.attributes.position,i).applyMatrix4(matrix).toArray())
    const object=m.name||m.parent?.name||(ids.has(m)?'Superficie '+ids.get(m):'Objeto '+path.join('.'))
    const info=identity(registry,m,object,instanceId,ids.get(m))
    return {p:point.toArray(),id:info.id,source:info.source,derived:info.derived,object:info.label,path,solid:ids.get(m),face:faceIndex,triangle,
      instanceId,materialId,material:materials[materialId]?.name||material.name||material.type,
      local:point.clone().applyMatrix4(matrix.clone().invert()).toArray(),
      normal:face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(matrix)).toArray()}
  }
  function refresh(){
    dispose(ink)
    for(const l of lines)line(ink,l,0xff493f)
  }
  function move(pointer,x,y){
    hit=pick(pointer,x,y)
    dot.visible=!!pointer&&!!hit
    beam.visible=!!pointer
    if(pointer){
      const distance=hit?vector(hit.p).distanceTo(pointer.ray.origin):4
      pointer.ray.at(distance,dot.position)
      dot.scale.setScalar(Math.max(.007,distance*.005))
      pointer.ray.at(distance/2,beam.position)
      beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),pointer.ray.direction)
      beam.scale.y=distance
    }
    if(stroke?.length)edit.move(hit,ray.ray)
    if(!hit||!stroke||stroke.length>=5000)return
    if(stroke.length&&edit.tool!=='draw'&&edit.tool!=='remove')return
    if(!stroke.length||vector(hit.p).distanceTo(vector(stroke.at(-1).p))>.006){
      if(!stroke.length){
        edit.begin(hit,ray.ray,lines.length)
        lines.push(stroke)
      }
      stroke.push(hit)
      refresh()
    }
  }
  function badges(notes,confirmation){
    dispose(pins)
    if(confirmation){
      const {note}=confirmation
      const anchor=vector(note.events[note.latest].anchor)
      // Unmarked voice notes are anchored at the recorded head position.
      // Put their acknowledgement in front of the viewer, outside the near plane.
      if(confirmation.unmarked)
        camera.getWorldDirection(anchor).multiplyScalar(1.6).add(camera.position)
      const pin=label(note.id,colors.Aprobado,anchor.toArray(),true,confirmation.warning)
      pin.userData.saved=true
      pins.add(pin)
    }
    for(const n of notes){
      const e=n.events[reviewTake(n)]
      pins.add(label(n.id,colors[n.status],e.anchor))
    }
  }
  function show(data,color){
    edit.saved(data)
    dispose(past)
    dispose(wire)
    for(const l of data?.lines||[])line(past,l,color)
  }
  function geometry(data){
    if(wire.children.length){dispose(wire);return}
    const seen=new Set(),points=[]
    for(const l of data.lines)for(const sample of l){
      if(!sample.triangle)continue
      const key=[sample.path,sample.instanceId,sample.face].join('/')
      if(seen.has(key))continue
      seen.add(key)
      const [a,b,c]=sample.triangle.map(vector)
      points.push(a,b,b,c,c,a)
    }
    if(points.length)wire.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(points),
      new T.LineBasicMaterial({color:0x8affff,depthTest:false})))
  }
  function scale(){
    for(const pin of pins.children){
      const distance=camera.position.distanceTo(pin.position)
      const saved=pin.userData.saved
      pin.visible=saved||distance<15
      const size=saved?distance*.046:T.MathUtils.clamp(distance*.048,.055,.48)
      pin.scale.set(size*(saved?4.27:2.13),size,1)
    }
  }
  function select(){
    if(!pins.visible)return
    ray.camera=camera
    return ray.intersectObjects(pins.children.filter(p=>p.visible),false)[0]?.object.userData.note
  }
  return {root,overlayTarget(m){panel=m},targets,move,badges,show,scale,select,geometry,edit,
    inspect:(clean,eye,level,depth)=>inspect(clean,eye,level,lines,sample,game,depth),
    markers(on){pins.visible=past.visible=wire.visible=on},get lines(){return lines},
    begin(){if(lines.length<256)stroke=[]},
    end(){stroke=null;edit.end()},hide(){beam.visible=dot.visible=false},
    undo(){stroke=null;lines.pop();edit.undo(lines.length);refresh()},
    clear(){stroke=null;lines=[];edit.clear();refresh()},
    get drawing(){return !!stroke},get hit(){return hit}}
}

export async function capture(gl,x,y,w,h,xr){
  const out=document.createElement('canvas')
  const scale=Math.min(1,1600/Math.max(w,h))
  out.width=w*scale;out.height=h*scale
  const ctx=out.getContext('2d')
  if(!xr)ctx.drawImage(gl.canvas,0,0,out.width,out.height)
  else{
    let reader
    try{
      reader=eyeReader(gl,ctx,out.width,out.height)
      reader.read(x,y,w,h,true)
    }catch{
      // Compatibility path for headsets without asynchronous readback.
      reader?.dispose()
      reader=null
      const source=document.createElement('canvas')
      source.width=w;source.height=h
      const rgba=new Uint8Array(w*h*4)
      gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
      source.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer),w,h),0,0)
      ctx.translate(0,out.height);ctx.scale(1,-1)
      ctx.drawImage(source,0,0,out.width,out.height)
    }
    if(reader){
      const start=performance.now()
      try{
        while(!reader.read(x,y,w,h,false)){
          if(performance.now()-start>5000)throw Error('Sin respuesta del visor')
          await new Promise(resolve=>setTimeout(resolve,4))
        }
      }finally{reader.dispose()}
    }
  }
  return out
}
