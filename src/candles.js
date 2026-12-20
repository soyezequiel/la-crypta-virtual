import * as T from 'three'
import {fixture,crystal,walnut} from './pieces'
import {uvMap} from './prints'
import {glassShard} from './jar'
import {candleBody,rim} from './jar-physics'

const glass=0xc8ced1,half=.046

function wax(u,z){
 u.lathe([0,0,z],[[0,-.036],[.035,-.036],[.035,-.024],[.036,-.022],[.036,.033],[.034,.036],[0,.036]],0xe8e6be,0,36)
 u.rod([0,0,z+.036],[.001,0,z+.041],.0009,0x34251a)
}
function lid(u,z){
 u.lathe([0,0,z],[[0,-.0055],[.035,-.0055],[.036,-.0005],[.041,.0005],[.041,.0045],[.039,.0055],[0,.0055]],0xc89459,walnut,36)
}

// Each candle has independent rigid bodies. Clones share only the immutable
// meshes and materials of the broken pieces, never the selection uniforms.
function fragments(make){
 const parts=[]
 function piece(name,surface,offset,mass,h,r,shape,draw,physics={}){
   const group=new T.Group(),u=make(name)
   group.name=name
   draw(u);u.build(group)
   parts.push({group,surface,offset,mass,h,r,shape,...physics})
 }
 const at=z=>new T.Vector3(0,0,z-half)
 piece('Tapa de madera','wood',at(.0865),.031,.082,.041,rim(0,.041,.0055),u=>lid(u,0),{bounce:.24})
 piece('Cera','wax',at(.042),.244,.072,.036,[[0,.036],...rim(-.027,.035,.009),...rim(.027,.035,.009)],
   u=>wax(u,0),{bounce:.035,drag:6,spinDrag:9})
 piece('Base de vela','glass',at(.003),.064,.08,.04,rim(0,.039,.003),
   u=>u.rod([0,0,-.003],[0,0,.003],.039,glass,crystal,36))
 const edges=Array.from({length:6},(_,i)=>{
   const a=i*Math.PI/3
   const point=(angle,z)=>new T.Vector3(.04*Math.sin(angle),-.04*Math.cos(angle),z-half)
   return [point(a,.006),point(a+.28*Math.sin(i*4),.087)]
 })
 for(const [i,[a,d]] of edges.entries()){
   const [b,c]=edges[(i+1)%edges.length]
   const corners=[a,b,c,d],center=new T.Vector3()
   for(const v of corners)center.addScaledVector(v,.25)
   const shape=corners.map(v=>[v.z-center.z,.003,v.y-center.y,v.x-center.x])
   piece('Vidrio de vela','glass',center,.023,.11,.026,shape,
     u=>u.add(glassShard(corners,center),[0,0,0],glass,crystal))
 }
 return parts
}

export function candles(scene,home,art,[x,y,z]){
 const make=name=>fixture(scene,home,name,[0,0,0],0,2,[1.04,.87,.68],[.66,.44,.32])
 const templates=fragments(make)
 // Photo coordinates of the four small labels. Burn the Fiat has its own crop.
 for(const [dx,left,right] of [[-.606,9,34],[-.335],[-.008,220,244],[.325,331,354],[.497,391,415]]){
   const root=new T.Group(),group=new T.Group(),main=left===undefined
   group.name=main?'Vela Burn the Fiat':'Vela'
   group.position.set(x-.031,y+dx,z+half)
   group.rotation.z=Math.PI/2
   const u=make(group.name)
   u.lathe([0,0,-half],[[0,0],[.036,0],[.04,.005],[.04,.082],[.037,.087],[.035,.087],[.035,.006],[0,.006]],glass,crystal,36)
   wax(u,.042-half);lid(u,.0865-half)
   const label=uvMap(new T.PlaneGeometry(1,1,32,6),main?228:422,main?170:34,
     main?[6,4,220,14,11,133,215,151]:[left,9,right,24])
   const p=label.attributes.position
   for(let i=0;i<p.count;i++){
     const a=p.getX(i)*2.46
     p.setXYZ(i,.0404*Math.sin(a),-.0404*Math.cos(a),p.getY(i)*.046)
   }
   label.computeVertexNormals()
   u.add(label,[0,0,.045-half],0xffffff,22,main?art.fiat:art.velas)
   u.build(group)
   const parts=templates.map(p=>({...p,group:p.group.clone()}))
   root.add(group,...parts.map(p=>p.group))
   scene.add(root)
   const candle=candleBody(group,parts)
   candle.root=root
   home.bottles.push(candle)
 }
}
