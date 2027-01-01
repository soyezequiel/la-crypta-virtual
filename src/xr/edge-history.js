import {Matrix4,Vector3,Quaternion,WebGLRenderTarget} from 'three'

// Reject discontinuities before looking up the previous projection.
export function eyeHistory(){
  const previous=new Matrix4(),position=new Vector3(),rotation=new Quaternion()
  const transform=new Matrix4()
  let width,height,light
  return function update(eye,night){
    const valid=width===eye.viewport.z&&height===eye.viewport.w&&light===night&&
      position.distanceToSquared(eye.position)<.15**2&&Math.abs(rotation.dot(eye.quaternion))>.99
    if(valid)transform.multiplyMatrices(previous,eye.matrixWorld)
    else transform.elements.fill(0)
    previous.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
    position.copy(eye.position)
    rotation.copy(eye.quaternion)
    width=eye.viewport.z
    height=eye.viewport.w
    light=night
    return transform
  }
}

// Filter each eye in order. Once an eye is filtered, its old color/depth
// is free for the next eye. Stereo needs three RGBA8 targets instead of four.
export function eyeBuffers(count,width,height){
  const create=()=>new WebGLRenderTarget(width,height,{depthBuffer:false})
  const eyes=Array.from({length:count},()=>({update:eyeHistory(),target:create()}))
  let spare=create()
  return {
    current(index){return eyes[index].target.texture},
    next(index,eye,night,uniforms){
      const state=eyes[index]
      const previous=state.update(eye,night)
      uniforms.previousEye.value=previous
      // The projection is zero on a cut, including the uninitialized first frame.
      uniforms.previousColor.value=previous.elements[11]===0?null:state.target.texture
      const output=spare
      spare=state.target
      state.target=output
      output.viewport.set(0,0,eye.viewport.z,eye.viewport.w)
      uniforms.stableScale.value.set(eye.viewport.z/width,eye.viewport.w/height)
      return output
    },
    dispose(){
      for(const eye of eyes)eye.target.dispose()
      spare.dispose()
    }
  }
}
