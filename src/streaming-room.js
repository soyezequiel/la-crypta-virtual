import * as T from 'three'
import {fixture,steel,walnut,fabric,led} from './pieces'
import {canvas} from './fittings'
import {portable} from './loose-props.js'
import {studioFloor,studioMonitors} from './monitor-layout.js'

const {PI,sin,cos}=Math
const black=0x15161a, graphite=0x303138, white=0xf4f1e9, chrome=0xcacacc, oak=0x874326
const foam=27, worn=28, backdrop=29, film=30

// Printed seal on the interview table. Its top points at the host, towards -X.
function tableSeal(){
  return canvas(1024,1024,c=>{
    c.translate(512,512)
    c.fillStyle=c.strokeStyle='#fff5dc'
    c.textAlign='center'
    c.textBaseline='middle'
    c.lineWidth=10
    for(const r of [496,476,454,261]){
      c.beginPath();c.arc(0,0,r,0,2*PI);c.stroke()
    }
    function line(x,y,u,v){
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
    }
    function arc(text,r,span,size){
      c.font='900 '+size+'px Arial'
      const step=span/c.measureText(text).width
      let angle=-span/2
      for(const ch of text){
        const w=c.measureText(ch).width*step
        c.save()
        c.rotate(angle+w/2)
        c.fillText(ch,0,-r)
        c.restore()
        angle+=w
      }
    }
    arc('CONSTRUYENDO EL CAMINO HACIA',401,2.63,44)
    arc('LA HIPER₿ITCOINIZACIÓN',319,2.56,47)
    arc('BITCOIN: A PEER-TO-PEER',-316,-2.59,43)
    arc('///// ELECTRONIC CASH SYSTEM /////',-399,-2.66,44)
    for(const side of [-1,1]){
      for(const h of [-1,1])line(side*256,h*46,side*446,h*80)
      c.font='900 36px Arial'
      c.fillText(side<0?'SINCE':'MADE',side*357,-21)
      c.fillText(side<0?'2022':'IN ARG',side*357,21)
    }
    for(const s of [-1,1]){
      line(-158,s*158,158,-s*158)
      c.font='bold 147px "Segoe UI Symbol",Arial'
      c.fillText('₿',s*149,0)
      c.save();c.translate(0,s*148)
      c.beginPath();c.arc(0,0,61,PI,2*PI);c.fill()
      c.fillRect(-61,-1,63,52)
      for(let i=0;i<3;i++)c.fillRect(0,5+19*i,61,11)
      c.restore()
    }
  })
}

// Each absorber is a solid backing and ten triangular foam ridges.
// Set their orientation in wall coordinates, including the end caps.
function treatment({add},x,y,z,angle,vertical,size=.46){
  const h=size/2,step=size/10
  const profile=new T.Shape()
  profile.moveTo(-h,0)
  for(let i=0;i<10;i++){
    profile.lineTo(-h+(i+.5)*step,.047)
    profile.lineTo(-h+(i+1)*step,0)
  }
  profile.lineTo(h,-.009);profile.lineTo(-h,-.009)
  const g=new T.ExtrudeGeometry(profile,{depth:size,bevelEnabled:false}).translate(0,0,-h)
  if(!vertical)g.rotateY(PI/2)
  add(g.rotateZ(angle),[x,y,z],0x212126,foam)
}

function walls(f){
  const {box,rod,tube}=f
  box([.327,10.804,1.087],[.016,4.17,2.14],0x41403d,0,backdrop)
  for(const [z,h,w] of [[.059,.118,.03],[.122,.015,.038],[2.108,.087,.044]])
    box([.348,10.803,z],[w,4.168,h],white,.003)
  for(let i=0;i<4;i++)treatment(f,.346,12.596,.398+.46*i,-PI/2,i%2)
  for(let i=0;i<3;i++)treatment(f,.346,9.01,.415+.46*i,-PI/2,i%2)
  treatment(f,.346,9.47,.415,-PI/2,false)
  for(let i=0;i<3;i++)for(let j=0;j<2;j++)
    treatment(f,3.925,10.89+.44*i,1.277+.44*j,PI/2,(i+j)%2,.44)
  for(const [i,j] of [[0,1],[0,2],[1,1],[2,1],[2,0]])
    treatment(f,2.82-.394*i,8.73,1.106+.394*j,0,(i+j)%2,.394)
  // Repaint the wall behind the cabinet, including the patch previously
  // occluded by the file shelves in the original light map.
  box([2.13,8.706,1.083],[3.607,.022,2.149],0xe5e2dd)
  box([2.13,8.729,2.111],[3.60,.023,.039],0x643723,0,walnut)
  box([2.113,10.803,2.162],[3.577,4.139,.012],0xe9e7e1)
  // Light rails, conduit, sill and metal grille at the courtyard window.
  for(const x of [.67,.99,1.31,1.63]){
    box([x,11.235,2.112],[.038,2.85,.045],white,.003)
    box([x,11.235,2.09],[.023,2.84,.005],0xdedee1)
  }
  for(const y of [10.15,11.15,12.28])box([1.15,y,2.147],[1.62,.055,.031],0xc6c5c2)
  box([1.64,12.75,.25],[2.075,.168,.50],0xe7e5df)
  box([1.64,12.744,.514],[2.094,.205,.034],white,.005)
  for(const x of [.682,1.32,1.96,2.598]){
    box([x,12.79,1.047],[.062,.094,1.064],white,.003)
    for(const s of [-1,1])box([x+s*.026,12.738,1.047],[.009,.016,1.072],0xd8d6cc)
  }
  for(const x of [1.32,1.96]){
    rod([x,12.74,1.04],[x,12.69,1.04],.011,chrome,steel)
    rod([x,12.69,1.04],[x-.073,12.69,1.02],.008,chrome,steel)
  }
  for(let i=0;i<16;i++)rod([.75+i*.119,12.84,.53],[.75+i*.119,12.84,1.618],.004,graphite,steel,6)
  for(const z of [.67,.88,1.09,1.30,1.51])rod([.71,12.84,z],[2.57,12.84,z],.005,graphite,steel,6)
  tube([[.57,12.682,2.13],[.573,12.66,1.95],[.54,12.67,1.68],[.62,12.68,1.21],[.61,12.64,.45]],.006,white)
  box([.556,12.667,1.77],[.035,.034,.074],white,.005)
  box([3.903,10.27,.19],[.066,.158,.084],white,.003)
  box([.381,9.64,.086],[.064,.23,.097],white,.004)
  // Leaning whiteboard with the studio notes.
  box([3.829,10.725,.374],[.025,.91,.735],0xecebe4)
  for(const y of [10.27,11.18])box([3.83,y,.375],[.033,.016,.75],chrome,0,steel)
  for(const z of [.012,.744])box([3.83,10.725,z],[.033,.935,.017],chrome,0,steel)
  for(let i=0;i<11;i++){
    for(let j=0;j<5;j++){
      const a=10.36+.135*j
      if((i+j)%4)rod([3.815,a,.665-.048*i],[3.815,a+.064+.037*sin(j+i),.668-.048*i],.002,i%4?graphite:0x347695,0,5)
    }
  }
  f.build()
}

function ringLight(f,x,y,z,angle,r){
  const {rod,add,box,tube}=f
  const p=(u,v,w)=>[x+u*cos(angle)-v*sin(angle),y+u*sin(angle)+v*cos(angle),w]
  for(let i=0;i<3;i++){
    const a=2*PI*i/3
    rod(p(0,0,.354),p(.237*cos(a),.237*sin(a),.012),.012,black)
    rod(p(0,0,.109),p(.172*cos(a),.172*sin(a),.11),.005,graphite)
  }
  rod(p(0,0,.059),p(0,0,z-r),.012,black)
  for(const h of [.122,.354,.84,z-r-.045]){
    rod(p(0,0,h),p(0,0,h+.039),.019,graphite)
    rod(p(0,0,h+.019),p(.038,0,h+.019),.006,chrome,steel)
  }
  for(const [d,col,k] of [[.009,black,0],[-.006,0xfff9ef,led]]){
    add(new T.TorusGeometry(r,.014,8,48).rotateX(PI/2).rotateZ(angle),p(0,d,z),col,k)
  }
  rod(p(0,0,z-r),p(0,0,z),.008,black)
  box(p(0,0,z-.041),[.049,.038,.05],0xe8d7ad,.005)
  add(new T.BoxGeometry(.089,.039,.029).rotateZ(angle),p(0,0,z),black)
  rod(p(0,0,z),p(0,-.026,z),.011,0x334459,steel)
  tube([p(.068,0,z-r),p(.098,0,z-.29),p(.08,.03,.85),p(0,0,.69),p(.024,0,.31),p(.088,0,.01)],.004,black)
}

function strip({box,tube},x,y,z){
  box([x,y,z+.019],[.083,.311,.038],0xf8e4b1,.009)
  for(let i=0;i<4;i++){
    const v=y-.096+i*.061
    box([x,v,z+.062],[.057,.052,.06],black,.004)
    tube([[x,v,z+.09],[x-.011,v,z+.139],[x-.087,v+.055,z+.108],[x-.102,v+.05,z+.012],[x-.162,v-.11,z+.006]],.003,black)
  }
}

function interview(f){
  const {box,add,rod,tube}=f
  box([1.32,11.29,.747],[.76,2.30,.038],0x292629,.007,worn)
  for(const y of [10.24,12.34]){
    for(const x of [1.02,1.62])box([x,y,.365],[.038,.038,.73],black)
    for(const z of [.18,.7])box([1.32,y,z],[.60,.032,.04],black)
  }
  for(const x of [1.02,1.62])box([x,11.29,.707],[.032,2.12,.042],black)
  add(new T.PlaneGeometry(.734,.734).rotateZ(PI/2),[1.32,11.34,.7666],0xfff9ee,0,tableSeal())
  // Curved rattan back with a double bentwood rim.
  for(const x of [.497,.855])for(const y of [10.995,11.36])
    rod([x,y,.018],[x,y,.467],.019,oak,walnut)
  box([.675,11.177,.462],[.438,.427,.069],0xbf6642,.033,fabric)
  const back=new T.Shape()
  back.moveTo(-.195,0);back.lineTo(-.195,.28)
  back.absarc(0,.28,.195,PI,0,true);back.lineTo(.195,0)
  add(new T.ExtrudeGeometry(back,{depth:.033,bevelEnabled:false}).rotateX(PI/2).rotateZ(PI/2),
    [.443,11.177,.465],0xe68b59,fabric)
  for(const r of [.20,.218]){
    const path=[[.46,11.177-r,.44]]
    for(let i=0;i<=14;i++)path.push([.46,11.177-r*cos(i*PI/14),.745+r*sin(i*PI/14)])
    path.push([.46,11.177+r,.44])
    tube(path,.013,oak,walnut,28)
  }
  for(const y of [10.474,12.107]){
    const path=[[1.103,y-.16,.771],[1.426,y,.771],[1.103,y+.16,.771]]
    tube(path,.006,0xd97552,0,26,6,true)
  }
  strip(f,1.51,11.918,.766)
  tube([[1.51,12.067,.789],[1.669,12.138,.78],[1.707,12.146,.773],[1.72,12.154,.722],[1.77,12.26,.07],[1.84,12.37,.01],[2.43,12.452,.015],[2.576,12.315,.011],[2.683,12.121,.019],[2.733,11.894,.16]],.006,white,0,48)
  tube([[1.524,11.836,.774],[1.303,11.693,.775],[1.324,11.372,.775],[1.619,11.224,.775],[1.676,11.047,.772],[1.733,11.027,.586],[1.792,10.915,.01]],.003,black)
  ringLight(f,.676,9.757,1.39,2.29,.143)
  ringLight(f,.692,12.47,1.34,.29,.137)
  ringLight(f,.931,12.52,1.51,.64,.126)
  f.build()
}

function operatorSeat({rod,box,oval,tube,add}){
  const x=3.524,y=11.90
  for(let i=0;i<5;i++){
    const a=i*2*PI/5,dx=cos(a),dy=sin(a)
    tube([[x,y,.143],[x+.153*dx,y+.153*dy,.121],[x+.286*dx,y+.286*dy,.069]],.017,chrome,steel,8)
    rod([x+.286*dx,y+.286*dy,.034],[x+.286*dx,y+.286*dy,.077],.015,graphite)
    oval([x+.286*dx,y+.286*dy,.034],[.038,.031,.034],black)
  }
  rod([x,y,.085],[x,y,.45],.036,graphite)
  box([x,y,.458],[.473,.516,.101],black,.047,fabric)
  box([x+.213,y,.752],[.078,.46,.564],graphite,.038,fabric)
  box([x+.17,y,.792],[.023,.39,.431],0x191b21,.011,fabric)
  for(const s of [-1,1]){
    const v=y+.258*s
    tube([[x+.09,v,.459],[x+.18,v,.606],[x+.113,v,.688],[x-.118,v,.662],[x-.036,v,.446]],.021,graphite)
  }
  // Collapsible reflector in a black cover behind the operator.
  const bag=new T.SphereGeometry(1,64,24)
  const p=bag.attributes.position
  for(let i=0;i<p.count;i++){
    const a=Math.atan2(p.getY(i),p.getX(i)),r=1+.013*cos(a*15)
    p.setXYZ(i,p.getX(i)*r,p.getY(i)*r,p.getZ(i)*(.86+.105*sin(51*a)+.12*cos(83*a)))
  }
  bag.scale(.619,.619,.08).rotateX(PI/2).computeVertexNormals()
  add(bag,[3.269,12.718,.63],0x11131a,film)
  box([3.676,12.65,.995],[.072,.006,.035],0xcccccb)
}

function monitor({box,rod,add,tube},x,y,angle,arm){
  const p=(u,v,h)=>[x+u*cos(angle)-v*sin(angle),y+u*sin(angle)+v*cos(angle),h]
  const part=(u,v,h,w,d,t,col,k=0)=>add(new T.BoxGeometry(w,d,t).rotateZ(angle),p(u,v,h),col,k)
  part(0,0,1.139,.048,.529,.316,arm?0x48474a:0x242429)
  part(.026,0,1.139,.007,.526,.314,black)
  part(.031,0,1.143,.004,.504,.284,0x10131a,film)
  part(-.027,0,1.133,.018,.298,.193,graphite)
  for(let i=-10;i<=10;i++)part(-.037,.012*i,1.207,.003,.006,.027,black)
  part(-.038,0,1.136,.006,.11,.11,black)
  for(const s of [-1,1])for(const t of [-1,1]){
    rod(p(-.041,s*.047,1.137+t*.047),p(-.046,s*.047,1.137+t*.047),.006,chrome,steel,8)
  }
  if(arm){
    const base=[2.921,11.078]
    rod([...base,.699],[...base,1.253],.019,black)
    box([...base,.768],[.074,.07,.056],black,.006)
    for(const h of [1.043,1.125]){
      rod([...base,h],p(-.167,0,h),.015,black)
      rod(p(-.167,0,h),p(-.055,0,1.136),.015,graphite)
    }
    rod(p(-.167,0,1.02),p(-.167,0,1.152),.023,black)
  }else{
    part(-.094,0,.778,.186,.237,.012,graphite)
    part(-.133,0,.956,.058,.066,.351,graphite)
    part(-.081,0,1.13,.096,.065,.056,black)
  }
  tube([p(-.04,.10,1.063),p(-.109,.077,.962),p(-.134,.153,.781),[2.703,11.679,.782],[2.685,11.452,.779],[2.59,11.443,.718],[2.576,11.39,.41],[2.63,11.56,.351]],.004,black)
}

function fan({rod,add,oval,box}){
  const x=3.055,y=12.407,z=1.042
  box([x,y,.785],[.24,.165,.032],graphite,.012)
  rod([x,y,.79],[x,y,z],.023,graphite)
  rod([x,y-.04,z],[x,y+.105,z],.051,black)
  for(let i=1;i<=6;i++)add(new T.TorusGeometry(.026*i,.0024,5,36).rotateX(PI/2),[x,y-.042,z],black)
  for(let i=0;i<24;i++){
    const a=i*PI/12
    rod([x,y-.046,z],[x+.156*cos(a),y-.042,z+.156*sin(a)],.0019,graphite,0,5)
    if(i%8===0)oval([x+.084*cos(a),y-.017,z+.084*sin(a)],[.059,.012,.058],0x32333b)
  }
}

function ptz({rod,box,tube}){
  // Pan/tilt head on a short shelf aimed across the room at the interview chair.
  box([2.62,11.232,.953],[.041,.04,.449],black)
  box([2.733,11.232,.717],[.266,.053,.029],black)
  box([2.835,11.232,.744],[.043,.053,.097],graphite)
  tube([[2.686,11.197,1.168],[2.689,11.175,1.157],[2.681,11.196,.997],[2.647,11.218,.751],[2.681,11.322,.518],[2.702,11.405,.485]],.006,black)
  box([2.62,11.232,1.177],[.265,.342,.021],graphite,.007)
}

function portableCamera(scene,home){
  const name='Cámara de streaming'
  const kit=fixture(scene,home,name,[0,0,0],0,10,[.995,.974,.968],[.56,.452,.385])
  kit.box([0,0,-.06],[.152,.186,.056],black,.017)
  for(const y of [-.07,.07])kit.box([-.012,y,.004],[.091,.029,.117],graphite,.014)
  kit.box([-.01,0,.033],[.133,.113,.109],graphite,.039)
  for(const [x,r,c,k] of [[-.072,.05,black,0],[-.097,.042,chrome,steel],[-.105,.035,0x16263a,film]]){
    kit.rod([x+.013,0,.033],[x-.013,0,.033],r,c,k,24)
  }
  for(let i=0;i<3;i++)kit.box([.078,-.055+.018*i,-.058],[.003,.008,.004],0x9ddb76,led)
  const camera=portable(scene,home,kit,name,[2.614,11.232,7.36],0,.176,.076,.58,'metal')
  camera.shape.push([.033,.041,0,-.079])
}

function consoleDesk(f){
  const {box,add,rod,oval,tube}=f
  operatorSeat(f)
  // Rounded writing surface and the narrower lip under the veneer.
  const top=new T.Shape()
  top.moveTo(3.306,12.599)
  top.bezierCurveTo(2.825,12.625,2.529,12.357,2.529,11.824)
  top.bezierCurveTo(2.529,11.362,2.696,11.012,3.176,11.012)
  top.bezierCurveTo(3.718,11.012,3.681,11.388,3.346,11.535)
  top.bezierCurveTo(3.159,11.663,3.196,12.153,3.334,12.312)
  top.quadraticCurveTo(3.502,12.583,3.306,12.599)
  add(new T.ExtrudeGeometry(top,{depth:.032,bevelThickness:.005,bevelSize:.005,bevelSegments:2}),
    [0,0,.735],0x79412a,walnut)
  const edge=top.getPoints(16).slice(0,-1).map(p=>[p.x,p.y,.741])
  tube(edge,.007,0x452719,walnut,90,6,true)
  for(const y of [11.25,12.379])box([3.056,y,.373],[.524,.046,.727],oak,.005,walnut)
  box([2.845,11.823,.421],[.041,1.134,.617],0x733e26,.004,walnut)
  box([2.725,11.645,.281],[.221,.491,.515],black,.016)
  for(const z of [.185,.388]){
    add(new T.TorusGeometry(.081,.004,6,36).rotateX(PI/2),[2.725,11.396,z],0x3732df,led)
    for(let i=-3;i<=3;i++)box([2.725,11.391,z+.019*i],[.17,.004,.007],black)
  }
  for(const params of studioMonitors)monitor(f,...params)
  fan(f)
  ptz(f)
  // Double spring arm clamped to the far side, with the mic lead looped over the elbow.
  const pivot=[2.582,12.037,.78],joint=[2.619,12.121,1.188],end=[2.973,12.183,1.346]
  box(pivot,[.063,.059,.081],black,.005)
  for(const a of [0,.037]){
    const elbow=[joint[0]+a,joint[1],joint[2]-a]
    rod([pivot[0]+a,pivot[1],pivot[2]],elbow,.01,black)
    rod(elbow,[end[0],end[1],end[2]-a],.01,black)
  }
  rod(joint,[2.653,12.121,1.151],.021,graphite)
  rod(end,[3.078,12.117,1.278],.026,black)
  oval([3.082,12.117,1.277],[.045,.041,.04],graphite,fabric)
  tube([pivot,[2.596,12.114,1.111],joint,[2.825,12.148,1.332],[3.017,12.189,1.391],end],.004,black)
  box([3.079,11.846,.784],[.147,.406,.023],graphite,.006)
  for(let j=0;j<14;j++)for(let i=0;i<5;i++)
    box([3.024+i*.027,11.67+j*.027,.799],[.022,.023,.01],black)
  oval([3.102,12.171,.792],[.053,.036,.022],black)
  box([3.31,11.348,.788],[.289,.231,.028],graphite,.009)
  box([3.318,11.346,.806],[.277,.221,.009],0x38383b,.004)
  // Desk flag, cut tape, marker, mint scissors and a packet beside the clamp.
  const flag=new T.PlaneGeometry(.156,.102,16,4),p=flag.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)+.078
    p.setXYZ(i,u*.88,.5*u+.019*sin(46*u),p.getY(i)-u*.146)
  }
  flag.computeVertexNormals()
  const colors=canvas(240,160,c=>{
    c.fillStyle='#70c5ee';c.fillRect(0,0,240,160)
    c.fillStyle='#fff';c.fillRect(0,53,240,54)
    c.fillStyle='#eead32';c.beginPath();c.arc(120,80,13,0,2*PI);c.fill()
    for(let i=0;i<24;i++){
      c.translate(120,80);c.rotate(PI/12);c.fillRect(-1,10,2,10);c.translate(-120,-80)
    }
  })
  add(flag,[3.292,11.102,.98],0xffffff,0,colors)
  rod([3.292,11.102,.785],[3.292,11.102,1.042],.003,white)
  for(let i=0;i<3;i++)box([3.292,11.102,.778+.011*i],[.073-.015*i,.067-.015*i,.011],0xdba365,.003,walnut)
  add(new T.TorusGeometry(.039,.009,6,24),[2.809,11.429,.784],0xe2ca9c)
  box([2.97,11.197,.791],[.076,.122,.038],0xffcf30,.006)
  box([2.97,11.197,.811],[.075,.042,.003],0xcd3844)
  for(const s of [-1,1]){
    add(new T.TorusGeometry(.017,.004,6,18),[3.134+s*.019,11.084,.778],0x70d3b7)
    rod([3.134+s*.016,11.1,.778],[3.134-s*.006,11.209,.779],.004,chrome,steel)
  }
  rod([3.163,11.173,.78],[3.24,11.242,.78],.006,black)
  f.lathe([3.15,11.011,.005],[[0,0],[.094,0],[.124,.285],[.113,.287],[.089,.014],[0,.014]],black)
  strip(f,2.229,10.956,.005)
  tube([[3.899,10.254,.178],[3.811,10.282,.019],[3.611,10.403,.013],[3.183,10.449,.01],[2.821,10.677,.01],[2.277,10.669,.01],[2.222,10.81,.022]],.008,white)
  tube([[2.211,11.094,.013],[2.264,11.269,.011],[2.452,11.189,.011],[2.618,11.403,.052],[2.605,11.535,.279]],.005,black)
  f.build()
}

function storage(f){
  const {box,rod,tube,lathe,add}=f
  // Low cabinet with one open door, packed leads and folded covers.
  box([2.088,8.956,.037],[1.534,.391,.074],0xb1aca1)
  for(const z of [.085,.474,.81])box([2.088,8.967,z],[1.604,.452,.033],white,.004)
  for(const x of [1.30,1.814,2.346,2.875])box([x,8.966,.446],[.027,.443,.734],white)
  for(const x of [2.08,2.615]){
    box([x,9.186,.447],[.526,.035,.75],white,.005)
    box([x+(x>2.5?-.217:.217),9.216,.647],[.016,.022,.126],chrome,.004,steel)
  }
  add(new T.BoxGeometry(.502,.034,.74).rotateZ(.51),[1.52,9.299,.447],white)
  for(const z of [.206,.59]){
    box([1.536,8.986,z],[.408,.331,.173],graphite,.012)
    box([1.533,9.155,z],[.124,.009,.031],chrome)
  }
  box([2.086,8.97,.839],[1.635,.48,.024],0xe6e0d8,.01,fabric)
  for(let i=0;i<5;i++){
    box([2.185+.027*cos(i*5),8.973,.894+i*.067],[.476,.368,.098],i>2?black:0x4e3735,.042,fabric)
  }
  for(const [x,z,col] of [[2.636,.935,black],[2.646,1.03,0xc03c3e],[1.479,.918,0xbb8b5c],[1.864,.92,0x438e98]]){
    box([x,8.965,z],[.313,.233,.133],col,.006)
    box([x,9.084,z],[.123,.005,.046],white)
  }
  for(let i=0;i<5;i++)add(new T.TorusGeometry(.116,.012,6,26).rotateX(i*.09),[1.744,9.047,1.027+.019*i],black)
  box([1.058,8.809,.51],[.41,.066,1.015],0xc08a52,.005,walnut)
  box([1.046,9.061,.161],[.398,.366,.318],0xb28354)
  lathe([.697,9.001,0],[[0,0],[.139,0],[.15,.377],[.161,.395],[.16,.411],[0,.411]],black)
  box([.69,8.999,.469],[.252,.251,.119],0x60596b,.032)
  box([.69,8.999,.532],[.27,.265,.043],0xf67728,.018)
  // Faint wall map propped against the sill behind the lights.
  const map=canvas(384,512,c=>{
    c.fillStyle='#8aa7b8';c.fillRect(0,0,384,512)
    c.fillStyle='#c6bea5'
    c.beginPath()
    for(const [x,y] of [[0,0],[248,0],[283,76],[234,129],[210,201],[96,241],[56,346],[0,349]])c.lineTo(x,y)
    c.fill()
    c.strokeStyle='#eae7d877'
    for(let i=-8;i<18;i++){
      c.beginPath();c.moveTo(i*26,0);c.lineTo(i*26+177,512);c.stroke()
      c.beginPath();c.moveTo(0,i*35);c.lineTo(384,i*35-134);c.stroke()
    }
    c.fillStyle='#f26148';c.font='900 45px Arial';c.fillText('URBAN',26,409);c.fillText('21',120,451)
  })
  box([1.491,12.634,.513],[.728,.021,.984],0xa6aaa2)
  add(new T.PlaneGeometry(.712,.951).rotateX(PI/2),[1.491,12.621,.515],0xffffff,0,map)
  for(const z of [.022,1.01])rod([1.116,12.621,z],[1.867,12.621,z],.012,graphite)
  f.build()
}

export function streamingRoom(scene,home){
  portableCamera(scene,home)
  // Match the survey coordinates and the floor used by tools/walk.py.
  for(const [name,model] of [['tratamiento acústico',walls],['mesa de entrevistas',interview],
    ['puesto de operación',consoleDesk],['guardado',storage]]){
    model(fixture(scene,home,'Streaming · '+name,[0,0,studioFloor],0,10,[.995,.974,.968],[.56,.452,.385]))
  }
}
