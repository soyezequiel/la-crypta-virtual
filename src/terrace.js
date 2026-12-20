import {fixture,steel} from './pieces'
import {movableChair} from './chair-models'

const pi=Math.PI,iron=0x242225,ivory=0xe8e4d9
function chair({rod,tube,oval}){
 const rim=t=>[.371*Math.sin(t)*(1-.271*Math.cos(t)),.322*Math.cos(t),.708+.411*Math.cos(t)]
 const hub=t=>[.072*Math.sin(t),-.031+.045*Math.cos(t),.352+.033*Math.cos(t)]
 const ring=(fn,r)=>tube(Array.from({length:32},(_,i)=>fn(i*pi/16)),r,iron,0,72,8,true)
 ring(rim,.013)
 ring(hub,.009)
 // Cord is wound continuously from the small centre to the outside rail.
 for(let j=0;j<50;j++){
   const t=j*pi/25,a=rim(t),b=hub(t)
   const p=a.map((v,i)=>(b[i]+v)*.5)
   p[1]+=.027*(.6+.42*Math.cos(t));p[2]-=.021
   tube([a,p,b],.004,0x252427,0,4,5)
   rod(b,rim(t+.016),.0023,0x302f30,0,5)
 }
 for(const s of [-1,1]){
   const foot=[s*.34,-.292,.014],back=[s*.21,.277,.014]
   for(const [leg,t] of [[foot,1.275],[back,2.286]]){
     rod(leg,hub(t*s),.012,iron)
     rod(leg,rim(t*s),.011,iron)
     oval(leg,[.021,.019,.014],iron)
   }
   rod(foot,[-s*.206,.271,.017],.0069,iron)
 }
 rod([-.21,.277,.014],[.21,.277,.014],.008,iron)
}

function terraceWalls({box,build}){
 const grey=0xa79690,cap=0x796966
 // Only the inside of the parapet is rendered in stucco. The brick face
 // and safety mesh are part of the exported facade at Y = 17.50.
 box([8.41,17.257,.21],[3.44,.078,.427],grey,.002,14)
 box([8.41,17.315,.434],[3.455,.218,.046],cap,.008,14)
 box([8.41,17.229,.042],[3.44,.05,.084],0x853f3c,.001)
 // The two side meshes and their rails are exported with the facade.
 box([6.558,16.317,.419],[.295,2.35,.064],cap,.006,14)
 for(const x of [6.695,10.125]){
   box([x,16.19,.19],[.031,2.10,.384],grey,.002,14)
   box([x,16.19,.042],[.047,2.10,.084],0x853f3c,.001)
 }
 build()
}

function casements({box,rod,tube,oval,lathe,build}){
 const sill=.766,top=1.88,div=1.241/3
 for(const z of [sill-.014,top+.011])box([6.678,14.042,z],[.205,1.349,.073],ivory,.006)
 for(let i=0;i<=3;i++){
   const y=13.42+div*i
   box([6.697,y,1.327],[.157,.09,1.128],0xe4e0d4,.004)
   box([6.782,y,1.33],[.027,.059,1.123],ivory,.002)
   if(i===3)continue
   const v=y+div/2
   for(const s of [-1,1]){
     const edge=v+s*.144
     box([6.688,edge,1.321],[.05,.03,1.042],0xd5d0c4,.002)
     box([6.715,edge,1.321],[.015,.016,1.042],ivory,.004)
     box([6.729,edge,1.321],[.007,.004,1.042],0x5e544c)
   }
   for(let j=0;j<4;j++)box([6.699,v,.798+j*.346],[.081,.286,j===0?.026:.015],ivory,.003)
   for(let j=0;j<=4;j++){
     const yy=v+(j-2)*.068
     rod([6.68,yy,.807],[6.68,yy,1.841],.0028,iron,0,5)
   }
   for(let j=0;j<9;j++)rod([6.678,v-.14,.8+.115*j],[6.678,v+.14,.8+.115*j],.0026,iron,0,5)
   const s=i%2?-1:1
   const yy=v+s*.149
   rod([6.708,yy,1.164],[6.757,yy,1.164],.014,iron,0,8)
   tube([[6.753,yy,1.164],[6.779,yy,1.173],[6.79,yy-s*.021,1.167],[6.782,yy-s*.053,1.111]],.008,iron,0,12)
   oval([6.782,yy-s*.055,1.11],[.008,.01,.009],iron)
   for(const z of [.927,1.549])rod([6.732,v-s*.161,z],[6.732,v-s*.161,z+.071],.007,0x8b8175,steel)
   box([6.77,v,.737],[.017,.178,.011],iron,.002)
 }
 // Cast iron columns and the individual openings between fins in the shadow of the sill.
 box([6.755,14.023,.414],[.023,1.239,.683],0x281f1e,.004)
 for(let i=0;i<24;i++){
   const y=13.48+.0471*i
   for(const a of [-1,1]){
     const x=6.847+a*.049
     box([x,y,.395],[.028,.021,.585],0xded6c5,.008,15)
   }
   for(const z of [.123,.676]){
     box([6.847,y,z],[.15,.021,.076],0xe1d7c2,.009,15)
     rod([6.852,y-.036,z],[6.852,y+.036,z],.03,0x695e50,15)
   }
   if(i%5===1)box([6.85,y,.066],[.102,.033,.107],0xbdb6aa,.005)
 }
 tube([[6.744,14.691,.517],[6.832,14.695,.515],[6.848,14.675,.669],[6.851,14.589,.674]],.018,0xb4a892,15,22)
 rod([6.851,14.632,.674],[6.851,14.632,.711],.024,0x998775,steel)
 lathe([7.063,14.15,.003],[[0,.009],[.102,.009],[.136,.333],[.131,.35],[.119,.345],[.099,.022],[0,.022]],0x252326,0,24)
 build()
}

export function terrace(scene,home){
 const outside=(name,p=[0,0,6.092],ang=0)=>fixture(scene,home,name,p,ang,19,[1.23,1.256,1.304],[.141,.171,.243])
 for(const [x,angle] of [[7.17,.76],[9.63,-.76]]){
   const seat=outside('Terraza · silla de cordón',[0,0,0])
   chair(seat)
   movableChair(scene,home,seat,'terrace',[x,16.39,6.092],angle)
 }
 terraceWalls(outside('Terraza · pretiles y remates'))
 casements(fixture(scene,home,'Oficina · ventana y calefactor',[0,0,6.08],0,6,[.627,.608,.579],[.39,.265,.19]))
}

