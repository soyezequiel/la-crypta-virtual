import * as T from 'three'
import {MeshoptDecoder} from 'meshoptimizer'
import figuresURL from './tamagostrich.bin?url'
import {fixture,steel,walnut,crystal,alloy} from './pieces'
import {panel,uvMap} from './prints'

const pi=Math.PI,black=0x15171b,silver=0xc5c6c2

// File order, from left to right. Positions, longest dimension and base radii
// are in metres. The fifth field is the turn around the vertical axis.
const collection=[
 // name          x      depth   size    turn    rx    ry
 ['Llama',     -.824, .037, .177,   .14, .039, .073],
 ['Gorila',    -.710, .042, .119,   .25, .053, .061],
 ['Nori',      -.471, .062, .210,   .46, .057, .057],
 ['Gato',      -.110, .029, .148,   .51, .035, .061],
 ['Ardilla',    .243, .032, .106,   .42, .035, .035],
 ['Búho',       .411, .049, .109,  -.13, .037, .046],
 ['Toro',       .600, .033, .176,  -.18, .046, .086],
 ['Tigre',      .717, .011, .202,   .45, .040, .070],
 ['Avestruz',   .830, .031, .173,  -.10, .043, .043]
]

export async function loadFigurines(){
 const response=await fetch(figuresURL)
 if(!response.ok)throw Error('tamagostrich.bin '+response.status)
 const [bytes]=await Promise.all([response.arrayBuffer(),MeshoptDecoder.ready])
 const header=new DataView(bytes)
 let offset=0
 return collection.map(([name,x,y,size,turn,rx,ry])=>{
   const count=header.getUint32(offset,true),length=header.getUint32(offset+4,true)
   const v=header.getUint32(offset+8,true),i=header.getUint32(offset+12,true)
   offset+=16
   const data=new Uint8Array(count*12),indices=new Uint16Array(length)
   MeshoptDecoder.decodeVertexBuffer(data,count,12,new Uint8Array(bytes,offset,v))
   MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),length,2,new Uint8Array(bytes,offset+v,i))
   offset+=v+i
   // Each vertex stores signed XYZ around the feet and square-root RGB.
   const xyz=new Int16Array(data.buffer),points=new Float32Array(count*3)
   const paint=new Float32Array(count*4)
   for(let k=0;k<count;k++){
     for(let j=0;j<3;j++){
       points[k*3+j]=xyz[k*6+j]*size/30000
       paint[k*4+j]=(data[k*12+6+j]/255)**2*.95
     }
   }
   const g=new T.BufferGeometry()
   g.name=name
   g.setIndex(new T.BufferAttribute(indices,1))
   g.setAttribute('position',new T.BufferAttribute(points,3))
   g.setAttribute('uv',new T.BufferAttribute(new Float32Array(count*2),2))
   g.computeVertexNormals()
   return {g,paint,x,y,turn,rx,ry}
 })
}

// Spheres along the silhouettes, in mm [height above the shelf, radius, depth].
// Separate the heads and tails so a long animal can turn next to a candle.
const profiles={
 Llama:[[41,22,-38],[41,22,39],[85,27,-43],[86,27,0],[86,27,49],[122,23,-55],[154,24,-70]],
 Gorila:[[42,29,-18],[45,28,18],[79,40,-7],[107,25,-30]],
 Nori:[[36,22,0],[77,48,-5],[75,39,53],[121,23,-39],[181,42,-57],[173,19,-95]],
 Gato:[[32,16,-32],[32,16,32],[66,21,-22],[66,21,18],[91,22,-51],[96,10,62]],
 Ardilla:[[42,24,0],[65,22,6],[88,22,-16],[81,23,39]],
 Búho:[[44,30,-4],[72,32,-13],[99,24,-20]],
 Toro:[[35,19,-43],[35,19,46],[73,27,-23],[73,27,23],[77,26,-62],[67,13,71]],
 Tigre:[[33,17,-37],[33,17,38],[64,20,-30],[64,20,0],[64,20,32],[82,23,-60],[53,11,75],[34,10,105]],
 Avestruz:[[43,22,8],[93,34,-10],[92,32,31],[96,17,89],[131,14,-24],[167,19,-25]]
}

function figurine(scene,home,origin,{g,paint,x,y,turn,rx,ry}){
 const group=new T.Group(),name=g.name
 g.computeBoundingBox()
 const h=g.boundingBox.max.z+.014,half=h/2
 group.name=name
 group.position.set(origin[0]-y,origin[1]+x,origin[2]+half)
 group.rotation.z=pi/2+turn
 const {add,build}=fixture(scene,home,name,[0,0,-half],0,2,[1.04,.87,.68],[.66,.44,.32])
 // The plinth, trim and animal are a single movable mesh with a shared highlight.
 const profile=[[0,0],[.94,0],[1,.003],[1,.010],[.93,.014],[0,.014]]
 const base=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),20).rotateX(pi/2)
 add(base.scale(rx,ry,1),[0,0,0],0x5b3423,walnut)
 const trim=new T.CylinderGeometry(1,1,.003,20,1,true).rotateX(pi/2)
 add(trim.scale(rx+.0005,ry+.0005,1),[0,0,.0065],0xd8a85b,alloy)
 add(g,[0,0,.014],0xffffff)
 g.setAttribute('paint',new T.BufferAttribute(paint,4))
 build(group)
 scene.add(group)
 const shape=profiles[name].map(([z,r,d])=>[z/1000-half,r/1000,d/1000])
 for(let i=0;i<8;i++){
   const a=i*pi/4
   shape.push([.007-half,.007,(ry-.007)*Math.sin(a),(rx-.007)*Math.cos(a)])
 }
 home.bottles.push({name,group,shape,h,r:Math.max(rx,ry),footprint:[rx,ry],figurine:true,
   mode:'home',surface:'wood',mass:.16+h*.65,bounce:.12,stepLimit:.005,throwSpeed:6.05,
   home:group.position.clone(),rotation:group.quaternion.clone(),
   velocity:new T.Vector3(),spin:new T.Vector3()})
}

function camera({box,rod,add},map){
 const x=.135,y=.024,z=.034
 box([x,y,z],[.114,.043,.068],0x414442,.006,steel)
 box([x,y,z],[.115,.040,.063],silver,.005,steel)
 box([x,y,.024],[.1156,.0445,.042],black,.003)
 box([x,y,.068],[.109,.04,.003],0x393c39,.001,steel)
 for(const [dx,r,h] of [[-.025,.006,.003],[0,.002,.002]]){
   rod([x+dx,y,.069],[x+dx,y,.069+h],r,silver,steel,22)
 }
 // Rectified front plate. The lens, finder and flash sit proud of the printed face.
 box([x,.002,.055],[.1115,.002,.019],0xe1e2de,.001)
 add(panel(.052,.017,460,272,[20,42,228,36,21,103,228,97]),[x-.029,.0008,.055],0xdadada,22,map)
 add(panel(.0105,.0105,460,272,[382,199,426,197,382,237,424,235]),[x+.048,.0015,.012],0xffffff,22,map)
 box([x,.0018,.032],[.112,.001,.00042],0x4b4b4e)
 for(const [dx,w,uv] of [[.006,.012,[239,41,285,40,240,91,284,89]],
                          [.04,.022,[348,36,433,33,346,78,430,75]]]){
   box([x+dx,.0005,.055],[w+.001,.003,.013],0x424643,.0005,steel)
   add(panel(w,.011,460,272,uv),[x+dx,-.0011,.055],0xffffff,22,map)
 }
 const lens=(a,b,r,c,finish=steel)=>rod([x,a,.026],[x,b,.026],r,c,finish,48)
 lens(.003,-.005,.0185,silver)
 lens(-.005,-.012,.017,0x999a98)
 lens(-.012,-.013,.0165,0xedece4)
 lens(-.013,-.0134,.012,black,0)
 lens(-.0134,-.0137,.0068,0x343637)
 lens(-.0137,-.014,.0054,0x121c28)
 for(let j=0;j<52;j++){
   const a=j*2*pi/52,dx=.017*Math.cos(a),dz=.017*Math.sin(a)
   rod([x+dx,-.006,.026+dz],[x+dx,-.011,.026+dz],.00048,silver,steel,5)
 }
 add(new T.SphereGeometry(.005,24,12).scale(1,.38,1),[x,-.014,.026],0x2a4d70,crystal)
 box([x-.019,-.003,.021],[.005,.006,.008],silver,.001,steel)
}

export function mantel(f,art,scene,home,origin){
 const {add,rod,oval,tube,box}=f
 // Stand clear of the projecting cornice at x=.802.
 const z=.837,r=.61
 rod([.017,.047,z],[.017,.019,z],r,black,0,128)
 const print=uvMap(new T.CircleGeometry(r-.012,128),440,450,[11,11,427,11,16,430,432,430])
 add(print.rotateX(pi/2),[.017,.018,z],0xffffff,21,art.halloween)
 add(new T.TorusGeometry(r-.005,.006,8,128).rotateX(pi/2),[.017,.018,z],0x282228,steel)
 // Paired vine carvings below the circular plaque.
 box([0,.178,.142],[.64,.049,.283],0x3c2219,.006,walnut)
 for(const x of [-.319,0,.319])box([x,.145,.145],[.017,.021,.29],0x50281c,.005,walnut)
 for(const s of [-1,1]){
   const stem=[[.012,.257],[.045,.164],[.106,.153],[.163,.126],[.185,.008]]
   for(const d of [0,.016,.032])
     tube(stem.map(([x,h])=>[s*(x+d),.148,h+d*.23]),.009,0x502a1d,walnut)
   for(let j=0;j<4;j++)for(let i=0;i<=j;i++)
     oval([s*(.246+.017*i-.0085*j),.143,.076+j*.016],[.01,.011,.011],0x46271e,walnut)
   for(let i=-1;i<=1;i++)
     add(new T.SphereGeometry(1,12,8).scale(.015,.012,.032).rotateY(i*.86),
       [s*.108+i*.024,.146,.094+.011*Math.abs(i)],0x643a24,walnut)
 }
 camera(f,art.ektar)
 for(const animal of art.figurines||[])figurine(scene,home,origin,animal)
}
