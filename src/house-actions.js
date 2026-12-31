import * as T from 'three'
import {aimRay} from './interactions/ray.js'
import {fireEffects} from './fire-effects.js'
import {flows,liftLid,poseLid,pressFlush,pullFlush,swingCord,touchValve,turnValve} from './plumbing.js'
import {windows} from './window-panes.js'
import {seed} from './artwork.js'

export function houseActions(scene,home,walker,sound){
  const {camera}=walker
  const ray=new T.Raycaster(),center=new T.Vector3()
  const debris=windows(scene,home,walker,sound)
  const hearth=new T.Vector3(1.04,5.628,3.79)
  const fire=fireEffects(scene,camera,home.night,seed(92))
  fire.move(new T.Matrix4().makeTranslation(1.016-2.56,5.628-26.57,3.025-1.35),0,false)
  fire.fire.rotation.z=Math.PI/2
  fire.fire.scale.set(1.4,.35,1)
  fire.fire.children[1].visible=false
  fire.fire.visible=false
  let burning=true,photo
  const pressed=new WeakSet()
  home.resetFixtures=()=>{
    for(const control of home.controls??[])if(control.resettable)control.apply(control.initial)
    walker.onInput?.()
  }
  function accessory(pointer){
    camera.updateMatrixWorld()
    aimRay(ray,camera,pointer)
    for(const obj of [home.soap,home.paper]){
      if(!obj?.body.group.visible||obj.body.mode==='remote')continue
      const p=obj.point(),eye=camera.position
      if(eye.distanceToSquared(p)>3.61||ray.ray.distanceToPoint(p)>.045)continue
      if(!walker.doors.visible({floor:p.z-1},eye.x,eye.y,p.x-eye.x,p.y-eye.y))continue
      return obj===home.soap?{soap:true,label:'Usar jabón'}:{paper:true,label:'Cortar papel'}
    }
  }
  function target(pointer,touch=false){
    const eye=camera.position
    if(!touch){camera.updateMatrixWorld();aimRay(ray,camera,pointer)}
    function near(p,r){
      if(eye.distanceToSquared(p)>3.61)return false
      if(!walker.doors.visible({floor:p.z-1},eye.x,eye.y,p.x-eye.x,p.y-eye.y))return false
      return touch?pointer.indexTip.distanceTo(p)<r:ray.ray.distanceToPoint(p)<r
    }
    for(const tap of home.faucets??[])for(const valve of tap.valves){
      if(near(valve.point,touch?.074:.084))return {valve,label:valve.value?'Cerrar canilla':'Abrir canilla'}
    }
    for(const wc of home.wcs){
      if(near(wc.flush,touch?.06:.097))return {wc,flush:true,label:'Tirar la cadena'}
      center.copy(wc.offset).applyQuaternion(wc.cover.quaternion).add(wc.cover.position)
      if(near(center,.172)||near(center.lerp(wc.cover.position,-.81),.122))return {wc,label:wc.open?'Bajar la tapa':'Levantar la tapa'}
    }
    if(home.coat?.door?.t>.55&&near(home.coat.hook,.24))
      return {coat:true,label:home.coat.group.visible?'Retirar campera':'Colgar campera'}
    if(near(hearth,.278))return {fire:true,label:burning?'Apagar el hogar':'Encender el hogar'}
    for(const frame of home.frames){
      if(near(frame.group.position,.2*frame.group.scale.x))
        return {frame,label:photo===frame?'Devolver cuadro':'Acercar cuadro'}
    }
  }
  function grab(hand){
    let hit=target(hand,true)
    if(!hit&&hand.ray){
      const wc=home.wcs.find(w=>w.chain&&camera.position.distanceTo(w.flush)<1.9&&
        hand.ray.distanceToPoint(w.flush)<.095&&walker.doors.visible({floor:w.flush.z-1},camera.position.x,camera.position.y,
          w.flush.x-camera.position.x,w.flush.y-camera.position.y))
      if(wc)hit={wc,flush:true}
    }
    if(hit?.valve)return turnValve(hit.valve,hand)
    if(hit?.wc)return hit.flush?pullFlush(hit.wc,hand,()=>use(hit)):liftLid(hit.wc,hand)
  }
  function press(hand){
    const {soap,paper}=home
    let hit
    if(soap?.body.group.visible&&!(soap.body.mode==='held'&&hand===walker.xrGrip)&&
      hand.indexTip.distanceToSquared(soap.point())<.00125)hit={soap:true}
    if(!hit&&paper?.body.group.visible&&!(paper.body.mode==='held'&&hand===walker.xrGrip)&&
      paper.touch(hand,sound))return true
    if(!hit&&walker.xrGrip!==hand&&home.bottles.some(b=>b.mode==='held'&&(b.glass||b.mug))){
      for(const tap of home.faucets??[])for(const valve of tap.valves)
        if(valve.point.distanceToSquared(hand.indexTip)<.0025)hit={valve}
    }
    if(!hit){pressed.delete(hand);return false}
    if(!pressed.has(hand)){
      pressed.add(hand)
      if(use(hit))hand.pulse?.(.34,29)
    }
    return true
  }
  function use({wc,flush,frame,valve,soap,paper,coat}){
    if(coat){
      home.coat.group.visible=!home.coat.group.visible
      sound.contact('rub-cloth',home.coat.hook,.6)
      walker.onInput?.()
      return true
    }
    if(valve){
      if(!valve.control.set(valve.value?0:1))return false
      sound.contact('switch',valve.point,.4)
      walker.onInput?.()
      return true
    }
    if(soap||paper){
      const obj=soap?home.soap:home.paper
      if(!(soap?obj.push():obj.tear()))return false
      if(soap)sound.coffee('water',obj.point())
      else sound.contact('rub-cloth',obj.point(),.61)
      walker.onInput?.()
      return true
    }
    sound.enable()
    if(frame)photo=photo===frame?null:frame
    else if(!wc){
      burning=!burning
      if(burning){fire.stoke();sound.stoke()}
    }else if(flush){
      if(wc.time>0)return false
      wc.time=2.6
      sound.coffee('water',wc.flush)
    }else{
      wc.open=!wc.open
      sound.contact('switch',wc.cover.position,.5)
    }
    walker.onInput?.()
    return true
  }
  function update(now,dt){
    let changing=fire.update(now,burning)
    if(debris(dt))changing=true
    if(flows(home,dt,sound))changing=true
    if(home.soap?.update(dt))changing=true
    if(home.paper?.update(dt))changing=true
    for(const wc of home.wcs){
      if(wc.chain&&swingCord(wc,dt))changing=true
      if(wc.time>0){
        wc.time=Math.max(0,wc.time-dt)
        if(!wc.pulling)pressFlush(wc,Math.sin(Math.PI*Math.min(1,(2.6-wc.time)*2)))
        changing=true
      }
      if(wc.held||wc.progress===Number(wc.open))continue
      poseLid(wc,wc.progress+dt*(wc.open?2:-2))
      changing=true
    }
    if(photo&&photo.origin.distanceTo(camera.position)>2.2)photo=null
    for(const f of home.frames){
      if(f.progress===Number(photo===f))continue
      f.progress=T.MathUtils.clamp(f.progress+dt*(photo===f?3:-3),0,1)
      const t=T.MathUtils.smoothstep(f.progress,0,1)
      f.group.position.x=f.origin.x-.34*t
      f.group.scale.setScalar(1+.5*t)
      changing=true
    }
    return changing
  }
  return {target,use,update,accessory,grab,press,touchValve}
}
