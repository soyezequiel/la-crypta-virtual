import * as T from 'three'
import {fixture,alloy} from './pieces'

const gold=0xe4b865,highlight=0xffda85,copper=0xc6734e,edge=0xed9d73,aged=0x86452e
const pi=Math.PI,twopi=2*pi
const V=(...p)=>new T.Vector3(...p)
const cylinder=(a,r,z)=>[r*Math.sin(a),-r*Math.cos(a),z]
const globeZ=1.735
const sphere=(u,v,h=0)=>cylinder(u,(.405+h)*Math.sqrt(Math.max(0,1-v*v)),globeZ+v*(.46+h))

// Join the 20 hexagons and 12 pentagons on a truncated icosahedron.
// Blend each panel into the globe and bevel the seams independently.
function ball({add}){
 const src=new T.IcosahedronGeometry(1,0).rotateX(.34).rotateZ(.34).attributes.position
 const corners=new Map(),panels=[]
 function toward(a,b){
   const p=a.clone().lerp(b,1/3).normalize()
   if(!corners.has(a))corners.set(a,new Set())
   corners.get(a).add(b)
   return p
 }
 const nodes={}
 for(let i=0;i<src.count;i+=3){
   const [a,b,c]=[0,1,2].map(j=>{
     const v=new T.Vector3().fromBufferAttribute(src,i+j)
     return nodes[v.toArray().join()]??=v
   })
   panels.push([toward(a,b),toward(b,a),toward(b,c),toward(c,b),toward(c,a),toward(a,c)])
 }
 for(const [center,neighbors] of corners){
   const u=V(0,0,1).cross(center).normalize(),v=center.clone().cross(u)
   const angle=a=>Math.atan2(a.dot(v),a.dot(u))
   panels.push([...neighbors].sort((a,b)=>angle(a)-angle(b)).map(a=>toward(center,a)))
 }
 for(const panel of panels){
   const center=panel.reduce((v,q)=>v.add(q),V()).normalize()
   const points=[],ids=[],count=panel.length*7
   for(const [f,r] of [[.28,1],[.52,.999],[.73,.998],[.9,.997],[.975,.996],[1,.988]]){
     for(let i=0;i<count;i++){
       const j=Math.floor(i/7)
       const bound=panel[j].clone().lerp(panel[(j+1)%panel.length],(i%7)/7).normalize()
       const p=center.clone().lerp(bound,f).normalize().multiplyScalar(r)
       const k=points.length/3,l=i===count-1?k+1-count:k+1
       points.push(p.x*.405,p.y*.405,p.z*.46)
       if(k>=count)ids.push(k-count,k,l,l,l-count,k-count)
     }
   }
   for(let i=1;i<count-1;i++)ids.push(0,i,i+1)
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
   geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(points.length/3*2),2))
   geo.setIndex(ids);geo.computeVertexNormals()
   add(geo,[0,0,globeZ],gold,alloy)
 }
}

// Block lettering in curved relief. Coordinates run from the baseline to ten.
const glyphs={
 L:['0 0 0 10 2.5 10 2.5 2.1 7 2.1 7 0'],
 A:['0 0 3.4 10 6.5 10 10 0 7.3 0 6.7 2 3.1 2 2.5 0','3.7 4 6.1 4 4.9 7.7'],
 B:['0 0 0 10 5.3 10 7.3 9.5 8.2 8 8.2 6.8 7 5.3 8.6 4 8.6 2 7.7 .6 5.7 0','2.5 6.1 5 6.1 5.7 6.5 5.7 7.5 5 8 2.5 8','2.5 2 5.2 2 6 2.5 6 3.6 5.2 4.1 2.5 4.1'],
 I:['0 0 0 10 2.6 10 2.6 0'],T:['0 10 8.5 10 8.5 7.8 5.5 7.8 5.5 0 3 0 3 7.8 0 7.8'],
 C:['9.6 7.5 7.5 6.6 6.4 7.7 4.6 7.9 3.2 7.2 2.5 5.8 2.5 4.2 3.2 2.8 4.6 2.1 6.4 2.3 7.5 3.4 9.6 2.5 8.4 1 6.5 .1 4 0 1.9 1 0.5 2.7 0 5 .5 7.3 1.9 9 4 10 6.5 9.9 8.4 9'],
 O:['0 5 .5 7.3 2 9.2 4 10 6 10 8 9.2 9.5 7.3 10 5 9.5 2.7 8 .8 6 0 4 0 2 .8 .5 2.7','2.5 5 2.8 3.6 3.7 2.5 5 2.1 6.3 2.5 7.2 3.6 7.5 5 7.2 6.4 6.3 7.5 5 7.9 3.7 7.5 2.8 6.4'],
 N:['0 0 0 10 2.4 10 6.6 4.2 6.6 10 9 10 9 0 6.7 0 2.4 5.7 2.4 0'],
 F:['0 0 0 10 7.7 10 7.7 7.8 2.5 7.8 2.5 5.7 7 5.7 7 3.6 2.5 3.6 2.5 0'],
 W:['0 10 2.6 10 4.1 3.9 5.6 10 8 10 9.5 3.9 11 10 13.6 10 10.9 0 8.3 0 6.8 6 5.2 0 2.6 0'],
 R:['0 0 0 10 5.7 10 7.4 9.3 8.3 7.8 8.3 5.4 6.5 3.8 8.9 0 6 0 4 3.4 2.5 3.4 2.5 0','2.5 5.5 5.1 5.5 5.8 6 5.8 7.3 5.1 7.9 2.5 7.9'],
 D:['0 0 0 10 4.8 10 7.2 9.3 9 7.4 9.5 5 9 2.6 7.2 .7 4.8 0','2.5 2.1 4.5 2.1 6 2.7 6.9 4.1 6.9 5.9 6 7.3 4.5 7.9 2.5 7.9'],
 U:['0 10 2.6 10 2.6 3.5 3.2 2.4 4.5 2 5.8 2.4 6.4 3.5 6.4 10 9 10 9 3 8 1 6 .1 3 .1 1 1 0 3'],
 P:['0 0 0 10 5.7 10 7.4 9.3 8.3 7.8 8.3 5.4 7 4 5.5 3.4 2.5 3.4 2.5 0','2.5 5.5 5.1 5.5 5.8 6 5.8 7.3 5.1 7.9 2.5 7.9']
}
function inscription({add}){
 for(const [text,z,h] of [['LA',1.895,.077],['BIT',1.765,.108],['CONF',1.68,.071],['WORLDCUP',1.623,.037]]){
   let x=-.217
   for(const ch of text){
     const paths=glyphs[ch].map(s=>{
       const v=s.split(' ').map(Number)
       return Array.from({length:v.length/2},(_,i)=>new T.Vector2(v[2*i],v[2*i+1]))
     })
     const shape=new T.Shape(paths[0])
     shape.holes=paths.slice(1).map(ps=>new T.Path(ps))
     const geom=new T.ExtrudeGeometry(shape,{depth:1.4,bevelEnabled:true,bevelSize:.11,bevelThickness:.11,bevelSegments:1})
     const pos=geom.attributes.position
     for(let i=0;i<pos.count;i++){
       const a=x+pos.getX(i)*h/10*.94,b=z+pos.getY(i)*h/10
       const r=.405*Math.sqrt(1-((b-globeZ)/.46)**2-(a/.405)**2)
       pos.setXYZ(i,a,-r+.01-pos.getZ(i)*.014,b)
     }
     // Smooth only the letter faces to match the panel curvature.
     const normals=geom.attributes.normal
     const cap=Array.from({length:pos.count},(_,j)=>normals.getZ(j)>.99)
     geom.computeVertexNormals()
     for(let j=0;j<cap.length;j++)if(cap[j]){
       const v=V(pos.getX(j),pos.getY(j),(pos.getZ(j)-globeZ)*.775).normalize()
       normals.setXYZ(j,v.x,v.y,v.z)
     }
     add(geom.clone(),[.003,.007,-.005],0x5a3514,alloy)
     add(geom,[0,0,0],highlight,alloy)
     x+=(Math.max(...paths[0].map(p=>p.x))+1.4)*h/10*.94
   }
 }
}
function continent({tube,add},angle){
 // The two endpoints on each latitude describe the western and eastern coastline.
 const spans=[[-6,-2],[-5,-1],[-4,-2],[-3,-1],[-1,2],[0,4],[-1,5],[0,6],[1,5],[1,4],[1,4],[1,3],[1,3],[1,2],[1,2],[1,2]]
 const points=[]
 for(let j=0;j<spans.length-1;j++){
   const [a,b]=spans[j],[c,d]=spans[j+1]
   const at=(i,row,r)=>sphere(angle+.292+(i+(row%2)*.5)*.107,.759-row*.072,r)
   const line=(i,y,k,z)=>tube([at(i,y,.006),at((i+k)/2+(y%2+z%2)*.25-((y+z)/2%2)*.5,(y+z)/2,.006),at(k,z,.006)],.0027,edge,alloy,3,5)
   let u=a,v=c
   while(u<b||v<d){
     line(u,j,v,j+1)
     points.push(...at(u,j,.003),...at(v,j+1,.003))
     if(v===d||(u<b&&u+j%2<=v)){
       line(u,j,u+1,j)
       points.push(...at(++u,j,.003))
     }else points.push(...at(++v,j+1,.003))
   }
   line(b,j,d,j+1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(points.length/3*2),2))
 g.computeVertexNormals()
 add(g,[0,0,0],aged,alloy)
}
// A tapered sweep along a curved centreline. The first radius is the width in
// the surface plane, the second is the height of the relief above the metal.
function relief(kit,knots,width,depth,color,steps=12,sides=8,axis=null){
 const path=new T.CatmullRomCurve3(knots.map(p=>V(...p)))
 const g=new T.PlaneGeometry(1,1,sides,steps),pos=g.attributes.position
 for(let j=0;j<=steps;j++){
   const t=j/steps,q=path.getPoint(t),tangent=path.getTangent(t)
   const side=(axis?axis.clone():V(q.x,q.y,0).normalize()).cross(tangent).normalize()
   const up=tangent.clone().cross(side)
   for(let i=0;i<=sides;i++){
     const a=twopi*i/sides
     const p=q.clone().addScaledVector(side,width(t)*Math.cos(a)).addScaledVector(up,depth(t)*Math.sin(a))
     pos.setXYZ(j*(sides+1)+i,p.x,p.y,p.z)
   }
 }
 g.computeVertexNormals()
 kit.add(g,[0,0,0],color,alloy)
}
function feathers(kit,angle,z,r,s,scale){
 const p=(u,v,h)=>cylinder(angle+s*u*scale,r+v*scale,z+h*scale)
 // Broad wing under the overlapping rows of coverts and flight feathers.
 relief(kit,[p(.01,0,0),p(.56,.043,.074),p(1.18,.021,.158),p(1.98,0,.328)],
   t=>.182*scale*(1-t**1.8),t=>.061*scale*(1-t),aged,24)
 for(let row=0;row<6;row++){
   for(let j=7;j>=0;j--){
     const t=j/8, a=.085+j*.207-row*.018,b=.146-.057*row
     const point=k=>{
       const u=a+(.255+.22*t)*k
       const h=b*(1-u*.254)+u*.064+u*u*.032+.037*k*k
       const rad=.094-.028*u+.014*Math.sin(pi*k)+row*.002
       return p(u,rad,h)
     }
     const curve=[point(0),point(.4),point(.77),point(1)]
     relief(kit,curve,k=>(.043-.012*t)*scale*(.22+.8*Math.sin(pi*k)**.66)*(1-k**4),
       k=>.017*scale*Math.sin(pi*k)**.5,(row+j)%3?copper:edge,8,6)
     if(j>2)kit.tube(curve.map(([x,y,z])=>[x*1.037,y*1.037,z]),.0019*scale,aged,alloy,6,4)
   }
 }
}
function bird(kit,s,z,scale){
 const {oval,tube}=kit
 const p=(r,y,h)=>[s*r,y,z+h*scale]
 const neck=[p(.142,-.009,-.206),p(.283,-.036,-.078),p(.362,-.032,.065),p(.367,-.006,.222),p(.409,-.008,.32)]
 relief(kit,neck,t=>scale*(.065+.078*Math.sin(t*pi)**2-.018*t),t=>scale*(.058+.075*Math.sin(t*pi)**2),copper,28,20)
 oval(p(.404,-.01,.322),[.069,.058*scale,.054*scale],copper,alloy,0,24)
 for(const dir of [-1,1]){
   if(s<0){
     tube([p(.439,.023*dir,.35),p(.397,.044*dir,.386),p(.37,.055*dir,.427),
       p(.344,.099*dir,.414),p(.356,.099*dir,.401)],.007,aged,alloy)
     tube([p(.379,.04*dir,.31),p(.366,.109*dir,.256),p(.352,.166*dir,.277),
       p(.335,.186*dir,.354),p(.346,.165*dir,.367)],.011,copper,alloy)
   }
   const a=s*pi/2
   feathers(kit,a,z,.308,dir*s,scale)
   const eye=p(.434,.041*dir,.339)
   oval(eye,[.018,.012,.012],edge,alloy)
   oval(p(.436,.05*dir,.34),[.011,.008,.008],0x24100c)
   tube([p(.351,dir*.039,.31),p(.309,dir*.073,.355),p(.283,dir*.113,.375),p(.253,dir*.14,.335),
     p(.264,dir*.141,.312)],.008,copper,alloy,22)
   for(let i=0;i<3;i++){
     const h=.322-i*.032
     tube([p(.405,dir*.03,h),p(.337,dir*.084,h-.047),p(.304,dir*.159,h-.043),p(.288,dir*.191,h+.025)],.007*scale,edge,alloy)
   }
 }
 for(const top of [1,-1]){
   relief(kit,[p(.438,0,.322+top*.009),p(.48,0,.323+top*.021),p(.529,0,.316+top*.028)],
    t=>scale*.026*(1-t),t=>scale*.035*(1-t),edge,12,8,V(0,1,0))
 }
 // swept tail plumes wrap around the foot and under the opposite wing
 for(const dir of [-1,1])for(let j=0;j<4;j++){
   const a=s*pi/2, bend=dir*s
   const path=[[.07,.309,z-.061],[.36,.277,z-.175],[.81,.262,z-.265],
     [1.23+j*.13,.252,z-.292-.04*j],[1.81+j*.13,.251,z-.277-.06*j]]
     .map(([theta,r,h])=>cylinder(a+theta*bend,r+.007*j,h-.015*j))
   relief(kit,path,t=>.052*Math.sin(t*pi)**.53,t=>.024*Math.sin(t*pi)**.42,copper,24)
   tube(path.map(([x,y,z])=>[x*1.052,y*1.052,z]),.004,edge,alloy)
 }
 // Small breast scales follow the neck all the way up to the beak.
 for(let i=0;i<9;i++)for(let j=-3;j<=3;j++){
   const t=.45+i*.052, q=new T.CatmullRomCurve3(neck.map(v=>V(...v))).getPoint(t)
   const a=.37*(j+.45*(i%2)),r=scale*(.058+.075*Math.sin(t*pi)**2)
   oval([q.x+s*r*Math.cos(a),q.y+Math.sin(a)*r,q.z],[.013*scale,.021*scale,.032*scale],i%3?copper:edge,alloy,0,8)
 }
}
function plinth(kit){
 const {lathe,tube,oval}=kit
 lathe([0,0,0],[[0,0],[.348,0],[.35,.018],[.343,.032],[.329,.04],[.31,.113],[.287,.13],[.282,.15],
   [.263,.222],[.246,.246],[.214,.26],[.197,.291],[.178,.339],[.171,.497],[.164,.54],[.18,.694],[0,.71]],copper,alloy,80)
 lathe([0,0,0],[[0,.572],[.163,.572],[.192,.712],[.221,.807],[.246,.948],[.306,1.208],[.33,1.427],[.311,1.51],[0,1.51]],gold,alloy,80)
 for(const [z,r] of [[.03,.337],[.112,.31],[.132,.29],[.239,.254],[.266,.221],[.347,.177],[.485,.172],[.523,.168]]){
   kit.add(new T.TorusGeometry(r,.009,8,72),[0,0,z],edge,alloy)
 }
 for(let i=0;i<32;i++){
   const a=twopi*i/32
   const spiral=[]
   for(let j=0;j<16;j++){
     const theta=j*.43,r=.027*(1-j/19),h=.073+r*Math.sin(theta)
     spiral.push(cylinder(a+r*Math.cos(theta)*3.1,.344-h*.255,h))
   }
   tube(spiral,.0045,edge,alloy,15,5)
   if(i%4===0){
     oval(cylinder(a,.278,.184),[.024,.024,.026],edge,alloy)
     for(const s of [-1,1])tube([[.08,.18],[.114,.206],[.182,.214],[.235,.19],[.21,.172],[.183,.182]].map(([b,h])=>cylinder(a+b*s,.324-.255*h,h)),.006,edge,alloy)
   }
 }
 for(const dir of [-1,1])for(const s of [-1,1]){
   // Raised scrolls join the cup to the feathered stem.
   const path=[]
   for(let j=0;j<=28;j++){
     const a=j*.24,r=.118*(1-j/32)
     const z=1.034+r*Math.cos(a)
     path.push(cylinder((dir<0?pi:0)+s*(.26+3.7*r*Math.sin(a)),.262+.38*(z-1),z))
   }
   tube(path,.012,edge,alloy,32)
 }
 for(let i=0;i<16;i++){
   const a=i*pi/8
   const path=[[0,.223,.273],[.21,.19,.399],[.28,.188,.531],[.236,.225,.775],[.088,.265,.922]]
     .map(([b,r,h])=>cylinder(a+b,r,h))
   relief(kit,path,t=>.055*Math.sin(pi*t)**.48,t=>.024*Math.sin(pi*t)**.5,i%2?copper:aged,20)
   tube(path.map(([x,y,z])=>[x*1.062,y*1.062,z]),.004,edge,alloy)
   const tips=[[0,.301,1.162],[.04,.347,1.363],[.27,.363,1.49]].map(([b,r,h])=>cylinder(a+b,r,h))
   relief(kit,tips,t=>.062*(1-t*t),t=>.024*(1-t*t),highlight)
 }
}
export function trophy(scene,home){
 const kit=fixture(scene,home,'LABITCONF · World Cup',[1.165,7.112,3.115],1.33,0,[.88,.81,.73],[.68,.58,.48])
 plinth(kit)
 ball(kit)
 inscription(kit)
 continent(kit,0)
 continent(kit,pi-.33)
 bird(kit,-1,1.14,1)
 bird(kit,1,.848,.82)
 kit.build()
}
