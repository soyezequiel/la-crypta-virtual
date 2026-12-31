const ndc={x:0,y:0}

// Keep reach and occlusion checks relative to the player. Only the picking
// ray starts at the tracked hand instead of at the eye.
export function aimRay(caster,camera,pointer){
  if(pointer?.ray){
    caster.camera=camera
    caster.ray.copy(pointer.ray)
    return
  }
  ndc.x=pointer?2*pointer.clientX/innerWidth-1:0
  ndc.y=pointer?1-2*pointer.clientY/innerHeight:0
  caster.setFromCamera(ndc,camera)
}
