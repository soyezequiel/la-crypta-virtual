import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {visitor} from '../src/multiplayer/avatars/visitor.js'
import tiger from '../src/multiplayer/avatars/characters/tigre.js'
import {tigerRig,voiceMeter} from '../src/multiplayer/tiger-rig.js'
import {basicRig,palette,baseCloth} from '../src/multiplayer/basic-rig.js'
import {bindCloth,breeze,clothShader,clothTexture,garment} from '../src/multiplayer/cloth.js'
const $=id=>document.getElementById(id)
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
const canvas=renderer.domElement
$('stage').appendChild(canvas)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,1,.03,80)
const sun=new T.DirectionalLight(0xffe7cd,1.95)
sun.position.set(-3,4,4)
const rim=new T.DirectionalLight(0xffdeba,3.4)
rim.position.set(1,2,-3)
scene.add(sun,rim,new T.HemisphereLight(0xfff9f6,0xd4ddff,2))
const shade=new T.Mesh(new T.PlaneGeometry(1.93,1.1),new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 st;void main(){vec2 p=st-.5;gl_FragColor=vec4(.10,.07,.06,.45*exp(-23.*dot(p,p)));}'
}))
shade.rotation.x=-Math.PI/2
scene.add(shade)
let drag,walk=false,demo=false,zoom=false,a=.29,ay=.02,pitch=.02,focus=0,x=0,y=0
let mic,context,level,request=0
function toggle(id,value) {$(id).setAttribute('aria-pressed',String(value))}
$('walk').onclick=()=>toggle('walk',walk=!walk)
let fabricView=false,detail=0,gust=-Infinity
function face(value) {
  fabricView=false
  toggle('face',zoom=value)
}
$('face').onclick=()=>face(!zoom)
$('cloth').onclick=()=>{
  toggle('face',zoom=false)
  gust=performance.now()*.001+(fabricView?0:.3)
  fabricView=true
}
$('home').onclick=()=>{a=0;ay=pitch=0;face(false);x=y=0}
$('demo').onclick=()=>{off();toggle('demo',demo=!demo)}
function off(){
  request++
  mic?.getTracks().forEach(t=>t.stop())
  context?.close()
  context=mic=level=null
  toggle('mic',false)
  $('mic').textContent='Usar micrófono'
  $('hint').textContent='Arrastrá para girar · Mové el puntero para guiar la mirada'
}
$('mic').onclick=async()=>{
  if (mic || context) return off()
  const id=++request
  toggle('demo',demo=false)
  $('mic').textContent='Cancelar'
  try {
    context=new AudioContext()
    await context.resume()
    if(id!==request)return
    const stream=await navigator.mediaDevices.getUserMedia({audio:true})
    if(id!==request){stream.getTracks().forEach(t=>t.stop());return}
    mic=stream
    mic.getAudioTracks()[0].onended=off
    level=voiceMeter(context.createMediaStreamSource(mic))
    toggle('mic',true)
    $('mic').textContent='Apagar micrófono'
    $('hint').textContent='Hablá para mover la boca · El audio queda en este dispositivo'
  } catch {
    if(id!==request)return
    off()
    $('hint').textContent='Micrófono no disponible. Podés usar Simular voz.'
  }
}
window.addEventListener('pagehide',off)
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
canvas.onlostpointercapture=()=>{drag=null}
canvas.onpointermove=e=>{
  if(drag){
    a+=(e.clientX-drag[0])*.011
    ay=T.MathUtils.clamp(ay+(e.clientY-drag[1])*.005,-.18,.42)
    drag=[e.clientX,e.clientY]
    x=y=0
  }else{
    x=(e.clientX/innerWidth-.5)*.96
    y=(e.clientY/innerHeight-.5)*.54
  }
}
canvas.onpointerleave=()=>{x=y=0}
canvas.onwheel=e=>face(e.deltaY<0)
function resize(){
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
window.onresize=resize
resize()
new GLTFLoader().parseAsync(Uint8Array.from(atob($('glb').textContent),s=>s.charCodeAt(0)).buffer,'').then(({scene:model})=>{
  scene.add(model)
  const basic=model.getObjectByName(visitor.model)
  const mesh=basic || model.getObjectByName(tiger.model)
  const {clothing}=basic?visitor:tiger
  const cloth=garment(clothing),drape=clothTexture()
  bindCloth(mesh,clothing)
  mesh.material.onBeforeCompile=program=>{
    program.uniforms.drape={value:drape}
    program.vertexShader=clothShader+program.vertexShader
      .replace('#include <begin_vertex>','')
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        #include <begin_vertex>
        deformCloth(transformed,objectNormal,0);
      `)
  }
  const animate=basic ? basicRig(model) : tigerRig(model)
  if (basic) {
    const {color,uv}=basic.geometry.attributes
    const base=color.clone(),cloth=new T.Color(baseCloth)
    let index=1
    $('color').onclick=()=>{
      const tint=new T.Color(palette[index++%palette.length])
      for (let i=0;i<color.count;i++) if (uv.getX(i))
        color.setXYZ(i,base.getX(i)*tint.r/cloth.r,base.getY(i)*tint.g/cloth.g,base.getZ(i)*tint.b/cloth.b)
      color.needsUpdate=true
    }
    $('color').click()
  }
  document.body.classList.add('ready')
  renderer.setAnimationLoop(ms=>{
    const t=ms*.001
    const voice=level?level():demo?Math.max(0,.46+.34*Math.sin(t*26)+.2*Math.sin(t*41))*Math.min(1,Math.max(0,2-3*Math.cos(t*3.7))):0
    const jaw=animate(t,{walking:walk,voice,x,y,motion:cloth.motion})
    $('level').style.transform='scaleX('+jaw+')'
    focus+=((zoom?1:0)-focus)*.12
    pitch+=(ay-pitch)*.12
    detail+=((fabricView?1:0)-detail)*.14
    const full=Math.max(4.85,2.15/camera.aspect)
    const dist=full+(Math.max(1.85,1.53/camera.aspect)-full)*focus+(Math.max(2,2.06/camera.aspect)-full)*detail
    const h=.79+.67*focus+(basic ? .065 : .205)*detail
    camera.position.set(0,h+dist*Math.sin(.11+pitch),dist*Math.cos(.11+pitch))
    camera.lookAt(0,h,0)
    model.rotation.y+=(a-model.rotation.y)*.22
    if (cloth.update(t,null,-model.rotation.y,0,breeze(t-gust))) {
      cloth.write(drape)
      drape.needsUpdate=true
    }
    shade.rotation.z=model.rotation.y
    renderer.render(scene,camera)
  })
}).catch(e=>{$('hint').textContent=e.message})
