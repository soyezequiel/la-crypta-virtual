import * as T from 'three'
import {basicBatch} from './basic.js'
import {baseSkin} from './colors.js'

// This group is enabled only during the mirror pass. It is never registered
// as a peer, a collision object or a participant in the house.
export function mirrorPlayer(game,view,scene) {
  const {camera,walker,wake,viewer}=game
  const group=new T.Group(),root=new T.Group()
  group.name='Reflejo local'
  group.visible=false
  scene.add(group)
  const reflected={...game,camera:view,scene:group,localPlayer:true}
  const self={root,color:new T.Color(),skin:new T.Color()}
  const bounds=new T.Sphere(new T.Vector3(),1.03)
  const batch=basicBatch(reflected,'Visitante local')
  let id,character,request,timer,visible=false,last=-Infinity,cloth,skin,pending=false
  function select(next) {
    id=next
    const token=request=Symbol()
    character?.dispose()
    character=null
    pending=!!next
    if (!next) return
    import('./characters.js').then(({characters})=>characters.get(next).load()).then(result=>{
      if (request!==token) return result.dispose()
      pending=false
      character=result
      result.body.name='Personaje local'
      group.add(result.body)
      result.setClothing?.(cloth)
      viewer.resetView()
      wake()
    }).catch(error=>{
      if (request!==token) return
      pending=false
      console.warn('No se pudo reflejar el modelo asignado.',error)
    })
  }
  function hide() {
    const changed=visible
    visible=false
    clearTimeout(timer)
    timer=null
    last=-Infinity
    return changed
  }
  function update(lab,now,frustum) {
    const {position}=camera
    const down=lab?.fall||0
    const turned=root.rotation.z!==-walker.yaw
    root.position.copy(position)
    const crouch=(walker.crouch||0)*(1-down)
    const sitting=!!walker.seated&&!down
    const bending=root.crouch!==crouch||root.sitting!==sitting
    root.sitting=sitting
    root.crouch=crouch
    root.position.z+=.62*crouch-1.56
    if (down) root.position.z=walker.level/25-.4+.23*down
    root.rotation.set(-down*1.5,0,down?-lab.fallYaw:-(walker.seated?.yaw??walker.yaw),'ZXY')
    bounds.center.set(0,0,.92).applyQuaternion(root.quaternion).add(root.position)
    if (!frustum.intersectsSphere(bounds)) return hide()
    const colors=lab?.appearance?.packet
    const next=colors?.model || ''
    const outfit=colors?.cloth || (next?'':lab?.defaultColor || 0x439b8c)
    const tone=colors?.skin || baseSkin
    const changed=!visible || next!==id || outfit!==cloth || tone!==skin
    if (next!==id) select(next)
    if (changed) {
      cloth=outfit
      skin=tone
      self.color.set(cloth || 0x439b8c)
      self.skin.set(skin)
      character?.setClothing?.(cloth)
    }
    visible=true
    const walking=walker.velocity.lengthSq()>.003
    const interval=lab?.voice?.track?.enabled ? 32 : 80
    if (!timer) timer=setTimeout(()=>{timer=null;wake()},interval)
    if (!changed && !turned && !bending && !walking && !down && now-last<interval && !walker.settling && !walker.lift) return false
    last=now
    const distance=view.position.distanceTo(position),audio=lab?.voice?.local
    batch.start()
    let animated=false
    if (character) animated=character.update(root,distance,walking,down,walker.yaw,now,reflected,audio)
    else if (!pending && batch.ready()) animated=batch.add(self,distance,walking,down,walker.yaw,now,audio)
    return batch.finish() || changed || animated
  }
  function dispose() {
    hide()
    select('')
    self.basic?.skeleton.dispose()
    batch.dispose()
    group.removeFromParent()
  }
  return {group,get visible(){return visible},update,hide,dispose}
}
