import {WorldMaterial} from './world-material.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const clamp=x=>T.MathUtils.clamp(x,0,1)
const zAxis=new T.Vector3(0,0,1)
const lip=new T.Vector3()

// Local interaction and reception of signed updates use the same pose. Only
// submit the resulting value on release, never one operation per XR frame.
export function control(home,id,initial,valid,apply,resettable=true){
  const c={id,initial,valid,apply,resettable,set(value){
    if(!valid(value)||c.commit?.(value)===false)return false
    apply(value)
    return true
  }}
  ;(home.controls??=[]).push(c)
  return c
}

let handle,streamGeometry,metal,water
function cross(){
  if(!handle){
    const parts=[]
    for(const s of [-1,1]){
      parts.push(new T.CylinderGeometry(.0055,.0055,.078,8).rotateZ(s*Math.PI/4))
      for(const d of [-1,1])parts.push(new T.SphereGeometry(.009,8,5).translate(d*.028,s*d*.028,0))
    }
    handle=mergeGeometries(parts)
    metal=new WorldMaterial({color:0xabb6bf})
    const col=[]
    for(let i=0;i<handle.attributes.position.count;i++){
      const light=.74+.26*handle.attributes.normal.getZ(i)+.17*handle.attributes.normal.getX(i)
      col.push(light,light,light)
    }
    handle.setAttribute('color',new T.Float32BufferAttribute(col,3))
    metal.vertexColors=true
    streamGeometry=new T.CylinderGeometry(.007,.004,1,7).rotateX(Math.PI/2).translate(0,0,-.5)
    water=new WorldMaterial({transparent:true,opacity:.61,color:0x98dfff,depthWrite:false})
  }
  return new T.Mesh(handle,metal)
}

export function faucet(scene,home,id,centers,outlet,bottom,axis='z'){
  const tap={valves:[],outlet:new T.Vector3(...outlet),bottom}
  ;(home.faucets??=[]).push(tap)
  for(const point of centers){
    const knob=cross()
    knob.position.fromArray(point)
    if(axis==='x')knob.rotation.y=Math.PI/2
    scene.add(knob)
    const valve={knob,point:knob.position,base:knob.quaternion.clone(),axis:axis==='x'?new T.Vector3(1,0,0):zAxis,value:0,
      turn(value){
        valve.value=clamp(value)
        knob.quaternion.setFromAxisAngle(valve.axis,-valve.value*1.19).multiply(valve.base)
      }}
    valve.control=control(home,'water-'+id+'-'+tap.valves.length,0,n=>Number.isFinite(n)&&n>=0&&n<=1,valve.turn)
    tap.valves.push(valve)
  }
  tap.stream=new T.Mesh(streamGeometry,water)
  tap.stream.name='Chorro · '+id
  tap.stream.position.copy(tap.outlet)
  tap.stream.visible=false
  scene.add(tap.stream)
  return tap
}

export function flows(home,dt,sound){
  let changing=false
  for(const tap of home.faucets??[]){
    const {outlet,stream}=tap
    let flow=0
    for(const v of tap.valves)flow+=v.value
    if(flow===0){
      if(tap.basin?.update(0,dt))changing=true
      if(stream.visible){stream.visible=false;changing=true}
      continue
    }
    if(!stream.visible){sound.coffee('water',outlet);changing=true}
    stream.visible=true
    let bottom=tap.bottom,recipient
    for(const b of home.bottles){
      if(!(b.glass||b.mug)||!b.liquid||!b.group.visible)continue
      lip.set(0,0,1).applyQuaternion(b.group.quaternion)
      if(lip.z<.78)continue
      lip.multiplyScalar(b.h/2).add(b.group.position)
      if(lip.z<=bottom||lip.z>outlet.z+.01||Math.hypot(lip.x-outlet.x,lip.y-outlet.y)>b.r*.86)continue
      bottom=lip.z
      recipient=b
    }
    if(recipient){
      const b=recipient,volume=b.liquid.volume
      b.liquid.volume+=flow*dt*.000078
      if(b.liquid.volume!==volume)b.moving=changing=true
    }
    if(tap.basin){
      if(tap.basin.update(recipient?0:flow,dt))changing=true
      bottom=Math.max(bottom,tap.basin.level)
    }
    const width=Math.sqrt(flow),height=Math.max(.001,outlet.z-bottom)
    if(stream.scale.x!==width||stream.scale.z!==height)changing=true
    stream.scale.set(width,width,height)
  }
  return changing
}

export function turnValve(valve,hand){
  const position=()=>hand.controllerPosition??hand.position
  const orientation=()=>hand.controllerOrientation??hand.quaternion
  const start=valve.value,origin=position().clone(),inverse=orientation().clone().invert()
  const q=new T.Quaternion()
  // Seat the glove across a pair of spokes while the physical wrist drives the turn.
  const grip={pointer:hand,gripPose(point,along,outward){
    point.copy(valve.point)
    along.set(Math.SQRT1_2,Math.SQRT1_2,0).applyQuaternion(valve.knob.quaternion)
    outward.copy(valve.axis)
  }}
  hand.fixtureGrip=grip
  return {move(){
    q.copy(orientation()).multiply(inverse)
    const d=valve.axis.x?q.x:q.z
    const twist=2*Math.atan2(d*Math.sign(q.w),Math.abs(q.w))
    valve.turn(start-twist/1.19+(origin.z-position().z)*4)
  },release(){
    if(hand.fixtureGrip===grip)delete hand.fixtureGrip
    const value=valve.value<.035?0:valve.value
    if(!valve.control.set(value))valve.turn(start)
  }}
}

export function touchValve(valve,event){
  const start=valve.value,x=event.clientX,y=event.clientY
  return {move(e){
    const dx=e.clientX-x,dy=y-e.clientY
    valve.turn(start+(Math.abs(dx)>Math.abs(dy)?dx:dy)/130)
  },release(cancel){
    if(cancel||!valve.control.set(valve.value))valve.turn(start)
  }}
}

export function poseLid(wc,t){
  wc.progress=clamp(t)
  wc.cover.rotation[wc.axis]=wc.angle*(wc.progress-(wc.raisedAtRest?1:0))
}

export function liftLid(wc,hand){
  const {axis,cover}=wc
  const a=new T.Vector3(),b=new T.Vector3(),cross=new T.Vector3()
  const start=wc.progress
  a.subVectors(hand.indexTip,cover.position)
  a[axis]=0
  wc.held=true
  return {move(){
    b.subVectors(hand.indexTip,cover.position)
    b[axis]=0
    if(b.lengthSq()<.0025)return
    const angle=Math.atan2(cross.crossVectors(a,b)[axis],a.dot(b))
    poseLid(wc,start+angle/wc.angle)
  },release(){
    wc.held=false
    wc.open=wc.progress>=.5
  }}
}

const down=new T.Vector3(0,0,-1)
const cordDirection=new T.Vector3()
function poseCord(wc){
  const {chain,offsetXY,depth}=wc
  const r=.83+.084*(depth||0)
  cordDirection.set(offsetXY?.x||0,offsetXY?.y||0,0).clampLength(0,.53)
  cordDirection.z=-Math.sqrt(r*r-cordDirection.lengthSq())
  wc.flush.copy(chain.position).add(cordDirection)
  chain.scale.z=r/.83
  chain.quaternion.setFromUnitVectors(down,cordDirection.normalize())
}
export function swingCord(wc,dt){
  if(!wc.offsetXY||wc.pulling)return false
  // Damped pendulum. Substep slow frames so it settles after a pause.
  for(let t=Math.min(dt,.2);t>0;t-=1/90){
    const step=Math.min(t,1/90)
    wc.swing.addScaledVector(wc.offsetXY,-12*step).multiplyScalar(Math.exp(-3.4*step))
    wc.offsetXY.addScaledVector(wc.swing,step)
  }
  if(wc.offsetXY.lengthSq()+wc.swing.lengthSq()<.000001)wc.offsetXY=null
  poseCord(wc)
  return true
}

export function pressFlush(wc,t){
  const depth=clamp(t)
  if(wc.chain){wc.depth=depth;poseCord(wc)}
  if(wc.button)wc.button.position.x=6.227+.015*depth
  if(wc.lever)wc.lever.rotation.x=-.63*depth
}

export function pullFlush(wc,hand,flush){
  const start=hand.indexTip.clone()
  const offset=wc.offsetXY?.clone()??new T.Vector2()
  if(wc.chain){wc.offsetXY=offset.clone();wc.swing=new T.Vector2()}
  let fired=false
  wc.pulling=true
  return {move(){
    const travel=wc.button?(hand.indexTip.x-start.x)/.019:(start.z-hand.indexTip.z)/(wc.lever?.042:.084)
    if(wc.chain)wc.offsetXY.set(offset.x+hand.indexTip.x-start.x,offset.y+hand.indexTip.y-start.y).clampLength(0,.53)
    pressFlush(wc,travel)
    if(travel>.56&&!fired){fired=true;flush();hand.pulse?.(.53,40)}
  },release(){
    wc.pulling=false
    pressFlush(wc,0)
  }}
}
