import {bindHands} from '../capabilities/hands.js'
import * as T from 'three'
import {acquireModel} from './resources.js'
import {clothTexture,garment} from '../../cloth.js'
import {animalRig} from '../capabilities/rig.js'

export async function loadAnimal(definition) {
  const instance=await acquireModel(definition)
  try {
    return createAnimal(definition,instance)
  } catch(error) {
    instance.release()
    throw error
  }
}

function createAnimal({model:name,clothing,capabilities,dimensions:{eyes,height}},{model,mesh,release}) {
  const hands=bindHands(model,mesh.skeleton)
  const animate=animalRig(model,capabilities)
  const stateInput={}
  let disposed=false,night
  const shirt=new T.Vector4(0,0,0,0)
  const cloth=garment(clothing),drape=clothTexture()
  // Material and atlas are shared. Upload this visitor's tint for this draw.
  mesh.onBeforeRender=()=>{
    mesh.material.uniforms.shirt.value.copy(shirt)
    mesh.material.uniforms.drape.value=drape
    mesh.material.uniforms.night.value=night?.value??0
    mesh.material.uniformsNeedUpdate=true
  }
  const body=new T.Group()
  body.name=name+'Avatar'
  body.visible=false
  model.rotation.set(Math.PI/2,0,Math.PI,'ZXY')
  body.add(model)
  const frustum=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),height*.64)
  let last=-Infinity,stopAt=0,wasNear=false,wasSpeaking=false
  return {
    body,
    setClothing(color) {
      if (!color) return shirt.set(0,0,0,0)
      const {r,g,b}=new T.Color(color)
      shirt.set(r,g,b,1)
    },
    update(root,distance,walking,down,yaw,now,game,audio) {
      const {camera,state}=game
      night=game.viewer.u?.night
      const wasVisible=body.visible
      body.position.copy(root.position)
      body.rotation.set(root.rotation.x,0,root.rotation.z,'ZXY')
      bounds.center.set(0,0,height/2).applyQuaternion(body.quaternion).add(body.position)
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      body.visible=root.visible && distance<=32 && (frustum.intersectsSphere(bounds) || game.viewer.mirrors?.intersects(bounds))
      if (!body.visible) return wasVisible
      const near=distance<8 && state.active
      const crouch=root.crouch||0
      if (root.gesture || walking || down || stateInput.sitting!==root.sitting || (stateInput.crouch||0)!==crouch) stopAt=now+450
      const motion=now<stopAt
      const idle=wasVisible && wasNear===near && !motion
      if (idle && now-last<(near ? 32 : 95)) return false
      const voice=state.active && distance<18 && audio && (audio.gain?.gain.value??1)>0 ? audio.level?.() || 0 : 0
      if (idle && !near && !voice && !wasSpeaking) return false
      wasSpeaking=voice>0
      if (!near && wasNear) {
        cloth.reset()
        cloth.write(drape)
        drape.needsUpdate=true
      }
      wasNear=near
      last=now
      let x=0,y=0
      if (root.gesture?.kind==='xr') x=y=0
      else if (near && !down && game.localPlayer) y=-game.walker.pitch
      else if (near && !down) {
        const target=game.focus??camera.position
        const dx=target.x-body.position.x,dy=target.y-body.position.y
        const angle=yaw-Math.atan2(dx,dy)
        const diff=Math.atan2(Math.sin(angle),Math.cos(angle))
        if (Math.abs(diff)<.82) {
          const interest=Math.min(1,(8-distance)/3,(.82-Math.abs(diff))*4)
          x=diff*interest
          y=Math.atan2(body.position.z+eyes-.5*crouch-target.z,Math.hypot(dx,dy))*interest
        }
      }
      stateInput.position=root.position
      stateInput.yaw=yaw
      stateInput.walking=walking
      stateInput.down=down
      stateInput.sitting=root.sitting
      stateInput.crouch=crouch
      stateInput.voice=voice
      stateInput.x=x
      stateInput.y=y
      stateInput.near=near
      stateInput.motion=cloth.motion
      animate(now*.001,stateInput)
      if (root.gesture && !down) hands(root.gesture,now,root.position,yaw,game.firstPerson)
      if (near && cloth.update(now*.001,root.position,yaw,down)) {
        cloth.write(drape)
        drape.needsUpdate=true
      }
      return true
    },
    dispose() {
      if(disposed) return
      disposed=true
      body.removeFromParent()
      const uniform=mesh.material.uniforms.drape
      if(uniform.value===drape) uniform.value=null
      drape.dispose()
      release()
    }
  }
}
