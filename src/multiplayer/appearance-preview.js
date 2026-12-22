import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {surface,surfaceShader} from './animal-surface.js'
import {basicShader,baseSkin,shirtShader} from './colors.js'
import {baseCloth} from './basic-rig.js'
import {bindCloth,breeze,clothShader,clothTexture,garment} from './cloth.js'
import {acquireModel} from './avatars/core/resources.js'
import {visitor} from './avatars/visitor.js'

// The batch owns instanced attributes. The fitting room needs the plain mesh.
async function basicPreview() {
  const {scene:model}=await new GLTFLoader().loadAsync(visitor.asset)
  const mesh=model.getObjectByName(visitor.model)
  const maps=surface(mesh.material)
  mesh.material.dispose()
  bindCloth(mesh,visitor.clothing)
  return {model,mesh,maps,release(){
    mesh.skeleton.dispose()
    mesh.geometry.dispose()
    maps.dispose()
  }}
}

// Only animate the preview while the user turns it or tests the fabric.
export async function preview(stage,animal,signal,test) {
  const instance=await (animal ? acquireModel(animal) : basicPreview())
  if(signal.aborted) return instance.release()
  const {model,mesh,maps,release}=instance
  const {clothing}=animal??visitor
  let renderer,observer,frame
  const drape=clothTexture(),cloth=garment(clothing)
  function dispose() {
    cancelAnimationFrame(frame)
    drape.dispose()
    observer?.disconnect()
    mesh.material.dispose()
    release()
    renderer?.dispose()
    renderer?.forceContextLoss()
  }
  const shirt=new T.Vector4(0,0,0,0),outfit=new T.Color(),skinTone=new T.Color()
  mesh.material=new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,defines:animal?{USE_UV1:1,...maps.defines}:{},
    uniforms:{...maps.uniforms,shirt:{value:shirt},drape:{value:drape},outfit:{value:outfit},skinTone:{value:skinTone},
      cloth:{value:new T.Color(baseCloth)},complexion:{value:new T.Color(baseSkin)}},
    vertexShader:`
      varying vec3 n,pigment;
      varying vec2 st;
      varying float fabric;
      uniform vec3 outfit,skinTone;
      #ifdef ANIMAL_DETAIL
        varying vec3 eyePos;
      #endif
      ${clothShader}
      ${animal?'':basicShader}
      void main() {
        st=uv;
        vec3 p=position,direction=normal;
        deformCloth(p,direction,0);
        n=normalMatrix*direction;
        ${animal?'fabric=uv1.x; pigment=color.rgb;':'fabric=0.; pigment=dress(color.rgb,uv,outfit,skinTone);'}
        vec4 pos=modelViewMatrix*vec4(p,1.);
        #ifdef ANIMAL_DETAIL
          eyePos=pos.xyz;
        #endif
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`
      varying vec3 n,pigment;
      varying vec2 st;
      varying float fabric;
      uniform sampler2D atlas;
      ${surfaceShader}
      ${animal?shirtShader:''}
      void main() {
        vec3 v=normalize(n)*(gl_FrontFacing?1.:-1.);
        float roughness=surfaceDetail(v,st);
        vec3 base=pigment;
        ${animal?'base*=dress(texture2D(atlas,st).rgb,fabric);':''}
        gl_FragColor=vec4(base*(.78+.27*v.y+.24*v.z-.10*v.x)+edgeLight(v,roughness),1.);
        #include <colorspace_fragment>
      }`
  })
  signal.addEventListener('abort',dispose,{once:true})
  renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  const canvas=renderer.domElement
  canvas.setAttribute('aria-label','Vista previa de tu avatar. Arrastrá o usá las flechas para girar.')
  canvas.tabIndex=0
  stage.replaceChildren(canvas)
  const scene=new T.Scene()
  scene.add(model)
  model.rotation.y=-.26
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,20)
  camera.position.set(0,1.22,5)
  camera.lookAt(0,1.22,0)
  function draw(){renderer.render(scene,camera)}
  let gust=-Infinity,until=0
  function tick(ms) {
    const age=(ms-gust)*.001
    if (cloth.update(ms*.001,null,-model.rotation.y,0,breeze(age))) {
      cloth.write(drape)
      drape.needsUpdate=true
      draw()
    }
    frame=ms<until || cloth.moving ? requestAnimationFrame(tick) : 0
  }
  function run(duration) {
    until=Math.max(until,performance.now()+duration)
    if (!frame) frame=requestAnimationFrame(tick)
  }
  test.disabled=false
  test.addEventListener('click',()=>{gust=performance.now();run(1500)},{signal})
  function resize() {
    const w=stage.clientWidth,h=stage.clientHeight
    if (!w || !h) return
    const r=Math.max(.65,.54*h/w)
    camera.top=r
    camera.bottom=-r
    camera.right=r*w/h
    camera.left=-camera.right
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(2,devicePixelRatio))
    renderer.setSize(w,h,false)
    draw()
  }
  observer=new ResizeObserver(resize)
  observer.observe(stage)
  resize()
  let last
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last=e.clientX;run(300)}
  canvas.onpointermove=e=>{
    if (!canvas.hasPointerCapture(e.pointerId)) return
    model.rotation.y+=(e.clientX-last)*.016
    last=e.clientX
    run(450)
    draw()
  }
  canvas.onkeydown=e=>{
    if (e.key==='ArrowLeft'||e.key==='ArrowRight') {
      e.preventDefault()
      if (!frame) cloth.update(performance.now()*.001,null,-model.rotation.y)
      model.rotation.y+=e.key==='ArrowLeft'?-.3:.3
      run(450)
      draw()
    }
  }
  return (cloth,skin)=>{
    outfit.set(cloth || baseCloth)
    skinTone.set(skin || baseSkin)
    shirt.set(outfit.r,outfit.g,outfit.b,cloth?1:0)
    draw()
  }
}
