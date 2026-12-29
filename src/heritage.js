import {panel} from './prints'
import {mantel} from './mantel'
import {candles} from './candles'
import * as T from 'three'
import {fixture,steel,alloy,crystal,walnut} from './pieces'
import {canvas} from './fittings'

const brass=0xe0ac63, iron=0x312829, pi=Math.PI

// The sideboard and glass case have different depths. Keep both within the baseboard.
function cabinet(scene,home,kit){
 const {box,add,rod,tube,oval,lathe,build}=fixture(scene,home,'Cristalero de nogal',
   [6.75,1.86,3.4],pi/2,3,[.52,.42,.35],[.4,.26,.18])
 const timber=(p,d,c=0x622b1e,r=.004)=>box(p,d,c,r,walnut)
 const trim=0x834432
 timber([0,0,.45],[2.17,.43,.75],0x341910)
 timber([0,.185,1.48],[2.16,.04,1.28],0x46241c)
 for(const x of [-1.045,1.045]){
   for(const y of [-.157,.157])
     lathe([x,y,0],[[.044,0],[.041,.022],[.062,.043],[.062,.06],[.048,.09]],0x48241a,walnut,16)
   timber([x,.03,1.48],[.068,.36,1.24])
 }
 for(const [z,w,d,h] of [[.102,2.22,.46,.055],[.818,2.20,.46,.026],[.855,2.26,.485,.05],
                         [.895,2.16,.39,.038],[2.1,2.18,.39,.056],[2.145,2.23,.43,.035],[2.18,2.28,.47,.042]]){
   timber([0,0,z],[w,d,h],z===.855?trim:0x572717,.009)
   rod([-w/2,-d/2,z],[w/2,-d/2,z],.006,trim,walnut)
 }
 const profiles=[
   [[.01,.096],[.032,.106],[.047,.125],[.051,.152],[.049,.172],[.04,.207]],
   [[.008,.098],[.019,.11],[.025,.143],[.025,.183],[.022,.241]],
   [[.013,.05],[.041,.062],[.058,.09],[.057,.122],[.041,.153]],
   [[.008,.102],[.023,.108],[.045,.12],[.058,.141],[.06,.157]]
 ]
 for(let row=0;row<4;row++){
   const z=.922+.287*row
   timber([0,.015,z-.01],[2.05,.315,.02],0x522b20)
   for(let bay=0;bay<4;bay++){
     const bowl=profiles[(bay+row*3)%4], [r,h]=bowl.at(-1)
     for(const i of [-1,0,1]){
       const x=(bay-1.5)*.505+i*.131,y=-.046+.012*i*i
       const glass=[[0,0],[.034,0],[.035,.003],[.009,.009],[.004,.017],[.003,bowl[0][1]-.009],...bowl]
       const curve=new T.SplineCurve(bowl.map(p=>new T.Vector2(...p)))
       glass.splice(-bowl.length,bowl.length,...curve.getPoints(10).map(p=>p.toArray()))
       lathe([x,y,z],glass,0xd1eaf4,crystal,24)
       add(new T.TorusGeometry(r,.00145,5,24),[x,y,z+h],0xede6cd,steel)
       add(new T.TorusGeometry(.034,.0014,4,18),[x,y,z+.003],0xc4c6c8,steel)
     }
   }
 }
 for(let i=0;i<4;i++){
   const x=(i-1.5)*.505
   timber([x,-.225,.395],[.501,.03,.508])
   timber([x,-.241,.395],[.424,.012,.435],0x703523)
   timber([x,-.227,.727],[.5,.045,.143],trim,.008)
   const grip=x+(i%2?-.227:.227)
   for(const [cx,z] of [[x,.738],[grip,1.48]]){
     const front=z>1?-.197:-.255
     oval([cx,front,z],[.027,.008,.014],brass,alloy)
     tube([[-.021,0],[-.025,-.019],[0,-.034],[.025,-.019],[.021,0]]
       .map(([dx,dz])=>[cx+dx,front+dz*.58,z+dz]),.004,brass,alloy)
     rod([cx,front,z],[cx,front-.013,z],.008,brass,alloy)
   }
   for(const s of [-1,1]){
     timber([x+s*.23,-.168,1.49],[.043,.048,1.162])
     timber([x,-.168,1.49+s*.549],[.456,.048,.061])
     for(const z of [.4,.727])rod([x+s*.218,-.248,z-.057],[x+s*.218,-.248,z+.057],.003,0x522312,walnut)
     for(const dir of [-1,1]){
       rod([x+s*.209,-.183,1.49],[x,-.183,1.49+dir*.361],.004,0xb18b59,steel)
     }
     rod([x,-.183,1.49+s*.361],[x,-.183,1.49+s*.529],.004,0xb18b59,steel)
     oval([x,-.187,1.49+s*.361],[.01,.007,.014],brass,alloy)
   }
   add(new T.PlaneGeometry(.423,1.045).rotateX(pi/2),[x,-.176,1.49],0x9eacbd,crystal)
 }
 build()
 for(const y of [.88,1.86])kit.barrier([6.75,y,4.32],[6.75,y+.98,4.32],.245)
}

function crest(index){
 return canvas(240,300,g=>{
   const gold='#f2b847',black='#230f17',red='#a82419',blue='#163d69'
   g.lineJoin='round'
   g.strokeStyle=black
   function draw(d,fill,w=7){
     const path=new Path2D(d)
     g.fillStyle=fill;g.fill(path);g.lineWidth=w;g.stroke(path);return path
   }
   const shield=draw('M32 88H208Q216 241 120 286Q24 241 32 88Z',[red,blue,'#205341'][index])
   g.save();g.clip(shield)
   if(index===0){
     draw('M28 83H211V171H28Z',blue)
     draw('M104 168H211V280H104Z','#fbefce')
     draw('M88 84H112V284H88Z M20 150H222V173H20Z',gold)
   }else{
     draw('M23 80H211V135L25 243Z',index===1?red:blue)
     draw('M15 217L230 97V143L20 265Z',gold)
     draw('M17 227L230 110V132L18 249Z',red,2)
   }
   for(const x of [64,130,175]){
     g.fillStyle=gold;g.font='32px serif';g.fillText('✦',x-15,128)
   }
   g.restore()
   draw('M38 88L15 38Q120 -17 225 38L202 88Z',red)
   draw('M15 31L65 61L84 24L120 58L155 24L174 62L225 31L202 87H38Z',gold,5)
   draw('M36 90Q120 62 204 90V104Q120 86 36 104Z',gold,6)
   for(let x=51;x<200;x+=23){
     g.beginPath();g.arc(x,91-10*Math.sin((x-36)/168*pi),5,0,2*pi)
     g.fillStyle=x%2?blue:red;g.fill()
   }
 })
}
function hall({face,rod,bead,box}){
 for(const [i,y] of [5.88,5.10,4.337].entries()){
   face([8.701,y,i===1?5.584:4.84],.245,.303,-pi/2,crest(i),.42)
   for(const z of [4.39,5.413])
     box([8.69,y,z],[.018,.729,.019],iron)
 }
 // The sign hangs in front of the leadwork. Outline and both counters follow the filmed tube.
 const point=(u,v)=>[8.445,5.10-(u-560)*.00432,4.57-(v-355)*.00432]
 function loop(points){
   const path=new T.Path()
   path.moveTo(...points[0])
   for(const p of points.slice(1)){
     if(p.length===6)path.bezierCurveTo(...p)
     else path.lineTo(...p)
   }
   const curve=path.getPoints(24).map(p=>point(p.x,p.y))
   for(let i=0;i<curve.length;i++){
     rod(curve[i],curve[(i+1)%curve.length],.009,0xff9957,10,8)
     bead(curve[i],.0091,0xff9957,10)
   }
 }
 loop([[446,246],[503,246],[503,196],[532,196],[532,243],[555,243],[555,196],[584,196],[584,243],
       [668,245,677,312,632,338],[696,351,701,452,590,461],[590,511],[561,511],[561,463],
       [537,463],[537,511],[508,511],[508,464],[447,464],[454,430],[472,430],
       [484,430,485,424,485,414],[485,294],[485,279,478,277,469,277],[446,277]])
 loop([[533,277],[553,277],[616,277,619,335,552,335],[533,335]])
 loop([[533,364],[554,364],[636,361,639,428,556,428],[533,428]])
 for(const u of [510,578]){
   const a=point(u,196)
   rod(a,[a[0],a[1],6.02],.0026,iron)
   rod(a,[8.7,a[1],a[2]],.006,iron)
 }
}

function fireplace(scene,home,kit,art){
 const origin=[.853,5.628,4.432]
 const f=fixture(scene,home,'Hogar tallado',origin,pi/2,2,[1.04,.87,.68],[.66,.44,.32])
 const {box,add,rod,oval,tube,lathe,build}=f
 mantel(f,art,scene,home,origin)
 candles(scene,home,art,origin)
 const stone=0xe0c9a4
 for(const z of [-.266,-.095])box([0,-.018,z],[1.307,.036,.017],stone,.005)
 for(let i=-3;i<=3;i++){
   const x=i*.174
   box([x,-.014,-.18],[.17,.028,.155],stone,.005)
   // The lozenge and four petals project from the photographed relief.
   const tile=panel(.165,.151,178,146,[18,2,143,13,28,126,149,135])
   add(tile,[x,-.029,-.18],0xffffff,22,art.floron)
   for(let j=0;j<4;j++){
     const t=j*pi/2
     add(new T.SphereGeometry(1,12,8).scale(.021,.009,.014).rotateY(t),
       [x+.021*Math.cos(t),-.029,-.18-.021*Math.sin(t)],stone)
   }
   oval([x,-.037,-.18],[.014,.009,.014],0xcfb28b)
   oval([x,-.045,-.18],[.005,.002,.005],0x97775d)
 }
 for(const s of [-1,1]){
   box([s*.659,-.002,-.613],[.275,.039,.722],stone,.008)
   const spandrel=new T.Shape()
   spandrel.moveTo(0,-.242)
   spandrel.lineTo(s*.612,-.242)
   spandrel.lineTo(s*.612,-.47)
   spandrel.lineTo(s*.529,-.47)
   spandrel.bezierCurveTo(s*.52,-.327,s*.437,-.352,0,-.271)
   spandrel.closePath()
   add(new T.ExtrudeGeometry(spandrel,{depth:.036,bevelEnabled:false}).rotateX(pi/2),
     [0,-.012,0],stone)
   for(const h of [0,.025]){
     const profile=[[0,-.25],[.37,-.312],[.48,-.346],[.526,-.406],[.532,-.529],[.532,-.916]]
     tube(profile.map(([u,z])=>[s*u,-.054,z-h]),.014,stone,0,42)
     box([s*(.728-h),-.024,-.539],[.016,.015,.86],stone,.004)
   }
   tube([[.615,-.35],[.625,-.316],[.596,-.293],[.567,-.314],[.572,-.341],[.589,-.328]]
     .map(([u,z])=>[s*u,-.052,z]),.008,stone)
   for(let i=0;i<3;i++)
     oval([s*(.54-i*.041),-.049,-.3+i*.003],[.03,.011,.015],stone)
 }
 // A soot-stained brick lining in front of the old baked grate.
 box([0,-.022,-.621],[1.044,.008,.709],0x292425)
 for(let j=0;j<9;j++){
   const n=j%2?6:5
   for(let i=0;i<n;i++){
     const x=(i-(n-1)/2)*.2
     const edge=Math.abs(x)>.49
     box([edge?x*.91:x,-.031,-.936+j*.078],[edge?.106:.196,.012,.074],
       j<3?0x918980:j<6?0x564f49:0x383230,.003,18)
   }
 }
 box([0,-.091,-.927],[.643,.114,.093],0x896742,.003)
 box([0,-.091,-.869],[.65,.117,.025],0x9d825e,.002)
 for(let i=0;i<5;i++)box([-.269+i*.068,-.125,-.856],[.058,.039,.002],0x483b2c)
 rod([-.257,-.138,-.818],[-.149,-.071,-.81],.044,0x402d1e,walnut,13)
 rod([-.259,-.139,-.818],[-.256,-.137,-.818],.035,0xb18864)
 const depth=-.18
 for(const s of [-1,1]){
   box([.471*s,depth,-.682],[.021,.027,.585],iron,.004,steel)
   box([0,depth,-.682+s*.282],[.94,.027,.02],iron,.004,steel)
   box([s*.38,depth,-.966],[.018,.203,.015],brass,.003,alloy)
   oval([s*.471,depth,-.381],[.008,.008,.011],brass,alloy)
 }
 tube([[-.077,depth,-.39],[-.05,depth,-.381],[0,depth,-.36],[.05,depth,-.381],[.077,depth,-.39]],.005,brass,alloy)
 const mesh=canvas(1024,602,(g,w,h)=>{
   g.fillStyle='#272428'
   for(let x=-h;x<w+h;x+=8){
     g.beginPath();g.moveTo(x,0);g.lineTo(x+1.5,0);g.lineTo(x+h+1.5,h);g.lineTo(x+h,h);g.fill()
   }
   g.font='134px Georgia';g.textAlign='center';g.fillStyle='#dab06e';g.fillText('⚜',w/2,381)
 })
 kit.face([.853-depth+.002,5.628,3.75],.93,.56,pi/2,mesh,.22)
 // Fireside stand with poker, shovel and brush
 lathe([-1.022,.014,-1.035],[[0,0],[.108,0],[.108,.012],[.088,.022],[.037,.028],[.013,.064],[.009,.6],[.027,.625],[0,.654]],iron,steel,22)
 rod([-1.124,.014,-.495],[-.92,.014,-.495],.009,iron,steel)
 for(let i=-1;i<=1;i++){
   const x=-1.022+i*.078
   add(new T.TorusGeometry(.02,.004,6,18).rotateX(pi/2),[x,.014,-.49],brass,alloy)
   rod([x,.014,-.51],[x,.014,-.95],.005,iron,steel)
   rod([x,.014,-.526],[x,.014,-.606],.012,brass,alloy)
   if(i===1)box([x,.014,-.941],[.065,.014,.081],iron,.005,steel,.32)
   if(i===-1)lathe([x,.014,-.983],[[.033,0],[.023,.062],[.009,.074]],0x4d3220,0,12)
   if(!i)rod([x,.014,-.95],[x,-.03,-.914],.006,iron,steel)
 }
 build()
}

function staircase(scene,home,kit){
 const {lathe,rod,box,build}=fixture(scene,home,'Escalera de nogal',[0,0,0],0,8,[.36,.264,.19],[.24,.15,.095])
 const dark=0x321912,light=0x411f14
 const posts=[[7.95,9.392,4.404],[8.886,10.135,5.077],[9.064,9.957,5.75],[9.064,8.15,6.928]]
 for(const [x,y,z] of posts){
   for(const h of [-.133,-.077,.024])box([x,y,z+h],[.095,.095,.016],light,.004,walnut)
   lathe([x,y,z],[[.042,.019],[.057,.034],[.055,.047],[.05,.06],[.033,.104],[.018,.111],[.023,.124],[0,.145]],light,walnut,20)
 }
 function carving(x,y,z){
   lathe([x,y,z],[[.017,-.142],[.031,-.09],[.035,-.064],[.033,-.046],[.027,-.034],
     [.039,-.021],[.039,-.011],[.03,-.004],[.034,.028],[.026,.044],[.035,.051],[.036,.062],[.018,.089]].map(([r,h])=>[r*.87,h*.89]),light,walnut,16)
 }
 for(let i=0;i<26;i++){
   const y=i<17?8.148+.1197*i:10.179+.116*(i-17)
   carving(i<17?9.008:8.05,y,6.83)
   if(i<8){
     const x=8.006+.234*Math.floor(i/2)+.122*(i%2)
     carving(x,9.392+.743*(x-7.95)/.936,4.26+.0841*i)
   }
   if(i>=12)carving(9.064,9.895-.258*Math.floor((i-12)/2)-.134*(i%2),5.606+.0841*(i-12))
 }
 for(const side of [-1,1]){
   for(const h of [-.022,.012]){
     const d=side*.035
     rod([7.95,9.392+d,4.404+h],[8.886,10.135+d,5.077+h],.006,dark,walnut)
     rod([9.064+d,9.957,5.75+h],[9.064+d,8.15,6.928+h],.006,light,walnut)
     rod([9.008+d,8.15,7.014+h],[9.008+d,10.07,7.014+h],.006,light,walnut)
     rod([8.05+d,10.07,7.014+h],[8.05+d,11.11,7.014+h],.006,light,walnut)
     rod([8.05,10.07+d,7.014+h],[9.008,10.07+d,7.014+h],.006,light,walnut)
   }
 }
 // Close the exposed slab edges and return the walnut rail at the landing.
 box([8.008,10.608,5.987],[.126,1.008,.17],0xe7dbcc,.002)
 box([8.009,10.608,6.076],[.128,1.008,.016],light,.002,walnut)
 box([8.55,10.106,5.987],[.966,.012,.17],0xe7dbcc,.002)
 box([8.529,10.07,7.014],[1.031,.073,.07],dark,.009,walnut)
 box([8.05,10.59,7.014],[.073,1.042,.07],dark,.009,walnut)
 for(let i=0;i<=8;i++){
   const x=8.05+i*.958/8,w=i===0||i===8?.06:.034
   box([x,10.07,6.536],[w,w,.917],dark,.004,walnut)
   carving(x,10.07,6.83)
 }
 for(const z of [7.06,7.62])kit.box([9.52,6.77,z],[.943,.027,.025],dark)
 build()
}
export function heritage(scene,home,kit,art){
 cabinet(scene,home,kit)
 hall(kit)
 fireplace(scene,home,kit,art)
 staircase(scene,home,kit)
}
