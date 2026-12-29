import * as T from 'three'
import {fixture,crystal,steel} from './pieces'
import {jarBody,rim} from './jar-physics'

const glass=0xe1f6f3,copper=0xb88166,half=.1265

// Split each sector of the shell at a different height. Adjacent sections
// share their fracture line, and the cut edges have real thickness.
export function glassShard(corners,center){
 const vertices=[],uv=[]
 const inner=corners.map(v=>new T.Vector3(v.x*.92,v.y*.92,v.z))
 function quad(a,b,c,d){
   for(const v of [a,b,c,a,c,d])vertices.push(v.x-center.x,v.y-center.y,v.z-center.z)
   uv.push(0,0,1,0,1,1,0,0,1,1,0,1)
 }
 quad(...corners)
 quad(...inner.slice().reverse())
 for(let i=0;i<4;i++){
   const j=(i+1)%4
   quad(corners[i],corners[j],inner[j],inner[i])
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.computeVertexNormals()
 return g
}

export function glassJar(scene,home,base){
 const root=new T.Group(),group=new T.Group(),parts=[]
 scene.add(root);root.add(group)
 group.name='Frasco'
 group.position.copy(base);group.position.z+=half
 const make=name=>fixture(scene,home,name,[0,0,0],0,5,[.83,.82,.79],[.44,.36,.31])
 const shell=make('Frasco')
 shell.lathe([0,0,-half],[[0,0],[.068,0],[.074,.004],[.075,.011],[.075,.19],
   [.073,.198],[.057,.22],[.055,.224],[.055,.24],[.049,.24],[.049,.221],
   [.068,.194],[.069,.188],[.069,.014],[.065,.01],[0,.01]],glass,crystal,48)
 function lid(u,z){
   u.lathe([0,0,z],[[0,-.007],[.055,-.007],[.057,-.005],[.056,-.003],
     [.056,.005],[.054,.007],[.049,.007],[.047,.005],[0,.005]],copper,steel,48)
 }
 function contents(u,z){u.oval([0,0,z],[.061,.061,.074],0xcc903b,0,0,24)}
 lid(shell,.246-half);contents(shell,.084-half)
 shell.build(group)
 for(const mesh of group.children)if(mesh.material.transparent)mesh.material.uniforms.jarGlass.value=1

 function piece(name,offset,mass,h,r,shape,draw,surface='glass'){
   const body=new T.Group(),u=make(name)
   body.name=name
   draw(u);u.build(body);root.add(body)
   if(surface==='glass')body.children[0].material.uniforms.jarGlass.value=2
   parts.push({group:body,offset,mass,h,r,shape,surface})
 }
 const at=z=>new T.Vector3(0,0,z-half)
 // Estimated masses in kg, including the solid visible in the original jar.
 piece('Tapa',at(.246),.045,.115,.057,rim(0,.057,.007),u=>lid(u,0),'metal')
 piece('Contenido',at(.084),.21,.148,.061,[[-.013,.061],[.013,.061]],u=>contents(u,0),'fabric')
 piece('Base',at(.005),.105,.15,.074,rim(0,.074,.005),
   u=>u.rod([0,0,-.005],[0,0,.005],.074,glass,crystal,36))
 const count=7
 const columns=Array.from({length:count},(_,i)=>{
   const a=i*Math.PI*2/count
   const point=(r,z,skew)=>new T.Vector3(r*Math.cos(a+skew),r*Math.sin(a+skew),z-half)
   return [point(.074,.01,.23*Math.sin(i*7)),point(.075,.118+.072*Math.sin(4*i),.34*Math.cos(i*5)),
     point(.055,.24,.12+.26*Math.sin(i*3.8))]
 })
 for(const [i,col] of columns.entries()){
   const next=columns[(i+1)%count]
   for(const k of [0,1]){
     const corners=[col[k],next[k],next[k+1],col[k+1]]
     const center=corners.reduce((p,v)=>p.add(v),new T.Vector3()).multiplyScalar(.25)
     const shape=corners.map(v=>[v.z-center.z,.004,v.y-center.y,v.x-center.x])
     const size=2*Math.max(...corners.map(v=>v.distanceTo(center)))+.008
     piece('Vidrio',center,.03,size,.035,shape,u=>u.add(glassShard(corners,center),[0,0,0],glass,crystal))
   }
 }
 const jar=jarBody(group,parts)
 jar.root=root
 home.jar=jar
 home.bottles.push(jar)
}
