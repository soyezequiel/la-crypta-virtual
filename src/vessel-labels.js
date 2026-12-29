import * as T from 'three'
import {canvas} from './fittings'
import {emblem} from './entrance'
import {uvMap} from './prints'

// Two columns of paper wraps. Keep the print in the opaque shell batch,
// including the small reverse panel visible when inspecting a bottle.
const designs={
 citrus:['Cítrico','JABÓN LÍQUIDO','#295848','#f0aa32'],
 fresh:['Fresco','LIMPIADOR','#155568','#49bdac'],
 cotton:['Algodón','SUAVIZANTE','#294368','#85b7e2'],
 blue:['Azul','ROPA BLANCA','#243779','#62bfe4'],
 violet:['Lavanda','JABÓN LÍQUIDO','#543963','#b591ca'],
 lemon:['Limón','VAJILLA','#155435','#ddc633'],
 marine:['Marino','VAJILLA','#12376b','#3793d5'],
 cream:['Crema','MANOS','#653428','#df9362'],
 cacao:['Cacao','CAFETERÍA','#45292a','#b38351'],
 vanilla:['Vainilla','CAFETERÍA','#583e29','#eeb548'],
 cherry:['Cereza','CAFETERÍA','#63293b','#d44c47'],
 mint:['Menta','CAFETERÍA','#173c33','#7fac75']
}
const keys=Object.keys(designs)
const paper='#fff7df',width=512,height=160
function draw(g){
 for(const [i,key] of keys.entries()){
   const [title,type,ink,accent]=designs[key]
   g.save()
   g.translate((i%2)*width,Math.floor(i/2)*height)
   g.fillStyle=paper;g.fillRect(0,0,width,height)
   g.fillStyle=ink;g.fillRect(0,0,width,10)
   g.fill(new Path2D('M0 110 Q95 140 157 115 T309 122 Q389 146 512 100 V160 H0Z'))
   g.fillStyle=accent;g.fillRect(0,12,width,3)
   g.fill(new Path2D('M0 77 Q110 157 182 114 Q106 174 0 133 Z M342 128 Q430 108 512 67 V98 Q437 142 342 128'))
   g.fillRect(0,148,width,3)
   g.textAlign='center'
   if(type==='CAFETERÍA')emblem(g,238,21,36,ink)
   else {
     g.save();g.translate(256,39)
     for(let j=0;j<8;j++){
       g.rotate(Math.PI/4)
       g.beginPath();g.ellipse(0,-12,5,10,0,0,2*Math.PI);g.fill()
     }
     g.fillStyle=ink;g.beginPath();g.arc(0,0,5,0,2*Math.PI);g.fill()
     g.restore()
   }
   g.fillStyle=ink;g.font='italic bold 51px Georgia'
   g.fillText(title,256,102,155)
   g.fillStyle=paper;g.font='bold 15px Arial';g.fillText(type,256,139)
   g.fillStyle=ink;g.font='bold 11px Arial'
   g.fillText(type,62,42)
   g.font='11px Arial';g.fillText('Buenos Aires',62,61)
   g.fillText('L. 02'+(i+10),456,78)
   for(let j=0;j<23;j++)g.fillRect(411+j*4,30,1+(j*7%3),34)
   g.restore()
 }
}

let labels
export function paperWrap(u,key,r,z,h){
 const i=keys.indexOf(key)
 if(i<0)throw Error('Etiqueta desconocida '+key)
 const x=i%2*width,y=Math.floor(i/2)*height
 labels??=canvas(2*width,6*height,draw)
 const arc=5.42
 const band=new T.CylinderGeometry(r+.00065,r+.00065,h,32,1,true,-arc/2,arc).rotateX(Math.PI/2)
 uvMap(band,labels.image.width,labels.image.height,[x+3,y+4,x+width-3,y+height-4])
 u.add(band,[0,0,z],0xffffff,23)
 return labels
}
