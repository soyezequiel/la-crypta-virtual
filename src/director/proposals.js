import * as T from 'three'

export const tools={draw:'Dibujo',arrow:'Flecha',measure:'Medir',remove:'Quitar zona',extend:'Extender',move:'Mover',rotate:'Girar',scale:'Escala'}
const vec=p=>new T.Vector3().fromArray(p)
const transforms=['move','rotate','scale']
const axis=new T.Vector3(0,0,1)
const color=0x52f2cf

function caption(text,position){
  const c=document.createElement('canvas')
  c.width=320;c.height=84
  const ctx=c.getContext('2d')
  ctx.fillStyle='#142a2c';ctx.fillRect(0,0,320,84)
  ctx.fillStyle='white';ctx.font='bold 48px system-ui';ctx.textAlign='center'
  ctx.fillText(text,160,60,300)
  const map=new T.CanvasTexture(c)
  const label=new T.Sprite(new T.SpriteMaterial({map,depthTest:false}))
  label.position.copy(position)
  label.scale.set(.32,.084,1)
  return label
}
export function proposals(scene,root,identify){
  const preview=new T.Group()
  root.add(preview)
  let tool='draw',drag
  const items=[]
  function clearPreview(){
    for(const m of [...preview.children]){
      m.removeFromParent()
      if(m.userData.owned)m.geometry.dispose()
      m.material.map?.dispose()
      m.material.dispose()
    }
  }
  function source(hit){
    const candidate=hit.path.reduce((m,i)=>m?.children[i],scene)
    const matches=m=>m?.isMesh&&m.geometry.attributes.position&&identify(m,hit.instanceId)===hit.id
    if(matches(candidate))return candidate
    let replacement
    scene.traverse(m=>{if(!replacement&&matches(m))replacement=m})
    return replacement
  }
  function show(items){
    clearPreview()
    for(const item of items){
      if(item.to){
        if(items.findLast(x=>x.to&&x.hit.id===item.hit.id)!==item)continue
        const mesh=source(item.hit)
        if(!mesh?.geometry?.attributes?.position)continue
        const copy=new T.Mesh(mesh.geometry,new T.MeshBasicMaterial({color,transparent:true,opacity:.23,depthTest:false,depthWrite:false,side:T.DoubleSide}))
        copy.renderOrder=-1
        copy.matrixAutoUpdate=false
        copy.matrix.fromArray(item.to)
        preview.add(copy)
      }else if(item.end){
        const start=vec(item.hit.p),end=vec(item.end),delta=end.clone().sub(start)
        const distance=delta.length()
        if(distance<.001)continue
        const points=[start,end]
        if(item.tool!=='measure'){
          const side=delta.clone().cross(vec(item.hit.normal)).normalize()
          const length=Math.min(.14,distance*.25)
          const base=end.clone().addScaledVector(delta.normalize(),-length)
          points.push(end,base.clone().addScaledVector(side,length*.46),end,base.addScaledVector(side,-length*.46))
        }
        const arrow=new T.LineSegments(new T.BufferGeometry().setFromPoints(points),
          new T.LineBasicMaterial({color,depthTest:false}))
        arrow.userData.owned=true
        preview.add(arrow,caption(item.tool==='measure'?distance.toFixed(2)+' m':tools[item.tool],start.clone().lerp(end,.5)))
      }else if(item.tool==='remove')preview.add(caption('Quitar',vec(item.hit.p)))
    }
  }
  function begin(hit,ray,index){
    if(!hit||tool==='draw')return
    const item={tool,hit,index}
    if(transforms.includes(tool)){
      const m=source(hit)
      if(!m?.isMesh)return
      const matrix=m.matrixWorld.clone()
      if(m.isInstancedMesh&&hit.instanceId!=null){
        const local=new T.Matrix4()
        m.getMatrixAt(hit.instanceId,local)
        matrix.multiply(local)
      }
      const prior=items.findLast(x=>x.to&&x.hit.id===hit.id)
      item.from=prior?.to||matrix.toArray()
      item.to=item.from
    }
    items.push(item)
    drag={item,distance:ray.origin.distanceTo(vec(hit.p)),origin:ray.origin.clone()}
    show(items)
  }
  function move(hit,ray){
    if(!drag)return
    const {item,distance,origin}=drag
    const point=vec(item.hit.p)
    if(item.to){
      const delta=ray.at(distance,new T.Vector3()).sub(point)
      const change=new T.Matrix4()
      if(item.tool==='move')change.makeTranslation(delta.x,delta.y,delta.z)
      else{
        const right=point.clone().sub(origin).cross(axis).normalize()
        const amount=delta.dot(right)
        const adjust=item.tool==='rotate'?new T.Matrix4().makeRotationZ(amount*3):
          new T.Matrix4().makeScale(...Array(3).fill(T.MathUtils.clamp(1+amount,.1,4)))
        change.makeTranslation(point.x,point.y,point.z).multiply(adjust).multiply(new T.Matrix4().makeTranslation(-point.x,-point.y,-point.z))
      }
      item.to=change.multiply(new T.Matrix4().fromArray(item.from)).toArray()
    }else if(hit&&item.tool!=='remove'){
      item.end=hit.p
      item.meters=vec(hit.p).distanceTo(point)
    }
    show(items)
  }
  function nudge(amount){
    const item=items.findLast(x=>x.to)
    if(!item)return false
    const v=vec(item.hit.normal).multiplyScalar(amount)
    item.to=new T.Matrix4().makeTranslation(v.x,v.y,v.z).multiply(new T.Matrix4().fromArray(item.to)).toArray()
    show(items)
    return true
  }
  return {begin,move,items,nudge,get tool(){return tool},
    set(value){if(Object.hasOwn(tools,value))tool=value},
    end(){drag=null},
    undo(index){if(items.at(-1)?.index===index)items.pop();show(items)},
    hideSaved(){if(!items.length)clearPreview()},
    saved(data){if(!items.length)show(data?.proposals||[])},
    clear(){items.length=0;drag=null;tool='draw';clearPreview()}}
}
