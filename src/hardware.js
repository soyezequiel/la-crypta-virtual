import * as T from 'three'
import {canvas} from './fittings'
import {seed} from './artwork'

export function hardware({box,bead,attach,rod,line,add,face}){
  // Two flush brass and nickel fittings in the parquet between the chairs.
  const brass=0xb39454,nickel=0xaaa9a2,black=0x251f16
  function screw(x,y,z,angle){
    bead([x,y,z],[.0046,.0046,.0014],nickel)
    box([x,y,z+.0014],[.0079,.001,.00034],black,angle)
  }
  const x=2.94,y=10.806
  box([x,y,3.393],[.105,.104,.003],black,0,.001)
  box([x,y,3.395],[.1,.099,.003],brass,0,.0014)
  bead([x,y+.046,3.395],[.018,.016,.0015],brass)
  for(const [r,z,c] of [[.031,3.397,black],[.029,3.3976,0x887044]]){
    add(new T.CircleGeometry(r,32,Math.PI,Math.PI),[x,y-.006,z],c)
    box([x,y+.013,z],[r*2,.038,.00045],c)
  }
  bead([x,y-.03,3.398],[.013,.006,.0006],black)
  for(const s of [-1,1]){
    screw(x+s*.042,y-.041,3.397,s*.72)
    bead([x+s*.039,y,3.397],[.004,.004,.001],black)
  }
  screw(x,y+.053,3.397,1.44)
  const cy=y+.185
  rod([x,cy,3.392],[x,cy,3.395],.052,black,0,48)
  rod([x,cy,3.395],[x,cy,3.397],.049,nickel,0,48)
  for(const s of [-1,1]){
    screw(x,cy+.04*s,3.397,s*1.1)
    bead([x+s*.01,cy+s*.017,3.397],[.005,.005,.0007],0x554f43)
  }
  for(const u of [-.019,0,.019]){
    bead([x+u,cy,3.397],[.008,.008,.0009],0x726153)
    rod([x+u,cy,3.397],[x+u,cy,3.3985],.006,0x100e0b)
  }
  // The exterior wood and interior enamel belong to the same swinging leaves.
  const paint=0xeee9de,trim=0xd8d2c6,steel=0x706256
  const glass=canvas(256,220,(g,w,h)=>{
    const rand=seed(94)
    g.fillStyle='#deeffa';g.fillRect(0,0,w,h)
    g.filter='blur(4px)';g.fillStyle='#93aec2'
    for(let i=0;i<3;i++)g.fillRect(i*89+38,0,6,h)
    g.fillRect(0,46,w,6);g.filter='none'
    for(let i=0;i<13000;i++){
      g.fillStyle=rand()>.5?'#fff3':'#85a5b81a'
      g.fillRect(rand()*w,rand()*h,2,4)
    }
  })
  for(const s of [-1,1]){
    attach(s<0?'left':'right')
    const u=1.618+.465*s
    box([u,3.405,.105],[.894,.023,.142],trim,0,.004)
    box([u,3.407,1.823],[.928,.029,.074],paint,0,.006)
    box([1.618+s*.007,3.395,.923],[.005,.005,1.783],steel)
    box([u,3.406,1.437],[.39,.024,.344],steel)
    face([u,3.421,1.437],.339,.297,Math.PI,glass,5.5)
    for(const d of [-1,1]){
      box([u+.187*d,3.423,1.437],[.038,.038,.37],paint,0,.003)
      box([u,3.423,1.437+.165*d],[.34,.038,.032],paint,0,.003)
      rod([u+.21*s,3.439,1.417+d*.096],[u+.21*s,3.439,1.457+d*.096],.006,trim)
      for(let j=-2;j<=2;j++)bead([u+.151*j,3.395,1.437+d*.219],.0065,trim)
    }
    box([u-.19*s,3.448,1.44],[.085,.013,.014],steel,0,.002)
    box([1.618+s*.037,3.42,.88],[.067,.037,.089],trim,0,.005)
    if(s<0)rod([1.58,3.414,.05],[1.58,3.414,1.78],.008,paint)
    else line([[1.655,3.44,.88],[1.655,3.49,.88],[1.766,3.49,.868]],.013,steel)
    for(const z of [.064,.375,1.67,1.757])box([1.618+.04*s,3.426,z],[.046,.026,.024],trim,0,.004)
  }
  attach('')
  for(let i=0;i<3;i++){
    const r=.939+i*.02,h=1.837
    const arch=Array.from({length:51},(_,j)=>[1.618+r*Math.cos(j*Math.PI/50),3.454,h+(.332+i*.019)*Math.sin(j*Math.PI/50)])
    line(arch,.015,i===1?trim:paint,0,76)
    for(const end of [arch[0],arch[50]])rod(end,[end[0],end[1],.01],.015,paint)
  }
}
