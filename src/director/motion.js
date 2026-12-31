import * as T from 'three'

const vec=a=>new T.Vector3().fromArray(a)
const hand=h=>h?.visible?{p:h.position.toArray(),q:h.quaternion.toArray(),
  ray:[...h.ray.origin.toArray(),...h.ray.direction.toArray()]}:null

export function historyBuffer(game){
  const {camera,walker,doors,viewer,bottles}=game
  const frames=[],events=[]
  let previous,doorState=''
  function input(event){
    if(events.length<32)events.push(event)
  }
  function sample(now,left,right,queue=[],jumped=false,pose){
    if(previous&&now<=previous.t)return
    for(const item of queue)input(typeof item==='string'?item:item.intent+' '+item.source.handedness)
    const held=bottles.carrying?.name||null
    const open=doors.list.flatMap((door,i)=>door.t?[i,Math.round(door.t*100)/100]:[])
    if(doorState!==open.join(',')){input({doors:open});doorState=open.join(',')}
    if(previous&&previous.held!==held)input({held})
    const ms=previous?now-previous.t:0
    const {position,quaternion}=camera
    const d=previous?position.distanceTo(vec(previous.p)):0
    const angle=previous?quaternion.angleTo(new T.Quaternion().fromArray(previous.q)):0
    if(jumped||d>.65)input('teletransporte')
    if(angle>.4&&ms<150)input('giro brusco')
    previous={t:now,ms,fps:ms?1000/ms:0,speed:ms?1000*d/ms:0,p:position.toArray(),q:quaternion.toArray(),
      gaze:camera.getWorldDirection(new T.Vector3()).toArray(),fov:camera.fov,aspect:camera.aspect,
      left:hand(left),right:hand(right),held,events:events.splice(0),ground:walker.groundEye,
      eyes:pose?.views.map(v=>Array.from(v.projectionMatrix))}
    frames.push(previous)
    while(frames[0].t<now-5000||frames.length>2000)frames.shift()
  }
  function snapshot(view=window){
    if(!previous)sample(performance.now())
    const p=camera.position
    const near=game.views.filter(v=>v?.[2]?.length===3).sort((a,b)=>vec(a[2]).distanceToSquared(p)-vec(b[2]).distanceToSquared(p))[0]
    return {place:near?.[0]||'La Crypta',device:game.state.immersive?'Quest':'PC',
      viewport:[view.innerWidth,view.innerHeight,view.devicePixelRatio],quality:viewer.quality,
      night:view.document.getElementById('night').checked,doors:doors.list.map(d=>d.t),
      frames:frames.map(f=>({...f,t:f.t-previous.t}))}
  }
  return {input,sample,snapshot,
    renderTime(ms){if(previous)previous.renderMs=ms},
    clear(){frames.length=events.length=0;previous=null;doorState=''}}
}

export function replay(game){
  const {camera,walker}=game
  let frames,original,clock,index,playing=false,rate=1,third=false
  const model=new T.Group(),head=new T.Group()
  const shape=(parent,geometry,color)=>{
    const m=new T.Mesh(geometry,new T.MeshBasicMaterial({color,depthTest:false,depthWrite:false}))
    parent.add(m)
    return m
  }
  model.add(head)
  shape(head,new T.BoxGeometry(.19,.13,.15),0x66edd8)
  shape(head,new T.BoxGeometry(.16,.07,.05),0x132327).position.z=-.086
  const hands=['left','right'].map(()=>shape(model,new T.BoxGeometry(.06,.07,.14),0xffb461))
  const trail=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x69ffdc,depthTest:false}))
  model.add(trail)
  const space=new T.Group()
  space.add(model)
  space.visible=false
  function stop(){
    if(original){
      camera.copy(original)
      camera.updateMatrixWorld()
      game.viewer.resetView()
    }
    playing=false
    original=frames=null
    space.visible=false
  }
  function start(data,external=false){
    stop()
    frames=data.frames
    third=external||!!game.state.immersive
    if(!game.state.immersive)original=camera.clone()
    trail.geometry.dispose()
    trail.geometry=new T.BufferGeometry().setFromPoints(frames.map(f=>vec(f.p)))
    index=0
    playing=true
    clock=performance.now()
  }
  function seek(i,play=false){
    index=T.MathUtils.clamp(i,0,frames.length-1)
    playing=play
    clock=performance.now()-(frames[index].t-frames[0].t)/rate
  }
  function update(now){
    if(!frames)return
    if(playing){
      const t=(now-clock)*rate+frames[0].t
      while(index+1<frames.length&&frames[index+1].t<=t)index++
      if(index===frames.length-1)playing=false
    }
    const f=frames[index]
    space.visible=third
    head.position.fromArray(f.p)
    head.quaternion.fromArray(f.q)
    hands.forEach((h,i)=>{
      const pose=i?f.right:f.left
      h.visible=!!pose
      if(pose){h.position.fromArray(pose.p);h.quaternion.fromArray(pose.q)}
    })
    if(game.state.immersive){
      // A miniature in front of the observer. Never override the headset pose.
      const box=trail.geometry.boundingBox??new T.Box3().setFromBufferAttribute(trail.geometry.attributes.position)
      trail.geometry.boundingBox=box
      model.position.copy(box.getCenter(new T.Vector3())).negate()
      space.scale.setScalar(.6/Math.max(1,box.getSize(new T.Vector3()).length()))
      space.position.set(0,0,-1).applyQuaternion(camera.quaternion).add(camera.position)
    }else{
      space.position.setScalar(0);space.scale.setScalar(1);model.position.setScalar(0)
      camera.position.copy(head.position)
      camera.quaternion.copy(head.quaternion)
      camera.fov=f.fov
      camera.aspect=f.aspect
      if(third){
        camera.position.add(new T.Vector3(1.1,-1.5,.85))
        camera.up.set(0,0,1)
        camera.lookAt(head.position)
        camera.fov=65
        camera.aspect=original.aspect
      }
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
    }
  }
  function go(data){
    stop()
    const f=data.frames.at(-1)
    const pos=vec(f.p)
    if(Number.isFinite(f.ground))pos.z=f.ground
    walker.place(['Anotación',null,pos.toArray(),pos.add(vec(f.gaze)).toArray()])
    game.viewer.resetView()
  }
  return {space,start,stop,go,update,seek,get active(){return !!frames},get playing(){return playing},
    get index(){return index},get frame(){return frames?.[index]},get speed(){return rate},
    toggle(){seek(index===frames.length-1?0:index,!playing)},
    speedTo(v){rate=v;if(frames)seek(index,playing)}}
}
