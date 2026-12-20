import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {fixture,steel,walnut,fabric} from './pieces'

// Positions estimated from the two drone passes. All coordinates are in metres.
export const aerial={
  jardin:['Jardín desde arriba',5.78,34.54,17.2,168,-86,50],
  casa:['Contrafrente desde el aire',5.56,32.53,13.4,178,-41,47],
  guirnaldas:['Guirnaldas del jardín',5.68,32.42,5.985,182,-7.2,39]
}
export function flightKey(){
 const key=new URLSearchParams(location.search).get('video')
 return Object.hasOwn(aerial,key)?key:null
}

// The party furniture is visible only in the video comparisons. Walking restores
// the everyday lawn and its collision map before placing the visitor.
export function flightSetup(scene,home){
 const f=fixture(scene,home,'Jardín · reunión al aire libre',[0,0,1.35],0,16,[1.06,1.08,1.15],[.25,.21,.18])
 const {box,rod,oval,add,build}=f
 const dark=0x242836,white=0xe8e6db,wood=0xac7755
 function couch(x,y,n,angle){
   const c=Math.cos(angle),s=Math.sin(angle)
   const pad=(u,v,z,w,d,h,t,r=.038)=>{
     const mesh=r?new RoundedBoxGeometry(w,d,h,1,r):new T.BoxGeometry(w,d,h)
     add(mesh.rotateZ(angle),[x+c*u-s*v,y+s*u+c*v,z],t,fabric)
   }
   const width=n*.715+.23
   pad(0,0,.177,width,.852,.34,dark,0)
   pad(0,.355,.458,width,.144,.306,dark,0)
   for(const sign of [-1,1])pad(sign*(width/2-.06),0,.407,.12,.85,.201,dark,0)
   for(let i=0;i<n;i++)pad((i-(n-1)/2)*.715,-.069,.387,.705,.681,.122,white)
 }
 couch(5.816,32.21,1,.06)
 couch(3.871,32.2,2,-.24)
 couch(3.65,29.53,3,-1.64)
 couch(5.851,28.34,2,3.11)
 couch(4.34,27.907,1,2.94)
 box([5.238,30.143,.167],[1.171,1.05,.319],dark,.023)
 box([5.238,30.143,.342],[1.189,1.068,.036],0x616875,.012)
 for(const [x,y] of [[5.25,30.03],[5.51,30.35],[5.38,30.36],[5.18,30.36]]){
   rod([x,y,.36],[x,y,.48],.036,white,steel)
 }
 rod([5.017,30.035,.36],[5.017,30.035,.379],.174,wood,walnut,28)
 for(let i=0;i<14;i++)oval([5.017+.117*Math.sin(i*5),30.035+.1*Math.cos(8*i),.392],[.025,.02,.019],0xeab878)
 box([6.79,31.006,.481],[.667,.603,.048],0xcfab79,.014,walnut)
 for(const s of [-1,1])for(const t of [-1,1])box([6.79+s*.263,31.006+t*.235,.235],[.037,.037,.47],wood)
 box([6.74,31.006,.556],[.33,.36,.1],dark,.018)
 rod([6.74,31.006,.605],[6.74,31.006,.61],.009,0x79aff7)
 // Temporary dark canopy outside the back door.
 for(const x of [2.349,4.816])for(const y of [15.012,18.502])
   rod([x,y,-1.24],[x,y,2.779],.019,dark,steel)
 box([3.582,16.757,2.78],[2.558,3.58,.072],0x1b1e22,.015,fabric)
 box([3.582,18.54,2.717],[2.558,.02,.131],0x1b1e22,0,fabric)
 // Two loose fabric panels hung between the upstairs windows during the event.
 rod([1.712,13.56,6.69],[5.336,13.56,6.69],.016,dark)
 for(const [x,width,drift] of [[1.87,2.16,.47],[4.034,1.25,-.21]]){
   const cloth=new T.PlaneGeometry(1,1,38,26),p=cloth.attributes.position
   for(let i=0;i<p.count;i++){
     const u=p.getX(i)+.5,v=.5-p.getY(i)
     const fold=.068*Math.sin(21*u+3*v)+.027*Math.sin(37*u-5*v)
     p.setXYZ(i,x+width*(u+(.5-u)*v*.58)+drift*v,
       13.56+1.42*v+fold*v+.1*Math.sin(v*Math.PI),
       6.69-(2.14+.122*Math.sin(u*Math.PI)+fold)*v)
   }
   cloth.computeVertexNormals()
   add(cloth,[0,0,0],0xf2f0f3,fabric)
 }
 // Diagonal paper fringe above the seating area, tied to the garden wall.
 const a=new T.Vector3(.165,26.712,3.485),b=new T.Vector3(8.633,35.478,3.162)
 const point=t=>a.clone().lerp(b,t).add(new T.Vector3(0,0,-2.27*t*(1-t)))
 for(let i=0;i<24;i++)rod(point(i/24).toArray(),point((i+1)/24).toArray(),.006,wood,0,6)
 for(let i=0;i<221;i++){
   const p=point((i+.5)/221)
   add(new T.PlaneGeometry(.048,.24).rotateX(1.28+.33*Math.sin(i)).rotateZ(.804+.17*Math.sin(i*7)),
     [p.x,p.y,p.z-.11],i%3?0xc08053:0xeaa570,fabric)
 }
 build()
}