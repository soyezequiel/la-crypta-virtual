import * as T from 'three'
import panels from './vehicle-panels.json'
import {aimRay} from './interactions/ray.js'

const V=T.Vector3,clamp=T.MathUtils.clamp
// Preserve the shared vertex buffers. Only a car whose doors have been
// used needs additional draw calls. The other cars retain both original LODs.
function split(model){
  if(model.sections)return model.sections
  const sections={}
  for(const [i,base] of [model.near,model.glass].entries()){
    const index=base.index.array,used=new Uint8Array(index.length)
    function subset(name,indices){
      if(!indices.length)return
      const g=new T.BufferGeometry()
      g.attributes={...base.attributes}
      g.setIndex(indices)
      const section=sections[name]??={}
      section[i?'glass':'body']=g
      const box=section.box??=new T.Box3(),p=new V()
      for(const j of indices)box.expandByPoint(p.fromBufferAttribute(g.attributes.position,j))
    }
    for(const [name,ranges] of Object.entries(panels[model.name])){
      const indices=[]
      for(const [a,b] of ranges[i]){
        used.fill(1,a,b)
        for(let k=a;k<b;k++)indices.push(index[k])
      }
      subset(name,indices)
    }
    subset('shell',Array.from(index.filter((_,j)=>!used[j])))
  }
  return model.sections=sections
}

export function streetActions(camera,sound){
  const cars=[],items=[],moving=new Set(),opened=new Set()
  const ray=new T.Raycaster(),local=new T.Ray(),inverse=new T.Matrix4()
  const at=new V(),hit=new V(),eye=new V()
  function register(parent,hinge,bounds,side,type){
    const pivot=new T.Group()
    pivot.name=type==='lid'?'Tapa del contenedor':'Puerta del auto'
    pivot.position.copy(hinge)
    parent.add(pivot)
    const item={pivot,side,type,bounds,hinge,amount:0,target:0}
    items.push(item)
    return item
  }
  function prepare({mesh,pane,model}){
    const sections=split(model)
    // Keep the shared reflection probes, daylight and night uniforms live.
    function inside(source){
      return new T.ShaderMaterial({uniforms:source.uniforms,defines:source.defines,
        vertexShader:source.vertexShader,fragmentShader:source.fragmentShader,
        side:T.DoubleSide,transparent:source.transparent,depthWrite:source.depthWrite})
    }
    const trim=inside(mesh.material)
    trim.defines={...trim.defines,CABIN:1}
    const inner=inside(mesh.material),windows=inside(pane.material)
    function add(parent,geometry,material,offset,name){
      if(!geometry)return
      const part=new T.Mesh(geometry,material)
      part.name=name
      part.layers.set(1)
      part.position.copy(offset).negate()
      parent.add(part)
      extras.push(part)
    }
    const pieces=[],extras=[]
    for(const [name,section] of Object.entries(sections)){
      if(name==='shell')continue
      if(!name.startsWith('Door_')){
        pieces.push({section,name,offset:new V()})
        continue
      }
      const {min,max}=section.box,side=name.includes('Left')?1:-1
      const sliding=model.name.startsWith('fiat_')&&name.endsWith('_1')
      const hinge=new V(max.x-.04,side*(Math.abs(side>0?max.y:min.y)-(name.endsWith('_0')?.15:.04)),0)
      const box=section.box.clone().translate(hinge.clone().negate())
      const item=register(mesh,hinge,box,side,sliding?'slide':'car')
      item.enable=enable
      item.restore=restore
      pieces.push({section,item,name,offset:hinge})
    }
    function restore(){
      if(pieces.some(({item})=>item&&(item.amount||moving.has(item))))return
      for(const part of extras)part.visible=false
      mesh.geometry=mesh.userData.car.near=model.near
      mesh.userData.car.far=model.far
      pane.geometry=model.glass
    }
    function enable(){
      mesh.geometry=mesh.userData.car.near=mesh.userData.car.far=sections.shell.body
      pane.geometry=sections.shell.glass
      if(extras.length){
        for(const part of extras)part.visible=true
        return
      }
      for(const {section,item,offset,name} of pieces){
        const parent=item?.pivot??mesh
        add(parent,section.body,item?inner:trim,offset,name)
        add(parent,section.glass,windows,offset,name)
      }
    }
  }
  function target(pointer){
    if(camera.position.y> -6||camera.position.z>3)return
    for(const car of cars)if(!car.ready&&car.mesh.position.distanceToSquared(camera.position)<25){
      prepare(car)
      car.ready=true
    }
    aimRay(ray,camera,pointer)
    let best=Infinity,choice
    for(const item of items){
      const {pivot,bounds,type,side}=item
      if(type!=='lid'&&pivot.parent.position.distanceToSquared(camera.position)>25)continue
      pivot.updateWorldMatrix(true,false)
      inverse.copy(pivot.matrixWorld).invert()
      eye.copy(camera.position).applyMatrix4(inverse)
      // Once the lid passes vertical, its rotating X axis points back at the
      // opposite kerb. Choose the user's side from the fixed bin hinge.
      if(type==='lid'?(camera.position.x-item.hinge.x)*side<-.1:side*eye.y<-.1&&item.amount<.15)continue
      const near=pointer?.position&&bounds.distanceToPoint(at.copy(pointer.position).applyMatrix4(inverse))<.105
      if(near)bounds.clampPoint(at,hit)
      else if(!local.copy(ray.ray).applyMatrix4(inverse).intersectBox(bounds,hit))continue
      hit.applyMatrix4(pivot.matrixWorld)
      if(camera.position.distanceTo(hit)>2.25)continue
      const distance=near?0:ray.ray.origin.distanceTo(hit)
      if(distance>=best||distance>2.25)continue
      choice=item
      best=distance
    }
    return choice
  }
  function play(item,kind){
    sound.enable()
    sound.contact(kind,item.pivot.getWorldPosition(new V()),.78)
  }
  function start(item){
    item.enable?.()
    play(item,item.type==='lid'?'iron':'latch')
    moving.add(item)
  }
  function toggle(item){
    start(item)
    item.target=item.target>.5?0:1
    return true
  }
  function grab(hand){
    const item=target(hand)
    if(!item)return
    start(item)
    const {side,type,amount}=item
    const from=hand.position.clone(),delta=new V()
    item.held=true
    item.target=amount
    let moved=false
    return {
      move(){
        delta.subVectors(hand.position,from)
        const travel=type==='lid'?delta.z*.95-side*delta.x*.38:
          type==='slide'?-delta.x:side*delta.y-delta.x*.44
        if(Math.abs(travel)>.035)moved=true
        if(moved)item.target=clamp(amount+travel/.57,0,1)
      },
      release(){
        item.held=false
        item.target=Number(moved?item.target>.42:amount<.5)
      }
    }
  }
  function pose({pivot,side,type,hinge},t){
    if(type==='lid')pivot.rotation.y=-side*t*1.72
    else if(type==='slide')pivot.position.set(hinge.x-1.07*t,hinge.y+side*Math.min(t*1.2,.11),0)
    else pivot.rotation.z=-side*t*1.16
  }
  function blocked(item,p){
    const {pivot,bounds}=item
    pivot.updateWorldMatrix(true,false)
    eye.copy(p).applyMatrix4(inverse.copy(pivot.matrixWorld).invert())
    eye.z=(bounds.min.z+bounds.max.z)*.5
    return bounds.distanceToPoint(eye)<.18
  }
  function update(dt){
    let changed=false
    for(const item of moving){
      const {target,amount,held,type}=item
      const step=Math.min(.08,dt)*(held?4:1.65)
      const next=amount+clamp(target-amount,-step,step)
      if(next!==amount){
        pose(item,next)
        if(type!=='lid'&&blocked(item,camera.position)){
          pose(item,amount)
          if(held)continue
          item.target=amount
        }else{
          changed=true
          item.amount=next
          if(type!=='lid'){
            if(next>0)opened.add(item)
            else opened.delete(item)
          }
        }
      }
      if(!held&&item.amount===item.target){
        moving.delete(item)
        if(item.amount===0)item.restore?.()
        play(item,item.amount===0?(type==='lid'?'iron':'close'):'stop')
      }
    }
    return changed
  }
  return {target,toggle,grab,update,
    car(mesh,pane,model){cars.push({mesh,pane,model})},
    lid(parent,hinge,side){
      const bounds=new T.Box3(new V(side>0?0:-1.17,-.67,-.75),new V(side>0?1.17:0,.67,.043))
      return register(parent,hinge,bounds,side,'lid').pivot
    },
    blocks(x,y){
      at.set(x,y,0)
      for(const item of opened)if(blocked(item,at))return true
      return false
    }}
}
