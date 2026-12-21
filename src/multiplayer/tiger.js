import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {tigerRig} from './tiger-rig.js'
import {shirtShader} from './colors.js'
import {bindCloth,clothShader,clothTexture,garment} from './cloth.js'
import asset from './tigre.glb?url'

// The house renderer writes both linear color and view-space normals.
function skin(map) {
  return new T.ShaderMaterial({
    uniforms:{atlas:{value:map},shirt:{value:new T.Vector4(0,0,0,0)},drape:{value:null}},side:T.DoubleSide,vertexColors:true,
    defines:{USE_UV1:1},
    vertexShader:`
      #include <skinning_pars_vertex>
      ${clothShader}
      varying vec2 st;
      varying float fabric;
      varying vec3 occlusion;
      varying vec3 n;
      void main() {
        st=uv;
        fabric=uv1.x;
        occlusion=color.rgb;
        #include <skinbase_vertex>
        #include <beginnormal_vertex>
        #include <begin_vertex>
        deformCloth(transformed,objectNormal,0);
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        n=normalMatrix*objectNormal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
      }`,
    fragmentShader:`
      ${shirtShader}
      varying float fabric;
      varying vec2 st;
      varying vec3 occlusion;
      varying vec3 n;
      layout(location=1) out vec4 properties;
      uniform sampler2D atlas;
      void main() {
        vec3 v=normalize(n)*(gl_FrontFacing?1.:-1.);
        float light=.58+.26*v.y+.20*v.z;
        gl_FragColor=vec4(dress(texture2D(atlas,st).rgb,fabric)*occlusion*light,1.);
        properties=vec4(v,.86);
      }`
  })
}

// Share the downloaded mesh and atlas. Each visitor gets an independent skeleton.
let resource,users=0
async function prepare() {
  const {scene:model}=await new GLTFLoader().loadAsync(asset)
  const mesh=model.getObjectByName('Tigre')
  const map=mesh.material.map
  bindCloth(mesh)
  mesh.material.dispose()
  mesh.material=skin(map)
  mesh.frustumCulled=false
  return {model,dispose(){
    mesh.skeleton.dispose()
    mesh.geometry.dispose()
    mesh.material.dispose()
    map.dispose()
    map.image?.close?.()
  }}
}

export async function loadTiger() {
  resource ??= prepare().catch(error=>{resource=null;throw error})
  const shared=await resource
  const model=clone(shared.model)
  const animate=tigerRig(model)
  const mesh=model.getObjectByName('Tigre')
  const shirt=new T.Vector4(0,0,0,0)
  const cloth=garment(true),drape=clothTexture()
  // Material and atlas are shared. Upload this visitor's tint for this draw.
  mesh.onBeforeRender=()=>{
    mesh.material.uniforms.shirt.value.copy(shirt)
    mesh.material.uniforms.drape.value=drape
    mesh.material.uniformsNeedUpdate=true
  }
  users++
  const body=new T.Group()
  body.name='TigreAvatar'
  body.visible=false
  model.rotation.set(Math.PI/2,0,Math.PI,'ZXY')
  body.add(model)
  const frustum=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),1.14)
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
      const wasVisible=body.visible
      body.position.copy(root.position)
      body.rotation.set(root.rotation.x,0,root.rotation.z,'ZXY')
      bounds.center.set(0,0,.87).applyQuaternion(body.quaternion).add(body.position)
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      body.visible=root.visible && distance<=32 && (frustum.intersectsSphere(bounds) || game.viewer.mirrors?.intersects(bounds))
      if (!body.visible) return wasVisible
      const near=distance<8 && state.active
      if (walking || down) stopAt=now+450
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
      if (near && !down && game.localPlayer) y=-game.walker.pitch
      else if (near && !down) {
        const dx=camera.position.x-body.position.x,dy=camera.position.y-body.position.y
        const angle=yaw-Math.atan2(dx,dy)
        const diff=Math.atan2(Math.sin(angle),Math.cos(angle))
        if (Math.abs(diff)<.82) {
          const interest=Math.min(1,(8-distance)/3,(.82-Math.abs(diff))*4)
          x=diff*interest
          y=Math.atan2(body.position.z+1.58-camera.position.z,Math.hypot(dx,dy))*interest
        }
      }
      animate(now*.001,{walking,down,voice,x,y,near,motion:cloth.motion})
      if (near && cloth.update(now*.001,root.position,yaw,down)) {
        cloth.write(drape)
        drape.needsUpdate=true
      }
      return true
    },
    dispose() {
      body.removeFromParent()
      drape.dispose()
      mesh.skeleton.dispose()
      if (--users===0) {
        resource=null
        shared.dispose()
      }
    }
  }
}
