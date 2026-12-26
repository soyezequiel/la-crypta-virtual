import {pen,signatures} from './ink'
import * as T from 'three'
import {canvas} from './fittings'
const pi=Math.PI
export function seed(n){
 return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
}
export function gallery({face,add,rod,line,box}){
 const wall=canvas(2048,1200,signatures)
 face([.352,10.06,4.76],3.35,1.96,pi/2,wall)
 const p=(u,v)=>[.418,10.42+u,4.918+v]
 add(new T.TorusGeometry(.31,.013,9,80).rotateY(pi/2),p(0,0),0xfffee4,7)
 rod([.387,10.42,4.61],[.387,10.42,5.23],.012,0xbabab1)
 const pts=[[-.137,0],[.087,.173],[.023,.036],[.14,.036],[-.082,-.165],[-.02,-.016],[-.137,0]]
 const shape=new T.Shape(pts.map(a=>new T.Vector2(...a)))
 add(new T.ShapeGeometry(shape).rotateX(pi/2).rotateZ(pi/2),p(0,0),0xff8628,1.54)
 for(let j=1;j<pts.length;j++)rod(p(...pts[j-1]),p(...pts[j]),.014,0xfffbe4,6)
 line([p(0,-.307),[.36,10.52,4.54],[.36,11.19,4.48],[.354,11.38,4.44],[.354,11.42,3.56]],.004,0xe8dece)
 for(let i=0;i<94;i++)box([.368,8.124+i*.049,5.758],[.058,.036,.051],0xe4dbcf)
 return wall
}
export function garden({face,rod,box,bead,add,barrier,moveWith}){
 barrier([7.76,31.57,1.92],[7.79,31.59,1.92],.407)
 moveWith('coin')
 barrier([7.565,34.65,2.016],[8.689,34.02,2.016],.063)
 const a=-.3525
 for(const [x,y,z] of [[6.61,34.12,1.618],[6.71,31.31,1.35]]){
   moveWith(z>1.5?'round1':'round2')
   barrier([x,y,z+.45],[x,y,z+.45],.29)
   rod([x,y,z+.445],[x,y,z+.469],.291,0xf8f7ee,0,48)
   box([x,y,z+.532],[.117,.038,.131],0x31292b,a,.008)
   for(const dx of [-.164,.142]){
     rod([x+dx,y,z+.469],[x+dx,y,z+.6],.043,0xffeac0,.19,18)
     bead([x+dx,y,z+.611],[.008,.008,.022],0xffc955,2)
   }
 }
 moveWith('')
 const c=0x1b1a1c
 for(let j=0;j<44;j++){
   const t=j*2*pi/44
   const rim=u=>[7.76+.3*Math.sin(u)+.27*Math.cos(u),31.57+.255*Math.sin(u)-.32*Math.cos(u),1.941+.323*Math.sin(u)]
   rod(rim(t),rim(t+2*pi/44),.015,c)
   rod(rim(t),[7.74+.068*Math.cos(t),31.51+.063*Math.sin(t),1.698],.0047,c)
 }
 for(const u of [-1,1])for(const v of [-1,1])rod([7.74,31.51,1.706],[7.74+u*.248,31.51+v*.25,1.35],.011,c)
 moveWith('stage')
 face([5.309,33.815,1.564],1.45,.547,a,canvas(960,365,g=>{
   const {label}=pen(g)
   for(const [j,t] of ['Sex is cool but have','you ever fucked the','system ?   ₿'].entries())label(t,480,67+114*j,88,'#ffab18',0,'Arial','#4c1511',20,.95)
 }),1.44)
 moveWith('')
}

