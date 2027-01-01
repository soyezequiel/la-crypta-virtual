import {aimRay} from './interactions/ray.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {canvas} from './fittings'
import {asset} from './house'

export function laptop(scene,{add,box,rod,bead},camera,sound){
  const x=4.53,y=1.334,z=3.726,tilt=.94
  const graphite=0x272831,aluminum=0x909098
  for(const s of [-1,1]){
    const v=y+s*.155
    box([x,v,3.585],[.235,.024,.017],graphite,0,.006)
    rod([x-.069,v,3.59],[x+.071,v,z-.016],.011,aluminum)
    rod([x+.069,v,3.59],[x-.071,v,z-.016],.011,aluminum)
  }
  box([x,y,z-.011],[.29,.49,.022],graphite,0,.007)
  box([x,y,z-.002],[.284,.484,.006],aluminum,0,.002)
  box([x-.089,y,z+.001],[.079,.148,.002],0x7c7980,0,.001)
  for(let i=0;i<6;i++)for(let j=0;j<15;j++){
    const space=i===0&&j===7
    if(i===0&&!space&&j>4&&j<10)continue
    const p=x-.032+i*.026,q=y+(j-7)*.029
    box([p,q,z+.003],[.023,space?.142:.025,.005],space?0xcf883e:graphite)
    if(!space)box([p+.003,q+.004,z+.0056],[.003,.002,.0004],aluminum)
  }
  rod([x+.137,y-.215,z+.006],[x+.137,y+.215,z+.006],.009,graphite)
  const normal=new T.Vector3(-Math.cos(tilt),0,Math.sin(tilt))
  const center=new T.Vector3(x+.137+.144*Math.sin(tilt),y,z+.006+.144*Math.cos(tilt))
  add(new RoundedBoxGeometry(.012,.49,.287,2,.006).rotateY(tilt),center.toArray(),0x131419)
  center.addScaledVector(normal,.0066)
  bead([center.x+.113,y,center.z+.081],.003,0x52627b)
  const poster=canvas(1024,576,(g,w,h)=>{
    const grad=g.createLinearGradient(0,0,w,h)
    grad.addColorStop(0,'#0d1822');grad.addColorStop(1,'#371c12')
    g.fillStyle=grad;g.fillRect(0,0,w,h)
    g.fillStyle='#ff9f2f';g.beginPath();g.arc(512,218,87,0,Math.PI*2);g.fill()
    g.fillStyle='#1c1513';g.beginPath();g.moveTo(487,171);g.lineTo(559,218);g.lineTo(487,265);g.fill()
    g.font='bold 74px Arial';g.textAlign='center';g.fillStyle='#fff6ec';g.fillText('INTRO DE LA CC',512,423)
  })
  const video=document.createElement('video')
  video.playsInline=true;video.preload='none';video.src=asset('intro-cc.mp4')
  const movie=new T.VideoTexture(video)
  // Video frames are uploaded in display space. Linearize them before HDR compositing.
  const picture={value:poster},isMovie={value:false}
  const screen=new T.Mesh(new T.PlaneGeometry(.462,.462*9/16).rotateX(Math.PI/2-tilt).rotateZ(-Math.PI/2),
    new T.ShaderMaterial({
      uniforms:{picture,isMovie,screenId:{value:4}},
      vertexShader:`varying vec2 st;varying vec3 n;
      void main(){st=uv;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D picture;uniform bool isMovie;uniform float screenId;varying vec2 st;varying vec3 n;
      layout(location=1) out vec4 props;
      void main(){vec3 c=texture2D(picture,st).rgb;
        if(isMovie)c=pow(c,vec3(2.2));
        gl_FragColor=vec4(c*1.32,1.);props=vec4(n,screenId);}`
    }))
  screen.position.copy(center)
  scene.add(screen)
  let dirty=false,failed=false,version=-1,visible=false,uploadedAt=-1
  const frustum=new T.Frustum(),projection=new T.Matrix4()
  function display(tex){picture.value=tex;isMovie.value=tex===movie;dirty=true}
  video.onplaying=()=>display(movie)
  video.onended=()=>display(poster)
  video.onseeked=()=>{dirty=true}
  video.onpause=()=>{dirty=true}
  function toggle(){
    if(player.intent)return player.intent()
    playLocal()
  }
  function playLocal(){
    if(!video.paused){video.pause();return}
    sound.enable(video,center,screen.rotation.z,!screen.visible)
    failed=false
    if(video.ended)video.currentTime=0
    video.play().catch(err=>{
      if(err.name==='AbortError')return
      failed=true;display(poster);console.error('Intro de la CC',err)
    })
  }
  const aim=new T.Vector3(),forward=new T.Vector3(),ray=new T.Raycaster()
  function reachable(){
    const p=camera.position
    return screen.visible&&p.distanceToSquared(center)<6.1
  }
  function nearby(){
    return reachable()&&camera.getWorldDirection(forward).dot(aim.subVectors(center,camera.position).normalize())>.93
  }
  const bounds=new T.Box3(new T.Vector3(4.38,1.083,3.7),new T.Vector3(4.91,1.585,3.91))
  function hit(event){
    if(!reachable())return false
    camera.updateMatrixWorld()
    aimRay(ray,camera,event)
    return !!ray.ray.intersectBox(bounds,aim)
  }
  function click(event){
    if(!hit(event))return false
    toggle()
    return true
  }
  function update(dt){
    const inView=visible
    visible=false
    if(video.paused&&!dirty&&camera.zoom===1)return false
    const active=!video.paused&&reachable()
    const alignment=active?camera.getWorldDirection(forward).dot(aim.subVectors(center,camera.position).normalize()):0
    const fit=2*Math.tan(camera.fov*Math.PI/360)*camera.position.distanceTo(center)*Math.min(.73*camera.aspect/.462,.68/.26)
    const target=1+(Math.max(1,Math.min(5,fit))-1)*T.MathUtils.smoothstep(alignment,.989,.9995)
    const zoom=T.MathUtils.damp(camera.zoom,target,10,dt)
    const changed=zoom!==camera.zoom
    if(changed){
      camera.zoom=Math.abs(zoom-target)<.002?target:zoom
      camera.updateProjectionMatrix()
    }
    if(!video.paused){
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      visible=screen.visible&&frustum.intersectsObject(screen)
    }
    // Three relies on requestVideoFrameCallback. Some decoders stop notifying
    // while currentTime still advances. Sample the same media clock as the audio,
    // never queue old frames, and force an upload on re-entry, pause or seek.
    const time=video.currentTime
    const fresh=visible&&(!inView||version!==movie.version||Math.abs(time-uploadedAt)>=1/30)
    if((fresh||dirty)&&isMovie.value&&video.readyState>=video.HAVE_CURRENT_DATA){
      if(version===movie.version||dirty)movie.needsUpdate=true
      uploadedAt=time
      version=movie.version
    }
    const redraw=dirty||changed||fresh
    dirty=false
    return redraw
  }
  const rest=center.clone(),boxAtRest=bounds.clone()
  const key=new T.Vector3(x-.032,y,z+.008),originalKey=key.clone()
  function move(matrix,angle,hidden=false){
    key.copy(originalKey).applyMatrix4(matrix)
    screen.visible=!hidden
    center.copy(rest).applyMatrix4(matrix)
    screen.position.copy(center)
    screen.rotation.z=angle
    bounds.copy(boxAtRest).applyMatrix4(matrix)
  }
  function commit(matrix,angle,hidden){
    sound.moveVideo(center,angle,hidden)
  }
  const player={touch:(tip,margin=0)=>screen.visible&&tip.distanceTo(key)<.047+margin,move,commit,video,toggle,playLocal,update,nearby,hit,click,get visible(){return visible},label:()=>failed?'Reintentar video':!video.paused?'Pausar video':video.currentTime&&!video.ended?'Continuar video':'Ver Intro de la CC'}
  player.screen=screen
  return player
}
