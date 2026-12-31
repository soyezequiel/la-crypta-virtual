import {WorldMaterial} from '../world-material.js'
import * as T from 'three'
import {paintedPart} from './parts.js'
import {colors,slots,width,height,validDrawing} from '../wall-event.js'
import {strokes} from '../wall-paint.js'
import {guest} from '../wall-network.js'

// Keep the draft separate from the shared artwork and its paid signatures.
const scaleY=3.35/2048,scaleZ=1.96/1200
const centers=slots.map(([x,y])=>new T.Vector3(.355,10.06+(x+width/2-1024)*scaleY,4.76+(600-y-height/2)*scaleZ))
const sheetWidth=width*scaleY,sheetHeight=height*scaleZ
const commands=['draw','undo','publish','cancel']
function surface(x,y,w,h){
  const canvas=document.createElement('canvas')
  canvas.width=x;canvas.height=y
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new WorldMaterial({map,transparent:true,depthWrite:false}))
  return {mesh,map,ctx:canvas.getContext('2d')}
}
export function markers({mural,camera,plan,walker},scene){
  const table=plan?.items.get('obelisk')
  const root=new T.Group(),pens=[],axis=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1)
  root.name='Bandeja de fibras'
  const ink=surface(600,300,sheetWidth,sheetHeight)
  ink.mesh.rotation.set(Math.PI/2,0,Math.PI/2,'ZXY')
  ink.mesh.visible=false
  const panel=surface(960,240,.414,.1035)
  panel.mesh.position.set(0,-.075,.014)
  root.add(panel.mesh)
  scene.add(root,ink.mesh)
  const spot=new T.Vector3(),ray=new T.Ray(),inverse=new T.Matrix4(),point=new T.Vector3()
  const forward=new T.Vector3(),lines=[]
  let slot,active,writer,busy=false,status='',confirm=false,disposed=false,lastPose,drawing=false
  const controller=new AbortController()
  const tray=[]
  function box(x,y,z,w,h,d,color){
    tray.push([new T.BoxGeometry(w,h,d).translate(x,y,z),color])
  }
  box(0,0,.005,.432,.28,.01,0x704630)
  box(0,.057,.012,.41,.15,.006,0x302e29)
  for(const x of [-.21,.21])box(x,.057,.018,.011,.146,.016,0x96654a)
  root.add(paintedPart(tray))
  for(const [i,color] of colors.entries()){
    const barrel=[]
    for(const [length,y,a,b,col] of [
      [.111,-.002,.009,.009,0xf7ebd5],[.029,-.057,.0103,.0103,color],
      [.004,-.038,.0094,.0094,0x92968e],[.007,.043,.0094,.0094,color],
      [.015,.059,.004,.0085,0x272825],[.011,.071,.0024,.004,color]]){
      barrel.push([new T.CylinderGeometry(a,b,length,14).translate(0,y,0),col])
    }
    const pen=paintedPart(barrel)
    pen.name='Fibra '+(i+1)
    const home=new T.Vector3((i-2.5)*.06,.057,.0255)
    pen.position.copy(home);root.add(pen)
    pens.push({pen,home,i})
  }
  function update(){
    const pose=table?.pose
    root.visible=!table?.hidden&&!table?.stored
    if(lastPose===pose&&lastPose)return
    lastPose=pose
    const [x,y,angle,z]=pose??[0,0,0,0]
    const [ox,oy,yaw,oz]=table?.origin??[0,0,0,0]
    const a=angle-yaw
    root.position.set(.76-ox,8.5-oy,4.483-oz).applyAxisAngle(axisZ,a)
    root.position.x+=x;root.position.y+=y;root.position.z+=z
    root.rotation.z=Math.PI/2+a
    root.updateMatrixWorld()
  }
  function controls(){
    const {ctx,map}=panel
    ctx.fillStyle='#193436';ctx.fillRect(0,0,960,240)
    ctx.textAlign='center';ctx.font='bold 40px system-ui';ctx.fillStyle='#fff6db'
    const distance=ink.mesh.position.y-root.position.y
    const where=Math.abs(distance)>.7?'Muro · '+Math.abs(distance).toFixed(1).replace('.',',')+' m a la '+(distance>0?'derecha':'izquierda'):'Dibujá dentro del borde en el muro'
    ctx.fillText(status||(drawing?where:'Elegí una fibra'),480,59,920)
    for(const [i,label] of ['Dibujar','Deshacer',confirm?'Publicar':'Firmar','Cancelar'].entries()){
      ctx.fillStyle=i===2?'#ffc67f':'#d8eddb';ctx.fillRect(i*240+6,86,228,142)
      ctx.fillStyle='#142a27';ctx.fillText(label,i*240+120,173,211)
    }
    map.needsUpdate=true
  }
  function paint(){
    ink.ctx.clearRect(0,0,600,300)
    ink.ctx.strokeStyle='#dc9a3c';ink.ctx.lineWidth=6
    ink.ctx.strokeRect(3,3,594,294)
    strokes(ink.ctx,lines)
    ink.map.needsUpdate=true
  }
  function begin(){
    mural.showLatest?.()
    const latest=mural.latest??mural.page
    if(slot===undefined||latest?.[slot]){
      let best=Infinity
      const full=latest?.filter(Boolean).length===slots.length
      centers.forEach((p,i)=>{
        if(!full&&latest?.[i])return
        // The closest patch in the original layout is behind the table.
        // Prefer a free standing position within reach at the writer's height.
        const blocked=walker?.height(p.x+.46,p.y,95)===null
        const score=(blocked?10:0)+.45*Math.abs(p.y-camera.position.y)+4*Math.abs(p.z-(camera.position.z-.25))
        if(score<best){slot=i;best=score}
      })
    }
    ink.mesh.position.copy(centers[slot])
    ink.mesh.visible=drawing=true
    paint();controls()
  }
  update();controls()
  function local(hand){
    if(!root.visible||camera.position.distanceToSquared(root.position)>3.24)return false
    inverse.copy(root.matrixWorld).invert()
    ray.copy(hand.ray).applyMatrix4(inverse)
    spot.copy(hand.position).applyMatrix4(inverse)
    return true
  }
  function grab(hand,allowRay=true){
    if(active||busy||!local(hand))return
    let choice,best=.032
    for(const p of pens){
      const d=Math.min(spot.distanceTo(p.home)*.44,allowRay?ray.distanceToPoint(p.home):Infinity)
      if(d<best){choice=p;best=d}
    }
    if(!choice)return
    const {pen,home,i}=choice
    active=pen;scene.attach(pen)
    writer=hand;hand.writing=true
    status='';confirm=false;begin()
    let line
    const sign=hand.side==='left'?-1:1
    return {
      move(){
        // Grip between thumb and forefinger. The barrel leans out of the palm.
        forward.set(sign*.31,-.26,0).applyQuaternion(hand.quaternion).add(hand.forward).normalize()
        if(hand.thumbTip)pen.position.copy(hand.thumbTip).lerp(hand.indexTip,.5).addScaledVector(forward,-.026)
        else pen.position.copy(hand.position).lerp(hand.indexTip,.48)
        pen.quaternion.setFromUnitVectors(axis,forward)
        point.copy(pen.position).addScaledVector(forward,.076)
        const x=Math.round(300+600*(point.y-ink.mesh.position.y)/sheetWidth)
        const y=Math.round(150-300*(point.z-ink.mesh.position.z)/sheetHeight)
        if(point.x<.355&&point.x>.22)pen.position.x+=.355-point.x
        if(!drawing||point.x>.368||point.x<.22||forward.x>-.1||x<0||x>600||y<0||y>300){line=null;return}
        if(!line){
          if(lines.length>=100)return
          line=[i,1];lines.push(line);hand.pulse(.2,15)
        }else if(Math.hypot(x-line.at(-2),y-line.at(-1))<3)return
        line.push(x,y)
        if(!validDrawing({slot,lines,name:''})){
          line.length-=2
          if(line.length===2){lines.pop();line=null}
          status='Límite de puntos';controls()
        }
        paint()
      },
      release(){
        root.add(pen);pen.position.copy(home);pen.quaternion.identity()
        hand.writing=false;active=writer=null
      }
    }
  }
  function button(hand,touch){
    if(!local(hand)||busy||active)return
    if(touch){
      point.copy(hand.indexTip).applyMatrix4(inverse)
      if(point.z<-.002||point.z>.035)return
    }else{
      if(ray.direction.z>=-.001||ray.origin.z<.014)return
      ray.at((.014-ray.origin.z)/ray.direction.z,point)
    }
    if(Math.abs(point.x)>.206||point.y>-.06||point.y<-.122)return
    return commands[Math.floor((point.x+.207)/.1035)]
  }
  async function use(key){
    if(!key||busy||active)return
    status=''
    if(key==='cancel'){
      if(!confirm){lines.length=0;ink.mesh.visible=drawing=false;slot=undefined}
      confirm=false
    }else if(key==='draw'){
      confirm=false;begin()
    }else if(key==='undo'){
      lines.pop();confirm=false;paint()
    }else if(!lines.length)status='Primero dibujá tu firma'
    else if(!confirm){confirm=true;status='Se publicará como invitado'}
    else if(mural.latest?.[slot]&&mural.latest.filter(Boolean).length<slots.length){
      confirm=false;status='Cambió el lugar. Revisá el dibujo';begin()
    }else{
      confirm=false;busy=true;status='Enviando…';controls()
      try{
        await mural.publish({slot,lines,name:''},guest(),{signal:controller.signal})
        lines.length=0;status='Firma publicada';ink.mesh.visible=drawing=false;slot=undefined
      }catch(error){
        status=error.message?.includes('ya firmó')?'Esta identidad ya firmó el muro':'Sin confirmación. Borrador conservado'
      }
      busy=false
    }
    if(!disposed)controls()
  }
  return {grab,button,use,update,dispose(){
    disposed=true;controller.abort()
    if(writer)writer.writing=false
    if(active)root.add(active)
    root.removeFromParent();ink.mesh.removeFromParent()
    root.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
    ink.mesh.geometry.dispose();ink.mesh.material.dispose()
    ink.map.dispose();panel.map.dispose()
  }}
}
