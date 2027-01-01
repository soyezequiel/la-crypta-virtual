import * as T from 'three'
import {seed} from './artwork'

function parquet(kit){
  const turn=([x,y,z])=>[2.94-(y-10.8985),10.8985+(x-2.94),z]
  const box=(p,size,c,a=0,...rest)=>kit.box(turn(p),size,c,a+Math.PI/2,...rest)
  const bead=(p,[x,y,z],c)=>kit.bead(turn(p),[y,x,z],c)
  const rod=(a,b,...args)=>kit.rod(turn(a),turn(b),...args)
  const add=(g,p,c)=>kit.add(g.rotateZ(Math.PI/2),turn(p),c)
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
}

export function hardware(kit){
  parquet(kit)
  garage(kit)
  ivy(kit)
}

// Separate wood and enamel skins. Four strips surround each aperture, so
// both eyes, the depth pass and picking rays see the same opening.
function garage({add,attach,box,line,rod,bead}){
  const paint=0xece6db,trim=0xc9bfb0,iron=0x392f29
  const crown=x=>1.827+.323*Math.sqrt(Math.max(0,1-((x-1.618)/.93)**2))
  for(const s of [-1,1]){
    attach(s<0?'left':'right')
    const u=1.618+.464*s
    for(let i=0;i<8;i++){
      const x=u+(i-3.5)*.1155
      for(const [lo,hi] of i>=2&&i<=5?[[.032,1.473],[1.801,2.16]]:[[.032,2.16]]){
        const slab=(y,d,color,w)=>{
          // Leave the outer stop fixed. Bevel just the street side of
          // the meeting edges so their swept corners clear each other.
          const inner=s*(x-1.618)-w/2,outer=Math.min(.870,inner+w)
          const cx=1.618+s*(inner+outer)/2
          const g=new T.BoxGeometry(outer-inner,d,hi-lo,4,1,1),p=g.attributes.position
          for(let j=0;j<p.count;j++){
            const u=p.getX(j)
            if(s*(cx+u-1.618)<.003)p.setX(j,u+s*Math.max(0,(3.316-y-p.getY(j))*.078))
            if(hi===2.16&&p.getZ(j)>0)p.setZ(j,crown(cx+p.getX(j))-(hi+lo)/2)
          }
          g.computeVertexNormals()
          add(g,[cx,y,(lo+hi)/2],color)
        }
        slab(3.355,.078,paint,.1155)
        slab(3.277,.078,i%2?0x81472a:0x754026,.114)
        const seam=Math.min(x+.056,2.486)
        box([seam,3.395,(lo+Math.min(hi,crown(seam)))/2],[.0017,.003,Math.min(hi,crown(seam))-lo],trim)
      }
    }
    for(const t of [-1,1]){
      box([u+.216*t,3.319,1.637],[.044,.202,.38],trim,0,.004)
      box([u,3.319,1.637+.167*t],[.39,.202,.034],trim,0,.004)
      rod([u+.199*s,3.436,1.637+t*.112-.027],[u+.199*s,3.436,1.637+t*.112+.027],.009,iron)
      for(let j=-2;j<=2;j++)bead([u+.078*j,3.225,1.637+t*.175],.0065,iron)
    }
    for(const z of [.38,1.32]){
      box([u+.214*s,3.228,z],[.407,.019,.036],iron)
      for(const j of [0,1,2])bead([u+s*(.052+.167*j),3.216,z],.009,iron)
    }
    box([u-.026*s,3.406,.107],[.852,.026,.14],trim,0,.003)
    box([u-.026*s,3.406,1.854],[.858,.026,.05],trim,0,.003)
    box([1.618+s*.011,3.403,.951],[.014,.020,1.838],trim)
    for(const z of [.068,.356,1.836])box([1.618+.045*s,3.429,z],[.048,.02,.022],iron,0,.004)
  }
  attach('')
  for(const s of [-1,1]){
    const jamb=new T.BoxGeometry(.056,.036,1.94,5,1,1),p=jamb.attributes.position
    const x=1.618+s*.900
    for(let j=0;j<p.count;j++)if(p.getZ(j)>0)p.setZ(j,crown(x+p.getX(j))-.98)
    jamb.computeVertexNormals()
    add(jamb,[x,3.278,.98],trim)
  }
  for(let i=0;i<3;i++){
    const r=.938+i*.024
    const arch=Array.from({length:51},(_,j)=>[1.618+r*Math.cos(j*Math.PI/50),3.46+i*.007,1.837+(.334+i*.024)*Math.sin(j*Math.PI/50)])
    line(arch,.014,i===1?trim:paint,0,76)
    for(const end of [arch[0],arch[50]])rod(end,[end[0],end[1],.01],.014,i===1?trim:paint)
  }
}

function ivy({box,add,rod}){
  const random=seed(77)
  box([-.04,0,9.87],[.09,.93,19.74],0x555948)
  // Climbing stems and overlapping folded leaves, batched by floor.
  for(let i=0;i<11;i++){
    const y=-.48+.095*i
    rod([.016,y,.08],[.016,y,19.67],.012,0x394327,0,5)
    for(let j=0;j<207;j++){
      const z=.12+.095*j+random()*.065
      const g=new T.PlaneGeometry(.147,.195,2,1)
      g.attributes.position.setZ(1,.034);g.attributes.position.setZ(4,.028)
      g.rotateZ(random()*1.7-.85).rotateX(Math.PI/2).rotateZ(Math.PI/2+random()-.5)
      const depth=.16*Math.max(0,1-z/1.8)
      add(g,[.055+depth+random()*.044,y+random()*.086,z],[0x3a5928,0x486935,0x253f23,0x587941][j%4])
    }
  }
}
