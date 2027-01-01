import * as T from 'three'
import {canvas} from './fittings'
import {archHeight,consoleCenter} from './vestibule.js'
function crown(main,x){
 if(main)return archHeight(x)
 return 1.847+.179*Math.sqrt(Math.max(0,1-((x-.46)/.46)**2))
}
const pi=Math.PI,black=0x211d1b,bronze=0x60412b,stone=0xddd4c3
export function emblem(g,x,y,w,color){
 g.save();g.translate(x,y);g.scale(w/100,w/100);g.fillStyle=color
 g.beginPath();g.arc(50,50,50,pi,2*pi)
 for(const [a,b] of [[100,51],[55,51],[55,60],[100,60],[100,69],[39,69],[39,78],[100,78],[100,87],[23,87],[23,96],[100,96],[100,105],[0,105]])g.lineTo(a,b)
 g.closePath();g.fill();g.restore()
}
export function entrance({add,attach,rod,box,bead,line,face}){
 // Smooth arched oak boards with a through opening and a continuous stone reveal.
 attach('side')
 for(let i=0;i<8;i++){
   const y=(i+.5)*.115
   for(const [a,b] of i>=2&&i<6?[[.012,1.365],[1.807,2.05]]:[[.012,2.05]]){
     const g=new T.BoxGeometry(.07,.114,b-a,1,6,1),p=g.attributes.position
     if(b===2.05)for(let j=0;j<p.count;j++)if(p.getZ(j)>0)p.setZ(j,.012+crown(false,y+p.getY(j))-(a+b)/2)
     g.computeVertexNormals()
     add(g,[3.05,1.69+y,(a+b)/2],i%2?0x93552b:0x884b25)
   }
 }
 for(const s of [-1,1]){
   box([3.05,2.15+s*.229,1.586],[.094,.035,.49],0x693417,0,.004)
   box([3.05,2.15,1.586+s*.222],[.094,.43,.036],0x693417,0,.004)
 }
 attach('')
 const inset=new T.Shape()
 inset.moveTo(1.664,2.1);inset.lineTo(2.636,2.1)
 for(let j=0;j<=48;j++){
   const y=.46*(1+Math.cos(pi*j/48))
   inset.lineTo(1.69+y,crown(false,y)+.02)
 }
 inset.closePath()
 add(new T.ExtrudeGeometry(inset,{depth:.265,bevelEnabled:false}).rotateX(pi/2).rotateZ(pi/2),[2.851,0,0],stone)
 for(const x of [2.85,3.116]){
   const points=Array.from({length:49},(_,j)=>[x,2.15+.468*Math.cos(pi*j/48),1.867+.183*Math.sin(pi*j/48)])
   line(points,.019,0xb2a693,0,58)
   for(const end of [points[0],points.at(-1)])rod(end,[x,end[1],0],.019,0xb2a693)
 }
 for(const main of [true,false]){
   attach(main?'main':'side')
   const L=main?1.46:.92,deep=main?.044:.035
   const point=(s,t,z)=>main?[8.793+t,.299+s,3.39+z]:[3.05+t,1.69+s,.012+z]
   for(const dir of [-1,1]){
     const p=(s,z,d=0)=>point(s,dir*(deep+d),z)
     const stud=(s,z,r=.018)=>bead(p(s,z),[r*.88,r,r],black)
     for(const h of main?[.18,.983,1.645]:[.14,.781,1.263]){
       const n=main?7:11
       for(let j=0;j<n;j++)stud(.06+(L-.12)*j/(n-1),h,main?.019:.014)
     }
     for(let j=0;j<=9;j++){
       const x=.048+(L-.096)*j/9
       stud(x,crown(main,x)-.064)
     }
     if(main)for(const h of [.41,.62,.82,1.205,1.423]){stud(.061,h);stud(L-.061,h)}
     const h=main?1.093:1.045
     box(p(L-.117,h,.01),[.024,.064,.292],black,0,.009)
     for(const k of [-1,1]){
       bead(p(L-.117,h+.146*k,.013),[.014,.032,.042],black)
       stud(L-.117,h+.143*k,.012)
     }
     if(!main){
       for(let j=0;j<4;j++){
         const u=.296+.109*j,v=1.418+j*.101
         rod(p(u,1.326,.024),p(u,1.823,.024),.008,black)
         rod(p(.191,v,.036),p(.729,v,.036),.008,black)
         for(const end of [p(u,1.326,.015),p(u,1.823,.015),p(.191,v,.014),p(.729,v,.014)])bead(end,[.023,.016,.016],black)
       }
     }else if(dir<0){
       // Oak reveals run through the aperture in the moving planks.
       for(const sign of [-1,1]){
         box(p(1.11+.099*sign,1.396,-.044),[.092,.006,.258],0x603018,0,.002)
         box(p(1.11,1.396+.126*sign,-.044),[.092,.198,.006],0x6a371e,0,.002)
       }
       const iron=0x302a27,head=0x514843
       const node=(i,j,d)=>p(1.11+i*.0275,1.396+j*.034,d)
       for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
         if((i+j)%2)continue
         const cap=Math.abs(i)===4||Math.abs(j)===4
         if(i<4)for(const sign of [-1,1]){
           if(Math.abs(j+sign)>4)continue
           const geo=new T.BoxGeometry(.007,.016,.046).rotateX(-sign*Math.atan(.0275/.034))
           add(geo,node(i+.5,j+.5*sign,.011+sign*.003),iron)
         }
         rod(node(i,j,.002),node(i,j,.018),cap?.011:.008,iron,0,16)
         bead(node(i,j,.019),[.004,.0055,.0055],head)
         if(cap)add(new T.BoxGeometry(.001,.008,.0013).rotateX(i+j*.7),node(i,j,.023),black)
       }
       box(p(L-.117,1.28,.003),[.006,.073,.495],0x915e43,0,.003)
       box(p(L-.117,1.267,.01),[.015,.047,.046],0xb9aa90,0,.006)
       rod(p(L-.117,1.267,.018),p(L-.117,1.267,.021),.008,black)
       box(p(L-.11,1.267,.023),[.004,.017,.004],black)
       for(const sign of [-1,1])for(const z of [1.51,1.39,1.23])
         bead(p(L-.117+sign*.027,z,.007),.0035,head)
       for(const sign of [-1,1])for(const side of [-1,1]){
         const loop=[[0,.087],[.018,.056],[.012,.024],[.033,.02],[.043,.039],[.031,.038],[.033,.031]]
         line(loop.map(([a,b])=>p(1.11+a*sign,1.005+b*side,.014)),.005,iron,0,22)
         line(loop.map(([a,b])=>p(1.11+b*sign,1.005+a*side,.014)),.005,iron,0,22)
       }
       rod(p(1.11,.984,.012),p(1.11,.984,.048),.015,iron)
       add(new T.TorusGeometry(.054,.009,10,40).rotateY(pi/2),p(1.11,.93,.043),iron)
       box(p(.73,.087,.009),[.022,1.429,.144],0x816a54,0,.006)
       for(let j=0;j<3;j++)box(p(.73,.023+j*.059,.02),[.003,1.416,.003],0x554232)
       for(let i=0;i<5;i++)bead(p(.089+.32*i,.106,.021),.014,black)
     }
   }
 }
 const sign=canvas(300,400,g=>{
   g.fillStyle='#ece2c9';g.fillRect(0,0,300,400)
   g.lineWidth=17;g.strokeStyle='#97201a';g.beginPath();g.arc(150,155,111,0,pi*2);g.stroke()
   g.fillStyle='#241c15';g.textAlign='center';g.font='bold 174px Arial';g.fillText('E',150,216)
   g.beginPath();g.moveTo(73,74);g.lineTo(227,235);g.stroke()
   g.font='bold 30px Arial';g.fillText('GARAGE',150,319);g.font='22px Arial';g.fillText('LAS 24 HORAS',150,357)
 })
 for(const [id,x,s] of [['streetL',.381,1],['streetR',3.122,-1]]){
   attach(id)
   for(const z of [.106,1.239]){
     rod([x,-5.848,z-.074],[x,-5.848,z+.074],.025,black)
     for(const y of [-5.84,-5.717]){
       for(const d of [.066,.25,.56,.776])bead([x+s*d,y,z],.013,black)
       bead([x+s*.81,y,z],[.064,.014,.032],black)
     }
   }
   if(s<0){
     box([2.686,-5.82,.432],[.28,.018,.361],0x524437)
     face([2.686,-5.831,.432],.265,.349,0,sign)
   }
 }
 attach('')
 // Solid oak stop behind the arch. Follow the cut of each individual plank.
 const stop=new T.Shape()
 stop.moveTo(7.297,5.829);stop.lineTo(8.872,5.829)
 const reveal=[]
 for(let j=0;j<=48;j++){
   const s=.73*(1-Math.cos(pi*j/48))
   stop.lineTo(8.793-s,3.376+archHeight(s))
   reveal.push([8.793-s,.292,3.396+archHeight(s)])
 }
 line(reveal,.028,0x5a2c19,0,48)
 for(const x of [7.333,8.793])rod([x,.292,3.39],[x,.292,5.1],.028,0x5a2c19)
 stop.closePath()
 add(new T.ExtrudeGeometry(stop,{depth:.054,bevelEnabled:false}).rotateX(pi/2),[0,.25,0],0x4e2614)
 // Pale, carved recessed archivolt, corner quatrefoils and moulding.
 for(const sign of [-1,1]){
   const x=8.088+sign*.765
   box([x,-.14,5.507],[.31,.038,.453],stone)
   for(let i=0;i<4;i++){
     const cx=x+.074*Math.cos(i*pi/2),z=5.545+.081*Math.sin(i*pi/2)
     add(new T.TorusGeometry(.062,.012,8,24).rotateX(pi/2),[cx,-.177,z],0xfff9eb)
   }
   add(new T.TorusGeometry(.149,.012,8,40).rotateX(pi/2),[x,-.173,5.545],stone)
   bead([x,-.201,5.545],[.034,.016,.034],stone)
   for(const j of [0,1]){
     const arc=[]
     for(let i=0;i<=28;i++){
       const t=i*pi/56
       arc.push([8.088+sign*(.814+j*.046)*Math.cos(t),-.179+j*.028,5.083+(.605+j*.054)*Math.sin(t)*(1-.14*Math.cos(t))])
     }
     line(arc,.021,stone)
     rod([arc[0][0],arc[0][1],3.39],arc[0],.023,stone)
   }
 }
 // Fine diamond leading on the four bays above the garage.
 for(let j=0;j<4;j++){
   const x=.617+j*.617
   for(const [z0,z1] of [[4.035,4.854],[5.142,5.962]]){
     for(const s of [-1,1])for(let i=-2;i<8;i++){
       const y=z0+.198*i
       const lo=Math.max(-.247,(z0-y)/1.42),hi=Math.min(.247,(z1-y)/1.42)
       if(hi>lo)rod([x+s*lo,3.15,y+1.42*lo],[x+s*hi,3.15,y+1.42*hi],.0047,black,0,5)
     }
   }
 }
 // Mantel trim and doormat. The six works on the shelf have individual frames.
 for(const z of [4.439,4.468,4.497,4.527])box([9.613,consoleCenter,z],[.061,1.603,.022],0xf4ead9,0,.009)
 box([8.066,-.467,3.397],[.746,.419,.012],0x453327)
 const welcome=canvas(768,416,g=>{
   g.fillStyle='#bf915b';g.fillRect(0,0,768,416)
   const ink='#30221b'
   g.strokeStyle=ink;g.lineWidth=8;g.strokeRect(17,17,734,382)
   g.lineWidth=3;g.strokeRect(30,30,708,356)
   emblem(g,319,52,130,ink)
   g.fillStyle=ink
   g.textAlign='center';g.font='bold 46px Arial'
   g.fillText('BIENVENIDO A',384,248)
   g.font='900 88px Arial';g.fillText('LA CRYPTA',384,343)
   // Short jute fibres break up the printed ink as well as the backing.
   for(let i=1;i<=23000;i++){
     g.fillStyle=i%2?'#ffe0a638':'#3e231728'
     g.fillRect(i*379%768,(i*73+Math.floor(i/768)*11)%416,1+i%3,2+i%5)
   }
 })
 add(new T.PlaneGeometry(.706,.38),[8.066,-.467,3.405],0xffffff,0,welcome)
 // Luminous façade device with a metal return.
 const shape=new T.Shape()
 shape.moveTo(-.426,0);shape.absarc(0,0,.426,pi,0,true)
 for(const [x,y] of [[.426,-.02],[.045,-.02],[.045,-.09],[.426,-.09],[.426,-.16],[-.075,-.16],[-.075,-.23],[.426,-.23],[.426,-.3],[-.195,-.3],[-.195,-.37],[.426,-.37],[.426,-.455],[-.426,-.455]])shape.lineTo(x,y)
 shape.closePath()
 add(new T.ExtrudeGeometry(shape,{depth:.079,bevelThickness:.002,bevelSize:.002,bevelSegments:2}).rotateX(pi/2),[4.51,-.046,2.268],0x172536)
 add(new T.ShapeGeometry(shape,48).rotateX(pi/2),[4.51,-.129,2.268],0xc3e4ff,5.8)
}

