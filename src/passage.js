import {portable} from './loose-props.js'
import * as T from 'three'
import {fixture,steel,walnut,alloy,fabric,crystal} from './pieces'
import {canvas} from './fittings'
import {panel,uvMap} from './prints'

const pi=Math.PI,iron=0x292824,edge=0x535149,oak=0x44291e,gold=0xc8a169
const ivory=0xf5eee0,shadow=0xb3a698,black=0x1f2024
const day=[1.115,1.089,1.061],evening=[.535,.376,.231]
const hall=(scene,home,title,p=[0,0,3.392])=>fixture(scene,home,title,p,0,3,day,evening)

function stairStart({box,rod,lathe,oval}){
 // Return the balustrade along the flared tread to the existing corner post.
 const x=7.566,y=9.397
 const rail=0x3e281e
 box([x,y,.587],[.091,.099,.858],rail,.005,walnut)
 for(const z of [.204,.28,.85,.989,1.034]){
   box([x,y,z],[.11,.118,.023],0x513628,.004,walnut)
 }
 for(const side of [-1,1]){
   box([x,y+side*.052,.919],[.052,.009,.109],0x69442c,.003,walnut)
   box([x,y+side*.058,.919],[.04,.006,.094],0x332017,.002,walnut)
   box([x+side*.052,y,.919],[.01,.061,.11],0x37271a,.002,walnut)
 }
 lathe([x,y,1.044],[[.059,0],[.057,.014],[.036,.024],[.031,.032],[.043,.043],[.023,.057],[0,.067]],rail,walnut,26)
 const end=7.95
 for(const [z,r,c] of [[.921,.016,rail],[.946,.024,0x4b3023],[.961,.018,0x775239]]){
   rod([x,y,z],[end,y,z+.088],r,c,walnut,16)
 }
 box([7.76,y,.192],[.394,.054,.063],rail,.004,walnut)
 for(let j=0;j<3;j++){
   const u=7.657+j*.099,h=.921+(u-x)*.23
   lathe([u,y,.216],[[.019,0],[.019,.098],[.021,.109],[.012,.123],
    [.009,.255],[.019,.302],[.016,.332],[.011,.362],[.014,.47],[.021,.484],
    [.013,.5],[.009,.57],[.015,h-.29],[.021,h-.258],[.021,h-.21]],rail,walnut,14)
   oval([u,y,h-.095],[.021,.021,.041],0x462b1c,walnut)
 }
 for(let j=0;j<5;j++){
   box([7.744,9.523+j*.341,.166],[.451,.338,.004],j%2?0x906344:0xa17247,.001,walnut)
 }
 box([7.737,9.35,.127],[.476,.027,.042],rail,.003,walnut)
 box([7.515,10.224,.133],[.021,1.735,.032],0x4b3020,.003,walnut)
}

function grille(f,threshold,gate){
 const {box,rod,tube,oval,lathe,add}=f
 // The narrow fixed sections stand on the dark nosing of the raised sill.
 box([7.168,8.003,.034],[1.32,.331,.068],0x72411f,.004,walnut)
 box([7.168,8.126,.083],[1.32,.09,.068],0x59311a,.004,walnut)
 box([7.168,8.126,.12],[1.32,.102,.012],0x6c401d,.003,walnut)
 for(const [y,h] of [[7.835,.055],[8.159,.079],[8.184,.026]])
   box([7.168,y,h*.5],[1.32,.042,h],0x633a1e,.006,walnut)
 const nosing=uvMap(new T.PlaneGeometry(1.196,.213,28,6),354,83,[37,25,310,37,21,61,326,69])
 add(nosing,[7.168,7.974,.0688],0xffffff,19,threshold)
 stairStart(f)
 // Wide first tread and its square newel sit proud of the flight.
 box([7.736,10.232,.065],[.444,1.741,.134],0x452a1a,.003,walnut)
 box([7.736,10.226,.149],[.474,1.761,.033],0x99673b,.005,walnut)
 box([7.92,9.18,.087],[.159,.363,.179],oak,.003,walnut)
 box([7.92,9.172,.181],[.178,.358,.022],0x906848,.003,walnut)
 for(const z of [.22,.265,.96,1.006])box([7.95,9.392,z],[.122,.116,.032],0x422419,.004,walnut)
 for(const y of [9.348,9.436])for(const x of [7.906,7.994])
   box([x,y,.598],[.022,.021,.691],0x35251c,.003,walnut)
 for(const x of [6.538,7.807]){
   for(const s of [-1,1])box([x,8.063+s*.066,1.051],[.111,.056,2.102],oak,.004,walnut)
   box([x,7.918,.998],[.101,.269,1.996],oak,.003,walnut)
   for(const z of [.105,1.964])box([x,8.008,z],[.129,.34,.034],0x67422a,.004,walnut)
 }
 // Hand-rolled volutes are tubes, including the crest over the folded leaf.
 const scroll=(x,y,z,side,size=.056,inPlane=false)=>{
   const pts=[]
   for(let j=0;j<=32;j++){
     const a=j*.364,r=size*(1.-.876*j/32),u=side*r*Math.cos(a)
     pts.push([x+(inPlane?u:0),y+(inPlane?0:u),z+r*Math.sin(a)])
   }
   const target=inPlane?f:gate
   target.tube(pts,.0053,edge,steel,30,5)
 }
 for(const [x0,x1] of [[6.536,6.755],[7.58,7.801]]){
   for(const x of [x0,(x0+x1)*.5,x1]){
     box([x,8.059,.614],[.015,.022,1.078],iron,.002)
     box([x,8.059,.08],[.051,.076,.019],edge,.002,steel)
     for(const y of [8.031,8.087])rod([x,y,.089],[x,y,.094],.005,edge,steel)
   }
   for(const z of [.141,.36,1.023,1.148])box([(x0+x1)/2,8.059,z],[.235,.021,.017],iron,.002)
   for(const sign of [-1,1]){
     const cx=(x0+x1)*.5+sign*.05
     scroll(cx,8.059,.262,sign,.047,true)
     scroll(cx,8.059,.969,-sign,.046,true)
     rod([cx+sign*.047,8.059,.262],[cx-sign*.046,8.059,.36],.004,edge,steel,6)
   }
 }
 const x=7.59
 for(let j=0;j<=6;j++){
   const y=8.06+j*.134
   gate.box([x,y,.578],[.022,.013,1.103],iron,.001)
   if(j===6)continue
   for(let i=0;i<8;i++){
     const h=.129+i*.132
     scroll(x,y+.067,h,j%2?1:-1,.062)
     if(i<7)gate.rod([x,y+.067,h+.057],[x,y+.067,h+.075],.004,edge,steel,6)
   }
 }
 for(const z of [.059,.585,1.118])gate.box([x,8.46,z],[.024,.822,.016],edge,.002,steel)
 for(const side of [-1,1]){
   scroll(x,8.459+side*.065,1.186,side,.056)
   gate.tube([[x,8.46+side*.25,1.115],[x,8.46+side*.162,1.155],[x,8.46+side*.114,1.222],[x,8.46,1.258]],.007,edge,steel)
 }
 for(const z of [.203,.795])rod([7.59,8.068,z],[7.59,8.068,z+.11],.02,edge,steel)
 gate.build(null,'ironGate')
 // Ballasted stanchions with alternating sleeves and a chain behind the grille.
 for(const y of [8.396,8.652,8.941]){
   lathe([7.721,y,0],[[.092,0],[.095,.026],[.093,.054],[.068,.078],[.037,.085]],black,0,24)
   for(let j=0;j<8;j++)rod([7.721,y,.076+j*.09],[7.721,y,.166+j*.09],.029,j%2?0xffde12:black,0,12)
   oval([7.721,y,.81],[.036,.036,.025],black)
 }
 for(let j=0;j<26;j++){
   const t=j/25
   add(new T.TorusGeometry(.012,.003,5,10).scale(1,1.53,1).rotateX(j%2?1.28:.57),
     [7.721,8.652+.289*t,.754-.19*Math.sin(t*pi)],0xfad319)
 }
 box([7.84,8.453,.834],[.035,.663,1.548],0x91725b,.013,walnut)
 box([7.813,8.453,.786],[.019,.611,1.429],0x2e2928,.009,walnut)
 oval([7.813,8.453,1.477],[.012,.306,.145],0x2e2928,walnut,0,26)
 // Two paths describe the cloth hanging on the post and turned over the top rail.
 for(const fold of [true,false]){
   const cloth=new T.PlaneGeometry(1,1,54,48),p=cloth.attributes.position
   for(let i=0;i<p.count;i++){
     const u=p.getX(i),v=.5-p.getY(i)
     const ripple=.017*Math.cos(23*u+5*v)+.009*Math.sin(42*u+6*v)+.006*Math.sin(57*u-3*v)
     // Both surfaces meet along the lowest fold on the near side.
     const sag=.891+.167*u*u+.038*Math.sin(18*u)+ripple
     const reach=6.597+u*.218+ripple,front=7.892+.087*u*u+ripple
     if(fold){
       const t=2*v-1,hang=Math.max(0,t),under=Math.max(0,-t),drape=Math.sin(t*pi/2)
       const across=6.696+u*.241+ripple+.039*hang
       const x=across+(reach-across)*under*under
       const y=8.059+drape*(.103+ripple)+under*(front-7.956+ripple)+.068*hang*hang
       const h=1.173+.026*Math.cos(14*u+v*8)+.042*u
       p.setXYZ(i,x,y,h+(sag-h)*under*under-(.417-.20*u+.039*Math.cos(9*u))*hang*hang)
     }else{
       const t=Math.max(0,4*v-3),bend=t*t*(3-2*t)
       const x=6.61+u*(.126+.119*v)+ripple+.03*Math.sin(v*6)
       const y=8.097+.043*Math.cos(v*5)+.029*Math.sin(9*u+v)+ripple
       p.setXYZ(i,x+(reach-x)*bend,y+(front-y)*bend,2.058+(sag-2.058)*Math.sin(v*pi/2)+.12*Math.sin(v*pi))
     }
   }
   cloth.computeVertexNormals()
   const color=0x202e22
   add(cloth,[0,0,0],color,fabric)
   if(fold){
     const hem=new T.PlaneGeometry(1,1,54,6)
     const edge=hem.attributes.position
     for(let j=0;j<edge.count;j++){
       const idx=p.count-55*7+j
       edge.setXYZ(j,p.getX(idx),p.getY(idx)+.001,p.getZ(idx))
     }
     hem.computeVertexNormals()
     add(hem,[0,0,0],0x97683e,fabric)
   }
   for(const j of [0,54]){
     const path=[]
     for(let i=j;i<p.count;i+=55)path.push([p.getX(i),p.getY(i),p.getZ(i)])
     tube(path,.0057,0x925f35,fabric,46,5)
   }
 }
 for(const z of [1.157,1.987])rod([6.546,8.086,z],[6.638,8.125,z],.014,gold,alloy)
 for(let i=0;i<10;i++){
   const y=7.228+.058*i
   box([6.547,y,.408],[.109,.035,.589],ivory,.015)
   for(const h of [.166,.654])rod([6.548,y-.03,h],[6.548,y+.03,h],.028,ivory)
   if(i===1||i===8)box([6.556,y,.087],[.085,.035,.169],ivory,.008)
 }
 f.build()
}

// Model in the open position used by Doors. Local -Y runs from hinge to latch.
function kitchenDoor(scene,home){
 // The hinge sits on the kitchen face of the jamb. Park the leaf inside
 // the kitchen, beyond the crossing to the service stairs.
 const leaf=home.openings.find(d=>d[3][0][0]==='kitchen')[3][0]
 const width=Math.abs(leaf[4])
 leaf.splice(1,5,7.88,13.002,0,width,-90)
 const [id,x,y]=leaf
 const door=fixture(scene,home,'Cocina · puerta de ocho vidrios',[x,y,3.392],pi,3,day,evening)
 const {box,rod,add}=door
 const mid=width/2,stile=.078,span=width-2*stile
 const paint=0xebe1d1,bead=0xf6ecda,plate=0xb9a68d
 const rail=(u,z,w,h,depth=.044,c=paint)=>box([0,-u,z],[depth,w,h],c,.003)
 // Stiles, grooved kick panel and top rail.
 rail((stile-.018)/2,1.016,stile+.018,2.012)
 rail(width-stile/2,1.016,stile,2.012)
 for(const z of [.039,.099,.159])rail(mid,z,span,.059,.033,0xd9cdbb)
 rail(mid,.218,span,.061)
 rail(mid,1.981,span,.082)
 const low=.248,high=1.94,pitch=(high-low)/4
 rail(mid,(low+high)/2,.027,high-low,.037,bead)
 for(let j=1;j<4;j++)rail(mid,low+j*pitch,span,.027,.038,bead)
 for(const s of [-1,1]){
   // Thin stops on both faces cast a small shadow along the glass.
   for(const u of [stile,width-stile,mid])
     box([s*.013,-u,1.094],[.016,.036,high-low],paint,.004)
   for(let j=0;j<=4;j++)
     box([s*.013,-mid,low+j*pitch],[.017,span,.036],paint,.004)
   box([s*.023,-width+.037,1.045],[.003,.064,.334],plate,.001,steel)
   for(const u of [width-.011,width-.063])for(const z of [.889,1.201])
     rod([s*.024,-u,z],[s*.026,-u,z],.0035,edge,steel,8)
 }
 for(const z of [.116,1.781]){
   rod([-.024,.02,z],[-.024,.02,z+.131],.009,plate,steel)
   for(const h of [z,z+.065,z+.129])
     rod([-.024,.02,h],[-.024,.02,h+.006],.011,shadow,steel)
 }
 for(const u of [width/4+stile/2,3*width/4-stile/2])for(let j=0;j<4;j++)
   add(new T.PlaneGeometry(span/2,pitch).rotateX(pi/2).rotateZ(-pi/2),
       [0,-u,low+(j+.5)*pitch],0xb6ccc9,crystal)
 const sign=canvas(600,174,(g,w,h)=>{
   g.fillStyle='#17151a';g.fillRect(0,0,w,h)
   g.strokeStyle='#b5232b';g.lineWidth=10;g.strokeRect(13,13,w-26,h-26)
   g.fillStyle='#c1272c';g.beginPath();g.arc(78,87,46,0,2*pi);g.fill()
   g.fillStyle='#fbf2e9';g.fillRect(41,78,74,18)
   g.font='bold 79px Arial';g.fillText('NO PASAR',142,115,424)
 })
 // Printed face toward the landing when open, plain backing toward the stairs.
 box([0,-mid-.158,1.152],[.003,.264,.077],0xd1cbbc)
 add(new T.PlaneGeometry(.264,.077).rotateX(pi/2).rotateZ(-pi/2),
   [-.002,-mid-.158,1.152],0xffffff,0,sign)
 door.build(null,id)
}

function landing(scene,home){
 kitchenDoor(scene,home)
 const frame=hall(scene,home,'Antesala · carpintería y matafuego')
 const {box}=frame
 // The packed casing already spans y=11.287..12.253. Keep the entire
 // opening clear, with the two moving leaves on opposite sides of it.
 box([8.998,11.77,2.48],[2.11,1.086,.032],0xfffdf8)
 const x=7.813,y=11.172
 box([7.897,y,1.482],[.022,.098,.212],iron,.006,steel)
 box([7.862,y,1.567],[.071,.036,.015],edge,.003,steel)
 const tank=hall(scene,home,'Matafuego',[-x,-y,-1.37])
 const {rod,oval,tube,lathe,add}=tank
 const red=0xb82120
 lathe([x,y,1.122],[[.05,0],[.068,.006],[.075,.026],[.075,.383],[.068,.397],[.057,.411],[.027,.428],[.02,.446]],red,0,28)
 rod([x,y,1.545],[x,y,1.608],.028,black)
 rod([x,y-.065,1.569],[x,y+.063,1.609],.01,black)
 rod([x,y-.071,1.591],[x,y+.026,1.599],.009,black)
 oval([x-.039,y,1.557],[.011,.019,.019],gold,alloy)
 tube([[x,y+.024,1.571],[x,y+.089,1.503],[x,y+.092,1.283],[x,y+.043,1.257]],.009,black)
 const label=canvas(320,384,(g,w,h)=>{
   g.fillStyle='#e4dfd2';g.fillRect(0,0,w,h)
   g.fillStyle='#353439';g.fillRect(0,0,w,66)
   g.fillStyle='#fff';g.font='bold 33px Arial';g.fillText('MATAFUEGO',56,47)
   g.fillStyle='#cd4335';g.font='bold 39px Arial';g.fillText('A    B    C',68,120)
   g.fillStyle='#302d2d';for(let i=0;i<12;i++)g.fillRect(34,156+i*15,i%4===1?174:252,6)
   g.fillStyle='#cc9c32';g.fillRect(0,352,320,32)
 })
 const part=new T.CylinderGeometry(.0756,.0756,.206,24,1,true,-2.79,2.45).rotateX(pi/2)
 add(part,[x,y,1.392],0xffffff,0,label)
 for(const z of [.926,1.011,1.102])box([7.916,11.164,z],[.024,.071,.083],ivory,.003)
 portable(scene,home,tank,'Matafuego',[x,y,4.762],0,.496,.075,3.1,'metal',{hanger:true,gripHeight:.205,throwSpeed:2.6,rattle:'pinRattle'})
 frame.build()

 const leaf=home.openings.find(d=>d[3][0][0]==='serviceTop')[3][0]
 const phi=2.5*pi/180,width=.95,mid=width/2
 leaf.splice(1,4,8.039,11.295,width*Math.cos(phi),width*Math.sin(phi))
 const f=hall(scene,home,'Escalera de servicio · hoja de cuatro vidrios',[leaf[1],leaf[2],3.39])
 const at=(x,y,z)=>[x*Math.cos(phi)-y*Math.sin(phi),x*Math.sin(phi)+y*Math.cos(phi),z]
 const wood=(x,z,w,h,d=.04,c=ivory)=>f.add(new T.BoxGeometry(w,d,h).rotateZ(phi),at(x,0,z),c)
 wood(mid,.565,width-.004,1.125,.023,0xece3d8)
 for(const x of [.04,width-.04])wood(x,1.011,.078,2.019)
 for(const [z,h] of [[.064,.126],[.509,.062],[1.126,.088],[1.986,.064]])wood(mid,z,width-.004,h)
 for(const [z0,z1] of [[.135,.473],[.547,1.077]]){
   for(const x of [.094,width-.094]){
     wood(x,(z0+z1)/2,.021,z1-z0,.033,shadow)
     wood(x+(x>mid?.004:-.004),(z0+z1)/2,.015,z1-z0,.038)
   }
   for(const z of [z0,z1])wood(mid,z,width-.176,.013,.036)
 }
 wood(mid,1.568,.03,.796)
 wood(mid,1.557,width-.15,.033)
 for(const x of [(mid+.064)/2,width-(mid+.064)/2])for(const z of [1.353,1.762]){
   const pane=new T.BoxGeometry(mid-.082,.014,.397).rotateZ(phi)
   f.add(pane,at(x,0,z),0xe2dbcd,12)
 }
 for(const s of [-1,1]){
   f.oval(at(width-.044,.022*s,.891),[.011,.004,.024],iron)
   for(const z of [.252,1.606])f.rod(at(.015,.023*s,z),at(.015,.023*s,z+.085),.008,shadow,steel)
 }
 f.build(null,'serviceTop')
}

function poolOpening(scene,home){
 const {box,build}=hall(scene,home,'Pool · vano a la galería')
 // Match the existing cream casing and cover the masonry through the
 // full depth of the bay. Both inner edges stay behind the original trim.
 for(const x of [2.035,5.025]){
   box([x,13.073,1.045],[.079,.272,2.092],ivory,.002)
   box([x,12.976,1.039],[.086,.041,2.08],0xfaf4e7,.003)
   box([x,12.931,.069],[.087,.355,.138],ivory,.003)
 }
 box([3.53,13.075,2.285],[3.087,.281,.47],ivory,.002)
 box([3.53,13.069,2.062],[2.93,.298,.042],0xfbf4e6,.004)
 build()
}

export function passage(scene,home,paintings){
 grille(hall(scene,home,'Hall · escalón, rejas de hierro y cortinado'),paintings.threshold,hall(scene,home,'Reja del hall'))
 landing(scene,home)
 poolOpening(scene,home)
 const wall=hall(scene,home,'Escalera · pequeño cuadro')
 wall.box([6.506,9.618,1.61],[.037,.212,.292],0x271e1c,.004,walnut)
 wall.add(panel(.197,.273,201,306,[84,28,145,57,58,213,118,229]).rotateZ(pi/2),[6.526,9.618,1.61],0xffffff,0,paintings.adorno)
 wall.build()
}

