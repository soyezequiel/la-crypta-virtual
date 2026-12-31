import {aimRay} from './interactions/ray.js'
import * as T from 'three'
import {firstHit} from './interaction-geometry.js'
import {fixture,pickupLight,steel,alloy,smoked,crystal,walnut,water} from './pieces'
import {cupMotion,airCurrent} from './cup-motion.js'
import {physicalLiquid} from './fluids.js'
import {drinkingAngle,interior,serving,discharge,waterJet} from './fluid-physics.js'
import './coffee.css'

const tray=new T.Vector3(2.561,13.349,4.4056),table=new T.Vector3(3.514,13.772,4.485)
function contactMaterial(hit,materials){
 const {object,face}=hit,attrs=object.geometry.attributes
 if(object.material.defines?.GLASS_TOP)return 'glass'
 if(attrs.paint){
  const kind=attrs.paint.getW(face.a)
  if(kind===steel||kind===alloy)return 'metal'
  if(kind===smoked||kind===crystal)return 'glass'
  if(kind===walnut)return 'wood'
 }
 if(attrs.materialId){
  const mat=materials[attrs.materialId.getX(face.a)]
  if(/Vidrio|Cristal/.test(mat.name))return 'glass'
  if(mat.met>.5||/Acero|Latón|Níquel|Forja/.test(mat.name))return 'metal'
  if(/Roble|Cedro|Caoba|Nogal|Pino|Fresno|Guatambú|Tablones/.test(mat.name))return 'wood'
 }
 return 'solid'
}
const smooth=(v,a,b)=>T.MathUtils.smoothstep(v,a,b)
const pi=Math.PI
function model(scene,home){
 const cup=new T.Group()
 const ceramic=fixture(scene,home,'Taza de espresso',[0,0,0],0,2,[1,.95,.87],[.68,.48,.34])
 const ivory=0xfff7e5
 ceramic.lathe([0,0,0],[[0,0],[.028,0],[.029,.003],[.029,.006],[.034,.01],[.038,.016],
   [.041,.028],[.043,.048],[.044,.076],[.0435,.078],[.042,.0785],[.0405,.078],
   ...interior.slice().reverse(),[0,.012]],ivory,0,64)
 ceramic.tube([[.041,0,.059],[.061,0,.062],[.069,0,.053],[.065,0,.034],[.052,0,.024],[.037,0,.022]],.0054,ivory,0,36,10)
 for(const [z,r,h] of [[.07,.0439,.002],[.066,.0437,.0008],[.018,.0389,.0013]])
  ceramic.lathe([0,0,0],[[r,z],[r+.0001,z+h]],0x157467,0,64)
 ceramic.build(cup)
 const liquid=new T.Mesh(new T.RingGeometry(0,1,64,8),new T.ShaderMaterial({
  uniforms:{night:home.night,clock:{value:0},wave:{value:new T.Vector3()},cold:{value:false},
    atlas:home.panoramas,probe:{value:new T.Vector2()},filling:{value:0}},
  vertexShader:`varying vec2 v;varying vec3 n;uniform vec3 wave;
   void main(){
    v=position.xy;
    float rise=clamp(dot(v,wave.xy)+wave.z*(1.-2.*dot(v,v)),-.009,.009);
    vec3 normalLocal=normalize(vec3(4.*wave.z*v-wave.xy,1.));
    n=normalize(normalMatrix*normalLocal);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(v,rise,1.);
   }`,
  fragmentShader:`varying vec2 v;varying vec3 n;uniform float night,clock;uniform bool cold;
   uniform sampler2D atlas;uniform vec2 probe;uniform float filling;
   layout(location=1) out vec4 props;
   void main(){
    float r=length(v),a=atan(v.y,v.x);
    float foam=sin(a*4.+r*19.+clock)*.04+sin(27.*v.y+7.*sin(v.x*6.+clock))*.04;
    float bubbles=fract(sin(dot(floor(v*120.),vec2(12.91,78.23)))*31542.);
    vec3 c=mix(vec3(.091,.023,.006),vec3(.76,.368,.106),smoothstep(.58,.98,r+foam));
    c+=.09*max(0.,foam+.1)+.26*step(.95,bubbles)*smoothstep(.64,.87,r);
    c+=.32*smoothstep(.977,.995,r);
    vec3 normal=normalize(n);
    if(cold){
     vec2 ripple=v/max(r,.02)*sin(21.*r-clock*31.)*(1.-r)*filling;
     normal=normalize(normal+vec3(ripple*.16+.11*v*smoothstep(.89,1.,r),0.));
     vec3 dir=reflect(vec3(0.,0.,-1.),normal)*mat3(viewMatrix);
     vec2 uv=vec2(.5+atan(dir.x,dir.y)/6.283185,.5-asin(clamp(dir.z,-1.,1.))/3.14159);
     vec3 env=textureLod(atlas,(probe+clamp(uv,.013,.987))/vec2(4.,5.),1.25).rgb;
     float fresnel=.04+.63*pow(1.-clamp(normal.z,0.,1.),4.);
     c=mix(vec3(.47,.52,.48),vec3(.21,.32,.32),smoothstep(.23,1.,r));
     c+=min(32.*env*env*env*env,vec3(3.5))*fresnel+.34*smoothstep(.95,1.,r);
    }
    c+=.18*pow(max(0.,dot(normal,normalize(vec3(.24,.54,.8)))),35.);
    gl_FragColor=vec4(c*(1.-.55*night),1.);props=vec4(normal,cold?.08:.18);
   }`
 }))
 cup.add(liquid)
 const flow=new T.Group()
 const espresso=fixture(scene,home,'Espresso',[0,0,0],0,2,[1,.91,.76],[.72,.53,.36])
 for(const x of [-.018,.018])espresso.rod([x,0,0],[x,0,-.088],.0025,0xa54e18,2)
 espresso.build(flow)
 flow.position.copy(tray);flow.position.z=4.513
 const stream=new T.Group()
 const spout=fixture(scene,home,'Agua del dispenser',[0,0,0],0,8,[.81,.94,1],[.42,.52,.6])
 spout.rod([0,0,0],[0,0,-1],.0032,0x96dafa,water,12)
 spout.build(stream)
 // Layer translucent wisps over the coffee, facing the viewer.
 const steam=new T.Mesh(new T.PlaneGeometry(.136,.18,1,12),new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{clock:{value:0},strength:{value:0},drift:{value:new T.Vector2()}},
  vertexShader:`varying vec2 v;uniform vec2 drift;
   void main(){
    v=uv;
    vec4 p=modelMatrix*vec4(position,1.);
    p.xy+=drift*uv.y*uv.y;
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,
  fragmentShader:`varying vec2 v;uniform float clock,strength;
   layout(location=1) out vec4 props;
   void main(){
    float x=v.x-.5,y=v.y,t=clock*2.2,alpha=0.;
    for(int i=0;i<4;i++){
      float f=float(i);
      float dx=x-.087*(f-1.5)-(.025+y*.076)*sin(y*8.-t+f*2.)-.032*cos(y*13.-1.28*t+f);
      alpha+=exp(-dx*dx/(.00054+.004*y))*(.62+.38*sin(9.*y-t*1.5+f));
    }
    alpha*=strength*smoothstep(0.,.12,y)*pow(1.-y,1.35);
    gl_FragColor=vec4(1.4,1.38,1.31,alpha*.28);props=vec4(0.);
   }`
 }))
 steam.geometry.computeBoundingSphere()
 steam.geometry.boundingSphere.radius+=.22
 scene.add(cup,flow,steam,stream)
 return {cup,liquid,flow,steam,stream}
}

export function coffee(scene,home,walker,sound,wake,furniture){
 const {camera}=walker
 let station=home.taps[0],{tap,front}=station,discharged=0
 const {cup,liquid,flow,steam,stream}=model(scene,home)
 const focus=pickupLight(cup)
 const legacy={geometry:liquid.geometry,material:liquid.material},wrist=new T.Euler()
 let physics=false,fluid
 const motion=cupMotion(walker),draft=airCurrent(walker.doors),drift=new T.Vector2()
 const sampledAt=new T.Vector3(Infinity,0,0)
 liquid.material.uniforms.wave.value=motion.wave
 const ui=document.createElement('div')
 ui.id='coffee';ui.hidden=true
 ui.innerHTML=`<span role="status"></span><button data-action="grab"><b>E</b> Agarrar taza</button>
  <button data-action="fill"><b>E</b> Llenar con agua</button>
  <button data-action="sip"><b>F</b> Tomar</button><button data-action="put"><b>G</b> Dejar taza</button>`
 document.querySelector('#interaction').append(ui)
 const label=ui.querySelector('span'),[grab,fill,sip,put]=ui.querySelectorAll('button')
 const toast=document.createElement('div')
 toast.id='reward';toast.hidden=true;toast.setAttribute('role','status')
 document.body.append(toast)
 const ray=new T.Raycaster(),center=new T.Vector3(),rotation=new T.Quaternion(),dest=new T.Vector3()
 const origin=new T.Vector3(),originRotation=new T.Quaternion(),right=new T.Vector3(1,0,0)
 const neutral=new T.Quaternion()
 let steamFrame=-1,state='empty',spot=tray,time=0,clock=0,sips=0,level=0,queue=0,hide,heat=0
 let surface='metal',cold=false,pouring=false
 let started,gesture,waterStart
 cup.position.copy(tray)
 // The drink mesh is anchored at its foot. Keep a centred collision body
 // while carrying it or in flight, leaving the dispenser animations intact.
 const body={cup:true,name:'Taza',h:.079,r:.044,mass:.24,surface:'ceramic',mode:'stored',
   group:new T.Object3D(),velocity:new T.Vector3(),spin:new T.Vector3(),
   shape:[[0,.039],[.012,.031,0,.012],[.012,.009,0,.062],[-.006,.009,0,.058]],
   stepLimit:.006}
 const half=new T.Vector3()
 function syncBody(){
   body.group.quaternion.copy(cup.quaternion)
   body.group.position.copy(cup.position).add(half.set(0,0,body.h/2).applyQuaternion(cup.quaternion))
   body.mass=.24+level*serving*1000
 }
 function syncCup(){
   cup.quaternion.copy(body.group.quaternion)
   cup.position.copy(body.group.position).sub(half.set(0,0,body.h/2).applyQuaternion(cup.quaternion))
 }
 body.toss=()=>transition('loose')
 body.sync=()=>{
   syncCup()
   if(half.z<.017){level=sips=heat=0}
   if(body.group.position.z< -2){
     cup.position.copy(tray);cup.quaternion.identity();spot=tray
     transition('rest')
   }else if(body.mode==='rest'){
     spot=cup.position.clone();surface='solid'
     transition('rest')
     if(!sips&&queue){queue--;brew()}
   }else if(state!=='loose')transition('loose')
 }
 function notice(message,celebrate=false){
  clearTimeout(hide)
  toast.textContent=message;toast.hidden=false
  if(celebrate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   for(let i=0;i<34;i++){
    const spark=document.createElement('i')
    spark.style.background=['#ffb555','#8df2cc','#fff7de','#ff8366'][i%4]
    const dx=(Math.random()-.5)*Math.min(innerWidth*.85,620)
    toast.append(spark)
    spark.animate([{transform:'scale(.3)'},{transform:'translate('+dx*.65+'px,-82px) rotate(170deg)',offset:.36},
     {transform:'translate('+dx+'px,135px) rotate(510deg)',opacity:0}],{duration:950+Math.random()*580,easing:'ease-out',fill:'forwards'})
   }
  }
  hide=setTimeout(()=>toast.hidden=true,2800)
 }
 function transition(next){
  started=gesture=waterStart=undefined
  if(next==='held'){
    syncBody()
    body.begin()
  }else if(next==='rest'&&spot!==tap&&spot!==tray){
    syncBody()
    body.mode='rest';body.velocity.setScalar(0);body.spin.setScalar(0)
  }else if(next!=='loose')body.mode='stored'
  origin.copy(cup.position);originRotation.copy(cup.quaternion)
  time=0;state=next;wake()
 }
 function schedule(){
  if(!body.schedule)return
  started=performance.now()
  const v=body.read()
  const action={kind:state,at:Date.now(),p:v.p,q:v.q}
  if(state==='lift'||state==='sip'){
   hand(state==='sip'?1:0)
   action.to=dest.toArray();action.turn=rotation.toArray()
   body.schedule(action)
   return
  }
  if(state==='fill')waterStart=station.tank.liquid.volume
  body.schedule(action,spot.toArray(),waterStart)
 }
 function brew(){
  if(body.reserve&&!body.reserve())return
  spot=tray;cup.position.copy(spot);cup.quaternion.identity()
  level=0;heat=0;cold=false;surface='metal'
  transition('brew');schedule();sound.coffee('brew')
 }
 function paid(sats,payment){
  if(payment&&body.receipt)return body.receipt(sats,payment)
  sound.coffee('paid')
  if(state==='empty'||(state==='rest'&&!sips))brew()
  else queue++
  notice('⚡ Pago confirmado · '+sats.toLocaleString('es-AR')+' sats · '+(queue?'Café en espera':'¡Gracias!'),true)
 }
 function near(point){
  const reach=point===spot&&surface==='glass'?2.45:1.9
  return camera.position.distanceToSquared(point)<reach*reach&&Math.abs(camera.position.z-point.z)<(point===spot?1.8:1.48)
 }
 function aim(event){
  camera.updateMatrixWorld()
  aimRay(ray,camera,event)
 }
 function atTap(event){
  let ready=false
  for(const s of home.taps){
   if(!near(s.tap)||camera.position.x<=s.tap.x+.015||camera.position.z<=s.tap.z-.1)continue
   if(!ready){aim(event);ready=true}
   if(ray.ray.intersectsBox(s.bounds))return s
  }
 }
 function select(s){
  station=s;tap=s.tap;front=s.front
  stream.position.copy(tap);stream.position.z+=waterJet.height
 }
 function canFill(event){
  if(sips||state!=='held'&&state!=='empty'&&state!=='rest')return
  const s=atTap(event)
  if(!s||s.tank.mode!=='home'||s.tank.liquid.volume<serving)return
  if(state!=='held'&&(spot===s.tap||near(spot)))return
  return s
 }
 function target(event,refill=!!canFill(event)){
  if(atPanel(event))return 'panel'
  if(refill)return 'fill'
  if(atCup(event))return 'grab'
 }
 function aimed(event){
  const action=target(event)
  return !!action&&action!=='panel'
 }
 function atCup(event,exact=false){
  if((state!=='rest'&&state!=='empty')||!near(spot))return false
  if(spot===tap&&atTap(event)===station)return true
  aim(event)
  center.copy(spot);center.z+=.043
  if(event?.ray&&event.position?.distanceTo(center)<.078)return true
  return ray.ray.distanceToPoint(center)<(exact ? .044 : event ? .094 : spot===table ? .108 : .21)
 }
 // Only raycast on placement. Check the whole footprint so a cup cannot
 // balance on a chair edge or stick to a wall, a moving door or a sloping top.
 function support(){
  camera.updateMatrixWorld()
  const test=new T.Raycaster()
  test.far=2.45
  aimRay(test,camera,walker.xrPointer)
  const nearby=home.clusters.concat(furniture).filter(({bounds,m,leaf})=>!leaf&&m.visible&&
    bounds.distanceToPoint(camera.position)<2.5)
  function first(){
   return firstHit(test,nearby)
  }
  const hit=first()
  if(!hit)return
  const material=contactMaterial(hit,home.materials)
  if(hit.distance>1.86&&material!=='glass')return
  const pos=hit.point,drop=camera.position.z-pos.z
  const n=hit.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld))
  if(drop<.24||drop>1.36||Math.abs(n.z)<.998)return
  test.far=.14
  for(const [dx,dy] of [[.07,0],[-.045,0],[0,.045],[0,-.045],[0,0]]){
   test.ray.origin.copy(pos).add(new T.Vector3(dx,dy,.115))
   test.ray.direction.set(0,0,-1)
   const foot=first()
   if(!foot||Math.abs(foot.point.z-pos.z)>.003)return
  }
  pos.z+=.0005
  return {pos,material}
 }
 function act(action,event){
  if(action==='grab'&&(state==='rest'||state==='empty')&&near(spot)){
   if(body.reserve&&!body.reserve())return false
   sound.enable()
   if(event?.ray)transition('held')
   else{transition('lift');schedule()}
   sound.coffee('grab',spot,surface,level)
  }else if(action==='fill'){
   const s=canFill(event)
   if(!s)return false
   if(body.reserve&&!body.reserve(s.tank))return false
   select(s)
   sound.enable()
   // Fetch the empty cup locally when starting at a dispenser.
   if(state!=='held'){cup.position.copy(front);cup.quaternion.identity()}
   spot=tap;surface='metal';cold=true;heat=0;pouring=false;discharged=0
   transition('fill');schedule()
  }else if(action==='sip'&&state==='held'&&sips){
   transition('sip');schedule();sound.coffee('sip')
  }else if(action==='return'&&state==='held'){
   spot=tray;surface='metal'
   cup.position.copy(tray);cup.quaternion.identity()
   transition('rest')
   if(!sips&&queue){queue--;brew()}
  }else if((action==='put'||action==='interact')&&state==='held'){
   const s=atTap(walker.xrPointer)
   if(s)select(s)
   const next=s?{pos:tap,material:'metal'}:near(table)?{pos:table,material:'wood'}:
     near(tray)?{pos:tray,material:'metal'}:support()
   if(!next){
    if(action==='interact')return false
    notice('Mirá una mesa cercana con espacio para la taza');return true
   }
   spot=next.pos;surface=next.material
   transition('put');schedule()
  }else return false
  return true
 }
 const panel=new T.Box3(new T.Vector3(2.38,13.30,4.63),new T.Vector3(2.74,13.39,4.78))
 function atPanel(event){
  if(camera.position.y>=13.34||!near(tray))return false
  aim(event)
  return ray.ray.intersectsBox(panel)
 }
 function use(event){
  const action=target(event)
  return action==='panel'?consult():act(action,event)
 }
 function consult(){
  sound.enable()
  sound.contact('switch',tray,.55)
  notice(state==='brew'?'El espresso está saliendo…':'Un zap en el postnet de al lado prepara un espresso')
  return true
 }
 function hand(amount){
  const wide=Math.min(1,camera.aspect)
  const scale=Math.tan(camera.fov*pi/360)/camera.zoom
  const distance=Math.max(.29,.185/(scale*wide))
  const d=T.MathUtils.lerp(distance,.147,amount)
  dest.set((1-amount)*d*scale*wide*.49,-d*scale*(.68-.12*amount)-.024*amount,-d)
  dest.applyQuaternion(camera.quaternion).add(camera.position)
  if(walker.xrGrip)dest.lerp(walker.xrGrip.position,1-amount)
  rotation.setFromAxisAngle(right,-pi/2+.24+amount*.91).premultiply(camera.quaternion)
  if(physics&&sips){
   // Keep the wrist upright when looking around. Only tilt to the lip to drink.
   const carry=T.MathUtils.clamp(walker.pitch+.12,-.1,.12)
   const drink=amount?drinkingAngle(level):carry
   rotation.setFromEuler(wrist.set(T.MathUtils.lerp(carry,drink,amount),0,-walker.yaw,'ZXY'))
  }
 }
 function putUnderTap(){
  // Approach horizontally for the last few centimetres under the nozzle.
  const f=smooth(time,0,.47)
  cup.position.lerpVectors(origin,front,f).lerp(tap,smooth(time,.47,.69))
  cup.quaternion.slerpQuaternions(originRotation,neutral,f)
  return time>=.69
 }
 function update(dt,active,modal,simulate=physics,sample){
  time=started===undefined?time+dt:Math.max(time,(performance.now()-started)*.001)
  clock+=dt
  let animate=simulate!==physics
  if(animate){
   physics=simulate
   if(!physics){
    fluid?.stop()
    Object.assign(liquid,legacy)
   }else motion.update(0,false,0)
  }
  flow.visible=stream.visible=false
  if(gesture){
   const sip=gesture.kind==='sip'
   const f=sip?smooth(time,0,.42)*(1-smooth(time,.64,1.04)):smooth(time,0,spot===tap?.68:.5)
   cup.position.lerpVectors(origin,dest,f)
   cup.quaternion.slerpQuaternions(originRotation,rotation,f)
   if(sip)level=(sips-smooth(time,.38,.77))/3
   else cup.position.z+=.054*Math.sin(pi*f)
   animate=true
   if(sip?time>=1.04:f===1){
    if(sip)sips=Math.max(0,sips-1)
    gesture=undefined
   }
  }else if(state==='brew'){
   animate=true
   level=smooth(time,1.22,4.25)
   if(!physics){
    flow.visible=time>1.08&&time<4.28
    flow.scale.set(1+.11*Math.sin(43*time),1, smooth(time,1.08,1.24)*(1-.44*level)*(1-smooth(time,4.1,4.28)))
   }
   heat=smooth(time,1.6,3.2)
   if(time>4.65){sips=3;transition('rest');sound.coffee('ready');notice('Tu café está listo')}
  }else if(state==='fill'){
   animate=true
   if(putUnderTap()&&!pouring){
    pouring=true;sound.coffee('put',tap,surface);sound.coffee('water',tap)
   }
   const t=time-waterJet.start,out=discharge(t,waterJet)
   if(waterStart!==undefined){
    station.tank.draw=0
    station.tank.liquid.volume=waterStart-out*serving
   }else station.tank.draw=(out-discharged)*serving
   station.tank.pump=smooth(t,0,.14)*(1-smooth(t,2.06,2.34))
   discharged=out
   level=smooth(time,.9,3.02)
   if(!physics){
    stream.visible=time>.84&&time<3.09
    stream.scale.set(1+.08*Math.sin(time*57),1,(.073-.052*level)*smooth(time,.84,.91)*(1-smooth(time,3.01,3.09)))
   }
   if(time>3.27){sips=3;transition('rest');sound.score?.gesture('filled',tap);notice('Agua fría lista')}
  }else if(state==='held'){
   animate=body.follow(dt)||animate
   syncCup()
  }else if(state==='lift'||state==='sip'){
   const amount=state==='sip'?smooth(time,0,.42)*(1-smooth(time,.64,1.04)):0
   if(state==='sip')level=(sips-smooth(time,.38,.77))/3
   hand(amount)
   if(state==='lift'){
    const f=smooth(time,spot===tap?.21:0,spot===tap?.68:.5)
    if(spot===tap)cup.position.lerpVectors(origin,front,smooth(time,0,.21)).lerp(dest,f)
    else cup.position.lerpVectors(origin,dest,f)
    cup.position.z+=.054*Math.sin(pi*f)
    cup.quaternion.slerpQuaternions(originRotation,rotation,f)
    if(f===1)transition('held')
    animate=true
   }else{
    cup.position.copy(dest);cup.quaternion.copy(rotation)
    if(state==='sip'){
     animate=true
     if(time>1.04){sips--;transition('held')}
    }
   }
  }else if(state==='put'){
   const f=smooth(time,0,.4)
   if(spot!==tap){
    cup.position.lerpVectors(origin,spot,f)
    cup.position.z+=.06*Math.sin(pi*f)
    cup.quaternion.slerpQuaternions(originRotation,neutral,f)
   }
   animate=true
   if(spot===tap?putUnderTap():f===1){
    sound.coffee('put',spot,surface,level)
    transition('rest')
    if(!sips&&queue){queue--;brew()}
   }
  }
  liquid.material.uniforms.cold.value=cold
  liquid.material.uniforms.clock.value=clock*.57
  if(physics){
   fluid??=physicalLiquid(scene,cup,liquid,stream,flow)
   animate=fluid.update(dt,state,time,level,cold)||animate
  }else{
   animate=motion.update(dt,state==='held',level)||animate
   liquid.visible=level>0
   liquid.position.z=.015+.052*level
   const radius=.032+.0078*Math.sqrt(level)
   liquid.scale.set(radius,radius,1)
  }
  // Both fluid solvers share the actual rim displacement.
  if(state==='held'&&level>0)sound.slosh(cup.position,motion.wave.length()*Math.sqrt(level))
  if((cold||physics)&&(level>0||state==='brew'||state==='fill')){
   const p=cup.position,u=liquid.material.uniforms
   u.filling.value=stream.visible?smooth(time,.88,1.1)*(1-smooth(time,2.78,3.09)):0
   if(sampledAt.distanceToSquared(p)>.04){
    sampledAt.copy(p)
    const i=home.probes.findIndex(([,lo,hi])=>p.x>=lo[0]&&p.x<=hi[0]&&p.y>=lo[1]&&p.y<=hi[1]&&p.z>=lo[2]&&p.z<=hi[2])
    const probe=i>=0?i:p.y>17?16:17
    u.probe.value.set(probe%4,Math.floor(probe/4))
   }
  }
  heat=Math.max(0,heat-dt/120)
  steam.visible=heat>0&&level>.02&&state!=='sip'&&near(cup.position)
  if(steam.visible){
   // The wisps need only 24 samples per second when the visitor stands still.
   const frame=Math.floor(clock*24)
   animate=animate||steamFrame!==frame
   steamFrame=frame
   steam.material.uniforms.clock.value=clock
   steam.material.uniforms.strength.value=heat
   draft(cup.position,clock,sound.wind,drift)
   steam.material.uniforms.drift.value.lerp(drift,1-Math.exp(-dt*5))
   steam.position.set(0,0,.076).applyQuaternion(cup.quaternion).add(cup.position)
   steam.position.z+=.09
   steam.rotation.set(pi/2,0,Math.atan2(camera.position.x-steam.position.x,steam.position.y-camera.position.y),'ZXY')
  }else if(steamFrame>=0){
   steamFrame=-1
   animate=true
  }
  const holding=state==='held'||state==='sip'
  const refill=!modal&&!!canFill()
  const action=modal?null:target(null,refill)
  const canGrab=action==='grab'
  if(sample)sample.coffee=action
  ui.toggleAttribute('hidden',modal||!(holding||canGrab||refill||(state==='brew'&&near(tray))||(state==='fill'&&near(tap))))
  if(!ui.hidden){
   grab.toggleAttribute('hidden',!canGrab)
   fill.toggleAttribute('hidden',!refill)
   sip.toggleAttribute('hidden',!holding||!sips)
   put.toggleAttribute('hidden',!holding)
   sip.toggleAttribute('disabled',state==='sip')
   put.toggleAttribute('disabled',state==='sip')
   const msg=state==='brew'?(time<1.12?'Moliendo café…':'Preparando espresso…'):
     state==='fill'?'Sirviendo agua…':sips?(cold?'Agua · ':'')+sips+(sips===1?' sorbo':' sorbos'):'Taza vacía'
   if(label.textContent!==msg)label.textContent=msg
  }
  return animate
 }
 body.read=()=>({p:cup.position.toArray(),q:cup.quaternion.toArray(),mode:state,sips,level,cold,
   spot:spot===tray?'tray':spot===tap?'tap':'table',station:home.taps.indexOf(station)})
 body.write=(v,remote,age=Infinity)=>{
   if(home.taps[v.station])select(home.taps[v.station])
   cup.position.fromArray(v.p);cup.quaternion.fromArray(v.q)
   spot=v.spot==='tray'?tray:v.spot==='tap'?tap:cup.position.clone()
   level=v.level;sips=v.sips;cold=v.cold;heat=0
   if(v.mode==='loose')syncBody()
   const a=v.action
   if(a && age<({brew:4650,fill:3270,put:spot===tap?690:400,sip:1040,lift:680})[a.kind]){
     cup.position.fromArray(a.p);cup.quaternion.fromArray(a.q)
     transition(remote?'remote':a.kind)
     started=performance.now()-age
     if(remote){
       gesture=a
       dest.fromArray(a.to);rotation.fromArray(a.turn)
     }else if(a.kind==='fill'){
       waterStart=v.remaining+serving
       pouring=age>=690;discharged=0
     }
   }else{
     if(remote && a?.kind==='sip'){sips=Math.max(0,sips-1);level=sips/3}
     transition(remote?'remote':v.mode)
   }
 }
 body.accept=()=>transition('held')
 body.fall=()=>{
   syncBody()
   body.mode='free';body.quiet=0
   body.velocity.setScalar(0);body.spin.setScalar(0)
   transition('loose')
 }
 return {body,buttons:{grab,fill,sip,put},paid,act,use,consult,target,atCup,aimed,canFill,atPanel,update,
  get pickup(){return !ui.hidden&&!grab.hidden?focus:null},
  get physics(){return physics},get steaming(){return steam.visible},get state(){return state},get sips(){return sips}}
}
