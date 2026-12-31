import {portable} from './loose-props.js'
import * as T from 'three'
import {pane} from './window-panes.js'
import {faucet} from './plumbing.js'
import {fixture,steel,wicker,fabric,led,crystal,walnut} from './pieces'
import {dispenser,coffee} from './appliances'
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
 tea(unit('Mate y termos',6.745,13.27,pi/2))
 const gourd=fixture(scene,home,'Mate',[0,0,0],0,5,[.86,.822,.76],[.74,.54,.37])
 mate(gourd)
 const b=portable(scene,home,gourd,'Mate',[7.066,13.18,4.213],pi/2,.086,.046,.24,'wood')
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
 cold(unit('Heladera',10.03,14.57,-pi/2),photos.lettering)
 miniFridge(unit('Frigobar',9.916,14.574,-pi/2),photos.lettering)
 coffee(scene,home,unit('Cafetera de cocina',9.29,13.865,-pi/2,.871))
 pantry(unit('Alacena y vajilla',10.03,13.731,-pi/2))
 utility(unit('Rincón de entrada',8.94,13.03,pi))
 rangeWall(unit('Cocina y hornos',10.03,16.17,-pi/2),photos)
 back(unit('Freezer y barra',0,0),photos)
 glassJar(scene,home,new T.Vector3(8.754,15.25,3.397+1.006))
 for(const [x,y,angle] of [[8.367,15.893,pi/2],[8.401,13.262,pi]]){
   const seat=fixture(scene,home,'Silla de cocina',[0,0,-.005],0,5,[.86,.822,.76],[.74,.54,.37])
   chair(seat,0,0)
   movableChair(scene,home,seat,'kitchen',[x,y,3.402],angle)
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
     const center=side?[x-.065,y+offset,3.397+mid]:[x+offset,y+.065,3.397+mid]
     pane(scene,home,fixture,'kitchen-'+y+'-'+s,center,side,w/2-.049,h-.054,5)
   }
   for(const s of [-1,1]){
     part(s*w/2,.136,mid,.046,.344,h+.038)
     part(s*w/2,-.025,mid,.067,.029,h+.095)
     part(0,.132,mid+s*h/2,w-.006,.358,.041)
     part(0,-.03,mid+s*h/2,w+.09,.052,.052)
     part(s*w/2-s*.033,.02,mid,.038,.061,h)
     part(0,.022,mid+s*(h/2-.032),w,.064,.032)
     part(s*.017,.02,mid,.032,.062,h)
     if(split)part(s*.036,-.028,mid,.025,.046,.062,dark,steel)
     if(split){
       tube([[x+.04,y+s*.035,mid],[x+.082,y+s*.052,mid],[x+.083,y+s*.075,mid-.091]],.008,dark,steel)
       for(const z of [bottom+.12,top-.12])rod([x+.025,y+s*(w/2-.02),z],[x+.025,y+s*(w/2-.02),z+.064],.007,chrome,steel)
     }
   }
   if(split){
     for(const j of [-2,-1,1,2])part(j*w/6,.022,mid,.018,.04,h)
     for(const j of [-1,1])part(0,.022,mid+j*h/6,w,.039,.022)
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
 for(let j=0;j<8;j++)box([8.8+j*.047,14.932,.414],[.032,.16,.70],ivory,.014)
 for(const z of [.108,.726])rod([8.77,14.924,z],[9.163,14.924,z],.023,ivory)
 box([8.968,14.926,.80],[.434,.181,.047],white,.007,marble)
 box([8.968,15.005,1.11],[.432,.025,.586],0xbdb7a8)
 for(const x of [8.75,9.186])box([x,14.967,1.11],[.02,.099,.61],ivory)
 box([8.968,14.969,1.42],[.46,.105,.028],ivory)
 for(const [i,c] of [oak,white,0x95302a].entries())
   u.bottle(8.805+i*.078,14.906,.824,i===1?.193:.151,.032,c,dark,['cacao','vanilla','cherry'][i])
 rod([9.054,14.919,.824],[9.054,14.919,1.066],.05,white)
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
   lathe([a-.13,-.403,1.019],[[0,0],[.038,0],[.043,.116],[.04,.116],[.035,.014],[0,.014]],dark,0,20)
   rod([a-.13,-.403,1.05],[a-.099,-.411,1.191],.006,chrome,steel)
   u.oval([a-.095,-.411,1.197],[.015,.005,.028],chrome,steel)
   for(let i=0;i<3;i++)u.oval([a-.069+.068*i,-.27+i*.049,1.158],[.037,.058,.037],0xc7ad75)
   lathe([a+.107,-.12,1.122],[[0,0],[.044,0],[.032,.106],[0,.106]],0xce2230,0,24)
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

function cold(u,photos){
 const {box,rod,build}=u
 box([0,-.035,1.04],[.867,.04,1.992],paint)
 box([0,-.385,.908],[.83,.651,1.748],0x48494a,.023,inox)
 box([0,-.386,.039],[.807,.612,.067],dark)
 box([0,-.714,.915],[.831,.027,1.728],dark,.01)
 for(const [x,w] of [[-.256,.31],[.161,.502]])box([x,-.756,.918],[w,.076,1.73],0xb5b6b4,.018,inox)
 box([-.097,-.79,1.032],[.022,.017,1.375],dark,.007)
 box([-.246,-.795,1.524],[.045,.004,.335],0x757778,.002,inox)
 const paper=fridgeArt(u,photos)

 paper(.165,-.796,1.446,.419,.337,[[71,56],[157,41],[82,144],[166,140]])
 paper(.187,-.798,1.676,.124,.161,[[114,7],[138,5],[111,52],[136,53]])
 paper(-.314,-.8,1.447,.141,.266,[[1,62],[32,46],[14,127],[43,131]])
 paper(-.175,-.8,1.227,.102,.284,[[39,131],[60,132],[37,192],[60,195]])
 paper(.055,-.796,1.079,.197,.312,[[82,151],[121,153],[86,238],[125,244]])
 paper(.417,-.349,1.59,.198,.228,[[234,17],[276,16],[243,82],[281,79]],true)
 for(const [x,z,r,c] of [[.289,1.207,.046,oak],[.33,1.729,.022,0x459e72],[-.297,1.713,.021,chrome]]){
   rod([x,-.795,z],[x,-.809,z],r,c,0,24)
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
function miniFridge(u,photos){
 const {box,tube,build}=u
 const paper=fridgeArt(u,photos)
 box([.71,-.592,.431],[.524,.501,.839],paint,.022)
 box([.71,-.869,.435],[.522,.064,.84],white,.016)
 box([.71,-.869,.834],[.524,.066,.046],0xe6d7ad,.009)
 // Either side of the machine, within reach from the aisle.
 u.bottle(.496,-.759,.872,.193,.032,wood,dark,'vanilla')
 u.bottle(.922,-.759,.872,.151,.032,0x777750,dark,'mint')
 box([.71,-.604,.859],[.508,.494,.024],0x35312c,.009)
 paper(.693,-.903,.591,.205,.302,[[237,356],[290,375],[240,454],[292,477]])
 paper(.974,-.605,.61,.294,.167,[[377,386],[437,349],[378,410],[438,381]],true)
 tube([[.953,-.86,.847],[.991,-.834,.723],[.998,-.717,.302],[.997,-.44,.433],[.94,-.357,.853]],.005,ivory)
 build()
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
 tube([[.205,-.099,.141],[.207,-.097,1.325],[.242,-.098,1.389],[.287,-.098,1.355],[.281,-.098,1.307]],.011,wood,walnut)
 u.lathe([.21,-.095,.592],[[0,0],[.022,0],[.079,.424],[.087,.63],[0,.594]],dark,4,9)
 rod([.21,-.095,.803],[.21,-.095,.829],.054,0x37353b)
 for(let j=0;j<8;j++){
   const a=j*pi/4
   const fold=(r,z)=>[.21+r*Math.cos(a),-.095+r*Math.sin(a),z]
   tube([fold(.014,.606),fold(.065,.815),fold(.08,1.085),fold(.093,1.207)],.009,0x25242a,fabric)
 }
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
 for(const z of [1.156,1.19]){
   box([.51,-.214,z],[.223,.243,.031],chrome,.011,steel)
   box([.51,-.214,z+.016],[.203,.222,.005],0x616268,.004,inox)
   for(const side of [-1,1])box([.51,-.214+side*.119,z+.013],[.238,.013,.009],chrome,.003,steel)
 }
 // Quarter-cylinder cover with two dark edge rails.
 function hood(w,color,y,x,r){
   const shape=new T.Shape()
   shape.moveTo(0,0);shape.lineTo(0,r);shape.absarc(0,0,r,pi/2,pi,false);shape.lineTo(0,0)
   const geo=new T.ExtrudeGeometry(shape,{depth:w,bevelEnabled:false,curveSegments:18})
   add(geo.rotateX(pi/2).rotateZ(pi/2),[x,y,.892],color)
 }
 hood(.364,ivory,-.009,.637,.49)
 for(const x of [.635,.994])hood(.01,0x584d43,-.008,x,.499)
 for(const x of [.632,1.004])hood(.003,ivory,-.009,x,.482)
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
 box([6.913,15.39,1.784],[.327,.417,.91],paint)
 box([7.052,15.39,1.79],[.065,.397,.856],0x766856)
 for(let j=0;j<4;j++)box([6.954,15.394,1.319+j*.27],[.342,.415,.02],wood,0,walnut)
 box([7.101,15.39,1.452],[.055,.389,.233],dark,.008)
 box([7.132,15.36,1.448],[.009,.279,.17],0x343c40,0,inox)
 box([7.146,15.525,1.451],[.022,.027,.184],ivory,.005)
 box([7.14,15.54,1.45],[.018,.075,.205],chrome,.004,inox)
 for(let i=0;i<5;i++)box([7.151,15.54,1.534-i*.019],[.008,.022,.012],dark,.002)
 rod([7.15,15.54,1.382],[7.169,15.54,1.382],.022,ivory,0,24)
 box([7.096,15.394,1.672],[.06,.318,.143],0xbf894e,.009,wicker)
 for(const z of [1.725,1.742])box([7.099,15.394,z],[.068,.326,.013],wood,.004,walnut)
 box([6.935,16.20,2.008],[.382,1.18,.029],paint)
 box([7.122,16.20,2.01],[.021,1.18,.036],wood,0,walnut)
 for(const y of [15.763,15.996])lathe([6.94,y,2.027],[[0,0],[.068,0],[.091,.159],[.079,.16],[.067,.012],[0,.012]],0x30a96e,0,22)
 lathe([7.039,15.325,.899],[[0,0],[.077,0],[.082,.031],[.067,.188],[.05,.207],[0,.208]],white,0,26)
 rod([7.039,15.325,.9],[7.039,15.325,.916],.081,0x50bdb0,0,32)
 rod([7.039,15.325,1.105],[7.039,15.325,1.114],.051,chrome,inox,28)
 rod([7.039,15.325,1.114],[7.039,15.325,1.123],.019,white,0,20)
 u.oval([7.111,15.325,1.009],[.008,.017,.061],0x858780,inox)
 tube([[7.039,15.274,1.041],[7.039,15.253,1.071],[7.039,15.238,1.09]],.016,white)
 tube([[7.04,15.384,1.078],[7.04,15.448,1.067],[7.04,15.439,.957],[7.04,15.393,.949]],.013,0x70ccbb)
 box([7.993,16.91,.415],[.926,.504,.811],white,.019)
 box([7.993,16.91,.818],[.921,.507,.024],dark,.009)
 box([7.993,16.905,.852],[.936,.535,.06],0xd8dfe2,.013,inox)
 u.oval([7.685,16.646,.146],[.074,.013,.044],dark)
 rod([7.685,16.649,.146],[7.685,16.628,.146],.026,0x555558)
 box([7.671,16.653,.487],[.094,.008,.177],white)
 
 tube([[7.17,16.703,.904],[7.36,16.766,.872],[7.613,16.919,.917],[7.885,17.103,.982]],.004,white)
 tube([[7.89,17.122,1.066],[7.866,17.082,1.043],[7.884,17.103,.981]],.002,chrome,steel)
 box([7.889,17.103,.952],[.036,.024,.12],white,.007,0,-.16)
 box([7.406,16.879,.009],[.103,.103,.008],chrome,.002,inox)
 for(let i=-3;i<=3;i++)box([7.406,16.879+i*.012,.014],[.082,.006,.003],dark)
 // Three-legged pot tucked underneath the back sink.
 lathe([7.027,16.618,.081],[[0,0],[.092,.004],[.139,.053],[.148,.113],[.13,.19],[.139,.212],[0,.212]],0x302c2d,0,28)
 for(const z of [.151,.218,.29])rod([7.027,16.618,z],[7.027,16.618,z+.009],.148,dark,0,28)
 u.oval([7.027,16.618,.296],[.142,.142,.027],dark,0,0,28)
 tube([[6.995,16.618,.315],[7.007,16.618,.342],[7.047,16.618,.342],[7.059,16.618,.315]],.008,dark)
 for(const t of [0,2*pi/3,4*pi/3]){
   const foot=(r,z)=>[7.027+r*Math.cos(t),16.618+r*Math.sin(t),z]
   rod(foot(.126,.01),foot(.085,.114),.011,dark)
 }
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
