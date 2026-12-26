import * as T from 'three'
import {canvas} from './fittings'
import {fixture,steel} from './pieces'

const enamel=0xf5f3ed, dark=0x15161a, chrome=0xdcdfe3
const pi=Math.PI
const rows=[1,2,3,5,5,3,2,1].map((count,i)=>({
 y:(i-3.5)*.151,side:[-1,-1,1,-1,1,-1,1,1][i],
 xs:Array.from({length:count},(_,j)=>(j-(count-1)/2)*(.516/count)+.013*Math.sin(i*1.7))
}))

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
 const striker=rows[2]
 let shaft
 for(const row of rows){
   const {y,xs,side}=row
   if(row===striker)build()
   const z=.877,team=side<0?0x9e1017:0x093f9e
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
     const lean=.11*Math.sin(x*14+y*19)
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
     shaft=home.clusters.at(-1).m
   }
 }
 build()
 oval([.106,-.159,.802],[.017,.017,.017],0xfff1c7,0,0,20)
 build()
 const ball=home.clusters.at(-1).m
 const rest=ball.position.clone(),pivot=new T.Vector3(0,striker.y,.877)
 const contact=rest.clone().add(new T.Vector3(.106,-.159,.802))
 const center=new T.Vector3(9.721,19.129,.77),strike=contact.clone()
 const goal=new T.Vector3(9.72,19.78,.77)
 let started=null,hit=false,finish=false,aim=1
 return {
   center,
   move(matrix,angle,hidden=false){
     this.hidden=hidden
     center.set(9.721,19.129,.77).applyMatrix4(matrix)
     goal.set(9.72,19.78,.77).applyMatrix4(matrix)
     contact.copy(strike).applyMatrix4(matrix)
   },
   get active(){return started!==null},
   kick(sound){
     if(started!==null)return
     aim=-aim;started=performance.now();hit=finish=false
     sound.game('bar',contact,.18)
   },
   update(now,sound){
     if(started===null)return false
     const t=Math.max(0,(now-started)/1000)
     const swing=Math.min(1,t/.46)
     shaft.rotation.x=Math.sin(swing*Math.PI*2-Math.PI*.48)*.89*Math.sin(swing*Math.PI)
     shaft.position.copy(rest).add(pivot).sub(pivot.clone().applyQuaternion(shaft.quaternion))
     shaft.position.x-=.064*Math.sin(Math.PI*swing)
     shaft.updateMatrix()
     if(t>=.208&&!hit){
       hit=true
       if(t<.4)sound.game('kick',contact,.26)
     }
     const travel=Math.min(1,Math.max(0,(t-.208)/.53))
     const progress=1.19*travel-.19*travel*travel
     ball.position.copy(rest)
     ball.position.x+=(.052*aim-.106)*progress
     ball.position.y+=.81*progress
     ball.position.z-=.09*Math.max(0,(travel-.96)/.04)**2
     if(travel===1&&!finish){
       finish=true
       if(t<.94)sound.game('return',goal,.23)
     }
     if(t>1.08){
       ball.position.copy(rest);started=null
       if(t<1.3)sound.game('buffer',contact,.1)
     }
     ball.updateMatrix()
     return true
   }
 }
}
