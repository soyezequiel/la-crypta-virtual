import * as T from 'three'
import {canvas} from './fittings'
import {fixture,steel} from './pieces'
import {rows,ballStart,metegolPlay,playerLean,rodHeight,ballRadius} from './metegol-play.js'

const enamel=0xf5f3ed, dark=0x15161a, chrome=0xdcdfe3
const pi=Math.PI

function pitch(){
 return canvas(512,1024,g=>{
   g.fillStyle='#29aab0';g.fillRect(0,0,512,1024)
   g.strokeStyle='#ecf7e2';g.lineWidth=5
   g.strokeRect(18,21,476,982)
   g.beginPath();g.arc(256,512,78,0,2*pi);g.stroke()
   g.fillStyle='#fff';g.fillRect(18,510,476,4)
   for(let i=0;i<2;i++){
     g.strokeRect(121,21,270,126);g.strokeRect(179,21,154,54)
     g.beginPath();g.arc(256,110,64,.61,pi-.61);g.stroke()
     g.fillRect(253,105,6,6)
     g.translate(512,1024);g.rotate(pi)
   }
   g.filter='blur(5px)';g.fillStyle='#00241b7d'
   for(const {xs,y} of rows){
     const v=512-823*y-14
     g.fillRect(0,v-5,512,11)
     for(const x of xs){
       g.beginPath();g.ellipse(249+820*x,v+7,17,26,.32,0,2*pi);g.fill()
     }
   }
   g.strokeStyle='#002019ab';g.lineWidth=17;g.strokeRect(0,0,512,1024)
 })
}
export function metegol(scene,home){
 const {add,box,rod,oval,tube,build}=fixture(scene,home,'Metegol',[9.721,19.129,0],0,16,[.85,.885,.931],[.233,.153,.105])
 const deck=.785
 box([0,0,.754],[.654,1.26,.061],enamel,.009)
 add(new T.PlaneGeometry(.624,1.244),[0,0,deck],0xffffff,0,pitch())
 for(const s of [-1,1]){
   for(const t of [-1,1]){
     const x=s*.281,y=t*.533
     box([x,y,.38],[.046,.053,.737],enamel,.005)
     box([x,y,.013],[.05,.057,.026],dark,.004)
     box([x,y,.661],[.053,.06,.118],0xe6e3dc,.005)
     for(const z of [.638,.691])rod([x,y,z],[x+.034*s,y,z],.008,chrome,steel,6)
     // Rolled corners stop the ball from getting trapped against the end wall.
     const corner=new T.Shape()
     corner.moveTo(.263,.604)
     corner.lineTo(.308,.558)
     corner.absarc(.263,.558,.085,0,pi/2,false)
     corner.closePath()
     const wall=new T.ExtrudeGeometry(corner,{depth:.195,bevelThickness:.003,bevelSize:.002,bevelSegments:2,curveSegments:10})
     add(wall.scale(s,t,1),[0,0,.729],enamel)
     for(const z of [.728,.883,.93]){
       const arc=Array.from({length:9},(_,i)=>[s*(.266+.061*Math.cos(i*pi/16)),t*(.56+.061*Math.sin(i*pi/16)),z])
       tube(arc,.009,enamel,0,12)
     }
     box([s*.215,t*.633,.829],[.214,.033,.211],enamel,.009)
     for(const z of [.752,.808,.869,.923])box([s*.222,t*.654,z],[.185,.016,.011],enamel,.004)
     rod([s*.22,.635*t,.845],[s*.22,.67*t,.845],.009,chrome,steel,6)
   }
   // Reinforcing ribs at the spring mounts and the side ball entry.
   for(const y of [-.47,.47]){
     box([s*.35,y,.825],[.011,.047,.202],enamel,.004)
     for(const z of [.764,.91])barBolt(y,z)
   }
   function barBolt(y,z){
     rod([s*.35,y,z],[s*.364,y,z],.01,0x80868c,steel,6)
   }
   rod([s*.345,0,.86],[s*.351,0,.86],.032,dark,0,24)
   add(new T.TorusGeometry(.034,.005,8,32).rotateY(pi/2),[s*.353,0,.86],enamel)
   box([s*.371,0,.824],[.052,.073,.009],enamel,.004)
   box([0,s*.533,.519],[.556,.035,.071],enamel,.006)
   box([s*.329,0,.826],[.037,1.195,.222],enamel,.009)
   for(const z of [.723,.936])box([s*.33,0,z],[.049,1.16,.015],enamel,.006)
   for(const y of [-.48,-.15,.15,.48])rod([s*.344,y,.774],[s*.356,y,.774],.008,chrome,steel,6)
   // Goal recess, chute and scoring rail
   box([0,s*.677,.826],[.222,.012,.135],0x25302b,.003)
   box([0,s*.652,.776],[.219,.07,.017],enamel,.006)
   box([0,s*.654,.917],[.229,.081,.043],enamel,.006)
   for(const t of [-1,1])box([t*.11,s*.657,.837],[.013,.064,.134],enamel,.004)
   for(let i=-5;i<=5;i++)box([i*.015,s*.686,.906],[.007,.009,.014],0x454745)
   rod([-.092,s*.692,.904],[.092,s*.692,.904],.002,chrome,steel)
   oval([s*.069,s*.692,.904],[.011,.011,.011],0xe9b318)
 }
 build()
 // The house culls furniture using its authored bounds, even while the mesh
 // moves. Include the whole stroke before worldEntity caches the rest boxes.
 function movingPart(min,max){
   const {m,bounds,center,lo,hi}=home.clusters.at(-1)
   bounds.expandByPoint(new T.Vector3(...min).add(m.position))
   bounds.expandByPoint(new T.Vector3(...max).add(m.position))
   bounds.getCenter(center)
   bounds.min.toArray(lo)
   bounds.max.toArray(hi)
   return m
 }
 const striker=rows[2]
 let shaft
 for(const row of rows){
   const {y,xs,side}=row
   if(row===striker)build()
   const z=rodHeight,team=side<0?0x9e1017:0x093f9e
   const bar=(a,b,r,c,k=0)=>rod([a*side,y,z],[b*side,y,z],r,c,k,16)
   bar(-.383,.42,.007,chrome,steel)
   bar(-.287,.288,.011,team)
   for(const t of [-1,1]){
     bar(t*.305,t*.354,.018,dark)
     bar(t*.35,t*.36,.013,chrome,steel)
     bar(t*.255,t*.26,.021,team)
     tube(Array.from({length:51},(_,i)=>{
       const a=i*pi/5
       return [t*(.26+i*.00093),y+.014*Math.sin(a),z+.014*Math.cos(a)]
     }),.0018,chrome,steel,52,5)
   }
   bar(-.388,-.38,.011,dark)
   bar(.393,.527,.018,dark)
   for(const x of [.392,.515,.523])bar(x,x+.007,.021,0x252427)
   tube(Array.from({length:49},(_,i)=>[side*(.354+i*.00085),y+.014*Math.sin(i*pi/6),z+.014*Math.cos(i*pi/6)]),.0019,chrome,steel,48,5)
   for(let i=1;i<9;i++)bar(.396+.013*i,.398+.013*i,.0188,0x303034)
   for(const x of xs){
     // A tapered one-piece casting around the bar, facing the other goal.
     const lean=playerLean(x,y)
     const shift=h=>y+lean*(h-z)
     oval([x,y,z],[.027,.019,.024],team)
     oval([x,shift(.85),.85],[.018,.015,.035],team,0,-lean)
     box([x,shift(.826),.826],[.029,.021,.049],team,.006,0,-lean)
     box([x,shift(.801)-.003*side,.801],[.034,.023,.019],team,.004,0,-lean)
     rod([x,y,.889],[x,shift(.914),.914],.009,team)
     oval([x,shift(.918),.918],[.016,.016,.019],team)
     oval([x,shift(.918)-.014*side,.916],[.005,.004,.005],team)
     rod([x,y-.018,.877],[x,y+.018,.877],.004,chrome,steel,6)
   }
   if(row===striker){
     build()
     // Handle slides 63 mm left. Feet swing about the bar at z=.877.
     shaft=movingPart([-.46,y-.1,.777],[.53,y+.1,.977])
   }
 }
 build()
 oval(ballStart.toArray(),[ballRadius,ballRadius,ballRadius],0xfff1c7,0,0,20)
 build()
 // Cover the pitch and the drop inside the goal, including the ball radius.
 const ball=movingPart([-.312,-.62,.694],[.312,.663,.82])
 return metegolPlay(shaft,ball)
}
