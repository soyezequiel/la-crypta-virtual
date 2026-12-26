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
 text(g,'●  '+status,626,61,20,live?mint:amber,'right')
 text(g,'POSTNET   /   ÚLTIMOS 30 DÍAS',37,111,21,mint)
 for(const [index,person] of contacts.entries()){
  const base=177+index*405,accent=index?mint:amber
  avatar(g,71,base,35,images[index],person.name)
  text(g,person.name,125,base+10,39,accent)
  text(g,'SATS',610,base+10,21,accent,'right')
  for(let i=0;i<5;i++){
   const y=base+74+i*60,row=tops[index]?.[i]
   g.fillStyle=i===0?'#213c3c':'#162f32';g.fillRect(32,y-27,596,54)
   text(g,'0'+(i+1),52,y+9,22,i===0?accent:'#8fb2b2')
   if(!row){text(g,'—',110,y+8,25,'#709090');continue}
   const known=contacts.findIndex(p=>p.key===row.key)
   const name=contacts[known]?.name||row.name||row.key.slice(0,10)+'…'
   avatar(g,124,y,21,images[known]??row.image,name)
   text(g,name,162,y+10,29,paper,'left',285)
   text(g,row.sats.toLocaleString('es-AR'),610,y+10,30,accent,'right',150)
  }
 }
}
function face(scene,texture,w,h,position,z,tilt){
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
  uniforms:{art:{value:texture}},
  vertexShader:`varying vec2 st;varying vec3 n;
  void main(){st=uv;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 st;varying vec3 n;uniform sampler2D art;
  layout(location=1) out vec4 props;
  void main(){gl_FragColor=vec4(texture2D(art,st).rgb*1.42,1.);props=vec4(n,.51);}`
 }))
 mesh.position.copy(position)
 mesh.rotation.set(tilt,0,z,'ZXY')
 scene.add(mesh)
 return mesh
}
export function postnet(scene,home,camera,invalidate,onPaid,onZap){
 const base=new T.Vector3(3.338,13.772,4.485),angle=.14,tilt=.48
 const graphite=0x21272c,trim=0x464e57
 const make=(name,p,rot)=>fixture(scene,home,name,p.toArray(),rot,2,[.93,.86,.79],[.49,.39,.3])
 const pos=make('Postnet Lightning',base,angle)
 const local=(y,z)=>new T.Vector3(0,y,z).applyAxisAngle(new T.Vector3(0,0,1),angle).add(base)
 const pad=(x,y,z)=>[x,y*Math.cos(tilt)-z*Math.sin(tilt),.085+y*Math.sin(tilt)+z*Math.cos(tilt)]
 pos.box([0,0,.014],[.135,.198,.028],graphite,.012)
 pos.box([0,.057,.062],[.118,.078,.094],trim,.014)
 pos.box(pad(0,0,0),[.154,.25,.045],graphite,.016,0,tilt)
 pos.box(pad(0,.039,.023),[.142,.134,.006],0x080c11,.003,0,tilt)
 pos.rod([-.073,.102,.125],[.073,.102,.125],.025,trim,0,32)
 pos.box(pad(0,.115,.024),[.093,.004,.003],0x070808)
 for(let i=0;i<3;i++)for(let j=0;j<4;j++)
  pos.box(pad((j-1.5)*.032,-.046-i*.029,.025),[.027,.02,.009],j===3?[0xee625b,0xf8b04b,0x35cd95][i]:trim,.004,0,tilt)
 pos.build()
 const lcd=canvas(512,480,g=>{
  g.fillStyle='#0a2427';g.fillRect(0,0,512,480)
  text(g,'la crypta',34,74,46,mint)
  text(g,'⚡',476,78,54,amber,'right')
  text(g,'Enviar zap',29,202,90)
  text(g,'Naranja  /  La Crypta',34,275,43)
  g.fillStyle=mint;g.fillRect(30,333,452,112)
  text(g,'CONTACTOS   ›',255,405,47,'#103036','center')
 })
 const [,y,z]=pad(0,.039,.0265)
 const screen=face(scene,lcd,.13,.12,local(y,z),angle,tilt)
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
 const panel=face(scene,display,.49,.714,mount.clone().add(new T.Vector3(-.026*Math.sin(-rotation),-.026*Math.cos(rotation),0)),rotation,Math.PI/2)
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
  ray.setFromCamera(event?{x:event.clientX/innerWidth*2-1,y:1-event.clientY/innerHeight*2}:{x:0,y:0},camera)
  if(nearPos&&ray.ray.distanceToPoint(screen.position)<(event ? .146 : .215))return 'pos'
  if(nearTV&&ray.intersectObject(panel).length)return 'tv'
 }
 import('./zaps').then(({listen})=>listen((rows,live)=>{
   tops=rows;online=live
   redraw()
 },dialog.confirm,onZap))
 const rest=screen.position.clone(),rotationAtRest=screen.quaternion.clone()
 function move(matrix,angle,hidden=false){
   screen.visible=!hidden
   screen.position.copy(rest).applyMatrix4(matrix)
   screen.quaternion.setFromRotationMatrix(matrix).multiply(rotationAtRest)
 }
 return {move,target,open:dialog.open,get active(){return dialog.active}}
}
