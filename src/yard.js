import * as T from 'three'
import {movableChair} from './chair-models'
import {fixture,steel,fabric,walnut} from './pieces'
import {seed} from './artwork'
import {maps,uvMap} from './prints'
import mural from './surfaces/mural.webp'
import marca from './surfaces/marca.webp'
import plan from './surfaces/plan.webp'
import cripta from './surfaces/cripta.webp'
import pabellon from './surfaces/pabellon.webp'
import laptop from './surfaces/laptop.webp'
import mamposteria from './surfaces/mamposteria.webp'

const pi=Math.PI,ink=0x211d1e
export const gardenArt=()=>maps({mural,marca,plan,cripta,pabellon,laptop,mamposteria})
const yardUnit=(scene,home,title,pos=[0,0,0],angle=0,day=[1.14,1.15,1.19])=>
 fixture(scene,home,title,pos,angle,16,day,[.22,.185,.163])

// Four corners of a flat painted surface. The source is oblique, so account for
// the change in projected height along it rather than just interpolating pixels.
function painted({add},tex,w,h,a,b,z,bottom,top,leftPerspective=1){
 const [x,y]=a,dx=b[0]-x,dy=b[1]-y,L=Math.hypot(dx,dy)
 const g=new T.PlaneGeometry(L,z,42,8),uv=g.attributes.uv
 const [l,t,r,v]=top,[p,q,s,m]=bottom
 const start=q-t,end=m-v
 for(let i=0;i<uv.count;i++){
   const u=uv.getX(i),k=uv.getY(i)
   const f=u*start/((1-u)*end+u*start)
   // At a photo join the left edge must follow the same projection at every height.
   const j=k/(k+(1-k)*leftPerspective)
   uv.setXY(i,((1-f)*(p*(1-j)+l*j)+f*(s*(1-k)+r*k))/w,
     1-((1-f)*(q*(1-j)+t*j)+f*(m*(1-k)+v*k))/h)
 }
 add(g.rotateX(pi/2).rotateZ(Math.atan2(dy,dx)),[x+dx/2,y+dy/2,1.347+z/2],0xffffff,16,tex)
}

function muralWall(f,art,home){
 const {tube,rod,oval,add}=f
 const W=11.058,angle=-.3525
 const pt=(s,d=0)=>[5.2+Math.cos(angle)*(s-W/2)+d*Math.sin(angle),
    36.225+Math.sin(angle)*(s-W/2)-d*Math.cos(angle)]
 // The high-resolution view covers the logo. The wider shot supplies both ends of the same wall.
 painted(f,art.mural,343,84,pt(0),pt(1.353),2.289,[1,42,30,47],[0,15,30,14])
 // Match the overlapping photographs in UV space using points on the plaster
 // around the arrow and the animal. Derive both ends of the join from that fit.
 const toWide=new T.Matrix3().set(
   .932681,.017602,.069521,
   .367584,1.227301,-.148657,
   .512434,.031397,.968603)
 const join=pt(8.152),edgeX=334,edgeTop=5.07,edgeBottom=154.86
 const project=y=>new T.Vector3(edgeX/343,1-y/163,1).applyMatrix3(toWide)
 const top=project(edgeTop),bottom=project(edgeBottom)
 const wide=({x,y,z})=>[343*x/z,84*(1-y/z)]
 painted(f,art.marca,343,163,pt(1.351),join,2.289,[1,109,edgeX,edgeBottom],[1,28,edgeX,edgeTop])
 painted(f,art.mural,343,84,join,pt(W),2.289,[...wide(bottom),341,76],[...wide(top),343,4],bottom.z/top.z)
 // The painting wraps onto the left wall. Close the diagonal return around the tree.
 const a=[.173,32.16],b=[.173,36.117],c=pt(.934,.012)
 const segment=(l,r)=>{
   const dx=r[0]-l[0],dy=r[1]-l[1],ang=Math.atan2(dy,dx)
   add(new T.BoxGeometry(Math.hypot(dx,dy)+.061,.21,2.324).rotateZ(ang),
     [l[0]+dx/2-.111*Math.sin(ang),l[1]+dy/2+.111*Math.cos(ang),2.472],0x6b665e)
 }
 segment(a,b);segment(b,c)
 painted(f,art.plan,343,173,a,b,2.29,[1,162,224,134],[1,43,224,26])
 painted(f,art.plan,343,173,b,c,2.29,[224,133,339,123],[224,28,339,37])
 // Ceramics and stones at the foot of the pruned tree.
 const rand=seed(8287)
 for(let i=0;i<132;i++){
   const a=rand()*pi*2,r=.23+rand()*.83
   oval([1.36+r*Math.cos(a),36.32+r*.652*Math.sin(a),1.367+rand()*.041],
    [.042+rand()*.083,.043+rand()*.057,.023+rand()*.054],
    [0xc0b9a2,0xcac4af,0xcdc6b0,0xe0dcd3,0x837059][i%5],0,0,6)
 }
 for(let j=0;j<2;j++){
   const x=1.836,y=36.136,r=.245
   add(new T.TorusGeometry(r,.021,8,38).rotateX(.33),[x,y,1.554+j*.058],0x6f4c35,steel)
   for(let i=0;i<30;i++){
     const a=i*pi/15
     rod([x+r*Math.sin(a),y+r*Math.cos(a),1.554+.08*Math.cos(a)+.058*j],
         [x+.61*r*Math.sin(a),y+.61*r*Math.cos(a),1.394+.055*Math.cos(a)],.008,0x6e513e)
   }
 }
 tube([[.36,32.182,3.476],[.33,34.525,3.278],[.264,36.014,3.419],
    [.947,37.492,3.33],[2.203,37.213,3.352],[5.2,36.17,3.31],[9.88,34.39,3.431]],.007,ink,0,42)
 f.build()
 const {material}=home.clusters.find(({m})=>m.material.uniforms?.art?.value===art.marca).m
 material.uniforms.mural.value=true
 material.uniforms.wideArt={value:art.mural}
 material.uniforms.toWide={value:toWide}
}

function sideFence(f,art){
 const {add,box,rod,oval}=f
 // Plaster at the house end, exposed rough brick farther back, then paint.
 box([.012,16.84,3.116],[.275,7.53,3.605],0x988a77,.012,14)
 box([.008,16.84,4.909],[.321,7.53,.099],0xa59685,.009,14)
 const first=20.594,last=32.16
 for(let j=0;j<3;j++){
   const y=first+(j+.5)*(last-first)/3
   const g=uvMap(new T.PlaneGeometry((last-first)/3,1.724,6,4),343,103,j===1?[338,6,2,100]:[2,6,338,100])
   add(g.rotateX(pi/2).rotateZ(pi/2),[.149,y,2.198],0xfffdfb,16,art.mamposteria)
 }
 for(const y of [20.588,23.951,27.187,29.996,32.444])rod([.106,y,3.012],[.106,y,4.934],.027,0x514335)
 const flag=(y,w,l,h,tex,uv,grid,number)=>{
   const g=new T.PlaneGeometry(1,1,36,16),p=g.attributes.position,st=g.attributes.uv
   for(let j=0;j<p.count;j++){
     const s=st.getX(j),t=st.getY(j),middle=Math.sin(pi*s)
     const wave=.058*Math.cos(4*pi*s+1.34*t)+.023*Math.sin(27*s+2*t)+.011*Math.sin(63*s)
     const sag=middle*(.069+.081*t)
     p.setXYZ(j,.225+(.042+wave)*(1.14-t*.45)*middle,y+w*(s-.5),l+h*t-sag+.031*wave+.04*Math.sin(s*6.2)*t)
     const x=uv[0]+(uv[2]-uv[0])*s
     const top=uv[1]+middle*(number===1?17:14)
     st.setXY(j,x/343,1-((1-t)*uv[3]+t*top)/grid)
   }
   g.computeVertexNormals()
   add(g,[0,0,0],0xffffff,fabric,tex)
   for(const s of [-1,1]){
     for(const z of [l+.016,l+h-.018]){
       const a=y+w*s*.493
       oval([.224,a,z],[.005,.014,.014],0xaa9f8c,steel)
       rod([.224,a,z],[.073,a+s*.037,z+.046],.004,ink,0,6)
     }
   }
 }
 flag(21.95,1.964,3.298,1.022,art.cripta,[9,4,317,159],176,0)
 flag(25.973,1.961,3.248,1.079,art.pabellon,[6,13,168,90],102,1)
 flag(27.933,1.94,3.299,1.017,art.pabellon,[174,7,337,92],102,2)
 const g=new T.PlaneGeometry(1,1,7,24),p=g.attributes.position
 for(let j=0;j<p.count;j++){
   const t=p.getY(j)+.5,u=p.getX(j)
   const fold=Math.sin(t*pi)
   p.setXYZ(j,.154+.422*t+.038*Math.sin(23*t+5*u),24.939-1.219*t+.284*fold+.566*u*t,
     4.293-1.536*t-.158*fold+.27*u*t+.041*Math.cos(u*9+t*31))
 }
 g.computeVertexNormals();add(g,[0,0,0],0xe3dfd4,fabric)
 box([.226,21.194,2.49],[.136,.212,.235],0x545652,.006)
 f.build()
}

function streamers({tube,add,rod,build}){
 const rand=seed(2145)
 const straw=[0xf3b977,0xe7a467,0xf1b374,0xd69156,0xf8c07e,0xd49966,0xe3b386]
 const paper=[0xe7b83b,0x298fc2,0xe387a9,0x934cc5,0xf0c361,0x4db999,0xe86e4e,0x50bfd8]
 const curtain=(a,b,sag,triangles=false)=>{
   const start=new T.Vector3(...a),delta=new T.Vector3(...b).sub(start)
   const direction=delta.clone().setZ(0).normalize(),perp=new T.Vector3(-direction.y,direction.x,0)
   const count=Math.floor(delta.length()/(triangles?.225:.049))
   const point=t=>start.clone().addScaledVector(delta,t).add(new T.Vector3(0,0,-4*t*(1-t)*sag))
   tube(Array.from({length:17},(_,j)=>point(j/16).toArray()),triangles?.005:.008,0x6c5140,0,32,6)
   for(let i=0;i<count;i++){
     if(!triangles&&rand()<.042)continue
     const t=(i+.5)/count
     const length=(triangles?.234:.273)*(.68+.485*rand())
     const wave=triangles?.054*Math.sin(20*t):.042*Math.sin(24*t)+.05*rand()
     const width=triangles?.194:.042+rand()*.008
     const c=triangles?paper[i%paper.length]:straw[(rand()*straw.length)|0]
     const g=new T.PlaneGeometry(1,1,1,triangles?2:3),p=g.attributes.position
     const wind=.064*Math.sin(42*t)+.051*(rand()-.5)
     for(let j=0;j<p.count;j++){
       const u=p.getX(j),v=.5-p.getY(j)
       const s=u*width*(triangles?1-v:1)
       const edge=point(t+s/delta.length()).addScaledVector(perp,v*wind+u*.008+Math.sin(pi*v)*wave)
       edge.z-=length*v
       edge.addScaledVector(direction,v*v*wave*.377)
       p.setXYZ(j,edge.x,edge.y,edge.z)
     }
     g.computeVertexNormals()
     add(g,[0,0,0],c,fabric)
   }
 }
 for(const [x,y,z] of [[.163,20.615,4.91],[.163,26.712,4.835],[10.204,26.249,5.292],[10.204,22.123,4.897]])
   rod([x,y,3.055],[x,y,z],.021,0x574134)
 curtain([.163,20.615,4.91],[.158,26.712,4.835],.305)
 curtain([.158,26.712,4.835],[.168,31.006,4.98],.181)
 curtain([.163,20.615,4.91],[10.204,22.123,4.897],.741)
 curtain([.158,26.712,4.835],[10.204,26.249,5.292],.619)
 curtain([.163,20.615,4.91],[10.204,26.249,5.292],.89)
 curtain([10.204,26.249,5.292],[10.204,22.123,4.897],.181)
 curtain([.156,20.615,4.877],[10.198,22.123,4.426],.807,true)
 curtain([4.524,18.342,5.197],[10.198,22.123,4.426],1.309,true)
 build()
}

function laptopTable(f,art){
 const {box,rod,add,oval,tube}=f
 box([0,0,.708],[1.729,.829,.049],0xd3cfca,.021,17)
 for(const s of [-1,1])for(const t of [-1,1]){
   rod([s*.729,t*.321,.018],[s*.641,t*.274,.679],.022,0x696462,steel)
   rod([s*.698,t*.295,.177],[s*.653,-t*.261,.529],.011,0x514e49,steel)
 }
 // Stickered back of the lid. The opposite side has a recessed dark screen.
 const shell=0x353034,x=-.121,y=.02,z=.747
 box([x,y+.124,z],[.389,.258,.018],shell,.006)
 box([x,y+.124,z+.011],[.377,.25,.003],0x646066,.002)
 for(let i=0;i<6;i++)for(let j=0;j<15;j++){
   box([x+(j-7)*.0231,y+.036+i*.021,z+.015],[.019,.017,.004],0x272424,.001)
 }
 box([x,y+.201,z+.014],[.124,.076,.001],0x403f42,.001)
 const tilt=.145
 box([x,y-.018,z+.112],[.388,.011,.232],shell,.005,0,tilt)
 box([x,y-.011,z+.112],[.374,.003,.211],0x141920,.001,0,tilt)
 const g=uvMap(new T.PlaneGeometry(.387,.231,10,7),343,179,[5,22,339,5,44,175,337,157])
 add(g.rotateX(pi/2+tilt),[x,y-.025,z+.111],0xffffff,0,art.laptop)
 // Small yellow plush toy peeking over the hinge.
 oval([x,.061,.987],[.065,.045,.061],0xffdc21,fabric)
 oval([x,.084,.94],[.072,.043,.061],0xffd907,fabric)
 for(const s of [-1,1]){
   oval([x+.052*s,.056,1.018],[.058,.033,.021],0xf8db8a,fabric,.12)
   oval([x+.028*s,.018,1.025],[.004,.004,.005],0x3c2621)
 }
 oval([x,.011,1.018],[.012,.01,.007],0xb16c28)
 oval([x,.047,1.04],[.032,.026,.02],0x875024,fabric)
 tube([[x-.024,.039,1.047],[x-.007,.045,1.07],[x+.019,.032,1.051]],.014,0x815036,fabric,9)
 f.build()
}
function cart(f){
 const {add,rod,oval,tube}=f,oxidized=0x8b5132
 const section=[[0,.348],[.111,.344],[.264,.269],[.389,.165],[.449,.054],[.486,-.016],
    [.489,-.041],[.475,-.048],[.465,-.018],[.444,.037],[.377,.149],[.262,.25],[.118,.323],[0,.334]]
 add(new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),56),[0,0,.506],oxidized,18)
 add(new T.TorusGeometry(.481,.009,6,56).rotateX(pi/2),[0,-.039,.506],0x4d3830,18)
 rod([-.583,.28,.216],[.583,.28,.216],.025,0x6a4832,18)
 for(const t of [-1,1]){
   const x=t*.546
   add(new T.TorusGeometry(.2,.014,8,36).rotateY(pi/2),[x,.275,.216],0x463128,18)
   for(let j=0;j<6;j++)rod([x,.275,.216],[x,.275+.2*Math.sin(pi*j/3),.216+.2*Math.cos(pi*j/3)],.008,0x503a2c,18,6)
   rod([x-.041,.275,.216],[x+.041,.275,.216],.034,oxidized,18)
   tube([[t*.389,-.204,.128],[t*.397,.114,.136],[t*.425,.404,.22],[t*.388,.59,.387],[t*.351,.656,.461]],.019,0x45372e,18)
   rod([t*.346,.26,.446],[t*.346,.863,.554],.014,0x422f29,18)
   rod([t*.35,.691,.531],[t*.35,.865,.555],.022,0x2a211e)
 }
 rod([0,.309,.556],[0,.386,.655],.076,0x412f25,18)
 oval([0,.374,.662],[.068,.062,.022],0x181616)
 f.build()
}
export function dailyYard(scene,home,art,doors){
 const block=(a,b,r)=>doors.addBarrier([...a,1.676],[...b,1.676],r,true)
 laptopTable(yardUnit(scene,home,'Jardín · mesa de la notebook',[5.26,19.48,1.35],.032),art)
 block([4.712,19.463],[5.802,19.497],.376)
 cart(yardUnit(scene,home,'Jardín · cuenco sobre ruedas',[7.251,23.814,1.35],-.172))
 block([7.251,23.814],[7.331,24.256],.503)
 const seat=yardUnit(scene,home,'Jardín · silla negra')
 const rim=t=>[.431*Math.cos(t),.388*Math.sin(t),.514+.219*Math.sin(t)]
 seat.tube(Array.from({length:36},(_,i)=>rim(i*pi/18)),.014,ink,0,72,8,true)
 for(let j=0;j<45;j++){
   const a=2*pi*j/45
   seat.rod(rim(a),[.062*Math.cos(a),.057*Math.sin(a),.294],.0044,ink,0,6)
 }
 seat.add(new T.TorusGeometry(.061,.009,6,26),[0,0,.294],ink)
 for(const s of [-1,1])for(const t of [-1,1]){
   const foot=[.27*s,.254*t,.012]
   seat.rod(foot,[-.181*s,.044,.302],.01,ink)
   seat.rod(foot,[.298*s,.267*t,.514+.146*t],.01,ink)
 }
 movableChair(scene,home,seat,'garden',[4.795,21.576,1.35],-.981)
 for(const [x,y,h] of [[7.593,31.83,0],[8.329,31.83,0],[8.981,31.83,1],[8.981,31.09,1],[8.981,30.35,1],[8.235,30.35,2]]){
   const lounge=yardUnit(scene,home,'Jardín · banco',[0,0,1.35],0,[.79,.89,.96])
   lounge.box([x,y,.195],[.716,.707,.383],0x222328,.024,3)
   if(h!==2)lounge.box([x+h*.274,y+(1-h)*.272,.514],[h?.169:.715,h?.701:.169,.335],0x27292a,.023,3)
   block([x-.134,y],[x+.134,y],.283)
   lounge.build()
 }
}
function canopy({box,rod,build}){
 // Keep the two existing posts. Braces carry the extension without a
 // second row of posts between the white couch and the lawn.
 const end=17.67,front=15.97,run=end-front,drop=.063,wood=0x734535
 const pitch=-Math.atan2(drop,run)
 for(let i=0;i<=10;i++){
   const x=2+.305*i
   box([x,front+run/2,3.647-drop/2],[.067,run+.008,.08],wood,.004,walnut,pitch)
 }
 box([3.53,front+run/2+.01,3.699-drop/2],[3.24,run+.018,.066],0x30272b,.006,steel,pitch)
 box([3.53,end-.061,3.545],[3.197,.096,.13],wood,.007,walnut)
 box([3.53,end+.024,3.627],[3.266,.038,.098],0x36292b,.004,steel)
 for(const x of [2,5.07]){
   rod([x,15.844,3.196],[x,16.798,3.584],.036,wood,walnut,8)
   box([x,16.736,3.55],[.081,1.84,.101],wood,.004,walnut,pitch)
   for(const y of [15.844,17.599])rod([x-.048,y,3.543],[x+.048,y,3.543],.011,0x7e7767,steel,8)
 }
 // Backplate, bent arm and ferrules join the original three opal globes.
 box([3.53,14.844,2.993],[.105,.054,.137],0x473a2c,.012,steel)
 rod([3.53,14.827,2.993],[3.53,15.018,2.993],.019,0x71513a,steel)
 rod([3.53,15.017,2.993],[3.53,15.017,3.026],.018,0x71513a,steel)
 rod([3.285,15.017,3.025],[3.775,15.017,3.025],.014,0x71513a,steel)
 for(const x of [3.29,3.53,3.77])rod([x,15.017,3.023],[x,15.017,3.057],.021,0x88694e,steel)
 build()
}

export function yard(scene,home,art,kit){
 canopy(yardUnit(scene,home,'Patio · extensión del alero y aplique'))
 streamers(yardUnit(scene,home,'Jardín · guirnaldas y banderines',[0,0,0],0,[1.69,1.608,1.524]))
 muralWall(yardUnit(scene,home,'Jardín · mural y árbol'),art,home)
 sideFence(yardUnit(scene,home,'Jardín · pared de las banderas'),art)
 kit.barrier([.155,36.12,2.464],[.904,37.746,2.48],.078)
 kit.barrier([2.209,36.513,1.606],[2.209,36.513,1.606],.232)
}

