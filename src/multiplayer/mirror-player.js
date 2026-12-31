import {armView} from './arm-view.js'
import * as T from 'three'
import {basicBatch} from './basic.js'
import {baseSkin} from './colors.js'

// Use the same local outfit and pose for mirrors and the hand-only view.
// Neither is a peer, a collision object or a participant in the house.
export function mirrorPlayer(game,view,scene,firstPerson=false) {
  const {camera,walker,wake,viewer}=game
  const group=new T.Group(),root=new T.Group()
  group.name=firstPerson?'Manos locales':'Reflejo local'
  group.visible=false
  scene.add(group)
  const reflected={...game,camera:view,scene:group,localPlayer:true,firstPerson}
  const self={root,color:new T.Color(),skin:new T.Color()}
  const bounds=new T.Sphere(new T.Vector3(),1.03)
  const batch=basicBatch(reflected,firstPerson?'Manos de visitante':'Visitante local')
  let handMesh,showArm
  let id,character,request,timer,visible=false,last=-Infinity,cloth,skin,pending=false
  function select(next) {
    id=next
    const token=request=Symbol()
    handMesh?.geometry.dispose()
    handMesh=showArm=null
    character?.dispose()
    character=null
    pending=!!next
    if (!next) return
    import('./characters.js').then(({characters})=>characters.get(next).load()).then(result=>{
      if (request!==token) return result.dispose()
      if(firstPerson){
        result.body.traverse(node=>{if(node.isSkinnedMesh)handMesh=node})
        showArm=armView(handMesh,handMesh.skeleton,game.xrArms)
      }
      pending=false
      character=result
      result.body.name=firstPerson?'Brazo local':'Personaje local'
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
  function update(lab,now,frustum,tracked) {
    const {position}=camera
    const down=lab?.fall||0
    const turned=root.rotation.z!==-walker.yaw
    root.position.copy(position)
    const crouch=(tracked?walker.xrCrouch:walker.crouch||0)*(1-down)
    const sitting=!!walker.seated&&!down
    const bending=root.crouch!==crouch||root.sitting!==sitting
    root.sitting=sitting
    root.crouch=crouch
    root.position.z+=.62*crouch-1.56
    if(tracked&&!sitting)root.position.z=walker.groundEye-1.56+walker.lift
    if (down) root.position.z=walker.level/25-.4+.23*down
    root.rotation.set(-down*1.5,0,down?-lab.fallYaw:-(walker.seated?.yaw??walker.yaw),'ZXY')
    bounds.center.set(0,0,.92).applyQuaternion(root.quaternion).add(root.position)
    if (frustum && !frustum.intersectsSphere(bounds)) return hide()
    const colors=lab?.appearance?.packet
    const next=colors?.model || ''
    const outfit=colors?.cloth || (next?'':lab?.defaultColor || 0x439b8c)
    const tone=colors?.skin || baseSkin
    const gesture=tracked??lab?.gestures?.sample(lab.identity?.session,now)
    const gesturing=!!gesture||!!root.gesture
    root.gesture=gesture
    const changed=!visible || next!==id || outfit!==cloth || tone!==skin
    if (next!==id) select(next)
    if (changed) {
      cloth=outfit
      skin=tone
      self.color.set(cloth || 0x439b8c)
      self.skin.set(skin)
      character?.setClothing?.(cloth)
    }
    showArm?.(gesture?.left,!!tracked?.left&&!!tracked?.right)
    visible=true
    const walking=walker.velocity.lengthSq()>.003
    const interval=gesturing ? 16 : lab?.voice?.track?.enabled||game.state?.microphone?.mirror ? 32 : 80
    if (!firstPerson && !timer) timer=setTimeout(()=>{timer=null;wake()},interval)
    if (!gesturing && !changed && !turned && !bending && !walking && !down && now-last<interval && !walker.settling && !walker.lift) return false
    last=now
    const distance=view.position.distanceTo(position),audio=lab?.voice?.local??game.state?.microphone?.local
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
  return {group,get visible(){return visible},get ready(){return !!character||!!self.basic},update,hide,dispose}
}
