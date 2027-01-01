import * as T from 'three'
import {fixture,walnut,fabric,alloy,led} from './pieces'
import finish from './pieces.glsl?raw'

// The six desk boards and the oak shelves span several packed house meshes.
// Move the shared vertices before the visibility and collision bounds are built.
export function fitBedroomFurniture({lo,size,leaf},hi,a){
  if(leaf||hi[0]<7.75||lo[0]>8.52||hi[1]<3.64||lo[1]>5.89||hi[2]<0||lo[2]>1.35)return
  for(let i=0;i<a.length;i+=10){
    const m=a[i+3]
    if(m!==19&&m!==20&&m!==39)continue
    const x=lo[0]+size[0]*a[i]/65535,y=lo[1]+size[1]*a[i+1]/65535,z=lo[2]+size[2]*a[i+2]/65535
    if(x<7.75||x>8.52||z<0)continue
    if(y>3.64&&y<4.01&&z<1.35&&m!==20){
      // Wall mount over the foot of the bed, with shallower shelves.
      a[i+1]=Math.round((3.562+.69*(y-3.649)-lo[1])*65535/size[1])
      a[i+2]=Math.round((1.20+.81*z-lo[2])*65535/size[2])
    }else if(y>4.25&&y<5.89&&z<.77&&m!==39){
      a[i+1]=Math.round((5.883+.69*(y-5.883)-lo[1])*65535/size[1])
    }
  }
}

const {sin,cos,abs,PI}=Math

function linenPress(scene,home){
  // The open side faces the aisle, leaving the end of the desk and the
  // inward swing of the court door clear. Local -Y points west.
  const {box,rod,tube,oval,build}=fixture(scene,home,'Dormitorio · ropa blanca y perchero',
    [8.261,6.188,0],-PI/2,13,[.65,.568,.465],[.38,.28,.21],finish,true)
  const oak=0x995536,rim=0x683923,brass=0xd6a466
  box([0,0,.055],[.51,.585,.11],rim,0,walnut)
  box([0,.302,1.14],[.53,.017,2.11],rim,0,walnut)
  for(const s of [-1,1]){
    box([s*.259,0,1.143],[.024,.619,2.114],oak,.003,walnut)
    box([s*.257,-.313,1.143],[.03,.013,2.114],rim,.003,walnut)
  }
  for(const z of [.113,.439,.75,1.887,2.204])
    box([0,0,z],[.526,.625,.027],oak,.003,walnut)
  for(const [i,c] of [0x3e7476,0xc2a077,0xf3dfb8].entries()){
    box([0,-.006,.171+i*.09],[.464,.551,.092],c,.036,fabric)
    box([0,-.279,.172+i*.09],[.411,.008,.008],0xe4ceb3,.003,fabric)
  }
  for(const z of [.56,2.009]){
    oval([0,-.006,z],[.242,.283,.113],0xfff8e5,fabric,0,18)
    tube(Array.from({length:24},(_,i)=>[.241*cos(i*PI/12),.279*sin(i*PI/12)-.006,z]),
      .004,0xd4bfa2,fabric,32,5,true)
  }
  rod([-.255,0,1.79],[.255,0,1.79],.014,brass,alloy)
  for(const x of [-.133,-.039,.126]){
    tube([[x,-.04,1.792],[x,-.014,1.821],[x,.025,1.808],[x,0,1.708]],.004,brass,alloy)
    for(const s of [-1,1])rod([x,0,1.718],[x,s*.214,1.617],.012,oak,walnut)
    rod([x,-.214,1.617],[x,.214,1.617],.007,oak,walnut)
  }
  build()
}

function extractor(scene,home){
  const part=name=>fixture(scene,home,'Pulmón · '+name,[9.49,3.49,2.02],0,13,[.82,.784,.735],[.38,.34,.3])
  const {add,rod,build}=part('extractor con rejilla')
  const frame=new T.Shape()
  frame.moveTo(-.241,-.241)
  frame.lineTo(.241,-.241).lineTo(.241,.241).lineTo(-.241,.241).closePath()
  const throat=new T.Path()
  throat.absarc(0,0,.203,0,2*PI,false)
  frame.holes.push(throat)
  add(new T.ExtrudeGeometry(frame,{depth:.181,bevelEnabled:false,curveSegments:24}).rotateX(PI/2),
    [0,.0905,0],0xbbb6a9,alloy)
  rod([0,-.04,0],[0,.04,0],.048,0x4b4e50,alloy,24)
  for(const s of [-1,1]){
    const y=s*.095
    for(const r of [.064,.11,.156,.204])
      add(new T.TorusGeometry(r,r>.2?.011:.003,6,44).rotateX(PI/2),[0,y,0],0xcccac3,alloy)
    for(let i=0;i<4;i++){
      const x=.204*cos(i*PI/4),z=.204*sin(i*PI/4)
      rod([-x,y,-z],[x,y,z],.003,0xcccac3,alloy,6)
    }
    for(const x of [-.211,.211])for(const z of [-.211,.211])
      rod([x,y*.94,z],[x,y,z],.009,0x585759,alloy,8)
  }
  build()
  const rotor=part('aspas del extractor')
  for(let j=0;j<6;j++){
    const a=j*PI/3
    rotor.add(new T.SphereGeometry(1,12,7).scale(.087,.012,.052).rotateX(.43).rotateY(-a-.25),
      [.106*cos(a),0,.106*sin(a)],0x39434a,alloy)
  }
  rotor.build()
  // The six blades share one draw and a fixed envelope for all angles.
  const {m,bounds,lo,hi}=home.clusters.at(-1)
  bounds.setFromCenterAndSize(m.position,new T.Vector3(.39,.08,.39))
  bounds.min.toArray(lo)
  bounds.max.toArray(hi)
  return (now,eye)=>{
    if(!m.visible||eye.distanceToSquared(m.position)>64)return false
    m.rotation.y=(now%2000)*PI/1000
    m.updateMatrix()
    return true
  }
}
function cloth(nx,ny,point){
  const g=new T.PlaneGeometry(1,1,nx,ny),p=g.attributes.position
  for(let i=0;i<p.count;i++)p.setXYZ(i,...point(p.getX(i)+.5,p.getY(i)*2))
  g.computeVertexNormals()
  return g
}

export function bedroom(scene,home){
  linenPress(scene,home)
  const spin=extractor(scene,home)
  // Local X runs from the headboard to the foot. The aisle is on +Y.
  const {box,add,rod,lathe,oval,tube,build}=fixture(scene,home,'Dormitorio · cama y mesa de luz',
    [6.52,4.11,0],0,13,[.35,.292,.235],[.165,.113,.091],finish,true)
  const wood=0x884628,trim=0x603821,brass=0xd69e54,sheet=0xfff6e4,teal=0x387276
  for(const y of [-.437,.437]){
    for(const x of [.099,1.95])box([x,y,.135],[.078,.078,.27],trim,.006,walnut)
    box([1.03,y,.245],[1.955,.075,.175],wood,.008,walnut)
  }
  box([1.032,0,.307],[1.91,.85,.043],trim,.004,walnut)
  box([1.99,0,.246],[.061,.96,.178],wood,.008,walnut)
  box([.036,0,.53],[.06,.994,.84],trim,.014,walnut)
  for(let i=-5;i<=5;i++)box([.072,.086*i,.701],[.024,.081,.441],wood,.006,walnut)
  box([.044,0,.946],[.089,1.01,.04],wood,.008,walnut)
  box([1.034,0,.421],[1.913,.937,.199],sheet,.045,fabric)

  // Two curved faces meet along a piped seam around the pillow.
  function pillow(u,v,side){
    const a=2*u-1,loft=Math.pow(Math.max(0,(1-a*a)*(1-v*v)),.44)
    const ripple=.005*sin(25*v+6*a)*a*a+.003*sin(33*a+3*v)*v*v
    return [.344+.217*a*(1-.065*v*v),.379*v*(1-.045*a*a),.59-.04*a+side*.096*loft+ripple]
  }
  for(const side of [-1,1])add(cloth(26,36,(u,v)=>pillow(u,side*v,side)),[0,0,0],sheet,fabric)
  for(const s of [-1,1]){
    tube(Array.from({length:15},(_,i)=>pillow(i/14,s,0)),.003,sheet,fabric)
    tube(Array.from({length:21},(_,i)=>pillow((s+1)/2,i/10-1,0)),.003,sheet,fabric)
  }

  // The same rounded overhang carries the quilt, folded cuff and woven throw.
  function drape(x,v){
    const t=Math.max(0,abs(v)-.72)/.28,a=Math.min(1,t*2.5)*PI/2
    const y=Math.min(abs(v),.72)*.62+.053*sin(a)+t*.009*sin(46*x)
    const z=.571-.054*(1-cos(a))-.259*Math.max(0,t-.4)
    const ripple=.005*cos(22*x+v*4)+.003*sin(36*x-v*6)+.002*cos(19*v+4*x)
    const seam=cos(PI*2*(x-.59)/.17)
    return [x,Math.sign(v)*y,z+ripple-.009*seam-.005*Math.max(0,seam)**6]
  }
  function cover(start,end,rise,color,n){
    add(cloth(n,48,(u,v)=>{
      const x=start+(end-start)*u+.013*sin(v*4+(start>1.4?1.5:.56))
      const p=drape(x,v)
      p[1]+=rise*v**5
      p[2]+=rise
      return p
    }),[0,0,0],color,fabric)
  }
  cover(.57,1.999,0,teal,112)
  cover(.555,.707,.009,sheet,12)
  cover(.691,.699,.011,teal,2)
  cover(1.48,1.898,.012,0xb45d36,32)
  for(const x of [1.51,1.53,1.827,1.847])cover(x,x+.009,.015,0xffdaa4,2)
  // Turn the hem under at the exposed ends of the duvet.
  for(const [end,h] of [[.555,.009],[1.999,0]]){
    add(cloth(5,48,(u,v)=>{
      const p=drape(end+.013*sin(v*4+(end>1?1.5:.56)),v)
      p[0]+=(end>1?1:-1)*.016*sin(PI*u)
      p[1]+=(h-.03*u)*v**5
      p[2]+=h-.064*u*(1-v**6)
      return p
    }),[0,0,0],end>1?teal:sheet,fabric)
  }

  build(null,null,'bed')
  // Nightstand with a recessed shelf, drawer and turned brass pull.
  for(const y of [.623,.997]){
    for(const x of [.069,.44])box([x,y,.269],[.042,.042,.538],trim,.004,walnut)
    box([.254,y,.454],[.39,.03,.16],wood,.004,walnut)
  }
  for(const h of [.123,.37,.551])box([.255,.81,h],[.474,.444,.033],wood,.006,walnut)
  box([.452,.81,.451],[.034,.328,.131],wood,.005,walnut)
  rod([.468,.81,.45],[.5,.81,.45],.009,brass,alloy)
  oval([.5,.81,.45],[.012,.019,.019],brass,alloy)
  const lamp=[.206,.82,.568]
  lathe(lamp,[[0,0],[.101,0],[.101,.012],[.086,.023],[.061,.028],[.019,.054],[.012,.08],[.012,.29]],brass,alloy,32)
  lathe(lamp,[[.147,.219],[.105,.402],[.101,.402],[.143,.219]],0xffcb83,led,48)
  for(const [r,h] of [[.147,.219],[.105,.402]])lathe(lamp,[[r+.001,h],[r+.001,h+.006]],brass,alloy)
  oval([.206,.82,.875],[.048,.048,.054],0xffe6a3,led)

  build(null,null,'nightstand')
  // Clothbound volumes on the lower oak shelf, with gilt bands on the spines.
  const covers=[0x984830,0xd6ac72,0x38625e,0x20404a,0xa56e38,0x783425,0x55736c]
  let x=1.665
  covers.forEach((color,i)=>{
    const w=.029+.011*(i%3),h=.217+.019*(i*3%5)
    box([x+w/2,-.424,1.349+h/2],[w-.001,.174,h],color,.003,fabric)
    for(const z of [.03,h-.043,h-.052])box([x+w/2,-.336,1.349+z],[w-.003,.002,.004],brass)
    x+=w
  })
  lathe([1.404,-.427,1.349],[[0,0],[.06,0],[.077,.055],[.069,.104],[.032,.151],
    [.032,.179],[.026,.179],[.025,.151],[.055,.083],[0,.053]],0x80a19a,0,32)
  build()
  return spin
}
