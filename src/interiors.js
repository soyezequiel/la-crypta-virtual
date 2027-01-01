import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {fixture,steel,walnut,fabric,alloy} from './pieces'
import {maps,panel,uvMap} from './prints'
import {loadFigurines} from './mantel'
import {consoleCenter} from './vestibule.js'
import ledge from './surfaces/repisa.webp'
import sheets from './surfaces/afiches.webp'
import study from './surfaces/estudio.webp'
import threshold from './surfaces/umbral.webp'
import adorno from './surfaces/adorno.webp'
import halloween from './surfaces/halloween.webp'
import ektar from './surfaces/ektar.webp'
import fiat from './surfaces/fiat.webp'
import floron from './surfaces/floron.webp'
import calcos from './surfaces/calcos.webp'

const pi=Math.PI,cream=0xefe6ce,wal=0x402b22
export async function decorationMaps(){
 const [art,figurines]=await Promise.all([
   maps({ledge,sheets,study,adorno,threshold,halloween,ektar,fiat,floron,calcos}),
   loadFigurines().catch(error=>{console.warn(error);return null})
 ])
 return {...art,figurines}
}

function entry(scene,home,art){
 const f=fixture(scene,home,'Zaguán · seis cuadros y monograma',[9.919,consoleCenter,4.601],-pi/2,1,
  [2.03,1.801,1.627],[1.49,1.03,.61])
 const {box,rod,add,oval,tube}=f
 // Local -Y faces the hall. Keep small frames independent of the canvases behind them.
 const panels=[
   [17,21,143,20,9,210,139,209],
   [147,20,268,19,150,205,272,205],
   [272,20,399,16,276,205,401,205],
   [403,15,533,11,406,205,539,205]
 ]
 for(let j=0;j<4;j++){
   const x=(j-1.5)*.386,h=.571
   box([x,0,h/2],[.383,.025,h],0x654d34,.001,walnut,-.055)
   const protect=(u,v)=>{
     const threshold=u>199&&u<312?134:u>359&&u<458?117:221
     return v>threshold?threshold-.42*(v-threshold):v
   }
   const plane=panel(.381,h,550,219,panels[j],protect).rotateX(-.055)
   const frame=fixture(scene,home,'Foto del zaguán',[0,0,0],0,1,[2,1.8,1.62],[1.49,1.03,.61])
   frame.add(plane,[0,0,0],0xffffff,0,art)
   const group=new T.Group()
   group.position.set(9.905,consoleCenter-x,4.601+h/2);group.rotation.z=-pi/2
   frame.build(group);scene.add(group)
   home.frames??=[]
   home.frames.push({group,origin:group.position.clone(),progress:0})
 }
 for(const [x,w,h,rotation,points] of [[-.057,.278,.226,.021,[212,149,299,149,212,211,300,211]],
   [.364,.237,.266,-.11,[374,130,441,129,373,211,440,214]]]){
   const pos=(l,y,z)=>[x+l*Math.cos(rotation)-y*Math.sin(rotation),-.199+l*Math.sin(rotation)+y*Math.cos(rotation),z]
   const edge=(l,y,z,a,b,d,c)=>add(new T.BoxGeometry(a,b,d).rotateZ(rotation),pos(l,y,z),c,walnut)
   // Recess the backing behind the print and keep the rail ends clear of the stiles.
   edge(0,.012,h/2,w-.01,.022,h-.01,0xc5a480)
   for(const s of [-1,1]){
     edge(s*(w-.022)/2,-.012,h/2,.022,.032,h,cream)
     edge(0,-.0118,h/2+s*(h-.022)/2,w-.044,.0316,.022,cream)
   }
   add(panel(w-.043,h-.043,550,219,points).rotateZ(rotation),pos(0,-.022,h/2),0xffffff,0,art)
 }
 box([-.417,-.241,.004],[.1,.139,.006],0x716a61,.002)
 box([0,-.141,-.016],[1.646,.449,.03],0xb58f62,.004)
 box([0,-.303,-.204],[1.413,.061,.218],0xe3d2c1,.004)
 for(const s of [-1,1]){
   box([s*.496,-.136,-.759],[.218,.261,.881],0xede0c9,.009)
   box([s*.496,-.141,-.353],[.231,.282,.105],0xedd8bd,.016)
 }
 // Plaster escutcheon under the stone.
 const relief=0xd6b588
 for(const [r,depth] of [[.113,.008],[.095,.006],[.083,.004]])
   add(new T.TorusGeometry(r,depth,8,48).rotateX(pi/2),[0,-.36,-.205],relief)
 for(const s of [-1,1]){
   tube([[s*.065,-.363,-.146],[s*.048,-.363,-.157],[s*.048,-.363,-.248],[0,-.363,-.276]],.006,relief)
   rod([s*.046,-.364,-.18],[0,-.364,-.235],.0054,relief)
   oval([s*.073,-.362,-.201],[.009,.008,.009],relief)
 }
 rod([-.054,-.363,-.156],[.054,-.363,-.156],.006,relief)
 oval([0,-.362,-.133],[.009,.008,.009],relief)
 f.build()
}

function salon(scene,home,art){
 const f=fixture(scene,home,'Salón · colección de Veintiuno',[4.341,7.717,3.112],0,2,
  [1.063,.979,.857],[.748,.51,.291])
 const {box,add}=f
 const w=1.884
 // Wood casing on both sides of the step. The narrower opening leaves the parquet clear.
 box([w/2,.049,1.313],[w,.095,2.626],0xe4dfd5)
 box([.289,.164,1.331],[.667,.164,2.66],0xb7ada1)
 for(const y of [-.016,.256]){
   box([-.052,y,1.346],[.148,.062,2.692],wal,.005,walnut)
   box([-.109,y-.025,1.346],[.018,.033,2.692],0x604332,.003,walnut)
 }
 box([-.078,.12,1.29],[.099,.248,2.58],wal,.003,walnut)
 box([w+.005,.012,1.365],[.073,.066,2.73],wal,.004,walnut)
 box([w/2,.003,2.604],[w,.076,.169],wal,.004,walnut)
 box([w/2,.009,.072],[w,.07,.144],0x654537,.003,walnut)
 box([-.056,-.05,1.042],[.045,.011,.091],0x2d2927,.005)
 box([-.056,-.056,1.047],[.024,.008,.039],0x433f3b,.004)
 // Individual thin sheets. Pixel coordinates are measured in the 550-pixel UV guide.
 const regions=[
   [62,17,123,18,63,120,123,121],[138,39,238,39,138,103,238,104],
   [251,19,312,20,250,124,312,124],[326,43,427,44,325,108,426,109],
   [444,23,508,24,438,128,502,129],
   [52,178,113,180,51,276,111,278],[451,190,515,191,449,291,512,291],
   [129,215,227,218,128,277,227,279],[230,207,328,208,229,269,326,269],
   [340,209,440,210,338,268,438,269],
   [18,296,117,299,17,354,116,357],[128,279,226,281,127,338,225,340],
   [249,275,309,276,247,371,305,374],[325,282,425,284,324,342,423,344],
   [441,304,504,306,439,402,501,404],[151,345,211,346,149,442,208,443],
   [248,380,305,382,245,476,302,477],[343,353,403,354,343,451,403,452]
 ]
 const X=(x,y)=>(x-4+.009*y)*w/(544-.035*y),Z=(x,y)=>2.198-(y-.017*x)*.00382
 for(const uv of regions){
   const [l,t,r,,,b]=uv,x=X((l+r)*.5,(t+b)*.5),z=Z((l+r)*.5,(t+b)*.5)
   const width=X(r,t)-X(l,t)+.01,height=Z(l,t)-Z(l,b)+.009
   box([x,-.005,z],[width,.009,height],0x493f33,.001)
   add(panel(width,height,550,583,uv),[x,-.0103,z],0xffffff,0,art)
 }
 box([.98,-.008,1.495],[.117,.025,.129],0x898178,.003,steel)
 for(const x of [.961,.999])box([x,-.022,1.507],[.008,.005,.017],0x302b28)
 box([.98,-.022,1.48],[.007,.005,.013],0x302b28)
 // Separate backing follows the outline of the die-cut sign.
 const sign=new T.Shape()
 const path=[[122,125],[297,126],[307,129],[315,127],[329,129],[344,139],[362,139],
   [370,128],[437,130],[441,134],[440,147],[433,153],[432,171],[427,177],[369,176],
   [358,171],[347,177],[332,175],[322,172],[314,175],[136,171],[130,167],[117,132]]
 path.forEach(([x,y],i)=>sign[i?'lineTo':'moveTo'](X(x,y),Z(x,y)))
 sign.closePath()
 add(new T.ExtrudeGeometry(sign,{depth:.015,bevelEnabled:false}).rotateX(pi/2),[0,-.018,0],0x1c1714)
 const front=new T.ShapeGeometry(sign),p=front.attributes.position,uv=front.attributes.uv
 for(let i=0;i<p.count;i++){
   const x=(p.getX(i)/w)*538+2.8,y=(2.198-p.getY(i))/.00382+.017*x
   uv.setXY(i,x/550,1-y/583)
 }
 add(front.rotateX(pi/2),[0,-.034,0],0xffffff,0,art)
 f.build()
}

function chaise(scene,home,art){
 const {box,add,rod,tube,oval,build}=fixture(scene,home,'Salón · diván de terciopelo y almohadón',
   [5.399,7.415,3.112],0,2,[.853,.798,.714],[.724,.521,.365])
 const sage=0x62756e,piping=0x53685f,beads=0x967955
 box([0,0,.353],[1.602,.624,.068],cream,.017,walnut)
 box([0,-.004,.443],[1.601,.609,.137],sage,.066,fabric)
 for(const i of [-1,1])for(const j of [-1,1]){
   const foot=(u,v,z)=>[i*(.718+u),j*(.231+v),z]
   const points=[foot(.029,.024,.019),foot(.005,.012,.109),foot(.014,.03,.194),
     foot(.052,.042,.273),foot(.042,.016,.334)]
   tube(points,.021,cream,walnut,16,9)
   oval(points[3],[.031,.029,.052],cream)
   oval(points[0],[.03,.024,.017],cream)
   box(foot(.041,.011,.325),[.076,.068,.052],cream,.009)
   for(const l of [-1,0,1])tube([foot(.017+l*.009,.048,.232),foot(.05+l*.009,.07,.28),foot(.044+l*.009,.052,.323)],.004,0xd0b880,alloy,6)
 }
 // Soft roll at the left, tapered side and a curved, studded back.
 const arm=new RoundedBoxGeometry(.161,.623,.292,4,.059),a=arm.attributes.position
 for(let i=0;i<a.count;i++)a.setX(i,a.getX(i)-a.getZ(i)*.273)
 arm.computeVertexNormals()
 add(arm,[-.728,0,.581],sage,fabric)
 rod([-.776,-.25,.722],[-.776,.267,.722],.092,sage,fabric,36)
 oval([-.776,-.248,.722],[.09,.061,.091],sage,fabric,0,24)
 for(let i=0;i<12;i++){
   const x=Math.cos(i*pi/6),z=Math.sin(i*pi/6)
   tube([[-.776,-.308,.722],[-.776+.04*x,-.301,.722+.036*z],[-.776+.071*x,-.28,.722+.071*z]],.0026,piping,fabric,7)
 }
 oval([-.776,-.308,.722],[.016,.009,.016],piping,fabric)
 const curve=new T.CatmullRomCurve3([[-.766,.251,.763],[-.589,.25,.753],[-.276,.252,.741],
   [.022,.255,.669],[.366,.251,.62],[.484,.25,.59],[.545,.248,.495]].map(x=>new T.Vector3(...x)))
 const back=new RoundedBoxGeometry(1.31,.097,.262,8,.031),b=back.attributes.position
 for(let i=0;i<b.count;i++){
   const pt=curve.getPoint(Math.max(0,Math.min(1,b.getX(i)/1.31+.5)))
   b.setXYZ(i,pt.x,pt.y+b.getY(i),.418+(pt.z-.405)*(b.getZ(i)/.262+.5))
 }
 back.computeVertexNormals()
 add(back,[0,0,0],sage,fabric)
 add(new T.TubeGeometry(curve,48,.033,10),[0,-.02,0],cream,walnut)
 for(let j=0;j<96;j++){
   const p=curve.getPointAt(j/96)
   oval([p.x,p.y-.055,p.z-.026],[.005,.005,.005],beads,alloy,0,6)
   oval([-.781+.01635*j,-.308,.422],[.005,.005,.005],beads,alloy,0,6)
 }
 const cushion=new T.PlaneGeometry(.368,.369,36,36),p=cushion.attributes.position
 for(let i=0;i<p.count;i++){
   const u=p.getX(i),v=p.getY(i),q=1-(u/.184)**2,t=1-(v/.184)**2
   p.setXYZ(i,u*(1-.061*t),v*(1-.067*q),.057*q*t+.011*(Math.cos(u*81)+.47*Math.cos(v*119))*(1-q*t))
 }
 cushion.computeVertexNormals()
 uvMap(cushion,550,583,[151,473,242,475,146,566,235,566])
 add(cushion.rotateX(pi/2-.193),[-.403,.021,.657],0xffffff,fabric,art)
 box([-.403,.078,.659],[.34,.118,.339],0xb2a4ac,.05,fabric,-.193)
 build()
}

export function interiors(scene,home,{ledge,sheets}){
 entry(scene,home,ledge)
 salon(scene,home,sheets)
 chaise(scene,home,sheets)
}

