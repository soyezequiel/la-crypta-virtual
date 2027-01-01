import * as T from 'three'
import {gloveGeometry} from './glove-geometry.js'
import {gloveMaterial} from './glove-material.js'

export const fingerLengths=[
  [.041,.024,.018],[.045,.027,.019],[.042,.026,.018],[.034,.019,.016],[.037,.031,.029]
]

// A single mesh per hand. The palm and each phalanx have a coordinate frame.
// Both input paths supply world-space joints, including the actual contact tips.
export function glove(scene,side,mirrorOffset,night){
  const sign=side==='left'?-1:1
  const frames=Array.from({length:20},()=>new T.Matrix4())
  const joints=fingerLengths.map(()=>Array.from({length:4},()=>new T.Vector3()))
  const shift=new T.Vector3()
  const material=gloveMaterial(frames,shift,night,sign<0)
  const mesh=new T.Mesh(gloveGeometry(fingerLengths,sign),material)
  mesh.name='Dedos · '+side
  mesh.layers.set(3)
  mesh.onBeforeRender=(_renderer,_scene,view)=>{
    if(view.layers.isEnabled(3))shift.setScalar(0)
    else shift.copy(mirrorOffset)
    material.uniformsNeedUpdate=true
  }
  mesh.frustumCulled=mesh.visible=false
  scene.add(mesh)

  const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),offset=new T.Vector3()
  const lateral=new T.Vector3(),dorsal=new T.Vector3(),reference=new T.Vector3()
  const scale=new T.Vector3()
  function pose(wrist,controller){
    // Authoring axes in mm: +X back of hand, +Y index, -Z fingertips.
    let width=1
    if(controller){
      y.set(0,1,0).applyQuaternion(controller)
      z.set(0,0,1).applyQuaternion(controller)
      scale.setScalar(.001)
      offset.set(6,-8,61)
    }else{
      const index=joints[0][0],little=joints[3][0]
      y.subVectors(index,little)
      width=T.MathUtils.clamp(y.length()/.063,.76,1.25)
      z.lerpVectors(index,little,.5).sub(wrist).negate()
      scale.set(width*.001,width*.001,T.MathUtils.clamp(z.length()/88,.00075,.0013))
      z.normalize()
      offset.set(8,0,61)
    }
    x.crossVectors(y,z).normalize().multiplyScalar(sign)
    y.crossVectors(z,x).multiplyScalar(sign)
    lateral.copy(y)
    dorsal.copy(x)
    const palm=frames[0].makeBasis(x,y,z).scale(scale)
    palm.setPosition(offset.applyMatrix4(palm).negate().add(wrist))
    for(let i=0;i<5;i++){
      const points=joints[i]
      if(i<4){
        frames[16+i].copy(palm).setPosition(points[0])
      }
      // Transport the bend axis through the chain, without twisting at a fist.
      if(i===4)reference.copy(dorsal).addScaledVector(lateral,.42).normalize().negate()
      else reference.copy(lateral)
      for(let k=0,start=0;k<3;k++){
        const length=fingerLengths[i][k]
        z.subVectors(points[k],points[k+1])
        scale.set(width*.001,width*.001,z.length()*.001/length)
        z.normalize()
        x.crossVectors(reference,z).normalize().multiplyScalar(sign)
        y.crossVectors(z,x).multiplyScalar(sign)
        reference.copy(y)
        const frame=frames[1+i*3+k].makeBasis(x,y,z).scale(scale)
        frame.setPosition(offset.copy(points[k]).addScaledVector(z,start*scale.z))
        start+=length*1000
      }
    }
  }
  function dispose(){
    mesh.removeFromParent()
    mesh.geometry.dispose()
    material.dispose()
  }
  return {mesh,joints,pose,dispose}
}
