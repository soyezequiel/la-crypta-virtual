import {portable} from './loose-props.js'
import * as T from 'three'
import {pane} from './window-panes.js'
import {faucet} from './plumbing.js'
import {fixture,steel,wicker,fabric,led,crystal,walnut} from './pieces'
import {dispenser} from './appliances'
import {hinge,storage} from './kitchen-actions.js'
import {soda} from './drinkware.js'
import {bottle,jug,thermos} from './vessels'
import {glassJar} from './jar'
import {movableChair} from './chair-models'
import {canvas} from './fittings'
import {seed} from './artwork'
import kitchenSurface from './kitchen.glsl?raw'
import chairShadow from './chair-shadow.glsl?raw'
import {uvMap} from './prints'
import {counter,stove,windowDetails} from './cookware'
export {kitchenTexture} from './cookware'

const pi=Math.PI, white=0xf3f1e9,paint=0xe1e4e3,ivory=0xe5dbc7,wood=0xb47542,
 dark=0x212127,chrome=0xd4d6da,oak=0x573229,tile=12,gres=13,marble=14,inox=15,towel=26
const range=n=>Array.from({length:n},(_,i)=>i)
const shader=chairShadow+kitchenSurface

export function kitchen(scene,home,photos){
 const unit=(name,x=0,y=0,a=0,h=0)=>{
   const pos=new T.Vector3(x,y,3.397+h)
   const u=fixture(scene,home,name,pos.toArray(),a,5,[.86,.822,.76],[.74,.54,.37],shader)
   const point=(x,y,z)=>new T.Vector3(x,y,z).applyAxisAngle(new T.Vector3(0,0,1),a).add(pos)
   u.faucet=(id,centers,outlet,bottom)=>faucet(scene,home,id,centers.map(p=>point(...p).toArray()),point(...outlet).toArray(),pos.z+bottom,'x')
   u.bottle=(x,y,z,...args)=>bottle(scene,home,point(x,y,z),a,...args)
   u.thermos=(x,y,z,h)=>thermos(scene,home,point(x,y,z),a,h)
   u.jug=(x,y,z)=>jug(scene,home,point(x,y,z),false)
   return u
 }
 const room=unit('Cocina · azulejos y aberturas')
 windowDetails(room,photos)
 shell(room,scene,home)
 sink(unit('Pileta y escurridor',6.745,14.055,pi/2),false)
 sink(unit('Pileta del fondo',6.745,16.19,pi/2),true)
 utensils(scene,home)
 tea(unit('Mate y termos',6.745,13.27,pi/2))
 const gourd=fixture(scene,home,'Mate',[0,0,0],0,5,[.86,.822,.76],[.74,.54,.37])
 mate(gourd)
 const b=portable(scene,home,gourd,'Mate',[7.066,13.18,4.213],pi/2,.086,.046,.24,'wood')
 home.mate=b
 b.fill=0;b.handheld=true
 b.onReset=()=>{b.fill=0;if(b.water)b.water.visible=false}
 b.straw=new T.Vector3(-.0602,.02,.1162)
 b.shape.push([.073,.005,.014,-.025],[.11,.005,.021,-.052])
 const cooler=[6.995,14.82,3.397]
 const ivess=canvas(384,125,g=>{
   const fade=g.createLinearGradient(0,0,384,0)
   fade.addColorStop(0,'#135491');fade.addColorStop(.38,'#9ed8ee');fade.addColorStop(.82,'#f6fcff');fade.addColorStop(1,'#368bb2')
   g.fillStyle=fade;g.fillRect(0,0,384,125)
   g.strokeStyle='white';g.lineWidth=8;g.strokeRect(0,0,384,125)
   g.fillStyle='#133976';g.font='italic 900 80px Arial';g.fillText('IVESS',83,85)
 })
 dispenser(scene,home,unit('Agua',cooler[0],cooler[1],pi/2),cooler,ivess)
 cold(unit('Heladera',10.03,14.57,-pi/2),photos.lettering,unit,home)
 pantry(unit('Alacena y vajilla',10.03,13.731,-pi/2))
 utility(unit('Rincón de entrada',8.94,13.03,pi))
 rangeWall(unit('Cocina y hornos',10.03,16.17,-pi/2),photos)
 back(unit('Freezer y barra',0,0),photos)
 appliances(scene,home,unit)
 glassJar(scene,home,new T.Vector3(8.754,15.25,3.397+1.006))
 for(const [x,y,angle] of [[8.367,15.893,pi/2],[8.401,13.262,pi]]){
   const seat=fixture(scene,home,'Silla de cocina',[0,0,-.005],0,5,[.86,.822,.76],[.74,.54,.37])
   chair(seat,0,0)
   movableChair(scene,home,seat,'kitchen',[x,y,3.402],angle)
 }
}

function appliances(scene,home,unit){
 const body=unit('Microondas y freezer')
 // The turntable leaves the door and hand clear of the wood shelf.
 body.box([6.956,15.39,1.333],[.318,.395,.008],paint)
 body.rod([6.96,15.344,1.337],[6.96,15.344,1.343],.125,chrome,inox,32)
 body.box([6.787,15.39,1.454],[.025,.401,.248],paint)
 body.box([6.965,15.39,1.567],[.34,.401,.021],paint)
 body.box([6.965,15.2,1.443],[.34,.021,.227],paint)
 body.box([6.965,15.533,1.443],[.34,.102,.227],dark)
 body.box([7.14,15.54,1.45],[.018,.075,.218],chrome,.004,inox)
 body.rod([7.15,15.54,1.382],[7.169,15.54,1.382],.022,ivory,0,24)
 body.box([7.993,16.91,.218],[.926,.504,.42],white,.014)
 for(const side of [-1,1]){
   body.box([7.993,16.91+side*.225,.621],[.926,.054,.392],white,.008)
   body.box([7.993+side*.435,16.91,.621],[.056,.402,.392],white,.008)
 }
 body.build()
 let first=home.clusters.length
 const panel=unit('Puerta de microondas')
 panel.box([7.128,15.339,1.452],[.025,.292,.236],dark,.007)
 panel.box([7.143,15.331,1.448],[.008,.235,.171],0x343c40,0,inox)
 panel.tube([[7.143,15.46,1.37],[7.18,15.46,1.39],[7.18,15.46,1.51],[7.143,15.46,1.53]],.009,ivory)
 panel.build()
 const door=hinge(home,'microwave','microondas',first,[7.149,15.193,4.849],
    [7.18,15.46,4.849],-1.54,undefined,.061)
 first=home.clusters.length
 const top=unit('Tapa de freezer')
 top.box([7.993,16.905,.852],[.936,.535,.06],0xd8dfe2,.013,inox)
 top.tube([[7.86,16.64,.85],[7.883,16.605,.85],[8.103,16.605,.85],[8.126,16.64,.85]],.012,dark)
 top.build()
 const lid=hinge(home,'freezer','freezer',first,[7.993,17.132,4.249],
   [7.993,16.605,4.247],-1.368,new T.Vector3(1,0,0),.132)
 const stock=[0,1,2].map(i=>soda(scene,home,7.68+.125*i,16.817,3.827,i+1))
 storage(scene,home,lid,door,stock)
}

function utensils(scene,home){
 const make=name=>fixture(scene,home,name,[0,0,0],0,5,[.86,.822,.76],[.74,.54,.37])
 const loose=(kit,name,pos,h,r,mass,surface,options)=>portable(scene,home,kit,name,pos,0,h,r,mass,surface,
   {stable:true,handheld:true,...options})
 const kettle=make('Pava eléctrica')
 kettle.lathe([0,0,-.112],[[0,0],[.077,0],[.082,.031],[.067,.188],[.05,.207],[0,.208]],white,0,26)
 kettle.rod([0,0,-.111],[0,0,-.095],.081,0x50bdb0,0,32)
 kettle.rod([0,0,.094],[0,0,.103],.051,chrome,steel,28)
 kettle.rod([0,0,.103],[0,0,.112],.019,white,0,20)
 kettle.oval([.072,0,-.002],[.008,.017,.061],0x858780,steel)
 kettle.tube([[0,-.051,.03],[0,-.072,.06],[0,-.087,.079]],.016,white)
 kettle.tube([[0,.059,.067],[0,.123,.056],[0,.114,-.054],[0,.068,-.062]],.013,0x70ccbb)
 const pava=loose(kettle,'Pava eléctrica',[7.039,15.325,4.408],.224,.082,.86,'plastic')
 pava.shape.push([.05,.016,.122],[-.05,.016,.114])
 const pot=make('Olla de tres patas')
 pot.lathe([0,0,-.094],[[0,0],[.092,.004],[.139,.053],[.148,.113],[.13,.19],[.139,.212],[0,.212]],0x302c2d,0,28)
 for(const z of [-.024,.043,.115])pot.rod([0,0,z],[0,0,z+.009],.148,dark,0,28)
 pot.oval([0,0,.121],[.142,.142,.027],dark,0,0,28)
 pot.tube([[-.032,0,.14],[-.02,0,.167],[.02,0,.167],[.032,0,.14]],.008,dark)
 const shape=[[.012,.111],[.12,.046]]
 for(const t of [0,2*pi/3,4*pi/3]){
   const foot=(r,z)=>[r*Math.cos(t),r*Math.sin(t),z]
   pot.rod(foot(.126,-.16),foot(.085,-.061),.011,dark)
   shape.push([-.16,.011,.126*Math.sin(t),.126*Math.cos(t)],[.025,.058,.088*Math.sin(t),.088*Math.cos(t)])
 }
 loose(pot,'Olla de tres patas',[7.027,16.618,3.573],.35,.148,2.32,'metal',{shape})
 const mug=make('Taza del escurridor')
 mug.lathe([0,0,-.058],[[0,0],[.038,0],[.043,.116],[.04,.116],[.035,.014],[0,.014]],dark,0,20)
 loose(mug,'Taza del escurridor',[7.148,15.726,4.475],.116,.043,.21,'ceramic',{dish:true})
 const spoon=make('Cuchara')
 spoon.rod([0,0,-.08],[0,0,.046],.006,chrome,steel)
 spoon.oval([0,0,.054],[.015,.005,.028],chrome,steel)
 loose(spoon,'Cuchara',[7.107,15.779,4.604],.16,.015,.048,'metal')
 const red=make('Taza roja')
 red.lathe([0,0,-.053],[[0,0],[.044,0],[.032,.106],[.028,.106],[.038,.007],[0,.007]],0xce2230,0,24)
 loose(red,'Taza roja',[6.92,15.965,4.575],.106,.044,.19,'ceramic',{dish:true})
 for(let i=0;i<3;i++){
   const bowl=make('Cuenco')
   bowl.lathe([0,0,-.036],[[0,0],[.026,0],[.036,.023],[.039,.072],[.035,.072],[.031,.024],[.023,.006],[0,.006]],0xc7ad75,0,20)
   loose(bowl,'Cuenco',[7.032,15.759+i*.095,4.557],.072,.039,.14,'ceramic',{dish:true})
 }
}

function shell(u,scene,home){
 const {box,rod,tube,oval,add,build}=u
 box([8.39,15.1,-.002],[3.34,4.15,.012],0xa14f43,0,gres)
 box([8.39,15.1,2.498],[3.34,4.2,.024],white,0,fabric)
 // Wall runs use the same tile coordinates on both sides of a reveal.
 function wall(a,b,y,axis=false,lo=0,hi=2.49,thickness=.016){
   // Terminate returns inside the perpendicular tile bed. Shorten only
   // the projecting skirting at the joints to avoid coplanar end caps.
   if(!axis&&a===6.73)a=6.738
   if(!axis&&b===10.04)b=10.038
   const piece=(z,h,t,c,k)=>{
     const span=b-a-(k===walnut ? .004 : 0)
     box(axis?[y,(a+b)/2,z]:[(a+b)/2,y,z],axis?[t,span,h]:[span,t,h],c,0,k)
   }
   if(lo<2.18)piece((lo+Math.min(hi,2.18))/2,Math.min(hi,2.18)-lo,thickness,white,tile)
   if(hi>2.18){
     piece((2.18+hi)/2,hi-2.18,thickness,0xf0eee8,fabric)
     piece(2.18,.029,thickness+.026,wood,walnut)
   }
   if(!lo)piece(.039,.076,thickness+.021,wood,walnut)
 }
 wall(13.02,17.19,10.038,true)
 wall(6.73,6.84,13.018)
 wall(7.928,10.04,13.018)
 wall(6.84,7.928,13.018,false,2.08)
 wall(6.73,7.665,15.09,false,0,2.49,.14)
 wall(8.715,10.04,15.09,false,0,2.49,.14)
 wall(7.665,8.715,15.09,false,2.075,2.49,.14)
 for(const x of [7.687,8.693])box([x,15.09,1.032],[.046,.198,2.066],ivory,.003)
 box([8.19,15.09,2.05],[1.046,.203,.062],ivory,.003)
 for(const s of [-1,1])for(let j=0;j<3;j++){
   const y=15.09+s*(.102+.009*j),w=.102-j*.027
   for(const d of [-1,1])box([8.19+d*(.48+w/2),y,1.017],[w,.012,2.034],white,.004)
   box([8.19,y,2.019+w/2],[.96+2*w,.013,w],white,.004)
 }
 for(const [l,u] of [[13.02,13.39],[14.72,15.59],[16.79,17.19]])wall(l,u,6.738,true)
 for(const [l,u] of [[13.39,14.72],[15.59,16.79]]){
   wall(l,u,6.738,true,0,1.143)
   wall(l,u,6.738,true,2.143)
 }
 wall(6.73,7.71,17.172)
 wall(9.13,10.04,17.172)
 wall(7.71,9.13,17.172,false,0,1.058,.044)
 wall(7.71,9.13,17.172,false,1.939)
 function windowRun(x,y,w,side,split,bottom=1.143,top=2.143){
   const h=top-bottom,mid=(bottom+top)/2
   const part=(u,v,z,a,b,c,color=ivory,m=0)=>box(side?[x-v,y+u,z]:[x+u,y+v,z],side?[b,a,c]:[a,b,c],color,0,m)
   for(const s of [-1,1]){
     const offset=s*w*.25
     const center=side?[x-(split?.021:.065),y+offset,3.397+mid]:[x+offset,y+.065,3.397+mid]
     const first=home.clusters.length
     pane(scene,home,fixture,'kitchen-'+y+'-'+s,center,side,w/2-.049,h-.054,5)
     if(split){
       const leaf=fixture(scene,home,'Hoja de ventana',[x,y,3.397],0,5,[.88,.86,.81],[.61,.52,.47])
       const width=w/2-.046,span=h-.067,edge=.5*w-.044
       for(const sign of [-1,1]){
         leaf.box([-.02,s*(edge/2+sign*(width/2-.018)),mid],[.06,.034,span],ivory)
         leaf.box([-.02,s*edge/2,mid+sign*(span/2-.017)],[.06,width,.034],ivory)
         leaf.box([-.02,s*edge/2,mid+sign*span/6],[.039,width,.022],ivory)
         leaf.box([-.02,s*(edge/2+sign*width/6),mid],[.04,.018,span],ivory)
       }
       leaf.box([.022,s*.029,mid],[.046,.025,.062],dark,.003,steel)
       leaf.tube([[.04,s*.029,mid],[.082,s*.052,mid],[.083,s*.075,mid-.091]],.008,dark,steel)
       leaf.build()
       hinge(home,'window'+s,'ventana',first,[x+.017,y+s*edge,3.397+mid],
         [x+.083,y+s*.069,3.397+mid-.046],s*1.48,undefined,.057)
     }
   }
   for(const s of [-1,1]){
     part(s*w/2,.136,mid,.046,.344,h+.038)
     part(s*w/2,-.025,mid,.067,.029,h+.095)
     part(0,.132,mid+s*h/2,w-.006,.358,.041)
     part(0,-.03,mid+s*h/2,w+.09,.052,.052)
     if(split){
       for(const z of [bottom+.12,top-.12])rod([x+.017,y+s*(w/2-.044),z],[x+.017,y+s*(w/2-.044),z+.064],.007,chrome,steel)
       continue
     }
     part(s*w/2-s*.033,.02,mid,.038,.061,h)
     part(0,.022,mid+s*(h/2-.032),w,.064,.032)
     part(s*.017,.02,mid,.032,.062,h)
   }
   // The blue shutters sit in the depth of the reveals, behind the glass.
   if(side)for(const s of [-1,1]){
     const width=.098
     part(s*(w-width-.012)/2,.283,mid,width,.025,h,0x243e41)
     for(let i=0;i<22;i++)part(s*(w-width-.012)/2,.259,bottom+(i+.5)*h/22,width-.004,.025,.031,0x537e80)
   }
 }
 windowRun(6.73,14.055,1.33,true,true)
 windowRun(6.73,16.19,1.20,true,false)
 windowRun(8.42,17.17,1.42,false,false,1.055,1.94)
 // Quarter-round plaster coves along the two ceilings.
 for(const [y,d] of [[13.04,1],[14.989,-1],[15.179,1],[17.144,-1]]){
   const cove=new T.PlaneGeometry(3.28,1,1,18)
   const vertices=cove.attributes.position
   for(let i=0;i<vertices.count;i++){
     const a=(vertices.getY(i)+.5)*pi/2
     vertices.setXYZ(i,vertices.getX(i),d*.162*(1.-Math.cos(a)),.159*Math.sin(a))
   }
   cove.computeVertexNormals()
   add(cove,[8.391,y,2.328],0xf0eee8,fabric)
 }
 // Circular diffuser in the anteroom, square fluorescent fixture in the back.
 rod([8.21,14,2.442],[8.21,14,2.486],.135,ivory,0,40)
 oval([8.21,14,2.442],[.131,.131,.034],white,led,0,36)
 box([8.27,16.13,2.454],[.55,.55,.064],chrome,.006,inox)
 box([8.27,16.13,2.419],[.51,.51,.016],0xc3c0af,.004,22)
 for(const s of [-1,1]){
   box([8.27+s*.26,16.13,2.411],[.014,.529,.02],chrome,.002,steel)
   box([8.27,16.13+s*.26,2.411],[.529,.014,.02],chrome,.002,steel)
 }
 // Rigid conduit follows the two walls. A spline through the elbows
 // bows out across the room and cuts through the arch.
 const conduit=[[6.753,15.16,2.26],[6.753,17.157,2.26],[9.506,17.157,2.26],[9.506,17.157,1.079]]
 for(let i=1;i<conduit.length;i++)rod(conduit[i-1],conduit[i],.008,ivory)
 for(const p of conduit.slice(1,-1))oval(p,[.012,.012,.012],ivory)
 for(const x of [7.19,8.21,9.19])box([x,17.157,2.26],[.017,.021,.03],chrome,.003,steel)
 rod([6.74,13.245,1.865],[6.83,13.245,1.865],.016,chrome,steel)
 oval([6.846,13.245,1.794],[.036,.036,.047],white,led)
 for(const j of range(5))rod([6.846,13.245,1.802+j*.016],[6.846,13.245,1.818+j*.016],.062-j*.006,ivory)
 box([6.759,13.253,1.337],[.024,.129,.169],0xb49967,.004,walnut)
 for(const s of [-1,1]){
   const a=13.253+s*.042
   tube([[6.757,a,1.281],[6.768,a,1.191],[6.787,a,1.184],[6.791,a,1.214]],.003,chrome,steel)
   tube([[6.785,a,1.203],[6.786,a-.007,1.016],[6.782,a,1.002],[6.783,a+.007,1.169]],.005,s<0?0xdaa327:0x76843f)
 }
 // Radiator with a recessed shelf to the right of the connecting door.
 for(let j=0;j<6;j++)box([8.788+j*.043,14.951,.414],[.032,.12,.70],ivory,.014)
 for(const z of [.108,.726])rod([8.77,14.95,z],[9.02,14.95,z],.023,ivory)
 box([8.89,14.948,.80],[.276,.136,.047],white,.007,marble)
 box([8.89,15.005,1.11],[.272,.025,.586],0xbdb7a8)
 for(const x of [8.75,9.03])box([x,14.967,1.11],[.02,.099,.61],ivory)
 box([8.89,14.969,1.42],[.306,.105,.028],ivory)
 for(const [i,c] of [oak,white,0x95302a].entries())
   u.bottle(8.811+i*.078,14.937,.824,i===1?.193:.151,.032,c,dark,['cacao','vanilla','cherry'][i])
 build()
}

function cloth({add},x,y,z,w,l,drop,color){
 const g=new T.PlaneGeometry(w,l,20,26),v=g.attributes.position
 for(let i=0;i<v.count;i++){
   const a=v.getX(i),b=v.getY(i),f=Math.max(0,drop-l/2-b)
   v.setXYZ(i,a,Math.max(b,-l/2+drop)-Math.min(f,.02)+Math.sin(91*a)*f*.053,
     -Math.max(0,f-.012)+.003*Math.sin(91*a+4*b)+.002*Math.sin(143*a-17*b))
 }
 g.computeVertexNormals()
 add(g,[x,y,z],color,towel)
}
function sink(u,rear){
 const {box,lathe,add,rod,tube,build}=u
 const x=rear?.143:-.049, y=-.286, z=.87
 // Form an actual recessed enamel bowl with a rolled rim and sloping sides.
 function outline(w,h,r){
   const s=new T.Shape(),a=w/2,b=h/2
   s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r)
   s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b)
   s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)
   return s
 }
 const deck=outline(rear?1.21:1.16,.56,.032),bowl=outline(.492,.355,.108)
 const path=new T.Path(bowl.getPoints(8).map(p=>new T.Vector2(p.x+x,p.y)))
 deck.holes.push(path)
 const extrude=(s,d)=>new T.ExtrudeGeometry(s,{depth:d,bevelSize:.005,bevelThickness:.005,bevelSegments:3,curveSegments:8})
 add(extrude(deck,.027),[0,y,z-.032],white)
 const shell=extrude(bowl,.146),v=shell.attributes.position
 for(let i=0;i<v.count;i++){
   const t=v.getZ(i)/.146
   const f=.75+.25*Math.sqrt(Math.max(t,0))
   v.setXYZ(i,v.getX(i)*f,v.getY(i)*f,v.getZ(i))
 }
 // Remove the upper cap, retaining the bottom and the outside of the basin.
 const idx=[]
 for(let i=0;i<v.count;i+=3)if(Math.min(v.getZ(i),v.getZ(i+1),v.getZ(i+2))<.15)idx.push(i,i+1,i+2)
 shell.setIndex(idx);shell.computeVertexNormals()
 add(shell,[x,y,.688],0xe4dfd0)
 rod([x,y,.682],[x,y,.704],.035,chrome,steel,24)
 rod([x,y,.704],[x,y,.706],.021,dark)
 tube([[x,y,.687],[x,y,.528],[x,-.237,.477],[x,-.04,.476],[x,0,.476]],.027,rear?ivory:dark)
 rod([x,y,.54],[x,y,.606],.04,dark)
 for(const s of [-1,1]){
   const a=x+.091*s
   rod([a,0,1.028],[a,-.032,1.028],.039,chrome,steel,24)
   rod([a,-.029,1.028],[a,-.112,1.028],.016,chrome,steel)

   rod([a,-.114,1.028],[a,-.122,1.028],.01,s<0?0x9f3928:0x316d97)
   const p=s*.489
   box([p,-.272,.814],[.031,.53,.04],oak)
   rod([p,0,.621],[p,-.417,.808],.021,oak)
 }
 u.faucet(rear?'kitchen-rear':'kitchen',[-1,1].map(s=>[x+.091*s,-.114,1.028]),[x,-.293,1.036],.706)
 rod([x-.093,-.073,1.028],[x+.093,-.073,1.028],.013,chrome,steel)
 tube([[x,-.073,1.028],[x,-.093,1.094],[x,-.166,1.107],[x,-.278,1.093],[x,-.293,1.036]],.011,chrome,steel,28,12)
 box([0,-.54,.815],[1.114,.026,.036],oak)
 for(const s of [-1,1])rod([x+s*.089,-.055,z],[x+s*.089,-.055,z+.004],.021,chrome,steel,24)
 const a=rear?-.336:.366,b=rear?.43:-.434
 box([a,-.283,.886],[.335,.399,.032],rear?dark:ivory,.014)
 for(const s of [-1,1]){
   for(const h of [.91,1.018])rod([a+s*.143,-.45,h],[a+s*.143,-.111,h],.003,chrome,steel)
   for(const h of [.91,1.018])rod([a-.143,-.28+s*.17,h],[a+.143,-.28+s*.17,h],.003,chrome,steel)
   for(let i=-3;i<=3;i++)rod([a+i*.045,-.28+s*.17,.904],[a+i*.045,-.28+s*.17,1.018],.0024,chrome,steel)
 }
 for(let i=-4;i<=4;i++){
   const p=-.28+.034*i
   tube([[a-.14,p,.91],[a-.045,p,.91],[a,p,.989],[a+.056,p,.911],[a+.14,p,.91]],.0025,chrome,steel,15,5)
 }
 if(rear){
   for(const s of [-1,1])tube([[a-.14,-.28+s*.14,.91],[a-.14,-.28+s*.14,1.133],[a,-.28+s*.14,1.257],[a+.14,-.28+s*.14,1.133],[a+.14,-.28+s*.14,.91]],.004,chrome,steel)
   for(let i=-3;i<=3;i++)rod([a+i*.038,-.43,1.121],[a+i*.038,-.13,1.121],.0026,chrome,steel)
   for(const s of [-1,1]){
     rod([a-.14,-.28+s*.15,1.121],[a+.14,-.28+s*.15,1.121],.003,chrome,steel)
     rod([a+s*.14,-.43,1.121],[a+s*.14,-.13,1.121],.003,chrome,steel)
   }
   u.bottle(b,-.12,z,.236,.034,0x358352,white,'lemon')
   box([b+.08,-.14,.904],[.071,.111,.064],0xe8be38,.011)
   cloth(u,b,-.405,.879,.137,.262,0,white)
 }else{
   const red=0xd31828
   box([b,-.131,.878],[.227,.176,.015],red)
   for(const s of [-1,1]){
     for(const h of [.901,.94,.982]){
       box([b,-.131+s*.086,h],[.228,.007,.009],red)
       box([b+s*.112,-.131,h],[.007,.174,.009],red)
     }
     for(let j=-6;j<=6;j++)box([b+.018*j,-.131+s*.086,.93],[.006,.006,.1],red)
     for(let j=-4;j<=4;j++)box([b+s*.112,-.131+j*.021,.93],[.006,.006,.1],red)
   }
   u.bottle(b-.048,-.134,.886,.24,.041,0x154993,red,'marine')
   u.bottle(b+.042,-.134,.886,.217,.039,0xe0bb74,white,'cream')
   cloth(u,b,-.473,.88,.187,.463,.145,0xffdf13)

   u.jug(.29,-.389,.006)
 }
 build()
}

function mate({lathe,rod,tube,add}){
 const x=0,y=0,z=-.043
 lathe([x,y,z],[[0,0],[.031,0],[.034,.004],[.034,.01],[.043,.029],[.046,.049],
   [.045,.062],[.04,.079],[.033,.08],[.031,.068],[0,.068]],0x9c5937,walnut,32)
 lathe([x,y,z],[[.041,.073],[.0418,.076],[.041,.083],[.039,.085],[.033,.085],
   [.031,.083],[.031,.076],[.033,.073]],0xc8b8a2,steel,36)
 for(const [r,h] of [[.034,.009],[.044,.034],[.0448,.065]])
   add(new T.TorusGeometry(r,.0012,6,32),[x,y,z+h],0x482516)
 // A sloping bed of yerba leaves room for the bombilla on the wet side.
 const slope=.19,level=z+.076,rand=seed(481)
 const bed=new T.CircleGeometry(.032,32)
 for(let i=0;i<bed.attributes.position.count;i++)
   bed.attributes.position.setZ(i,slope*bed.attributes.position.getX(i))
 bed.computeVertexNormals()
 add(bed,[x,y,level],0x57572b)
 for(const c of [0x979248,0x717230,0xc2ab63,0x40481f]){
   const vertices=[]
   for(let j=0;j<110;j++){
     const a=2*pi*rand(),r=.029*Math.sqrt(rand())
     const dx=r*Math.cos(a),dy=r*Math.sin(a),p=2*pi*rand()
     const length=.0006+.0021*rand(),width=.19+.52*rand()
     const u=length*Math.cos(p),v=length*Math.sin(p),h=dx*slope+.00035
     vertices.push(dx-u,dy-v,h,dx+u,dy+v,h+.0006,dx-v*width,dy+u*width,h+.0014*rand())
   }
   const leaves=new T.BufferGeometry()
   leaves.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
   leaves.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(vertices.length/3*2),2))
   leaves.computeVertexNormals()
   add(leaves,[x,y,level],c)
 }
 tube([[x-.005,y+.002,z+.069],[x-.025,y+.014,z+.115],[x-.039,y+.022,z+.14],
   [x-.052,y+.021,z+.152]],.0036,chrome,steel,18,10)
 for(const h of [.026,.031,.036]){
   const p=[x-.005-.44*h,y+.002+.26*h,z+.069+h]
   rod(p,[p[0]-.0009,p[1]+.0005,p[2]+.002],.0048,0xb78c4d,steel)
 }
 rod([x-.051,y+.021,z+.151],[x-.06,y+.02,z+.159],.0043,chrome,steel)
 rod([x-.059,y+.02,z+.158],[x-.0602,y+.02,z+.1592],.0024,0x171310)
}

function tea(u){
 const {box,rod,lathe,build}=u
 for(const z of [.144,.756])box([0,-.21,z],[.379,.393,.032],0x342a26,.007,walnut)
 for(const x of [-.157,.157])for(const y of [-.046,-.372])rod([x,y,.004],[x,y,.749],.019,oak,walnut)
 for(const x of [-.081,.046])u.thermos(x,-.169,.773,x>0?.391:.327)
 cloth(u,.122,-.325,.785,.108,.238,.041,0xd46578)
 lathe([.23,-.456,.008],[[.01,0],[.108,0],[.131,.415],[.137,.431],[.13,.442],[.123,.438],[.11,.1],[0,.1]],0x54aa98,0,30)
 build()
}

function cold(u,photos,unit,home){
 const {box,rod,build}=u
 box([0,-.035,1.04],[.867,.04,1.992],paint)
 box([0,-.088,.908],[.83,.055,1.748],paint,.009)
 for(const side of [-1,1]){
   box([.392*side,-.406,.908],[.046,.61,1.748],0x48494a,.012,inox)
   box([0,-.406,.908+side*.852],[.786,.61,.044],0x48494a,.009,inox)
 }
 box([0,-.386,.039],[.807,.612,.067],dark)
 for(const z of [.445,.882,1.313])box([0,-.395,z],[.74,.53,.019],0xd8dee0,.004)
 fridgeArt(u,photos)(.417,-.349,1.59,.198,.228,[[234,17],[276,16],[243,82],[281,79]],true)
 for(const [side,x,w] of [[1,-.256,.31],[-1,.161,.502]]){
   const first=home.clusters.length
   const door=unit('Puerta de heladera',10.03,14.57,-pi/2)
   const handle=side>0?-.13:-.042
   door.box([x,-.756,.918],[w,.076,1.73],0xb5b6b4,.018,inox)
   const paper=fridgeArt(door,photos)
   if(side>0){
     door.box([-.246,-.795,1.524],[.045,.004,.335],0x757778,.002,inox)
     paper(-.314,-.8,1.447,.141,.266,[[1,62],[32,46],[14,127],[43,131]])
     paper(-.175,-.8,1.227,.102,.284,[[39,131],[60,132],[37,192],[60,195]])
   }else{
     paper(.165,-.796,1.446,.419,.337,[[71,56],[157,41],[82,144],[166,140]])
     paper(.187,-.798,1.676,.124,.161,[[114,7],[138,5],[111,52],[136,53]])
     paper(.055,-.796,1.079,.197,.312,[[82,151],[121,153],[86,238],[125,244]])
   }
   for(const [x,z,r,c] of [[.289,1.207,.046,oak],[.33,1.729,.022,0x459e72],[-.297,1.713,.021,chrome]]){
     if(side*x<0)door.rod([x,-.795,z],[x,-.809,z],r,c,0,24)
   }
   door.tube([[handle,-.796,.82],[handle,-.844,.85],[handle,-.844,1.13],[handle,-.796,1.16]],.012,dark,steel)
   door.build()
   hinge(home,'fridge'+side,'heladera',first,[9.229,14.57+side*.412,4.397],
     [9.186,14.57-handle,4.397],side>0?-.74:1.49,undefined,.048)
 }
 for(const [x,c,h] of [[.155,0xd65425,.155],[.246,0x54ae82,.239],[.324,0xf3b832,.154]]){
   rod([x,-.278,1.782],[x,-.278,1.782+h],.033,c)
   rod([x,-.278,1.782+h],[x,-.278,1.807+h],.032,x==.246?dark:ivory)
 }
 box([-.135,-.343,1.827],[.408,.292,.09],0xc4c7c6,.018)
 box([-.15,-.342,1.886],[.427,.306,.029],white,.009)
 box([-.189,-.365,1.929],[.207,.153,.058],dark,.013)
 build()
}

// UV corners on the magnets and notes photographed in 140602.
function fridgeArt({add},photos){
 return (x,y,z,w,h,corners,side=false)=>{
   const sheet=new T.PlaneGeometry(w,h).rotateX(pi/2)
   if(side)sheet.rotateZ(pi/2)
   corners.forEach(([u,v],i)=>sheet.attributes.uv.setXY(i,u/460,1-v/485))
   add(sheet,[x,y,z],white,0,photos)
 }
}

function doors(u,x,y,bottom,top,width,count,handleTop=false){
 const {box}=u
 const w=width/count,h=top-bottom
 box([x,y+.024,(top+bottom)/2],[width-.003,.022,h],0x817973)
 for(let j=0;j<count;j++){
   const a=x-width/2+w*(j+.5),z=handleTop?top-.023:bottom+.023
   box([a,y,(bottom+top)/2],[w-.004,.028,h-.006],paint,.002)
   box([a,y-.018,z],[w-.004,.027,.038],wood,.005,walnut)
   box([a,y-.032,z+.009],[w-.006,.005,.006],0xcc8c4f,0,walnut)
 }
}
function pantry(u){
 const {box,lathe,tube,rod,build}=u
 box([.485,-.143,1.124],[.381,.28,2.107],paint)
 box([.36,-.149,.049],[1,.281,.09],wood,0,walnut)
 box([-.353,-.142,1.121],[.11,.283,2.107],paint)
 box([-.354,-.318,1.121],[.107,.028,2.107],paint,.002)
 for(const z of [1.302,1.372]){
   rod([-.353,-.336,z],[-.353,-.362,z],.009,chrome,steel)
   tube([[-.353,-.36,z],[-.332,-.36,z-.018],[-.353,-.36,z-.047],[-.374,-.36,z-.018],[-.353,-.36,z]],.002,chrome,steel)
   rod([-.353,-.36,z-.046],[-.36,-.36,z-.081],.004,wood,steel)
 }
 // Recess the crockery bay so the glasses sit inside the cupboard.
 box([0,-.015,1.12],[.575,.027,2.11],0xa7a39e)
 box([0,-.151,1.873],[.56,.265,.579],paint)
 box([0,-.151,.453],[.56,.265,.791],paint)
 for(const s of [-1,1])box([s*.29,-.177,1.12],[.019,.352,2.11],white)
 for(const z of [.865,1.116,1.302,1.567]){
   box([0,-.18,z],[.58,.36,.015],paint)
   box([0,-.363,z],[.58,.012,.014],wood,0,walnut)
 }
 for(const x of [-.21,-.132,-.054,.024,.102,.18]){
   lathe([x,-.323,1.124],[[0,0],[.029,0],[.035,.129],[.032,.129],[.026,.009],[0,.009]],0xbcdbe7,crystal,18)
   rod([x,-.323,1.251],[x,-.323,1.254],.034,0xdce6e7,crystal,20)
 }
 for(const [i,x] of [-.233,-.129,-.025,.079,.183].entries()){
   for(let j=0;j<(i%2?2:1);j++){
     const z=1.311+j*.101
     lathe([x,-.325,z],[[0,0],[.035,0],[.04,.095],[.036,.095],[.032,.01],[0,.01]],white,0,20)
     tube([[x+.035,-.323,z+.076],[x+.059,-.323,z+.073],[x+.06,-.323,z+.028],[x+.035,-.323,z+.02]],.005,white,0,10)
     if(!j)u.oval([x,-.364,z+.047],[.021,.003,.023],[0x285c72,oak,dark,0x367972,wood][i])
   }
 }
 doors(u,0,-.318,.074,.849,.56,2,true)
 doors(u,0,-.318,1.588,2.16,.56,2)
 doors(u,.486,-.318,.072,1.571,.38,1,true)
 doors(u,.486,-.318,1.583,2.16,.38,1)
 build()
}
function chair({box,tube},x,y){
 for(const s of [-1,1])for(const t of [-1,1])box([x+s*.164,y+t*.154,.225],[.029,.029,.44],oak,.004,walnut)
 box([x,y,.437],[.37,.358,.053],oak,.009,walnut)
 box([x,y,.473],[.35,.339,.036],0x282523,.014)
 tube([[x-.16,y+.153,.451],[x-.16,y+.167,.837],[x-.135,y+.168,.911],[x,y+.17,.939],[x+.135,y+.168,.911],[x+.16,y+.167,.837],[x+.16,y+.153,.451]],.016,oak,walnut)
 box([x,y+.163,.681],[.084,.018,.458],oak,.008,walnut)
 for(const s of [-1,1])box([x+s*.164,y,.17],[.024,.314,.027],oak,0,walnut)
 box([x,y,.17],[.326,.024,.027],oak,0,walnut)
}
function utility(u){
 const {box,rod,tube,build}=u
 box([-.28,-.164,1.108],[.852,.321,2.12],paint)
 box([.477,-.153,1.877],[.653,.301,.58],paint)
 doors(u,-.28,-.339,.068,1.567,.851,3,true)
 doors(u,-.28,-.339,1.58,2.161,.851,3)
 doors(u,.477,-.331,1.58,2.161,.653,2)
 box([-.28,-.166,.044],[.839,.33,.084],wood,0,walnut)
 for(const x of [.271,.644]){
   box([x,-.003,1.428],[.109,.016,.121],dark)
 }
 // Closed umbrella. The fabric converges on the ferrule and gathers
 // under the strap. The wooden crook and shaft share the same axis.
 const x=.242,y=-.121
 rod([x,y,.006],[x,y,.868],.007,chrome,steel)
 rod([x,y,.006],[x,y,.067],.01,dark)
 const canopy=new T.CylinderGeometry(1,1,1,64,24,true).rotateX(pi/2)
 const v=canopy.attributes.position
 for(let i=0;i<v.count;i++){
   const t=v.getZ(i)+.5,a=Math.atan2(v.getY(i),v.getX(i))
   const fold=.83+.17*Math.cos(8*a+.65*t)
   const r=.009+t**.74*(.061-.018*Math.exp(-110*(t-.64)**2))*fold
   v.setXYZ(i,r*Math.cos(a),r*Math.sin(a),.058+t*.703+.012*t**7*Math.sin(8*a))
 }
 canopy.computeVertexNormals()
 u.add(canopy,[x,y,0],dark,fabric)
 rod([x,y,.494],[x,y,.522],.043,0x3f3b40,fabric)
 tube([[x,y,.801],[x,y,.895],[x+.01,y,.927],[x+.04,y,.941],[x+.071,y,.929],[x+.078,y,.891]],.013,wood,walnut)
 for(const x of [.37,.656]){
   rod([x,-.081,.054],[x,-.109,.928],.014,dark)
   rod([x,-.109,.928],[x-.071,-.11,1.013],.019,dark)
 }
 build()
}

function oven(u,x,y,z,w,h,small=false){
 const {box,rod}=u
 box([x,y+.035,z],[w,.085,h],chrome,.009,inox)
 box([x,y-.013,z],[w-.019,.021,h-.026],dark,.008)
 const a=small?x-.033:x
 box([a,y-.026,z-.021],[w-(small?.102:.058),.012,h*.617],0x3b4247,.006,inox)
 box([a,y-.054,z+h*.294],[w*.674,.032,.023],chrome,.005,steel)
 if(!small)box([x,y-.03,z+h*.416],[w,.031,h*.168],white)
 for(const i of [-1,0,1]){
   const p=small?x+w*.408:x+i*.088,q=small?z+i*h*.278:z+h*.412
   rod([p,y-.04,q],[p,y-.071,q],small?.016:.02,small?chrome:ivory,small?steel:0,20)
 }
}
function rangeWall(u,art){
 stove(u,art)
 const {box,rod,add,lathe,tube,build}=u
 box([-.793,-.255,1.093],[.418,.501,2.176],white,0,tile)
 doors(u,-.794,-.521,1.295,1.981,.366,2)
 doors(u,-.794,-.521,.087,.476,.363,1,true)
 oven(u,-.794,-.525,.826,.386,.478)
 box([.208,-.242,.44],[1.576,.47,.86],paint)
 box([.208,-.262,.868],[1.58,.518,.036],white,.01,marble)
 box([.208,-.243,.048],[1.58,.48,.081],wood,0,walnut)
 doors(u,-.369,-.48,.086,.696,.422,2,true)
 doors(u,-.369,-.48,.702,.84,.422,1,true)
 box([.207,-.142,1.863],[1.565,.271,.627],paint)
 doors(u,.207,-.293,1.555,2.174,1.57,5)
 box([.207,-.186,2.175],[1.58,.351,.026],wood,0,walnut)
 box([-.365,-.192,1.435],[.428,.311,.021],wood,0,walnut)
 box([-.365,-.223,1.026],[.398,.312,.275],0xb8b8b8,.009,inox)
 oven(u,-.365,-.376,1.026,.403,.274,true)
 // Four burners and two cast grates.
 box([.122,-.278,.902],[.552,.461,.046],chrome,.006,inox)
 box([.122,-.511,.856],[.551,.032,.092],dark,.006)
 for(const i of range(4)){
   const x=-.084+.13*i
   rod([x,-.52,.853],[x,-.555,.853],.024,dark,0,22)
   box([x,-.555,.866],[.003,.003,.013],white)
 }
 for(const x of [-.012,.252]){
   for(const y of [-.177,-.375]){
     rod([x,y,.926],[x,y,.933],.076,chrome,steel,24)
     rod([x,y,.932],[x,y,.95],.052,dark,0,24)
     for(const t of [-1,1])box([x+t*.05,y,.957],[.009,.19,.012],dark)
   }
   for(const j of range(3))box([x,-.079-.197*j,.956],[.257,.013,.018],dark)
 }
 for(let j=0;j<9;j++){
   const z=.885+j*.025
   rod([.508,-.205,z],[.508,-.205,z+.023],.109,j%2?wood:0xcf9059,walnut,32)
   box([.512+.021*Math.sin(j),-.325,z+.012],[.049,.109,.02],wood,.008,walnut)
 }
 for(let j=0;j<3;j++)rod([.512,-.206,1.11+j*.015],[.512,-.206,1.124+j*.015],.126,dark,0,32)
 // Quarter-cylinder cover with two dark edge rails.
 function hood(w,color,y,x,r){
   const shape=new T.Shape()
   shape.moveTo(0,0);shape.lineTo(0,r);shape.absarc(0,0,r,pi/2,pi,false);shape.lineTo(0,0)
   const geo=new T.ExtrudeGeometry(shape,{depth:w,bevelEnabled:false,curveSegments:18})
   add(geo.rotateX(pi/2).rotateZ(pi/2),[x,y,.892],color)
 }
 hood(.353,ivory,-.018,.644,.481)
 for(const x of [.634,.997])hood(.01,0x584d43,-.017,x,.49)
 for(const x of [.63,1.008])hood(.003,ivory,-.019,x,.473)
 tube([[.758,-.5,.923],[.763,-.531,.923],[.86,-.531,.923],[.869,-.5,.923]],.008,chrome,steel)
 for(let j=0;j<2;j++){
   const x=.705+.191*j
   box([x,-.493,.448],[.18,.034,.754],dark,.012)
   box([x,-.515,.448],[.157,.023,.72],ivory,.01)
   for(const i of range(5))box([x-.055+i*.027,-.528,.758],[.009,.004,.029],dark)
 }
 rod([-.16,-.577,.781],[.99,-.577,.781],.013,chrome,steel)
 for(const x of [.043,.458]){
   box([x,-.584,.597],[.283,.027,.39],white,.012,fabric)
   for(const s of [-1,1])for(const i of [0,1])box([x+s*(.103+.018*i),-.599,.596],[.008,.003,.384],x<.1?0xe16a2a:0xbb3b39,0,fabric)
   for(const z of [.466,.688])box([x,-.6,z],[.282,.002,.009],x<.1?0xe16a2a:0xbb3b39,0,fabric)
 }
 build()
}

function back(u,art){
 counter(u,art)
 const {box,rod,lathe,tube,add,build}=u
 box([6.955,16.986,1.102],[.428,.362,2.195],white,0,tile)
 box([7.181,16.967,.858],[.029,.31,1.547],paint)
 tube([[7.19,16.87,.784],[7.22,16.87,.795],[7.22,16.87,.903],[7.19,16.87,.924]],.005,chrome,steel)
 box([7.014,15.374,.44],[.51,.394,.85],paint)
 box([7.257,15.374,.731],[.032,.385,.038],wood,.006,walnut)
 box([7.012,15.379,.876],[.54,.418,.043],white,.007,marble)
 box([6.913,15.39,1.919],[.327,.417,.64],paint)
 box([7.052,15.39,1.919],[.065,.397,.627],0x766856)
 for(let j=0;j<4;j++)box([6.954,15.394,1.319+j*.27],[.342,.415,.02],wood,0,walnut)
 box([7.096,15.394,1.672],[.06,.318,.143],0xbf894e,.009,wicker)
 for(const z of [1.725,1.742])box([7.099,15.394,z],[.068,.326,.013],wood,.004,walnut)
 box([6.935,16.20,2.008],[.382,1.18,.029],paint)
 box([7.122,16.20,2.01],[.021,1.18,.036],wood,0,walnut)
 for(const y of [15.763,15.996])lathe([6.94,y,2.027],[[0,0],[.068,0],[.091,.159],[.079,.16],[.067,.012],[0,.012]],0x30a96e,0,22)
 u.oval([7.685,16.646,.146],[.074,.013,.044],dark)
 rod([7.685,16.649,.146],[7.685,16.628,.146],.026,0x555558)
 box([7.671,16.653,.487],[.094,.008,.177],white)
 
 box([7.406,16.879,.009],[.103,.103,.008],chrome,.002,inox)
 for(let i=-3;i<=3;i++)box([7.406,16.879+i*.012,.014],[.082,.006,.003],dark)
 box([8.668,15.69,.49],[.244,.348,.972],white,0,tile)
 box([8.668,15.69,.043],[.256,.363,.076],wood,0,walnut)
 box([8.656,15.723,.978],[.474,1.096,.053],white,.022,marble)
 const bottleLabels=[
   [38,111,118,123,31,224,112,240],
   [124,157,166,166,115,302,157,320],
   [230,186,269,198,221,344,257,363]
 ]
 for(const [i,y] of [15.48,15.367,15.25].entries()){
   const x=8.614+.044*(1-i)
   const wrap=new T.CylinderGeometry(.0376,.0376,i?.127:.111,20,1,true,-1.31,2.62)
   const label=uvMap(wrap,354,381,bottleLabels[i]).rotateX(pi/2).rotateZ(-1.98+i*.14)
   u.bottle(x,y,1.006,.289,.037,0x442436,i?dark:0xab1c3c,{wrap:label,map:art.labels})
 }
 build()
}
