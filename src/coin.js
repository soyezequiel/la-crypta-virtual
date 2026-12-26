import * as T from 'three'
import {SVGLoader} from 'three/addons/loaders/SVGLoader.js'
import {fixture} from './pieces'
import {canvas} from './fittings'

const pi=Math.PI
// Height of the die. Pale traces are struck proud of the recessed field.
function die(){
 const art=canvas(1536,1536,g=>{
   g.translate(768,768)
   g.fillStyle='#555';g.fillRect(-768,-768,1536,1536)
   const ring=(r,w,c)=>{
     g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(0,0,r,0,2*pi);g.stroke()
   }
   for(let j=0;j<48;j++){
     g.rotate(pi/24)
     g.strokeStyle='#ddd';g.lineWidth=4
     for(let i=0;i<3;i++){
       const y=-21+19*i,r=346+(j*21+i*37)%106
       g.beginPath();g.moveTo(123,y*.41);g.lineTo(r-36,y*.6)
       g.lineTo(r,y+12);g.lineTo(515-i*13,y+12);g.stroke()
       g.beginPath();g.arc(522-i*13,y+12,6,0,2*pi);g.stroke()
     }
   }
   for(const r of [104,125,187,265,293,331,546,555,672,686,728])ring(r,5,'#ccc')
   ring(616,106,'#888')
   for(let j=0;j<180;j++){
     g.rotate(pi/90)
     g.fillStyle='#eee';g.fillRect(-4,-718,8,20)
   }
   function text(str,start,arc,dir,r){
     g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle'
     g.font='bold 65px Arial'
     for(let i=0;i<str.length;i++){
       g.save();g.rotate(start+arc*i/(str.length-1))
       g.translate(0,-r*dir)
       g.fillText(str[i],0,0);g.restore()
     }
   }
   text('BITCOIN  •  LA CRYPTA',-1.376,2.752,1,613)
   text('2009  •  21 000 000  •  BTC',1.375,-2.75,-1,616)
   for(const x of [-615,615]){
     g.beginPath();g.arc(x,0,16,0,2*pi);g.fill()
   }
 })
 art.colorSpace=T.NoColorSpace
 return art
}

export function bitcoin(scene,home){
 const {add,build}=fixture(scene,home,'Moneda de Bitcoin',[8.145,34.335,2.016],-.507,16,
   [1.1,1.03,.89],[.56,.39,.24])
 const gold=0xffc25b,edge=0xefaa41
 const front=g=>g.rotateX(pi/2)
 add(new T.CylinderGeometry(.66,.66,.094,144,1,true),[0,0,0],edge,10)
 const art=die()
 const path='M-183 274 H-99 V353 H-48 V274 H12 V353 H63 V269 C235 257 232 94 145 42 C277 9 251 -204 62 -215 V-295 H12 V-217 H-48 V-295 H-99 V-217 H-194 L-179 -151 H-145 Q-122 -151 -122 -124 V178 Q-122 211 -150 211 H-183Z M-42 207 V69 C134 56 134 218 -42 207 Z M-42 6 V-149 C165 -168 175 23 -42 6 Z'
 const outline=new SVGLoader().parse('<svg><path fill-rule="evenodd" d="'+path+'"/></svg>').paths[0]
 for(const sign of [-1,1]){
   const orient=g=>front(g).rotateZ(sign<0?pi:0)
   add(orient(new T.CircleGeometry(.66,144)),[0,-sign*.047,0],gold,11,art)
   for(const [r,w,z] of [[.647,.015,.048],[.59,.005,.049],[.483,.005,.049],[.472,.003,.049]])
     add(orient(new T.TorusGeometry(r,w,10,144)),[0,-sign*z,0],gold,10)
   const glyph=new T.ExtrudeGeometry(outline.toShapes(),{
     depth:22,bevelSize:5,bevelThickness:5,bevelSegments:4,curveSegments:24})
   glyph.translate(0,-28,0).scale(.00118,.00118,.00118).rotateZ(-.19)
   add(orient(glyph),[0,-sign*.052,0],0xffcf70,10)
 }
 for(let i=0;i<176;i++){
   const a=i*pi/88
   add(new T.BoxGeometry(.011,.09,.007).rotateY(a),[.66*Math.sin(a),0,.66*Math.cos(a)],edge,10)
 }
 build(null,null,'coin')
}
