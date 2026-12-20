import * as T from 'three'
import {fixture,wicker,fabric,steel} from './pieces'

const weave=0x363437
const pi=Math.PI
// Six curved panels meet along rounded edges. Keep the piping on the same profile.
function cushion(kit,center,w,d,h,back,phase){
 const half=new T.Vector3(w/2,d/2,h/2)
 const radius=.039
 const inner=half.clone().subScalar(radius)
 function cover(point){
   const edge=point.clone().clamp(inner.clone().negate(),inner)
   const offset=point.clone().sub(edge).normalize()
   const v=edge.addScaledVector(offset,radius)
   const x=v.x/half.x,y=v.y/half.y
   const tension=Math.pow(Math.max(0,(1-x*x)*(1-y*y)),.55)
   const ripple=Math.cos(35*x+phase+3*y)*Math.sin(y*5+1)+.63*Math.sin(y*32+7*x)
   v.z+=offset.z*(.022*tension+.0034*ripple*(1-tension))
   if(back)v.applyAxisAngle(new T.Vector3(1,0,0),1.43)
   return v
 }
 const g=new T.BoxGeometry(w,d,h,24,20,6),pos=g.attributes.position
 for(let i=0;i<pos.count;i++){
   const v=cover(new T.Vector3().fromBufferAttribute(pos,i))
   pos.setXYZ(i,v.x,v.y,v.z)
 }
 g.computeVertexNormals()
 kit.add(g,center,phase%2?0xe2cdb7:0xead6c2,fabric)
 const rim=[]
 for(let i=0;i<96;i++){
   const a=2*pi*i/96
   const scale=1/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)))
   const p=cover(new T.Vector3(scale*Math.cos(a)*half.x,scale*Math.sin(a)*half.y,h*.36))
   rim.push(p.add(new T.Vector3(...center)).toArray())
 }
 kit.tube(rim,.0034,0xc7ae96,fabric,108,6,true)
}
function seat(scene,home,x,y,angle,w,seats){
 const kit=fixture(scene,home,'Ratán · asiento',[x,y,1.363],angle,16,[.91,.92,.96],[.31,.224,.17])
 const {box,build}=kit
 box([0,0,.167],[w,.801,.245],weave,.019,wicker)
 box([0,.339,.488],[w,.123,.443],weave,.016,wicker)
 for(const s of [-1,1]){
   box([s*(w/2-.064),-.061,.46],[.128,.679,.4],weave,.016,wicker)
   for(const t of [-1,1])box([s*(w/2-.086),t*.327,.028],[.086,.089,.055],0x1c1c20,.005)
 }
 const step=(w-.254)/seats
 for(let i=0;i<seats;i++){
   const u=(i-(seats-1)/2)*step
   cushion(kit,[u,-.059,.355],step-.006,.67,.134,false,i)
   cushion(kit,[u,.184,.573],step-.007,.34,.143,true,i+1)
 }
 build()
}
export function lounge(scene,home){
 seat(scene,home,1.74,30.25,pi/2,1.71,2)
 seat(scene,home,4.17,29.91,-pi/2,1.78,2)
 seat(scene,home,3.19,31.02,-.28,.894,1)
 const {box,build}=fixture(scene,home,'Ratán · mesa',[2.97,29.89,1.363],0,16,[.84,.85,.89],[.31,.224,.17])
 box([0,0,.216],[.789,1.156,.346],weave,.015,wicker)
 for(const x of [-.334,.334])for(const y of [-.51,.51])box([x,y,.025],[.08,.08,.05],0x18181b,.004)
 box([0,0,.396],[.809,1.174,.014],0x61807d,.004,steel)
 build()
}
