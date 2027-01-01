import {aimRay} from './interactions/ray.js'
import {contacts} from './contacts'
import * as T from 'three'
import {fixture,steel,led} from './pieces'
import {canvas} from './fittings'
import {terminal} from './terminal'

const mint='#7ef2c4',amber='#ffb152',paper='#fff7ea'
function text(g,str,x,y,size,color=paper,align='left',max=1000){
 g.font='bold '+size+'px Arial'
 g.fillStyle=color;g.textAlign=align;g.fillText(str,x,y,max)
}
function avatar(g,x,y,r,img,name){
 g.save();g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.clip()
 g.fillStyle='#38545a';g.fillRect(x-r,y-r,r*2,r*2)
 if(img?.naturalWidth){
  const w=img.naturalWidth,h=img.naturalHeight,s=Math.min(w,h)
  g.drawImage(img,(w-s)/2,(h-s)/2,s,s,x-r,y-r,r*2,r*2)
 }else text(g,name[0].toUpperCase(),x,y+r*.33,r,paper,'center')
 g.restore()
}
function board(g,tops,live,images){
 g.fillStyle='#0c2022';g.fillRect(0,0,660,960)
 text(g,'Top de zaps',34,69,51)
 const status=live===null?'CONECTANDO…':live?'EN LÍNEA':'SIN CONEXIÓN'
 text(g,'●  '+status,626,61,24,live?mint:amber,'right',218)
 text(g,'POSTNET   /   ÚLTIMOS 30 DÍAS',37,111,26,mint)
 for(const [index,person] of contacts.entries()){
  const base=177+index*405,accent=index?mint:amber
  avatar(g,71,base,35,images[index],person.name)
  text(g,person.name,125,base+10,39,accent)
  text(g,'SATS',610,base+10,26,accent,'right')
  for(let i=0;i<5;i++){
   const y=base+74+i*60,row=tops[index]?.[i]
   g.fillStyle=i===0?'#213c3c':'#162f32';g.fillRect(32,y-27,596,54)
   text(g,'0'+(i+1),48,y+9,26,i===0?accent:'#bbd7d7')
   if(!row){text(g,'—',110,y+8,25,'#709090');continue}
   const known=contacts.findIndex(p=>p.key===row.key)
   const name=contacts[known]?.name||row.name||row.key.slice(0,10)+'…'
   avatar(g,124,y,21,images[known]??row.image,name)
   text(g,name,162,y+11,33,paper,'left',285)
   text(g,row.sats.toLocaleString('es-AR'),610,y+11,33,accent,'right',150)
  }
 }
}
function face(scene,texture,w,h,position,z,tilt,screenId){
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
  uniforms:{art:{value:texture},screenId:{value:screenId}},
  vertexShader:`varying vec2 st;varying vec3 n;
  void main(){st=uv;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 st;varying vec3 n;uniform sampler2D art;uniform float screenId;
  layout(location=1) out vec4 props;
  void main(){gl_FragColor=vec4(texture2D(art,st).rgb*1.42,1.);props=vec4(n,screenId);}`
 }))
 mesh.position.copy(position)
 mesh.rotation.set(tilt,0,z,'ZXY')
 scene.add(mesh)
 return mesh
}
export function postnet(scene,home,camera,invalidate,onPaid,onZap,sound){
 const base=new T.Vector3(3.338,13.772,4.485),angle=.14,tilt=.48
 const graphite=0x21272c,trim=0x464e57
 const make=(name,p,rot)=>fixture(scene,home,name,p.toArray(),rot,2,[.93,.86,.79],[.49,.39,.3])
 const pos=make('Postnet Lightning',base,angle)
 const local=(y,z)=>new T.Vector3(0,y,z).applyAxisAngle(new T.Vector3(0,0,1),angle).add(base)
 const pad=(x,y,z)=>[x,y*Math.cos(tilt)-z*Math.sin(tilt),.085+y*Math.sin(tilt)+z*Math.cos(tilt)]
 pos.box([0,0,.014],[.135,.198,.028],graphite,.012)
 pos.box([0,.057,.062],[.118,.078,.094],trim,.014)
 pos.box(pad(0,0,0),[.154,.25,.045],graphite,.016,0,tilt)
 pos.box(pad(0,0,.023),[.144,.237,.006],0x080c11,.003,0,tilt)
 pos.build()
 const lcd=canvas(512,768,g=>{
  g.fillStyle='#0a2427';g.fillRect(0,0,512,768)
  text(g,'la crypta',34,74,46,mint)
  text(g,'⚡',476,78,54,amber,'right')
  text(g,'Enviar zap',29,202,90)
  text(g,'Naranja  /  La Crypta',34,275,43)
  g.fillStyle=mint;g.fillRect(30,415,452,148)
  text(g,'CONTACTOS   ›',255,504,47,'#103036','center')
  text(g,'Tocá para empezar',256,672,32,paper,'center')
 })
 const [,y,z]=pad(0,0,.027)
 const screen=face(scene,lcd,.137,.222,local(y,z),angle,tilt,2)
 const mount=new T.Vector3(4.818,13.076,4.81),rotation=-1.35
 const tv=make('Televisor de zaps',mount,rotation)
 tv.box([0,.081,0],[.115,.16,.28],trim,.01,steel)
 tv.box([0,0,0],[.522,.046,.755],graphite,.014)
 tv.box([0,-.022,0],[.504,.006,.73],0x07090a,.003)
 tv.oval([.218,-.024,-.37],[.003,.002,.002],0x51e8ac,led)
 tv.build()
 let tops=[],online=null
 const images=contacts.map(person=>{
  const img=new Image()
  img.crossOrigin='anonymous';img.referrerPolicy='no-referrer'
  img.onload=()=>redraw()
  img.src=person.picture
  return img
 })
 const display=canvas(660,960,g=>board(g,tops,online,images))
 const panel=face(scene,display,.49,.714,mount.clone().add(new T.Vector3(-.026*Math.sin(-rotation),-.026*Math.cos(rotation),0)),rotation,Math.PI/2,3)
 const panelBounds=new T.Box3().setFromObject(panel).expandByScalar(.01)
 const dialog=terminal(display.image,onPaid)
 function redraw(){
  board(display.image.getContext('2d'),tops,online,images)
  display.needsUpdate=true
  dialog.refresh()
  invalidate(panelBounds,display)
 }
 const ray=new T.Raycaster()
 function target(event){
  const p=camera.position
  const nearTV=p.z>=3.5&&p.z<=5.88&&p.x<=4.96&&p.x>=1.82&&p.y>=11.36&&p.y<=14.62
  const nearPos=screen.visible&&p.distanceToSquared(screen.position)<6.25
  if(!nearTV&&!nearPos)return
  camera.updateMatrixWorld()
  aimRay(ray,camera,event)
  if(nearPos&&ray.ray.distanceToPoint(screen.position)<(event ? .146 : .215))return 'pos'
  if(nearTV&&ray.intersectObject(panel).length)return 'tv'
 }
 if(import.meta.env.MODE!=='director')import('./zaps').then(({listen})=>listen((rows,live)=>{
   tops=rows;online=live
   redraw()
 },item=>{
   const current=bill
   dialog.confirm(item)
   if(current&&current.payment===item.payment&&current.requestId===item.requestId&&current.recipient===item.recipient){
     reset();step='paid';paint('Zap recibido',['Gracias'])
     expiry=setTimeout(reset,3200)
   }
 },onZap))
 const rest=screen.position.clone(),rotationAtRest=screen.quaternion.clone()
 function move(matrix,angle,hidden=false){
   screen.visible=!hidden
   screen.position.copy(rest).applyMatrix4(matrix)
   screen.quaternion.setFromRotationMatrix(matrix).multiply(rotationAtRest)
 }
 // The LCD itself is the XR touch surface. Invoices use the same verified
 // payment notifications as the desktop terminal, without opening a wallet.
 const point=new T.Vector3(),contactPoint=new T.Vector3(),normal=new T.Vector3(),plane=new T.Plane()
 const idle=lcd.image,ctx=idle.getContext('2d'),original=ctx.getImageData(0,0,512,768)
 let step='idle',person,amount,bill,generation=0,expiry
 let highlighted=-1,pressedUntil=0,wasDown=false,title='',labels=[]
 const pointingHands=new Set(),previous=new WeakMap()
 function draw(contact=false){
   // Keep the pressed key visible briefly, even after advancing the form.
   if(!contact&&wasDown&&performance.now()<pressedUntil)return
   if(step==='idle'){
     ctx.putImageData(original,0,0)
     if(highlighted===0){
       ctx.strokeStyle=wasDown?'#fff':'#fff7cf';ctx.lineWidth=10;ctx.strokeRect(30,415,452,148)
     }
   }else if(step!=='qr'){
     ctx.fillStyle='#092528';ctx.fillRect(0,0,512,768)
     text(ctx,title,256,75,46,mint,'center',490)
     labels.forEach((row,i)=>{
       const shift=wasDown&&i===highlighted?7:0
       ctx.fillStyle=i===highlighted?'#248578':'#174649'
       ctx.fillRect(6,130+148*i+shift,500,134-shift)
       text(ctx,row,256,211+i*148+shift,43,paper,'center',480)
     })
     if(step==='amount'||step==='confirm'||step==='wait'){
       for(const [i,label] of ['Volver','Cancelar'].entries()){
         ctx.fillStyle=highlighted===i+3?'#248578':'#174649'
         ctx.fillRect(6+i*255,596,245,151)
         text(ctx,label,128+i*255,683,39,i?amber:paper,'center',230)
       }
     }
   }
   lcd.needsUpdate=true
 }
 function paint(heading,keys=[]){
   title=heading
   labels=keys
   highlighted=-1
   draw()
 }
 function reset(){
   clearTimeout(expiry)
   generation++
   step='idle';bill=null;highlighted=-1;pressedUntil=0;wasDown=false
   ctx.putImageData(original,0,0)
   lcd.needsUpdate=true
 }
 function select(row){
   if(row===4){reset();return}
   if(row===3){
     if(step==='wait'){generation++;step='confirm';paint(person.name,[amount+' sats','Generar QR']);return}
     if(step==='confirm'){step='amount';paint(person.name,['21 sats','210 sats','1.000 sats']);return}
     if(step==='amount'){step='contacts';paint('Zap anónimo',[contacts[0].name,contacts[1].name,'Cancelar']);return}
     return
   }
   if(step==='idle'){
     step='contacts'
     paint('Zap anónimo',[contacts[0].name,contacts[1].name,'Cancelar'])
   }else if(step==='contacts'&&row<2){
     person=contacts[row]
     step='amount'
     paint(person.name,['21 sats','210 sats','1.000 sats'])
   }else if(step==='amount'&&row<3){
     amount=[21,210,1000][row]
     step='confirm'
     paint(person.name,[amount+' sats','Generar QR'])
   }else if(step==='confirm'&&row===1){
     if(import.meta.env.MODE==='director'){
       step='demo';paint('Prueba local',['Sin cobro','Cerrar']);return
     }
     step='wait'
     paint('Generando QR…')
     void request(++generation)
   }else reset()
 }
 async function request(id){
   try{
     const [{invoice},qr]=await Promise.all([import('./zaps'),import('qrcode')])
     if(id!==generation)return
     const next=await invoice(person,amount,null,false)
     if(id!==generation)return
     const code=await qr.default.toCanvas(next.pr.toUpperCase(),{margin:4,width:408,errorCorrectionLevel:'M'})
     if(id!==generation)return
     bill=next
     dialog.track(bill)
     step='qr'
     ctx.fillStyle='#fff';ctx.fillRect(0,0,512,768)
     ctx.drawImage(code,52,72)
     text(ctx,amount+' sats · Cerrar',256,620,36,'#092528','center')
     lcd.needsUpdate=true
     expiry=setTimeout(reset,Math.max(0,bill.expires*1000-Date.now()))
   }catch{
     if(id===generation){step='error';paint('Sin factura',['Cerrar'])}
   }
 }
 function rowAt(p,margin=0){
   const x=p.x/.137*512+256,y=384-p.y/.222*768,extra=margin*4000
   if(x<6-extra||x>506+extra)return
   if(step==='idle')return y>=415-extra&&y<=563+extra&&x>=30-extra&&x<=482+extra?0:undefined
   if(step==='qr')return y>=504-extra&&y<=768+extra?0:undefined
   if(['amount','confirm','wait'].includes(step)&&y>=596-extra&&y<=747+extra)return x<256?3:4
   if(step==='wait')return
   for(let i=0;i<labels.length;i++){
     if((step==='confirm'||step==='demo')&&i===0)continue
     const top=130+148*i
     if(y>=top-extra&&y<=top+134+extra)return i
   }
 }
 function key(tip,margin=0){
   if(!screen.visible||tip.distanceToSquared(screen.position)>.04)return
   screen.worldToLocal(point.copy(tip))
   if(point.z<-.0001||point.z>.015+margin)return
   return rowAt(point,margin)
 }
 function hover(left,right,disabled){
   pointingHands.clear()
   let next=-1,distance=.1
   for(const hand of [left,right]){
     if(!hand)continue
     if(disabled||!screen.visible||!hand.visible||hand.position.distanceToSquared(screen.position)>.13){
       previous.delete(hand)
       continue
     }
     screen.worldToLocal(point.copy(hand.indexTip))
     if(point.z<0||point.z>.23||Math.abs(point.x)>.14||Math.abs(point.y)>.14)continue
     if(!hand.source?.hand)pointingHands.add(hand)
     const row=rowAt(point)
     if(row!==undefined&&point.z<distance){distance=point.z;next=row}
   }
   if(performance.now()<pressedUntil)return
   if(highlighted!==next||wasDown){
     highlighted=next
     wasDown=false
     draw()
   }
 }
 function feedback(row,position){
   sound?.contact('switch',position,.4)
   pressedUntil=performance.now()+135
   highlighted=row
   wasDown=true
   draw(true)
   setTimeout(()=>{if(performance.now()>=pressedUntil&&wasDown){wasDown=false;draw();invalidate()}},150)
 }
 const crossing=new T.Vector3()
 function press(hand,margin=0){
   if(!screen.visible||hand.indexTip.distanceToSquared(screen.position)>.09){previous.delete(hand);return}
   screen.worldToLocal(point.copy(hand.indexTip))
   const prev=previous.get(hand)
   if(!prev){previous.set(hand,point.clone());return}
   let row
   if(margin&&Math.abs(point.z)<.015+margin&&Math.abs(point.x)<.0685+margin&&Math.abs(point.y)<.111+margin)row=0
   else if(!margin&&prev.z>.015&&point.z<=.015&&point.z>-.065){
     crossing.lerpVectors(prev,point,(prev.z-.015)/(prev.z-point.z))
     row=rowAt(crossing)
   }
   prev.copy(point)
   if(row!==undefined&&!margin){
     if(performance.now()<pressedUntil)return
     feedback(row,hand.indexTip)
   }
   return row
 }
 function xr(target,pointer){
   if(target!=='pos')return true
   screen.getWorldDirection(normal)
   plane.setFromNormalAndCoplanarPoint(normal,screen.position)
   if(pointer.ray.direction.dot(normal)>=0||performance.now()<pressedUntil)return false
   const row=pointer.ray.intersectPlane(plane,contactPoint)?key(contactPoint):undefined
   if(row===undefined)return false
   feedback(row,contactPoint)
   select(row)
   return true
 }
 function click(pointer){
   camera.updateMatrixWorld()
   aimRay(ray,camera,pointer)
   const hit=ray.intersectObject(screen)[0]
   if(!hit)return false
   if(performance.now()<pressedUntil)return true
   const row=key(hit.point)
   if(row!==undefined){feedback(row,hit.point);select(row)}
   return true
 }
 return {move,target,xr,click,key,select,reset,screens:[screen,panel],pointing:hand=>pointingHands.has(hand),hover,press,get xrStep(){return step},open:dialog.open,get active(){return dialog.active}}
}
