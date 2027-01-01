import * as T from 'three'
import {fixture,walnut,fabric,steel} from './pieces'
import {surface} from './woodpile'
import {seed} from './artwork'
import {canvas} from './fittings'
import shader from './lower-court.glsl?raw'

const pi=Math.PI,oak=0xa05e2e,iron=0x232126,paint=0xdedbd2
const render=(scene,home,label)=>fixture(scene,home,label,[0,0,0],0,16,[1,1,1],[1,1,1],shader)

function storage(f){
 const {box,rod,oval,add,tube,build}=f
 box([8.411,18.878,.0039],[3.68,2.739,.006],0xb46b60,0,14)
 // Keep the actual door opening and the high light over the old refrigerator.
 const plaster=0xeeeae1
 for(const [x0,x1,h0,h1] of [[6.534,6.98,0,2.979],[6.94,8.107,2.084,2.99],[8.064,9.04,0,2.994],
   [9.04,9.693,0,1.936],[9.04,9.7,2.325,2.984],[9.694,10.285,0,2.976]]){
   box([(x0+x1)/2,17.575,(h0+h1)/2],[x1-x0,.026,h1-h0],plaster,0,12)
 }
 for(const x of [9.034,9.69,9.362])box([x,17.581,2.128],[.027,.042,.416],iron)
 for(const z of [1.919,2.34])box([9.362,17.581,z],[.685,.042,.028],iron)
 for(const x of [6.973,8.075])box([x,17.589,1.037],[.058,.054,2.088],0x233c36,.004)
 box([7.51,17.582,2.069],[1.142,.054,.068],0x233c36,.004)
 box([8.394,17.594,.07],[.565,.04,.14],0x7a4a3e)
 // Low ledge with the stack of cushions beside the door.
 box([6.754,18.126,.503],[.401,1.131,.995],0xc6b9a6,.006,12)
 box([6.759,18.103,1.022],[.435,1.189,.097],0xddd2bf,.008,12)
 for(const x of [6.822,6.911])for(const y of [17.739,18.467]){
   rod([x,y,1.04],[x,y,1.16],.022,iron)
 }
 box([6.767,18.149,1.107],[.476,1.136,.04],oak,.006,walnut)
 for(let j=0;j<4;j++){
   const g=new T.SphereGeometry(1,16,10),p=g.attributes.position
   for(let i=0;i<p.count;i++){
     const soft=v=>Math.sign(v)*Math.pow(Math.abs(v),.383)
     const u=soft(p.getX(i)),v=soft(p.getY(i)),w=soft(p.getZ(i))
     p.setXYZ(i,.235*u,.473*v,.067*w+.019*Math.sin(2.1*v+.75*j)*u+.005*Math.cos(22*v)*u*u)
   }
   g.computeVertexNormals()
   add(g.rotateZ(.037*j),[6.774+.018*Math.sin(3*j),18.129,1.178+.121*j],j===3?0xb7816e:paint,fabric)
 }
 build()
 // Upside down tables have an exposed tube frame and a second lower wood shelf.
 for(const x of [8.425,8.961]){
   const y=17.899
   for(const z of [.731,.77])box([x,y,z],[.529,.48,.033],oak,.004,walnut)
   box([x,y,.679],[.539,.475,.045],paint,.003)
   for(const s of [-1,1]){
     const u=x+s*.231
     box([u,y,.715],[.029,.481,.028],iron,.002)
     for(const t of [-1,1]){
       const v=y+t*.212
       box([u,v,.337],[.026,.026,.67],iron,.002)
       box([u,v,1.131],[.026,.026,.744],iron,.002)
       box([u,v,.021],[.032,.032,.031],0x393636,.002)
     }
     for(const h of [.233,1.144])box([u,y,h],[.021,.451,.021],iron,.002)
   }
   for(const h of [.204,1.192])box([x,y-.209,h],[.475,.023,.024],iron,.003)
   box([x,y,.172],[.481,.399,.036],oak,.003,walnut)
   build(null,null,x<8.6?'stack1':'stack2')
 }
 const x=9.542
 box([x,17.874,.887],[.6,.562,1.721],0xe6e4dc,.029)
 for(const [h,height] of [[.63,1.198],[1.5,.504]]){
   box([x,18.16,h],[.577,.04,height],0xf6f2e5,.024)
   const z=h>1?1.392:1.036
   tube([[x-.239,18.173,z-.109],[x-.237,18.213,z-.097],[x-.237,18.218,z+.107],[x-.238,18.176,z+.131]],.012,paint)
 }
 box([x,18.162,1.237],[.567,.022,.015],iron)
 box([x+.07,18.183,1.573],[.213,.004,.15],0xb6bfc1)
 for(let i=0;i<6;i++)box([x+.11,18.188,1.609-i*.016],[.105,.006,.007],0x777876)
 build(null,null,'fridge')
 for(const u of [9.94,10.16])for(const v of [17.82,18.261])rod([u,v,.008],[u,v,.666],.023,iron)
 box([10.042,18.071,.681],[.349,.842,.056],0x877460,.006,walnut)
 for(const u of [9.925,10.178]){
   for(const y of [17.923,18.247])oval([u,y,.395],[.008,.151,.223],iron,steel)
 }
 build(null,null,'stool')
}

function bench(f){
 const {box,rod,add,lathe,tube,build}=f
 // Long slats lean against the retaining wall on the sheared end of the ledge.
 const rng=seed(904)
 box([6.596,19.476,.757],[.081,1.578,1.507],0xc1b6a3,0,12)
 box([6.628,19.487,.062],[.124,1.575,.102],0xb17166,.006)
 box([6.621,18.591,1.197],[.182,.218,2.371],0xbcb4aa,0,12)
 // Damp parapet with a course of brick and a steel screen above it.
 for(let i=0;i<13;i++)box([6.606,18.737+i*.121,1.524],[.148,.119,.087],0x93806a,.004,12)
 const split=Array.from({length:29},(_,i)=>[6.638,18.829+i*.04,.62-.0069*i+.017*rng()+.019*Math.cos(i*.586)])
 tube(split,.0026,0x4b3c34,0,56,5)
 for(let i=0;i<7;i++){
   const y=18.753+i*.077
   add(new T.BoxGeometry(.027,.073,1.471).rotateY(-.143).rotateZ(.03),[6.923-.0022*i,y,.747],
      [0xf5a834,0xeb9827,0xffbb48,0xeb9522][i%4],walnut)
   for(const z of [.176,1.296]){
     const x=6.938-.0022*i+(.747-z)*.144
     rod([x,y,z],[x+.006,y,z],.005,0x704f32,steel,8)
   }
 }
 for(const z of [.191,1.291])box([6.89+(.751-z)*.144,18.985,z],[.042,.544,.073],oak,.004,walnut)
 for(const y of [18.748,19.216])add(new T.BoxGeometry(.052,.045,1.317).rotateY(-.139),
  [6.809,y,.694],0xe7a049,walnut)
 for(const y of [18.801,19.196])tube([[6.759,y,.076],[6.702,y,1.257],[6.743,y,1.335],[6.803,y,1.363]],.018,0x49362a)
 rod([6.756,18.952,.14],[6.701,19.229,1.797],.014,iron)
 for(let i=-3;i<=3;i++)rod([6.701,19.229,1.721],[6.697,19.256+.017*i,1.921],.0041,0xd47937)
 // Folded panel at the far end of the wall.
 box([6.66,20.087,.756],[.038,.317,1.427],0x76564c,0,15)
 for(const y of [19.914,20.243])box([6.675,y,.923],[.022,.028,1.807],iron,.002,15)
 for(const z of [.045,.816,1.503,1.823])box([6.687,20.081,z],[.033,.38,.03],0x534535,.002,15)
 rod([6.67,19.963,.714],[6.739,19.963,.714],.019,iron,steel)
 rod([6.739,19.963,.714],[6.739,19.875,.738],.009,paint,steel)
 for(const z of [1.62,1.717])rod([6.678,19.914,z],[6.678,20.222,z],.003,iron)
 for(let j=1;j<6;j++)rod([6.68,19.91+j*.059,1.537],[6.68,19.91+j*.059,1.81],.003,iron)
 const flag=canvas(384,780,(g,w,h)=>{
   g.fillStyle='#272729';g.fillRect(0,0,w,h);g.fillStyle='#deddd7'
   g.translate(192,78);g.rotate(pi/2);g.beginPath();g.arc(69,0,71,0,pi*2);g.fill()
   g.fillStyle='#272729';for(let i=0;i<3;i++)g.fillRect(2,36-i*24,121-22*i,12)
   g.fillStyle='#deddd7';g.font='bold 95px Arial';g.fillText('la crypta',171,28)
 })
 const cloth=new T.PlaneGeometry(.779,1.475,27,19),p=cloth.attributes.position
 for(let j=0;j<p.count;j++){
    const u=p.getX(j),v=p.getY(j)
    p.setXYZ(j,u,.038*Math.sin(8*u+2*v)+.012*Math.sin(34*u-v),v+.064*u*u)
 }
 cloth.computeVertexNormals()
 add(cloth,[7.121,20.214,.818],0xffffff,fabric,flag)
 box([7.071,20.062,.054],[.856,.349,.084],0x6e4d3a,.006,12)
 for(const [x,y,r] of [[6.861,20.086,.153],[7.193,20.039,.143],[7.494,20.043,.115]]){
   const g=new T.SphereGeometry(1,24,16),p=g.attributes.position
   for(let i=0;i<p.count;i++){
     const u=p.getX(i),v=p.getY(i),z=p.getZ(i),a=Math.atan2(v,u)
     const wrinkle=1+.073*Math.cos(7*a+z*z)+.025*Math.cos(15*a+z)+.054*rng()
     p.setXYZ(i,r*(u*wrinkle-.086*z),v*r*wrinkle,.98*r*z)
   }
   g.computeVertexNormals()
   add(g,[x,y,.093+r],0x292b32,steel)
   lathe([x-.016,y,.085+r*1.81],[[.053,0],[.025,.046],[.046,.083],[.01,.097]],0x292932,0,8)
 }
 box([7.246,18.954,.01],[.224,.216,.009],0x482d27)
 for(let i=-5;i<=5;i++)box([7.246,18.954+i*.017,.018],[.212,.008,.013],0x58372e,0,15)
 for(const x of [7.158,7.246,7.336])box([x,18.954,.016],[.009,.2,.011],iron)
 build()
}

export function lowerCourt(scene,home,kit,{ivy}){
 // A fingertip is narrower than a grid cell. Share this closed contact
 // surface with the thrown-object solver, without rendering an extra panel.
 const fence=new T.Mesh(new T.BoxGeometry(.046,2.705,1.753),
   new T.ShaderMaterial({side:T.DoubleSide,colorWrite:false,depthWrite:false}))
 fence.name='Reja del patio bajo'
 fence.position.set(6.515,18.9325,2.2685)
 const bounds=new T.Box3().setFromObject(fence)
 home.clusters.push({m:fence,bounds,center:fence.position.clone(),lo:bounds.min.toArray(),hi:bounds.max.toArray()})
 storage(render(scene,home,'Patio bajo · lavadero y mesas apiladas'))
 bench(render(scene,home,'Patio bajo · banco amarillo, reja y desagüe'))
 greenery(kit,ivy)
}

function greenery(kit,ivy){
 const leaves=surface(),rnd=seed(6381)
 const v=(...a)=>new T.Vector3(...a)
 function trail(origin,dir,n,s,old=false){
   const o=v(...origin),step=v(...dir)
   for(let j=0;j<n;j++){
     const l=s*(.65+.58*rnd())
     const root=o.clone().addScaledVector(step,j/n)
     root.x+=.13*(rnd()-.5);root.y+=.14*(rnd()-.5);root.z+=.055*Math.sin(j*.714)
     const a=rnd()*2*pi
     leaves.leaf(root,v(-l*Math.sin(a),l*Math.cos(a),.3*l*(rnd()-.5)),v(.64*l*Math.cos(a),.64*l*Math.sin(a),-l*.87),old?3:2,.008)
   }
 }
 for(let j=0;j<91;j++){
   const x=6.61+3.71*rnd(),z=2.96+.31*Math.sin(x*6)+.19*rnd()
   trail([x,17.657+rnd()*.213,z],[.172*Math.sin(j),.04,-.39-.77*rnd()],32,.124)
 }
 for(let j=0;j<142;j++){
   const y=17.66+2.76*rnd()
   trail([10.165+rnd()*.103,y,1.599+2.477*rnd()],[-.102,.28*Math.sin(j),-.41-rnd()],28,.123)
 }
 for(let j=0;j<123;j++){
   const y=18.257+2.024*rnd(),over=y>19.28&&y<19.57
   trail([over?6.702:6.587,y,1.964+.57*rnd()],[.037,.141*Math.sin(j),-(over?.61:.27)-rnd()*.51],31,.056)
 }
 for(let j=0;j<69;j++){
   const y=20.33+rnd()*1.926,x=9.43+.758*rnd(),z=.463+.148*Math.floor((y-20.27)*2.6)
   for(let l=0;l<12;l++){
     const a=l*.55,r=.091+.21*rnd()
     leaves.leaf(v(x,y,z),v(-.049*Math.sin(a),.047*Math.cos(a),.011),v(r*Math.sin(a),r*Math.cos(a),r*(.84+.644*rnd())),1)
   }
 }
 // Ivy follows the outside of the balcony coping. Keep the flag and the
 // kitchen opening clear, with longer strands near the downpipe.
 for(const side of [-1,1]){
   const x0=side<0?6.52:10.31
   for(let j=0;j<19;j++){
     const t=j/19,x=x0-side*t*(side<0?.69:.94)
     const fall=(1-t)*(.42+.96*rnd())+.16
     trail([x,17.547,6.56+.05*Math.sin(j)],[.09*Math.sin(4*j),.054,-fall],Math.ceil(28*fall),.087)
   }
 }
 for(let j=0;j<22;j++){
   const t=j/22,y=17.43-2.2*t
   trail([6.381,y,6.52],[.015,.09*Math.sin(j),-.23-.54*rnd()],17,.076)
 }
 kit.add(leaves.geometry(),[0,0,0],0x6697a7,0,ivy,'vine')
}

