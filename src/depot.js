import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {fixture,steel,alloy,walnut,fabric,led,crystal} from './pieces'
import {depotMirror,depotSeats,depotSwing,depotHinge} from './depot-layout'
import {maps} from './prints'
import wallURL from './depot-walls.webp'
import shader from './depot.glsl?raw'

const {PI,sin,cos}=Math,tau=2*PI
const white=0xf3e9d9,black=0x191719,bronze=0x9a6031,oak=0x632e1e
const cloth=0xccac8e,stitch=0x9b7255,wall=11,check=12,tuft=13,satin=14
export const depotArt=()=>maps({walls:wallURL})

// The atlas holds three rectified wall surveys from 20261215_155401.mp4.
// Coordinates run left to right as seen from the centre of the room.
function room(f,art){
  const {box,add,rod,build}=f
  function paint(x,y,angle,w,start,width,h=2.9,z=0,cut=null){
    function patch(u,v,U,V){
      const panel=new T.PlaneGeometry(w*(U-u),h*(V-v))
      const uv=panel.attributes.uv
      for(let i=0;i<uv.count;i++){
        const a=u+(U-u)*uv.getX(i),b=v+(V-v)*uv.getY(i)
        uv.setXY(i,(start+1+(width-2)*a)/3328,.001+.998*b)
      }
      const shift=w*((u+U)*.5-.5)
      add(panel.rotateX(PI/2).rotateZ(angle),
        [x+shift*cos(angle),y+shift*sin(angle),z+h*(v+V)/2],white,wall,art)
    }
    if(!cut)return patch(0,0,1,1)
    const [l,b,r,t]=cut
    patch(0,0,l,1);patch(r,0,1,1);patch(l,0,r,b);patch(l,t,r,1)
  }
  box([5.251,6.535,-.005],[2.156,1.75,.016],white,0,check)
  box([5.25,6.535,2.884],[2.16,1.755,.031],white)
  const west=4.204,east=6.288
  paint(5.246,5.69,PI,2.086,0,1280)
  // The last strip of the side wall is hidden behind the open door in the scan.
  paint(west,6.337,PI/2,1.296,1280,1024)
  box([4.19,7.20,1.444],[.027,.431,2.886],white,0,wall)
  paint(east,6.529,-PI/2,1.682,2304,1024,2.685,-.027,[.525,.42,.794,.812])
  // Continue the reveal through the wall between the mural and the bedroom.
  for(const [a,b] of [[5.659,6.035],[6.487,7.41]])
    box([6.314,(a+b)/2,1.443],[.036,b-a,2.886],white,0,wall)
  for(const [a,b] of [[0,1.10],[2.152,2.886]])
    box([6.314,6.261,(a+b)/2],[.036,.452,b-a],white,0,wall)
  for(const [x,w] of [[4.599,.819],[6.132,.302]]){
    box([x,7.394,1.44],[w,.017,2.88],white,0,wall)
    box([x,7.377,.037],[w,.025,.074],0x70442e)
  }
  box([5.467,7.396,2.519],[1.09,.022,.741],white,0,wall)
  for(const x of [4.21,6.281])box([x,6.53,.032],[.013,1.704,.06],0x784831)
  box([5.246,5.696,.032],[2.079,.013,.06],0x784831)
  // A continuous rebate behind the hinges, flush with the packed jamb.
  box([5.018,7.368,1.019],[.047,.076,2.038],white,.002)
  for(const z of [.156,.973,1.768]){
    rod([depotHinge[0],depotHinge[1],z],[depotHinge[0],depotHinge[1],z+.103],.009,bronze,alloy)
    box([5.027,7.342,z+.052],[.031,.008,.095],bronze,.002,alloy)
  }
  // Casement, catches and the reveal on both sides.
  const y=6.261,z=1.10
  for(const s of [-1,1]){
    box([6.39,y+s*.231,z+.526],[.235,.026,1.08],white)
    box([6.39,y,z+.526+s*.53],[.235,.44,.022],white)
  }
  for(const side of [-1,1])box([6.269,y+side*.242,z+.52],[.057,.049,1.141],white,.003)
  for(const height of [z,z+.526,z+1.052])box([6.271,y,height],[.062,.479,.036],white,.003)
  box([6.236,y,z-.021],[.149,.55,.039],white,.003)
  for(let j=0;j<2;j++){
    const angle=j*.456
    const p=(u,v,d=0)=>[6.243-v*sin(angle)-d*cos(angle),y+u,z+.018+j*.526+v*cos(angle)-d*sin(angle)]
    const rail=(u,v,du,dv,depth,c=white,kind=0)=>
      add(new T.BoxGeometry(depth,du,dv).rotateY(-angle),p(u,v),c,kind)
    add(new T.PlaneGeometry(.419,.465).rotateY(PI/2).rotateX(PI/2).rotateY(-angle),
      p(0,.242),0xc7d9d9,crystal)
    for(const u of [-.209,0,.209])rail(u,.243,u?.027:.017,.491,.027)
    for(const v of [.013,.241,.477])rail(0,v,.431,v===.241?.016:.028,.027)
    for(const u of [-.146,.146]){
      rod(p(u-.026,0,.017),p(u+.026,0,.017),.007,bronze,alloy,8)
      if(j)rod(p(u*1.37,.291),[6.252,y+u*1.37,1.782],.008,white)
    }
    rail(0,.476,.052,.036,.044,bronze,alloy)
    add(new T.TorusGeometry(.018,.004,6,16).rotateY(-angle),p(0,.472,.038),0x4e331e,alloy)
  }
  build()
}

function door(f){
  // Offset the leaf from the hinge pin so the mouldings clear the jamb
  // when the door folds back against the wall.
  const at=([x,y,z])=>[x+.028,y,z]
  const box=(p,...args)=>f.box(at(p),...args)
  const oval=(p,...args)=>f.oval(at(p),...args)
  const rod=(a,b,...args)=>f.rod(at(a),at(b),...args)
  box([0,-.418,.549],[.041,.836,1.087],white,.003)
  for(const v of [-.045,-.791])box([0,v,1.549],[.05,.09,.955],white,.003)
  for(const [z,h] of [[.064,.112],[.427,.079],[1.06,.103],[1.982,.086]])box([0,-.418,z],[.053,.834,h],white,.004)
  f.add(new T.PlaneGeometry(.664,.859).rotateX(PI/2).rotateZ(PI/2),
    at([0,-.418,1.526]),0xc7d9d9,crystal)
  for(const u of [-.303,-.533])box([0,u,1.517],[.039,.027,.857],white,.003)
  box([0,-.418,1.524],[.041,.703,.027],white,.003)
  for(const s of [-1,1]){
    for(const [z,h] of [[.255,.213],[.734,.493],[1.521,.794]]){
      for(const d of [-1,1]){
        box([s*.026,-.418+d*.323,z],[.021,.024,h+.025],white,.003)
        box([s*.026,-.418,z+d*h/2],[.022,.667,.022],white,.003)
      }
    }
    rod([s*.022,-.767,.968],[s*.052,-.767,.968],.026,black,steel)
    rod([s*.045,-.767,.968],[s*.096,-.767,.968],.013,black,steel)
    rod([s*.096,-.767,.968],[s*.106,-.659,.968],.012,0xa08162,alloy)
    oval([s*.027,-.767,.895],[.008,.014,.027],black)
  }
  f.build(null,'storage')
}

function stand(f){
  const {box,lathe,rod,oval,add,tube}=f
  const x=6.085,y=5.878
  // Three tapered hardwood legs meet under a short black drum shade.
  for(let i=0;i<3;i++){
    const a=i*tau/3+.156
    const foot=new T.Vector3(x+.205*cos(a),y+.205*sin(a),.009)
    const top=new T.Vector3(x+.027*cos(a),y+.027*sin(a),1.186)
    const axis=top.clone().sub(foot)
    const g=new T.CylinderGeometry(.026,.016,axis.length(),4).rotateY(PI/4)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()))
    add(g,foot.lerp(top,.5).toArray(),0xac5933,walnut)
  }
  lathe([x,y,1.173],[[0,0],[.065,0],[.066,.019],[.015,.022],[.014,.095]],0xa65732,walnut)
  lathe([x,y,1.212],[[.17,0],[.161,.158],[.155,.158],[.164,0]],0x141217,fabric,56)
  lathe([x,y,1.215],[[.163,0],[.154,.151]],0xf1e1c8,0,56)
  oval([x,y,1.293],[.032,.032,.053],0xfbe0bc,led)
  for(const z of [1.212,1.37])add(new T.TorusGeometry(z>1.3?.159:.168,.004,6,52),[x,y,z],black)
  box([6.266,5.993,.871],[.034,.073,.098],white,.006)
  rod([6.242,5.993,.868],[6.201,5.993,.868],.015,white)
  tube([[6.202,5.994,.869],[6.183,5.997,.765],[6.105,5.931,.726],[6.032,5.88,.823],[6.068,5.903,1.183]],.004,white)

  const u=5.484,v=5.869,wood=0x56291a
  for(const dx of [-.152,.152])for(const dy of [-.137,.137]){
    const pos=[u+dx,v+dy,.005]
    lathe(pos,[[.014,0],[.019,.021],[.012,.041],[.011,.133],[.02,.151],[.013,.167],
      [.012,.232],[.019,.261],[.021,.271],[.012,.289],[.013,.386],[.021,.41],[.012,.426],
      [.015,.559],[.019,.569],[.018,.584],[.01,.603],[.014,.615],[0,.63]],wood,walnut,14)
    for(const z of [.065,.164,.28,.405,.57])rod([pos[0],pos[1],z],[pos[0],pos[1],z+.008],.021,wood,walnut)
    oval([pos[0],pos[1],.63],[.014,.014,.016],bronze,alloy)
  }
  for(const z of [.051,.171,.532])box([u,v,z],[.325,.29,.025],wood,.005,walnut)
  box([u,v,.493],[.302,.272,.057],wood,.005,walnut)
  for(const dx of [-.153,.153])box([u+dx,v,.558],[.014,.272,.056],wood,.005,walnut)
  box([u,v-.132,.564],[.313,.023,.066],wood,.004,walnut)
  rod([u,v+.136,.501],[u,v+.158,.501],.012,bronze,alloy)
  add(new T.TorusGeometry(.017,.003,6,20).rotateX(PI/2),[u,v+.157,.484],bronze,alloy)
  f.build()
}

function grid(columns,rows,at){
  const g=new T.PlaneGeometry(1,1,columns,rows),p=g.attributes.position
  for(let i=0;i<p.count;i++)p.setXYZ(i,...at(p.getX(i)+.5,p.getY(i)+.5))
  g.computeVertexNormals()
  return g
}

// Local front points down -Y. A staggered grid of buttons pulls the linen into
// diamond pleats. The carved rail follows the same crown as the upholstery.
function chair(f,id){
  const {box,lathe,add,tube,oval}=f
  for(const x of [-.249,.249])for(const y of [-.234,.233])
    lathe([x,y,.004],[[.023,0],[.026,.01],[.021,.025],[.015,.05],[.027,.073],[.031,.084],[.021,.102],[.035,.131],[.032,.168]],oak,walnut,14)
  box([0,.008,.209],[.627,.578,.157],0xa77c62,.04,fabric)
  const pad=new RoundedBoxGeometry(.446,.512,.143,3,.036),p=pad.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    p.setXYZ(i,x,y,z+.016-.123*(x*x+y*y))
  }
  pad.computeVertexNormals()
  add(pad,[0,-.069,.349],cloth,fabric)
  for(const z of [.293,.414]){
    const path=[]
    for(let i=0;i<32;i++){
      const a=i*tau/32,pow=t=>Math.sign(t)*Math.pow(Math.abs(t),.24)
      const x=.217*pow(cos(a)),y=.25*pow(sin(a))
      path.push([x,y-.069,z+.012-.123*(x*x+y*y)])
    }
    tube(path,.0029,stitch,fabric,48,5,true)
  }
  function back(u,t,pull=true){
    const x=(u-.5)*(.453+.133*t)
    const z=.342+t*(.749+.027*cos((u-.5)*tau)+.014*cos((u-.5)*tau*2))
    const a=5.75*(u-.5),b=(t-.133)*6.1
    const dx=a-.5*Math.round(b),r=Math.hypot(dx-Math.round(dx),b-Math.round(b))
    const fold=Math.min(Math.abs(sin(PI*(a+.5*b))),Math.abs(sin(PI*(a-.5*b))))
    const pinch=(.043*Math.exp(-r*r*14)+.011*Math.exp(-28*fold*fold))*Math.min(1,t*14,(1-t)*12)
    const y=.131+.109*t-.67*x*x-.013*sin(PI*t)
    return [x,y+(pull?pinch:0),z]
  }
  add(grid(68,66,back),[0,0,0],cloth,tuft)
  add(grid(20,18,(u,t)=>{
    const p=back(1-u,t,false)
    return [p[0],p[1]+.078,p[2]]
  }),[0,0,0],0xa8856c,fabric)
  for(let row=0;row<5;row++)for(let col=-3;col<=3;col++){
    const u=.5+(col+.5*row%1)/5.75,t=.133+row/6.1
    if(u<.04||u>.96)continue
    const [x,y,z]=back(u,t)
    oval([x,y-.011,z],[.011,.009,.011],0x85573e,fabric,0,8)
  }
  add(grid(24,4,(u,v)=>{
    const p=back(u,1,false)
    return [p[0],p[1]+.078*v,p[2]]
  }),[0,0,0],cloth,fabric)
  const edge=[]
  for(const u of [0,1]){
    add(grid(4,18,(v,t)=>{
      const p=back(u,t,false)
      return [p[0],p[1]+.078*v,p[2]]
    }),[0,0,0],stitch,fabric)
    const side=Array.from({length:10},(_,i)=>back(u,.282+i*.718/9,false))
    if(!u)edge.push(...side)
    else edge.push(...side.reverse())
    if(!u)for(let i=1;i<24;i++)edge.push(back(i/24,1,false))
  }
  tube(edge,.019,oak,walnut,64,10)
  tube(edge.map(([x,y,z])=>[x*.93,y-.002,z-.016]),.0034,stitch,fabric,55)
  for(let i=0;i<40;i++){
    const [x,y,z]=back((i+.5)/40,.966,false)
    oval([x,y-.002,z],[.004,.004,.004],bronze,alloy,0,6)
  }
  for(const s of [-1,1]){
    box([s*.263,-.011,.346],[.125,.542,.276],0xc4a084,.037,fabric)
    const point=(a,t)=>{
      const z=.516+.041*t+.072*t*t
      return [s*(.275+.072*cos(a)),-.297+.511*t,z+.083*sin(a)]
    }
    add(grid(24,16,(u,t)=>point(tau*u,t)),[0,0,0],cloth,fabric)
    for(const t of [0,1]){
      const v=point(0,t)
      oval([.275*s,v[1],v[2]],[.072,.023,.083],cloth,fabric,0,16)
    }
    const scroll=[[.298,.41],[.305,.442],[.283,.495],[.281,.538],[.263,.55],[.252,.539]]
    tube(scroll.map(([x,z])=>[s*x,-.309,z]),.021,cloth,fabric,18,9)
    tube(scroll.map(([x,z])=>[s*(x-.016),-.324,z]),.0028,stitch,fabric,16,5)
    tube(Array.from({length:14},(_,i)=>point(PI*.75,i/13)),.0026,stitch,fabric,18,5)
    tube([[.285*s,-.298,.411],[.293*s,-.274,.42],[.299*s,.077,.52],[.281*s,.195,.637]],.003,stitch,fabric)
  }
  f.build(null,null,id)
}

function mirrorTable(f){
  const {x,y,z,w,h}=depotMirror
  const {add,box,oval,tube}=f
  const dark=0x383341
  box([x,y,.254],[.36,.337,.501],black)
  for(let i=0;i<4;i++){
    const c=cos(i*PI/2),s=sin(i*PI/2)
    const cloth=grid(48,30,(u,t)=>{
      const v=2*u-1,corner=v**6
      const ripple=sin(13*u+3*t+2*i)+.53*sin(29*u-2*t)
      const drape=.198+.052*t*t+.018*t*ripple+.047*t*corner
      const side=v*(.197+.039*t*t+.065*corner*t)
      const height=.529-t*(.505+.102*corner)+.014*t*ripple
      return [x+c*side-s*drape,y+s*side+c*drape,Math.max(.011+.003*ripple,height)]
    })
    add(cloth,[0,0,0],dark,satin)
  }
  box([x,y,.517],[.399,.395,.032],dark,.013,satin)
  add(new T.CylinderGeometry(1,1,.035,56).rotateX(PI/2).scale(w/2+.016,h/2+.016,1),[x,y,z-.02],0x624637,walnut)
  const rim=(a,r=0)=>[x+(w/2+r)*cos(a),y+(h/2+r)*sin(a),z]
  for(const r of [.001,.014,.032])
    tube(Array.from({length:42},(_,i)=>rim(tau*i/42,r)),r===.014?.019:.005,r===.014?0x473124:bronze,alloy,72,7,true)
  // Enamel flowers and leaves on the oval metal bezel.
  const blooms=[0xbe5e46,0xe5c9a3,0xad2450,0xf0ae39,0xcb4944,0xe8a385]
  for(let i=0;i<36;i++){
    const a=tau*i/36
    const [u,v]=rim(a,.017)
    add(new T.SphereGeometry(1,8,5).scale(.019,.008,.006).rotateZ(a+.96),[u,v,z+.018],0x607346)
    for(let j=0;j<5;j++){
      const b=tau*j/5+a
      oval([u+.009*cos(b),v+.009*sin(b),z+.024],[.007,.007,.005],blooms[i%6],0,0,6)
    }
    oval([u,v,z+.026],[.006,.006,.005],bronze,alloy,0,6)
  }
  f.build()
}

export function depot(scene,home,art){
  const make=(name,pos=[0,0,0],angle=0)=>fixture(scene,home,name,pos,angle,12,[1,1,1],[1,1,1],shader)
  room(make('Depósito · murales y ventana'),art.walls)
  // The controller applies the delta from the open pose around this hinge.
  door(make('Depósito · puerta',depotHinge,depotSwing+PI/2))
  stand(make('Depósito · lámpara y mesa auxiliar'))
  mirrorTable(make('Depósito · espejo y paño'))
  for(const {id,name,pose:[x,y,angle]} of depotSeats)chair(make(name,[x,y,0],angle),id)
}
