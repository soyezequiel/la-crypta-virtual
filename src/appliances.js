import * as T from 'three'
import {fixture,steel,led} from './pieces'
import {jug} from './vessels'
import {canvas} from './fittings'
import {emblem} from './entrance'
import {laundry} from './laundry.js'

const white=0xf8f7f0,black=0x191b20,steelGrey=0xbec2c4,gap=0x535458
const pi=Math.PI
let coolerBadge
function coolerDial({rod,tube},x,cold){
 const y=-.173
 rod([x,-.155,.723],[x,y+.003,.723],.015,steelGrey,steel,28)
 rod([x,y+.003,.723],[x,y,.723],.013,cold?0x1966af:0xc0392a,0,28)
 const p=(u,v)=>[x+u,y-.00025,.723+v]
 for(let i=-1;i<=1;i++){
   if(cold){
     const a=i*pi/3
     const point=(r,t=0)=>p(r*Math.sin(a)+t*Math.cos(a),r*Math.cos(a)-t*Math.sin(a))
     rod(point(-.009),point(.009),.00068,white,0,6)
     for(const s of [-1,1])for(const t of [-1,1])
       rod(point(s*.0045),point(s*.0069,t*.0023),.00056,white,0,5)
   }else{
     const u=.0046*i
     tube([p(u,-.005),p(u+.001,-.0015),p(u-.001,.002),p(u,.006)],.00075,white,0,8,5)
   }
 }
}

export function dispenser(scene,home,unit,position=[6.746,6.312,6.091],label){
 const center=new T.Vector3(...position)
 const point=(x,y,z)=>center.clone().add(new T.Vector3(x,y,z))
 const tank=jug(scene,home,point(0,0,1),true,label)
 home.taps.push({tank,tap:point(.132,.066,.61),front:point(.30,.066,.61),
   bounds:new T.Box3(point(-.17,-.175,.4),point(.18,.175,1.42))})
 const model=unit??fixture(scene,home,'Dispenser',position,pi/2,8,[.66,.57,.48],[.40,.33,.26])
 const {box,rod,lathe,add,build}=model
 box([0,0,.03],[.304,.296,.056],black,.009)
 box([0,0,.263],[.343,.333,.476],white,.018)
 box([0,-.162,.497],[.314,.006,.012],gap)
 box([0,.046,.728],[.341,.234,.479],white,.017)
 for(const sign of [-1,1])box([sign*.148,-.097,.716],[.047,.135,.255],white,.009)
 box([0,-.075,.685],[.25,.012,.286],0x8c969c,.006)
 box([0,-.105,.551],[.343,.121,.101],white,.012)
 box([0,-.114,.891],[.343,.109,.17],white,.012)
 box([0,.011,.968],[.342,.315,.029],white,.009)
 box([0,-.121,.603],[.234,.086,.009],0x45474b,.004)
 for(let i=-10;i<=10;i++)box([i*.011,-.121,.608],[.006,.078,.003],steelGrey,0,steel)
 for(const s of [-1,1])box([0,-.121+s*.039,.608],[.232,.006,.003],steelGrey,0,steel)
 // The indicator strip stays flush with the moulded fascia on both units.
 box([0,-.168,.898],[.264,.006,.051],0x4a5055,.003)
 coolerBadge??=canvas(768,128,g=>{
   g.fillStyle='#f7f7f2';g.fillRect(0,0,768,128)
   emblem(g,31,30,60,'#304053')
   g.fillStyle='#304053';g.font='bold 46px Arial';g.fillText('la crypta',113,80)
   g.textAlign='right';g.font='bold 22px Arial'
   g.fillText('FRÍA',644,44);g.fillText('CALIENTE',644,102)
 })
 add(new T.PlaneGeometry(.26,.045).rotateX(pi/2),[0,-.1715,.898],0xffffff,0,coolerBadge)
 for(const s of [-1,1]){
   const x=.066*s,col=s<0?0xd93523:0x155db1
   rod([x,-.08,.76],[x,-.09,.76],.03,steelGrey,steel,24)
   rod([x,-.08,.76],[x,-.135,.76],.019,white,0,24)
   lathe([x,-.132,.696],[[.007,0],[.009,0],[.009,.007],[.012,.009],[.012,.014],
     [.019,.016],[.021,.021],[.021,.082],[.019,.086],[0,.086]],white,0,24)
   rod([x,-.132,.697],[x,-.132,.704],.0095,steelGrey,steel,20)
   rod([x,-.132,.696],[x,-.132,.697],.0072,black,0,20)
   box([x,-.158,.751],[.029,.013,.074],white,.006,0,.16)
   coolerDial(model,x,s>0)
   for(let j=0;j<3;j++)box([x,-.165-j*.0008,.753+j*.005],[.017,.002,.0018],steelGrey)
   rod([x,-.132,.78],[x,-.132,.788],.024,steelGrey,steel,24)
   const z=.898+s*.01
   rod([.106,-.171,z],[.106,-.173,z],.0053,gap,0,16)
   rod([.106,-.173,z],[.106,-.174,z],.0038,col,led,16)
 }
 lathe([0,0,.981],[[0,0],[.112,0],[.108,.015],[.095,.022],[0,.023]],white)
 build()
}

function washer(scene,home){
 const {box,rod,add,tube,build}=fixture(scene,home,'Lavarropas',[7.047,13.64,0],pi/2,12,[.62,.62,.65],[.37,.33,.32])
 for(const x of [-.214,.214])for(const y of [-.24,.24])rod([x,y,.002],[x,y,.04],.028,black)
 // Feed hose behind the raised control panel.
 rod([.178,.295,.754],[.178,.323,.754],.023,steelGrey,steel)
 tube([[.178,.318,.754],[.223,.33,.772],[.289,.317,.88],[.304,.299,1.01],[.303,.317,1.055]],.013,0xb4b3ac,0,24,10)
 rod([.303,.30,1.055],[.303,.42,1.055],.019,steelGrey,steel)
 rod([.303,.315,1.055],[.303,.34,1.055],.024,steelGrey,steel,6)
 box([0,0,.238],[.53,.592,.414],white,.016)
 for(const sign of [-1,1]){
   box([sign*.252,0,.64],[.026,.592,.434],white,.009)
   box([0,sign*.282,.64],[.486,.028,.434],white,.009)
   box([sign*.246,0,.832],[.045,.597,.06],white,.01)
 }
 box([0,-.282,.832],[.462,.034,.06],white,.006)
 box([0,.223,.832],[.462,.147,.06],white,.006)
 laundry(scene,home)
 for(const x of [-.18,.18])rod([x-.031,.161,.865],[x+.031,.161,.865],.009,steelGrey,steel)
 box([0,.233,.875],[.53,.13,.075],white,.011)
 const fascia=canvas(1024,240,g=>{
   g.fillStyle='#e9eaeb';g.fillRect(0,0,1024,240)
   g.fillStyle='#212834';g.font='bold 29px Arial';g.fillText('Autom\u00e1tico',26,85)
   g.font='22px Arial';g.fillText('6,5 kg   •   800 rpm',26,120)
   g.fillStyle='#15212a';g.fillRect(299,44,205,87)
   g.fillStyle='#92efea';g.font='bold 54px monospace';g.fillText('0:19',335,105)
   g.fillStyle='#343d44';g.font='18px Arial'
   for(const [i,t] of ['Temp.','Centrif.','Inicio'].entries())g.fillText(t,287+85*i,165)
   for(const [i,t] of ['Algodón','Eco','Mixto','Rápido','Lana','Enjuague','Centrifugado','Delicado'].entries()){
     const a=(i-4)*.74
     g.textAlign=a>0?'left':'right'
     g.fillText(t,770+109*Math.sin(a)+(a>0?6:-6),125-95*Math.cos(a))
   }
 })
 add(new T.PlaneGeometry(.505,.119),[0,.233,.913],0xffffff,0,fascia)
 home.laundry.display=seconds=>{
   const g=fascia.image.getContext('2d')
   g.fillStyle='#15212a';g.fillRect(299,44,205,87)
   g.textAlign='left'
   g.fillStyle='#92efea';g.font='bold 54px monospace'
   g.fillText('0:'+String(seconds).padStart(2,'0'),335,105)
   fascia.needsUpdate=true
 }
 for(let i=0;i<3;i++)box([-.099+i*.042,.197,.917],[.033,.012,.007],i===2?0x45888e:steelGrey,.003)
 rod([.129,.233,.913],[.129,.233,.926],.04,steelGrey,steel,36)
 rod([.129,.233,.926],[.129,.233,.939],.034,white,0,36)
 box([.129,.257,.939],[.003,.014,.001],black)
 box([0,-.297,.749],[.08,.003,.022],steelGrey,.001,steel)
 for(const x of [-.225,.225])box([x,-.296,.41],[.006,.002,.58],0xdddcd7)
 for(let i=0;i<9;i++)box([-.166+.014*i,-.296,.112],[.008,.003,.046],gap,.001)
 build()
}

export function coffee(scene,home,unit){
 const {box,rod,add,tube,build}=unit??fixture(scene,home,'Cafetera',[2.561,13.565,4.35],0,2,[.89,.84,.78],[.34,.252,.19])
 const brushed=0xb5aaa0
 box([0,.017,.214],[.326,.335,.41],black,.024)
 box([0,.011,.414],[.30,.295,.023],0x343536,.01)
 box([0,.033,.428],[.253,.193,.013],0x171b20,.005)
 box([0,-.151,.179],[.255,.01,.265],0x47494a,.005,steel)
 for(const s of [-1,1]){
   box([s*.142,-.169,.181],[.044,.067,.276],0x24272a,.01)
   box([s*.147,-.202,.178],[.018,.006,.258],brushed,.003,steel)
   for(let i=0;i<10;i++)box([s*.163,.07,.139+i*.012],[.003,.126,.005],0x080809)
 }
 box([0,-.201,.025],[.303,.17,.05],black,.012)
 box([0,-.22,.052],[.288,.123,.006],steelGrey,.003,steel)
 for(let j=-9;j<=9;j++)box([j*.014,-.222,.055],[.006,.094,.001],black)
 box([0,-.184,.355],[.328,.106,.121],0x24252a,.018)
 box([0,-.238,.352],[.299,.005,.089],black,.002)
 const panel=canvas(1024,300,g=>{
   g.fillStyle='#10151b';g.fillRect(0,0,1024,300)
   g.fillStyle='#e5c990';g.textAlign='center';g.font='bold 38px Arial';g.fillText('la crypta',512,54)
   g.strokeStyle='#f0e1c2';g.lineWidth=6
   for(const [i,t] of ['Espresso','Doble','Largo'].entries()){
     const x=314+198*i
     g.beginPath();g.roundRect(x-34,101,65,46,12);g.stroke()
     g.beginPath();g.arc(x+33,120,11,-1.57,1.57);g.stroke()
     g.fillStyle='#eee';g.font='28px Arial';g.fillText(t,x,202)
   }
   g.fillStyle='#eab963';g.fillRect(250,235,125,4)
 })
 add(new T.PlaneGeometry(.296,.087).rotateX(pi/2),[0,-.241,.352],0xffffff,led,panel)
 for(const x of [-.12,.12]){
   rod([x,-.242,.354],[x,-.256,.354],.021,steelGrey,steel,32)
   rod([x,-.256,.354],[x,-.257,.354],.018,black,0,32)
   box([x,-.258,.366],[.002,.001,.009],white)
 }
 box([0,-.194,.245],[.115,.094,.107],0x242327,.012)
 box([0,-.24,.243],[.106,.009,.076],brushed,.004,steel)
 for(const x of [-.018,.018]){
   rod([x,-.216,.166],[x,-.216,.194],.009,steelGrey,steel,20)
   rod([x,-.216,.163],[x,-.216,.169],.006,black)
 }
 tube([[-.123,-.208,.28],[-.123,-.245,.265],[-.098,-.26,.195],[-.098,-.26,.102]],.006,steelGrey,steel)
 rod([-.098,-.26,.1],[-.098,-.26,.138],.009,black)
 build()
}
export function appliances(scene,home){
 dispenser(scene,home)
 washer(scene,home)
 coffee(scene,home)
}
