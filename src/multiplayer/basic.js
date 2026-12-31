import {armView} from './arm-view.js'
import {bindHands} from './avatars/capabilities/hands.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {basicRig,baseCloth} from './basic-rig.js'
import {baseSkin,basicShader,visitorLighting} from './colors.js'
import {bindCloth,clothShader,clothTexture,garment} from './cloth.js'
import {visitor} from './avatars/visitor.js'

const capacity=32
const upright=new T.Matrix4().makeRotationFromEuler(new T.Euler(Math.PI/2,0,Math.PI,'ZXY'))

// Each instance uses one row of the texture. The GLB has identity bind matrices,
// two weights per vertex and UV masks for clothing and skin respectively.
function material(poses,drape,night={value:0}) {
  return new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,
    uniforms:{night,poses:{value:poses},drape:{value:drape},cloth:{value:new T.Color(baseCloth)},complexion:{value:new T.Color(baseSkin)}},
    vertexShader:`
      uniform highp sampler2D poses;
      ${basicShader}
      ${visitorLighting}
      ${clothShader}
      attribute vec3 skinTone;
      attribute vec4 skinIndex,skinWeight;
      varying vec3 n,tint;
      varying vec4 fabric;
      mat4 bone(float index) {
        ivec2 p=ivec2(int(index)*4,gl_InstanceID);
        return mat4(texelFetch(poses,p,0),texelFetch(poses,p+ivec2(1,0),0),
          texelFetch(poses,p+ivec2(2,0),0),texelFetch(poses,p+ivec2(3,0),0));
      }
      void main() {
        mat4 skin=bone(skinIndex.x)*skinWeight.x;
        if (skinWeight.y>0.) skin+=bone(skinIndex.y)*skinWeight.y;
        mat4 m=instanceMatrix*skin;
        fabric=vec4(position,uv.x);
        vec3 p=position,direction=normal;
        deformCloth(p,direction,gl_InstanceID);
        n=normalMatrix*mat3(m)*direction;
        tint=dress(color.rgb,uv,instanceColor,skinTone)*visitorLight(instanceMatrix[3].y);
        gl_Position=projectionMatrix*modelViewMatrix*m*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 n,tint;
      varying vec4 fabric;
      layout(location=1) out vec4 properties;
      void main() {
        vec3 v=normalize(n)*(gl_FrontFacing?1.:-1.);
        float edge=pow(1.-clamp(abs(v.z),0.,1.),3.);
        vec3 soft=tint*(.56+.24*v.y+.17*v.z-.085*v.x);
        if(fabric.w>.5){
          // Use the rest pose to keep the ribbing and seams on the cloth.
          float x=abs(fabric.x),y=fabric.y;
          float width=max(.001,fwidth(y)+fwidth(x));
          float detail=1.-smoothstep(.003,.015,width);
          float hem=1.-smoothstep(.015,.025,abs(y-.672));
          float trim=1.-smoothstep(.002,.002+width,abs(y-.698));
          float seam=1.-smoothstep(.002,.002+width,abs(x-.174+.032*(y-.8)));
          float fold=sin(y*64.+x*12.+3.*sin(x*23.));
          soft*=1.+detail*(.038*fold+.066*hem*sin(x*780.)+.17*trim-.12*seam)-.13*hem;
        }
        gl_FragColor=vec4(soft+edge*(.035+.095*tint),1.);
        properties=vec4(v,.86);
      }`
  })
}

function instance(template) {
  const model=clone(template)
  const skeleton=model.getObjectByName(visitor.model).skeleton
  return {model,skeleton,hands:bindHands(model,skeleton),animate:basicRig(model,Math.random()*Math.PI*2),last:-Infinity,stopAt:0,open:0}
}

// Keep the original bind pose for desktop. Lengthen the visitor's limbs
// in XR without scaling the elbow and wrist axes inherited by the IK.
function trackedProportions(skeleton){
  const original=skeleton.boneInverses
  const extended=original.slice()
  const changes=[]
  const bone=name=>skeleton.getBoneByName(name)
  const hips=bone('Hips'),head=bone('Head')
  function stretch(joint,end,length,width){
    const i=skeleton.bones.indexOf(joint)
    extended[i]=new T.Matrix4().makeScale(width,length,width).multiply(original[i])
    changes.push({end,rest:end.position.clone(),length,width})
  }
  for(const [joint,width,depth] of [[hips,.82,.88],[bone('Chest'),.86,.89]]){
    const i=skeleton.bones.indexOf(joint)
    extended[i]=new T.Matrix4().makeScale(width,1,depth).multiply(original[i])
  }
  const shoulders=['ArmL','ArmR'].map(name=>({bone:bone(name),x:bone(name).position.x}))
  for(const side of ['L','R']){
    stretch(bone('Thigh'+side),bone('Shin'+side),1.31,.87)
    stretch(bone('Shin'+side),bone('Foot'+side),1.31,.87)
    stretch(bone('Arm'+side),bone('Elbow'+side),1.39,.77)
    stretch(bone('Elbow'+side),bone('Hand'+side),1.42,.75)
  }
  const palms=[bone('HandL'),bone('HandR')]
  return (xr,local)=>{
    skeleton.boneInverses=xr?extended:original
    if(xr)hips.position.y+=.16
    for(const arm of shoulders)arm.bone.position.x=arm.x*(xr?.87:1)
    head.scale.setScalar(xr?.76:1)
    for(const {end,rest,length,width} of changes){
      end.position.copy(rest)
      if(xr){end.position.x*=width;end.position.y*=length;end.position.z*=width}
    }
    // The local mirror draws the same tracked fingers as the main camera.
    palms[0].scale.setScalar(local&&xr?.left ? .001 : 1)
    palms[1].scale.setScalar(local&&xr?.right ? .001 : 1)
  }
}

function pose(rig,root,distance,walking,down,yaw,now,game,audio) {
  const {camera,state}=game
  const near=distance<8 && state.active
  const crouch=root.crouch||0
  if (root.gesture || walking || down || rig.sitting!==root.sitting || (rig.crouch||0)!==crouch) rig.stopAt=now+450
  rig.sitting=root.sitting
  rig.crouch=crouch
  const idle=rig.near===near && now>=rig.stopAt
  if (idle && now-rig.last<(near?32:95)) return false
  const voice=state.active && distance<18 && audio && (audio.gain?.gain.value??1)>0 ? audio.level?.() || 0 : 0
  if (idle && !near && !voice && !rig.open) return false
  let x=0,y=0
  if (root.gesture?.kind==='xr') x=y=0
  else if (near && !down && game.localPlayer) y=-game.walker.pitch
  else if (near && !down) {
    const dx=camera.position.x-root.position.x,dy=camera.position.y-root.position.y
    const angle=yaw-Math.atan2(dx,dy)
    const diff=Math.atan2(Math.sin(angle),Math.cos(angle))
    if (Math.abs(diff)<.82) {
      const interest=Math.min(1,(8-distance)/3,(.82-Math.abs(diff))*4)
      x=diff*interest
      y=Math.atan2(root.position.z+1.48-.5*crouch-camera.position.z,Math.hypot(dx,dy))*interest
    }
  }
  if (near) rig.cloth ??= garment(visitor.clothing)
  else if (rig.near) rig.cloth.reset()
  rig.near=near
  rig.last=now
  rig.open=rig.animate(now*.001,{walking,position:root.position,yaw,down,crouch,sitting:root.sitting,voice,x,y,near,motion:rig.cloth?.motion})>.001
  const tracked=!down&&root.gesture?.kind==='xr'?root.gesture:null
  if(tracked&&!rig.fit)rig.fit=trackedProportions(rig.skeleton)
  rig.fit?.(tracked,game.localPlayer)
  if (root.gesture && !down) rig.hands(root.gesture,now,root.position,yaw,game.firstPerson)
  if (near) rig.cloth.update(now*.001,root.position,yaw,down)
  rig.model.updateMatrixWorld(true)
  rig.skeleton.update()
  return true
}

export function basicBatch(game,name='Visitantes') {
  const {camera,scene}=game
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),1.12)
  let showArm,template,mesh,poses,drape,skinTones,loading=false,closed=false,previous=0
  async function load() {
    loading=true
    try {
      const gltf=await new GLTFLoader().loadAsync(visitor.asset)
      const source=gltf.scene.getObjectByName(visitor.model)
      source.material.dispose()
      if (closed) {
        source.geometry.dispose()
        source.skeleton.dispose()
        return
      }
      template=gltf.scene
      const width=source.skeleton.bones.length*4
      poses=new T.DataTexture(new Float32Array(width*capacity*4),width,capacity,T.RGBAFormat,T.FloatType)
      bindCloth(source,visitor.clothing)
      drape=clothTexture(capacity)
      mesh=new T.InstancedMesh(source.geometry,material(poses,drape,game.viewer.u?.night),capacity)
      if(game.firstPerson)showArm=armView(mesh,source.skeleton,game.xrArms)
      skinTones=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
      mesh.geometry.setAttribute('skinTone',skinTones)
      mesh.name=name
      mesh.count=0
      mesh.setColorAt(0,new T.Color())
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      mesh.frustumCulled=false
      scene.add(mesh)
      game.viewer.resetView()
      game.wake()
    } catch(error) {
      console.warn('No se pudo cargar el visitante. Se conserva el modelo simple.',error)
    }
  }
  return {
    delay:0,
    ready(){
      if (!loading) load()
      return !!mesh
    },
    start(){
      this.delay=0
      if (!mesh) return
      previous=mesh.count
      mesh.count=0
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    },
    add(avatar,distance,walking,down,yaw,now,audio){
      const {root,color}=avatar
      if (!root.visible || distance>32 || mesh.count>=capacity) return false
      root.updateMatrix()
      matrix.multiplyMatrices(root.matrix,upright)
      bounds.center.set(0,.89,0).applyMatrix4(matrix)
      if (!frustum.intersectsSphere(bounds) && !game.viewer.mirrors?.intersects(bounds)) return false
      showArm?.(root.gesture?.left,root.gesture?.kind==='xr'&&!!root.gesture.left&&!!root.gesture.right)
      const rig=avatar.basic ??= instance(template)
      const changed=pose(rig,root,distance,walking,down,yaw,now,game,audio)
      if (rig.near) this.delay=34
      else if (rig.open || (game.state.active && distance<18 && audio?.level)) this.delay ||= 100
      const index=mesh.count++
      if (rig.near) rig.cloth.write(drape,index)
      else {
        const size=drape.image.data.length/capacity
        drape.image.data.fill(128,index*size,(index+1)*size)
      }
      const bones=rig.skeleton.boneMatrices
      poses.image.data.set(bones,index*bones.length)
      mesh.setMatrixAt(index,matrix)
      mesh.setColorAt(index,color)
      avatar.skin.toArray(skinTones.array,index*3)
      return changed
    },
    finish(){
      if (!mesh) return false
      if (mesh.count) {
        drape.needsUpdate=poses.needsUpdate=true
        skinTones.needsUpdate=mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
      }
      return mesh.count!==previous
    },
    dispose(){
      closed=true
      if (!mesh) return
      mesh.removeFromParent()
      mesh.geometry.dispose()
      mesh.material.dispose()
      mesh.dispose()
      poses.dispose()
      drape.dispose()
      template.getObjectByName(visitor.model).skeleton.dispose()
    }
  }
}
