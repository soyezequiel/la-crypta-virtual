import * as T from 'three'
import {maps,uvMap,panel} from './prints'
import {steel,fabric,walnut} from './pieces'

import lettering from './heladera.webp'
import towels from './surfaces/repasadores.webp'
import slab from './surfaces/mesada.webp'
import energy from './surfaces/eficiencia.webp'

import cork from './surfaces/corcho.webp'
import labels from './surfaces/botellas.webp'
import keys from './surfaces/portallaves.webp'
import diffuser from './surfaces/plafon.webp'
import vent from './surfaces/rejilla.webp'

const pi=Math.PI,steelGrey=0xbcc1c4,white=0xece9dc,dark=0x242124,lead=0x342c2b
export const kitchenTexture=()=>maps({lettering,towels,slab,energy,cork,labels,keys,diffuser,vent})

export function windowDetails(u,art){
 const {add,box,rod}=u
 add(panel(.119,.161,108,186,[1,0,106,182]).rotateZ(pi/2),[6.773,13.253,1.337],0xffffff,21,art.keys)
 for(const y of [13.209,13.298]){
   rod([6.77,y,1.405],[6.786,y,1.423],.004,0x54493a,steel)
   rod([6.77,y,1.272],[6.785,y,1.262],.004,0x655948,steel)
 }
 const inset=uvMap(new T.PlaneGeometry(.5,.494,12,12),354,218,[20,41,333,39,38,194,292,198])
 add(inset,[8.27,16.13,2.4104],0xffffff,25,art.diffuser)
 // A framed cork panel on the return behind the fridge.
 box([9.58,14.991,1.591],[.878,.024,1.055],0x392c24,.005)
 add(panel(.853,1.028,654,146,[1,1,652,144]),[9.58,14.976,1.591],0xffffff,20,art.cork)
 for(const x of [8.669,8.296]){
   add(panel(.104,.118,354,410,[42,8,310,359]).rotateZ(pi),[x,13.051,1.428],0xffffff,20,art.vent)
 }
}

export function counter(u,art){
 const {box,tube,rod,add}=u
 // Measured quadrilateral on the unoccupied part of the Carrara top.
 const surface=uvMap(new T.PlaneGeometry(1.056,.434,18,12),221,120,[15,53,190,11,45,116,212,53])
 add(surface.rotateZ(-pi/2),[8.656,15.723,1.0051],0xffffff,20,art.slab)
 // Compact microwave and two boxes below the narrow end of the counter.
 box([8.686,15.375,.181],[.379,.384,.322],dark,.012)
 box([8.494,15.375,.181],[.022,.365,.286],0x131215,.007)
 box([8.481,15.357,.184],[.011,.286,.218],0x212223,.003,15)
 box([8.464,15.513,.181],[.024,.017,.212],steelGrey,.005,steel)
 for(const y of [15.275,15.445]){
   box([8.698,y,.594],[.331,.152,.498],0x183763,.003)
   box([8.529,y,.619],[.009,.147,.318],0xaeb3bb)
   for(let j=0;j<5;j++)box([8.521,y,.703-.024*j],[.003,.096-.025*(j%2),.006],0x44454b)
 }
 // Freezer badge and original efficiency sticker. Its enamel front remains modelled.
 add(panel(.094,.175,226,390,[44,151,169,122,68,363,189,334]),[7.671,16.641,.487],0xffffff,21,art.energy)
 add(panel(.095,.024,226,390,[38,48,129,31,41,72,133,58]),[7.667,16.645,.715],0xffffff,21,art.energy)
 box([7.688,16.615,.146],[.006,.007,.036],dark,.002)
 for(let i=0;i<12;i++){
   const a=.618+.466*i
   rod([7.685+.034*Math.sin(a),16.63,.146+.033*Math.cos(a)],[7.685+.038*Math.sin(a),16.63,.146+.038*Math.cos(a)],.0012,0xaaa49e)
 }

 // Extension leads and the hanging power strip in the recess by the freezer.
 for(const s of [0,1]){
   tube([[8.652,17.112,1.085],[8.713,17.135,.974+s*.016],[9.38,17.134,.974+s*.016],[9.542,17.107,.976+s*.016],[9.543,16.735,1.04+s*.02]],.004,s?white:lead)
   tube([[6.79+s*.033,16.776,1.161],[6.834+s*.028,16.781,.981],[6.86+s*.014,16.785,.827],[6.939,16.8,.71]],.005,s?lead:dark)
 }
 tube([[7.102,15.536,1.365],[6.823,15.539,1.315],[6.765,15.547,1.119],[6.768,15.601,.966],[6.787,15.959,.916]],.005,lead)
 rod([7.392,17.134,.46],[7.392,17.051,.46],.017,steelGrey,steel)
 rod([7.392,17.051,.46],[7.443,17.051,.46],.009,steelGrey,steel)
 for(let i=0;i<3;i++)box([7.887,17.087,.919+.033*i],[.011,.007,.017],0x83807b,.001)
 // The second drainer is stored above the window.
 for(let i=0;i<10;i++){
   const y=16.143+i*.031
   tube([[6.82,y,2.143],[6.841,y,2.056],[7.028,y,2.056],[7.052,y,2.147]],.003,steelGrey,steel,9)
 }
 for(const x of [6.821,7.052])rod([x,16.143,2.141],[x,16.422,2.141],.004,steelGrey,steel)
 box([6.955,16.624,2.086],[.281,.181,.109],0x1c4057,.002)
 for(let j=0;j<4;j++)box([7.096,16.631,2.106-.011*j],[.002,.091,.003],0xaeb8b2)
 for(const y of [15.762,15.999])tube([[7.007,y,2.16],[7.058,y,2.158],[7.064,y,2.075],[7.011,y,2.072]],.011,0x40bb78)
}

export function stove(u,art){
 const {box,tube,rod,add,oval}=u
 // Grey padded mitt between the trays and the burner.
 for(let i=0;i<5;i++)box([.305+i*.027,-.146,.985+i*.026],[.112,.128,.034],0x535153,.014,fabric,.21)
 for(const z of [1.168,1.202,1.229]){
   box([.514,-.213,z],[.222,.249,.01],steelGrey,.004,steel)
   for(const s of [-1,1]){
     box([.514,-.213+s*.118,z+.013],[.218,.006,.031],steelGrey,.002,steel)
     box([.514+s*.105,-.213,z+.013],[.006,.231,.031],steelGrey,.002,steel)
   }
 }
 box([.522,-.215,1.248],[.214,.227,.009],steelGrey,.003,steel,.15)
 box([.932,-.021,1.411],[.067,.039,.055],white,.004)
 rod([.935,-.024,1.412],[.935,-.072,1.412],.011,white)
 box([.773,-.175,2.21],[.431,.286,.02],white)
 box([.773,-.317,2.211],[.431,.005,.019],0xb59775,0,walnut)
 rod([.35,0,1.133],[.35,-.045,1.133],.021,steelGrey,steel)
 rod([.35,-.046,1.133],[.35,-.046,1.195],.007,steelGrey,steel)
 for(const [x,uv] of [[.043,[7,32,106,19,10,72,103,52]],[.458,[125,18,217,3,128,48,212,31]]]){
   const g=uvMap(new T.PlaneGeometry(.292,.122,35,10),221,84,uv)
   const p=g.attributes.position
   for(let i=0;i<p.count;i++){
     const a=p.getX(i),v=p.getY(i)
     p.setXYZ(i,a,-.603-.005*Math.sin(a*131+v*4),.727+v+.002*Math.cos(a*99))
   }
   g.computeVertexNormals()
   add(g,[x,0,0],0xffffff,fabric,art.towels)
 }
}

