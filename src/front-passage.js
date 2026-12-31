import {WorldMaterial} from './world-material.js'
import * as T from 'three'
import {pane} from './window-panes.js'
import {faucet} from './plumbing.js'
import {fixture,steel,alloy,walnut,fabric,led} from './pieces'
import {crossTap} from './rear-bathroom'
import {porcelain} from './powder-room'
import shader from './rear-bathroom.glsl?raw'

const {PI,sin,cos}=Math
const white=0xf5f2ec,trim=0xece8dd,shadow=0xaba69c,iron=0x241e1c,bronze=0x9c784b
const cream=0xf4efe5,china=0xfffef8,black=0x151719,nickel=0xc2c6c3
const tile=12,terrazzo=13,frost=17,agedIron=18,wall=19

// Shared moulding profile on the tall leaves, overhead cupboards and jambs.
// Horizontal distance is measured along the face. Depth follows the normal.
function panels(f,origin,angle){
  const c=cos(angle),s=sin(angle)
  function point(u,d,z){return [origin[0]+u*c-d*s,origin[1]+u*s+d*c,z]}
  function board(u,d,z,w,t,h,color=white){
    f.add(new T.BoxGeometry(w,t,h).rotateZ(angle),point(u,d,z),color)
  }
  function frame(u,d,z,w,h){
    for(const [offset,width,depth,color] of [[0,.033,.008,shadow],[.002,.026,.013,trim],[.01,.01,.021,white],[-.016,.007,.009,white]]){
      for(const side of [-1,1]){
        board(u+side*(w/2+offset),d+depth/2,z,width,depth,h+width+2*offset,color)
        board(u,d+depth/2,z+side*(h/2+offset),w+width+2*offset,depth,width,color)
      }
    }
  }
  return {point,board,frame}
}

function leaf(f,bath){
  const width=bath?Math.hypot(.32,.852):.799
  const angle=bath?Math.atan2(-.852,.32):PI/2
  const {board}=panels(f,[0,0],angle)
  board(width/2,0,1.016,width,.04,2.023)
  for(const side of [1,-1]){
    const {point,frame,board}=panels(f,[0,0],angle+(side<0?PI:0))
    const mid=side*width/2,u=side*(width-.075)
    frame(mid,.02,.393,width-.182,.573)
    frame(mid,.02,1.348,width-.182,1.152)
    if(bath){
      f.rod(point(u,.02,1.024),point(u,.047,1.024),.029,iron,alloy,24)
      f.rod(point(u,.046,1.024),point(u,.083,1.024),.012,bronze,alloy)
      f.rod(point(u,.083,1.024),point(u-side*.109,.092,1.024),.014,bronze,alloy,16)
      f.oval(point(u-side*.108,.093,1.024),[.016,.016,.016],iron)
      f.oval(point(u,.021,.954),[.009,.009,.017],iron)
    }else{
      board(u,.029,.998,.059,.017,.246,iron)
      board(u,.061,1.039,.023,.072,.024,iron)
      board(u-side*.056,.093,1.039,.132,.024,.022,iron)
      f.rod(point(u,.038,.95),point(u,.041,.95),.012,black)
    }
    for(const z of [.19,.936,1.79])f.rod(point(0,.023,z),point(0,.023,z+.091),.007,trim)
  }
  f.build(null,bath?'bathA':'library')
}

function hallway(f){
  const {box,rod,oval,tube,add}=f
  // A continuous bank on the right and a smaller linen cupboard at the turn.
  function wardrobe(x,y,angle,span,count,upper){
    const {board,frame,point}=panels(f,[x,y],angle)
    const height=upper?2.786:2.177,w=(span-.09)/count
    board(0,-.025,height/2,span,.05,height,shadow)
    for(const side of [-1,1])board(side*(span/2-.023),.007,height/2,.046,.054,height,white)
    for(const [h,d,t] of [[.052,.03,.104],[height-.035,.044,.081],[height+.023,.061,.029],[height+.052,.077,.028]])
      board(0,.007,h,span+.016,d,t,trim)
    for(let i=0;i<count;i++){
      const u=(i+.5-count/2)*w,s=i%2?1:-1
      const sections=upper?[[.099,1.986],[2.034,2.711]]:[[.097,2.102]]
      for(const [bottom,top] of sections){
        const h=top-bottom,z=(bottom+top)*.5
        board(u,.012,z,w-.004,.026,h,white)
        if(upper||bottom>2)frame(u,.025,z,w-.105,h-.12)
        else{
          frame(u,.025,.425,w-.127,.505)
          frame(u,.025,1.407,w-.127,1.222)
        }
        const pull=u-s*(w/2-.042),hinge=u+s*(w/2-.008)
        const level=bottom>2?2.178:1.048
        for(const v of [bottom+.121,top-.129])rod(point(hinge,.036,v-.039),point(hinge,.036,v+.039),.006,0xc4bca9,steel)
        if(upper){
          rod(point(pull,.026,level),point(pull,.06,level),.006,iron,steel)
          oval(point(pull,.063,level),[.013,.013,.013],bronze,alloy)
          if(bottom<1){
            const keyZ=level-.076
            rod(point(pull,.026,keyZ),point(pull,.081,keyZ),.004,iron,steel)
            tube([point(pull,.08,keyZ),point(pull,.092,keyZ+.014),point(pull,.117,keyZ),
              point(pull,.092,keyZ-.014)],.003,iron,steel,12,6,true)
          }
        }else{
          board(pull,.034,level,.018,.021,.084,0xb6aa95)
          rod(point(pull,.051,level-.039),point(pull,.051,level+.039),.005,bronze,alloy)
        }
      }
    }
    if(upper)board(0,.017,2.01,span,.043,.046,white)
  }
  wardrobe(4.677,4.672,PI,3.144,4,false)
  wardrobe(4.344,3.61,0,1.172,2,true)
  box([4.654,4.714,1.565],[3.296,.022,3.124],white,0,wall)
  box([4.073,3.579,1.565],[1.925,.016,3.124],white,0,wall)
  box([6.17,3.579,1.565],[.281,.016,3.124],white,0,wall)
  box([4.644,4.136,3.11],[3.367,1.192,.016],white,0,wall)
  for(const [x,y,w] of [[4.013,3.598,2.0],[6.188,3.598,.24],[4.646,4.705,3.332]]){
    box([x,y,.063],[w,.032,.12],trim,.002)
    box([x,y,.127],[w,.039,.021],white,.004)
  }
  for(const [y,w] of [[3.595,.156],[4.623,.209]])
    box([3.019,y,1.514],[.027,w,3.023],white,0,wall)
  // Loose papers in two shallow trays and the labelled blue carton.
  for(let j=0;j<2;j++){
    const z=.025+j*.105
    box([3.279,3.686,z],[.417,.149,.017],0x7b736a,.004)
    for(let i=0;i<8;i++)add(new T.BoxGeometry(.382,.154,.01).rotateZ(.035*sin(42*i+j)),
      [3.278+.009*sin(i),3.687,z+.015+i*.01],i%3?0xeae7df:0xd8d2ca)
    for(const y of [3.611,3.757])box([3.279,y,z+.015],[.416,.006,.022],0x999388)
  }
  box([3.235,4.52,.086],[.35,.208,.165],0x163a74,.004)
  box([3.235,4.52,.167],[.36,.217,.031],0x204986,.004)
  box([3.411,4.52,.078],[.004,.111,.065],0xe3ded1)
  for(let i=0;i<3;i++)box([3.414,4.52,.065+i*.012],[.002,.069-i*.011,.002],0x6b625c)
  f.build()
}

function lining(f){
  const {box,rod}=f
  box([4.73,1.899,-.007],[3.162,3.038,.018],0x20242a,0,terrazzo)
  box([4.73,1.899,3.102],[3.175,3.053,.019],cream,0,wall)
  function tiled(x,y,w,d,h=2.02){
    box([x,y,h/2],[w,d,h],cream,0,tile)
    box([x,y,.056],[w+.006,d+.006,.113],black,.002)
    box([x,y,h+.022],[w+.012,d+.012,.044],black,.002)
    box([x,y,(3.098+h+.044)/2],[w,d,3.098-h-.044],white,0,wall)
  }
  tiled(6.292,1.897,.034,3.04)
  // Stop the tile lining at the two reveals. The tall window heads
  // retain a solid transom and the low lights keep their privacy glass.
  tiled(3.172,.834,.033,.873)
  tiled(3.172,2.934,.033,.953)
  tiled(3.659,.53,1.005,.033)
  tiled(6.065,.53,.477,.033)
  for(const [z,h,c,k] of [[.426,.852,cream,tile],[2.763,.675,white,wall]]){
    box([3.172,1.865,z],[.033,1.188,h],c,0,k)
    box([4.994,.53,z],[1.665,.033,h],c,0,k)
  }
  tiled(4.09,3.394,1.857,.036)
  tiled(6.18,3.394,.2,.036)
  box([5.549,3.4,2.575],[1.123,.03,1.031],white,0,wall)
  box([5.547,3.511,.009],[.925,.171,.018],0x67422c,.004,walnut)
  // Polish is interrupted by the metal drain and the exposed supply line.
  box([4.52,1.696,.0065],[.135,.135,.006],nickel,.002,steel)
  rod([4.52,1.696,.01],[4.52,1.696,.011],.057,black,0,24)
  for(let i=-4;i<=4;i++)box([4.52,1.696+.012*i,.012],[.118,.005,.003],nickel,0,steel)
  rod([6.251,.55,.176],[6.251,3.346,.176],.011,nickel,steel)
  for(const y of [.8,1.22,1.84,2.372,2.675])rod([6.271,y,.176],[6.223,y,.176],.019,nickel,steel)
  f.build()
}

function windows(f,scene,home){
  const {add,rod,box,oval}=f
  // The front window has separate arched transoms. The side casements
  // continue all the way to their pointed heads in a single pane.
  function bank(side){
    const count=side?2:3,w=side?.593:.553,span=w*count
    const {point,board,frame}=panels(f,side?[3.208,1.865]:[4.994,.567],side?-PI/2:0)
    const bottom=.899,top=2.616,rise=.135,r=w/2-.061
    board(0,-.019,2.637,span+.16,.035,.424,white)
    for(const s of [-1,1]){
      board(s*(span/2+.047),.021,1.835,.104,.131,1.932,white)
      for(let j=-1;j<=1;j++)board(s*(span/2+.047)+.026*j,.098,1.835,.011,.026,1.928,trim)
    }
    for(const [z,h,d] of [[.828,.046,.164],[.867,.046,.205],[top+.033,.065,.124],[top+.082,.035,.162],[top+.303,.043,.138],[top+.347,.05,.18]]){
      board(0,.03,z,span+.266,d,h,white)
    }
    board(0,0,top+.19,span+.158,.061,.212,trim)
    frame(0,.031,top+.193,span+.03,.143)
    for(let j=0;j<=count;j++){
      const u=(j-count/2)*w
      board(u,.026,(top+bottom)/2,.087,.097,top-bottom,white)
      for(const s of [-1,1])board(u+s*.035,.08,1.747,.011,.017,1.69,trim)
    }
    for(let i=0;i<count;i++){
      const u=(i+.5-count/2)*w
      const arch=t=>top-.042-rise*(1-Math.sqrt(Math.max(0,1-Math.abs(t))))
      const shape=new T.Shape()
      shape.moveTo(-r,2.425);shape.lineTo(r,2.425)
      for(let j=12;j>=-12;j--)shape.lineTo(j*r/12,arch(j/12))
      const transom=new T.ShapeGeometry(shape).rotateX(PI/2)
      if(side)transom.rotateZ(-PI/2)
      add(transom,point(u,.012,0),0xffffff,frost)
      const lower=new T.PlaneGeometry(2*r,.348).rotateX(PI/2)
      if(side)lower.rotateZ(-PI/2)
      add(lower,point(u,.012,1.073),0xffffff,frost)
      const center=point(u,.012,6.096+1.836)
      pane(scene,home,fixture,'front-'+Number(side)+'-'+i,center,side,2*r,1.178,9)
      for(const s of [-1,1]){
        board(u+s*(r+.007),.049,1.665,.021,.059,1.555,white)
        board(u+s*r,.033,1.666,.008,.019,1.548,black)
      }
      for(let j=-12;j<12;j++){
        const a=j/12,b=(j+1)/12
        for(const [h,d,R,color] of [[0,.034,.009,iron],[.019,.055,.018,white],[.041,.048,.009,trim]])
          rod(point(u+r*a,d,arch(a)+h),point(u+r*b,d,arch(b)+h),R,color,0,6)
      }
      for(let j=-1;j<=1;j++){
        const offset=j*r/2
        rod(point(u+offset,.037,bottom),point(u+offset,.037,arch(j/2)),.0036,black,0,6)
      }
      for(let j=1;j<=8;j++){
        const z=bottom+j*.177
        rod(point(u-r,.036,z),point(u+r,.036,z),.0037,black,0,6)
      }
      for(const z of side?[bottom]:[bottom,1.928]){
        board(u,.048,z,w-.036,.078,.066,white)
        board(u,.095,z-.019,w-.059,.018,.013,trim)
      }
      const s=i%2?1:-1
      rod(point(u+s*r,.056,1.415),point(u+s*r,.113,1.415),.016,iron,alloy)
      rod(point(u+s*r,.113,1.415),point(u+s*(r-.068),.124,1.341),.009,iron,alloy)
      oval(point(u+s*(r-.068),.124,1.341),[.012,.012,.012],bronze,alloy)
      rod(point(u-.058,.121,.915),point(u+.058,.121,.915),.009,nickel,steel)
      board(u,.107,.917,.042,.042,.032,bronze)
    }
  }
  bank(false);bank(true)
  box([5.16,.559,.416],[.635,.067,.82],0x3b3b38)
  for(const z of [.137,.709])rod([4.857,.653,z],[5.469,.653,z],.032,0x8e8a81,agedIron)
  for(let i=0;i<9;i++){
    const x=4.907+i*.064
    box([x,.664,.427],[.041,.146,.665],0xe2ddd1,.019,agedIron)
    if(i===0||i===8)box([x,.659,.068],[.032,.09,.12],cream,.013,agedIron)
  }
  for(const x of [4.82,5.502])box([x,.606,.404],[.052,.189,.811],cream,0,tile)
  // Hand towel and the recessed roll on either side of the radiator.
  for(const x of [5.57,6.048])box([x,.603,.752],[.043,.111,.041],black,.005)
  rod([5.57,.65,.753],[6.048,.65,.753],.012,black)
  const cloth=new T.PlaneGeometry(1,1,30,30),p=cloth.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i),t=Math.max(0,Math.abs(v)-.07)/.43
    const arc=Math.max(-1,Math.min(1,v/.07))*PI/2
    p.setXYZ(i,5.81+u*.305,.65+.023*sin(arc)+t*.016*sin(26*u+v),.753+.024*cos(arc)-t*(v>0?.35:.429)+.01*sin(u*12)*t)
  }
  cloth.computeVertexNormals()
  add(cloth,[0,0,0],0xc87539,fabric)
  box([4.462,.574,.622],[.162,.043,.138],trim,.005)
  box([4.462,.599,.622],[.143,.009,.119],0x6c655f)
  rod([4.398,.646,.622],[4.526,.646,.622],.011,iron,alloy)
  f.build()
}

function basin(f,scene,home){
  const {add,rod,oval,lathe,box,tube}=f
  const x=6.012,y=1.42
  // Square pedestal, deep rounded apron and a round bowl set into its flat top.
  add(porcelain([[x,y,.136,.141,.002,.43],[x,y,.142,.146,.03,.44],
    [x,y,.127,.135,.064,.5],[x,y,.078,.088,.125,.6],[x,y,.073,.075,.54,.67],
    [x,y,.101,.105,.654],[x,y,.164,.161,.689]]),[0,0,0],china)
  add(porcelain([[x,y,.012,.012,.632],[x,y,.182,.211,.657,.5],
    [x,y,.23,.287,.675,.38],[x,y,.247,.301,.704,.31],[x,y,.254,.306,.799,.34],
    [x,y,.251,.306,.824,.32],[x,y,.242,.301,.835,.33],[x,y,.222,.281,.834,.36],
    [x-.028,y,.186,.216,.829],[x-.028,y,.177,.205,.815],[x-.028,y,.161,.184,.757],
    [x,y,.129,.139,.707],[x,y,.071,.082,.681],[x,y,.001,.001,.68]]),[0,0,0],china)
  rod([x,y,.68],[x,y,.684],.026,nickel,steel,24)
  rod([x,y,.684],[x,y,.685],.017,black)
  for(const s of [-1,1]){
    const v=y+s*.151
    crossTap(f,6.205,v,.834)
    faucet(scene,home,s<0?'front-left':'front-right',[[6.205,v,6.988]],[6.099,v-s*.022,6.951],6.843)
    tube([[6.205,v,.877],[6.144,v,.883],[6.101,v-s*.022,.871],[6.099,v-s*.022,.855]],.011,nickel,steel,12,10)
    tube([[6.197,v,.704],[6.196,v,.54],[6.251,v,.496],[6.278,v,.509]],.009,nickel,steel)
  }
  tube([[6.09,y,.661],[6.117,y,.505],[6.169,y,.44],[6.215,y,.462],[6.246,y,.539],[6.289,y,.54]],.021,nickel,steel)
  // Leave a millimetre between the live pane and the backing.
  box([6.258,y,1.566],[.032,.775,.891],0x66665e,.005,steel)
  box([6.239,y,1.566],[.003,.759,.879],0x8c9c96)
  box([6.17,1.996,1.425],[.195,.242,.292],0x989b99,.019,steel)
  box([6.067,1.996,1.427],[.018,.234,.279],0xc8c9c4,.006)
  box([6.116,1.996,1.275],[.078,.135,.009],black)
  for(const v of [.927,1.765]){
    box([6.194,v,1.13],[.166,.21,.028],black,.005)
    box([6.26,v,1.164],[.032,.21,.074],black,.006)
  }
  function bottle(x,y,z,h,r,c,cap){
    lathe([x,y,z],[[0,0],[r*.91,0],[r,.013],[r,h*.75],[r*.85,h*.83],[r*.39,h*.9],[r*.38,h],[0,h]],c,0,16)
    rod([x,y,z+h-.01],[x,y,z+h+.014],r*.44,cap)
  }
  bottle(6.196,.917,1.145,.134,.039,0x6e8243,0xead8a3)
  bottle(6.202,1.763,1.145,.133,.034,0xcfd8d7,white)
  bottle(6.18,1.197,.834,.14,.035,0x9ac7b1,0x62be62)
  box([6.165,1.197,.993],[.062,.019,.009],0x62be62,.003)
  bottle(6.093,.716,.009,.329,.05,0x94b7ca,0x1854a8)
  rod([6.093,.716,.145],[6.093,.716,.201],.051,0x337ac6)
  bottle(6.081,1.001,.004,.342,.059,0xbec2c5,0x504fce)
  box([6.226,1.88,1.064],[.106,.084,.173],0xd8dad2,.013)
  box([6.222,1.88,1.023],[.105,.085,.084],0xf1cb26,.011)
  box([6.206,1.879,1.15],[.072,.038,.016],0xd44969,.004)
  // Curved metal wall light with a fluted drip pan beside the mirror.
  rod([6.277,1.993,2.108],[6.24,1.993,2.108],.047,iron,alloy,24)
  tube([[6.24,1.993,2.108],[6.211,1.993,2.19],[6.05,1.993,2.191],[5.997,1.993,2.215],[5.997,1.993,2.282]],.011,nickel,steel)
  lathe([5.997,1.993,2.25],[[.012,0],[.018,.026],[.058,.047],[.056,.058],[.019,.059],[.022,.103],[0,.103]],bronze,alloy)
  for(let i=0;i<12;i++)oval([5.997+.044*cos(i*PI/6),1.993+.044*sin(i*PI/6),2.303],[.014,.014,.016],nickel,steel)
  lathe([5.997,1.993,2.35],[[.018,0],[.02,.029],[.033,.068],[.031,.081],[.022,.091],[0,.096]],0xfff4e1,led)
  f.build()
}

function sanitary(f,scene,home){
  const {add,rod,oval,lathe,box,tube}=f
  for(const [x,y] of [[3.663,.884],[3.564,1.58]]){
    add(porcelain([[x,y,.151,.133,.005,.51],[x,y,.157,.134,.031,.52],
      [x,y,.132,.116,.061,.57],[x,y,.102,.092,.103],[x,y,.093,.085,.159],
      [x,y,.126,.11,.222],[x,y,.171,.153,.26]]),[0,0,0],china)
    for(const s of [-1,1])oval([x-.055,y+s*.111,.037],[.011,.011,.008],nickel,steel)
  }
  const x=3.663,y=.884
  add(porcelain([[x,y,.064,.061,.17],[x,y,.139,.124,.21],[x,y,.186,.151,.256],
    [x,y,.216,.178,.329],[x,y,.224,.181,.34],[x,y,.22,.178,.381],[x,y,.215,.173,.393],
    [x,y,.14,.126,.393],[x,y,.117,.108,.316],[x,y,.033,.034,.23]]),[0,0,0],china)
  const lid=fixture(scene,home,'Tapa del frente',[-3.44,-y,-.439],0,9,[1,1,1],[1,1,1],shader)
  for(const h of [.406,.439]){
    const part=h===.439?lid.add:add
    const inner=h===.439?[[x,y,.001,.001,h+.017]]:[
      [x,y,.154,.124,h+.014],[x,y,.147,.119,h+.005],[x,y,.147,.119,h-.011],[x,y,.20,.169,h-.013]]
    part(porcelain([[x,y,.20,.169,h-.013],[x,y,.228,.184,h-.012,.86],
      [x,y,.229,.186,h+.006,.86],[x,y,.219,.177,h+.016,.86],...inner]),[0,0,0],white)
  }
  box([3.309,y,.719],[.178,.425,.309],china,.043)
  box([3.309,y,.877],[.196,.448,.044],white,.017)
  rod([3.405,y-.154,.811],[3.418,y-.154,.811],.016,white)
  const cover=new T.Group(),lever=new T.Group()
  lid.build(cover)
  cover.position.set(3.44,y,6.535)
  lever.position.set(3.418,y-.154,6.907)
  const bar=new T.Mesh(new T.CylinderGeometry(.01,.01,.066,12),new WorldMaterial({color:white}))
  bar.position.set(0,.0315,-.009)
  bar.rotation.x=-.278
  lever.add(bar)
  scene.add(lever,cover)
  home.wcs.push({cover,lever,axis:'y',angle:-1.49,offset:new T.Vector3(.223,0,.007),
    flush:new T.Vector3(3.418,y-.091,6.889),open:false,progress:0})
  tube([[3.307,y,.624],[3.31,y,.34],[3.388,y,.309],[3.563,y,.308]],.042,white)
  tube([[3.248,.582,.282],[3.248,1.301,.282],[3.287,1.436,.233],[3.54,1.57,.218]],.012,nickel,steel)
  rod([3.195,.824,1.259],[3.283,.824,1.259],.015,black)
  box([3.273,.824,1.124],[.045,.079,.276],white,.019,fabric)
  lathe([3.364,1.241,.004],[[.058,0],[.06,.02],[.044,.126],[.03,.126],[.03,.097]],white)
  oval([3.364,1.241,.114],[.042,.042,.041],0x344d66)
  rod([3.364,1.241,.109],[3.345,1.257,.377],.008,white)
  const v=1.58
  add(porcelain([[3.564,v,.042,.047,.185],[3.564,v,.164,.139,.24],
    [3.577,v,.247,.161,.335,.73],[3.577,v,.283,.176,.381,.74],
    [3.577,v,.277,.174,.402,.74],[3.616,v,.206,.138,.404,.86],
    [3.616,v,.196,.134,.374],[3.616,v,.167,.115,.315],[3.589,v,.091,.074,.284],
    [3.589,v,.001,.001,.283]]),[0,0,0],china)
  for(const s of [-1,1])crossTap(f,3.364,v+s*.105,.402)
  lathe([3.365,v,.402],[[.031,0],[.027,.017],[.014,.029],[.014,.069],[.019,.074],[.019,.081],[0,.081]],nickel,steel,20)
  faucet(scene,home,'front-bidet',[-1,1].map(s=>[3.364,v+s*.105,6.556]),[3.449,v,6.556],6.4)
  tube([[3.365,v,.453],[3.424,v,.494],[3.449,v,.46]],.009,nickel,steel)
  oval([3.498,v,.298],[.023,.025,.009],iron)
  oval([3.716,v,.319],[.017,.017,.013],nickel,steel)
  rod([3.302,1.34,.89],[3.302,1.34,1.078],.033,0xf1dfdc)
  for(const h of [.913,1.046,1.065])rod([3.302,1.34,h],[3.302,1.34,h+.009],.034,0xc9347a)
  oval([3.302,1.34,1.083],[.033,.033,.043],0xc1256c)
  f.build()
}

function bathtub(f){
  const {box,add,rod,tube,oval}=f
  const x=4.105,y=2.667
  // Model the hollow tub and its two tiled returns around the recessed shower.
  box([x,2.223,.277],[1.717,.056,.549],white,.019)
  box([4.943,2.65,.273],[.082,.85,.544],cream,.013,tile)
  add(porcelain([[x,y,.817,.437,.491,.29],[x,y,.849,.452,.535,.24],
    [x,y,.85,.454,.564,.23],[x,y,.837,.446,.578,.24],[x,y,.783,.385,.578,.4],
    [x,y,.775,.369,.558,.43],[x,y,.757,.354,.502,.49],
    [x,y,.69,.304,.218,.59],[x,y,.621,.272,.164,.58],[x,y,.504,.223,.142,.55],
    [x,y,.016,.016,.136,.57]]),[0,0,0],china)
  oval([4.634,y,.15],[.036,.036,.009],nickel,steel)
  for(const [cy,w] of [[3.224,1.744],[2.163,.854]]){
    const cx=cy>3?4.104:4.564
    box([cx,cy,.434],[w,.183,.865],cream,0,tile)
    box([cx,cy,.879],[w+.03,.211,.027],black,.007)
  }
  box([4.94,y,1.626],[.116,1.015,2.122],cream,0,tile)
  box([4.939,y,2.694],[.125,1.043,.053],black,.004)
  for(const cy of [2.165,3.17]){
    box([4.937,cy,2.343],[.124,.053,.697],black,.004)
    box([4.94,cy,1.268],[.125,.052,1.494],cream,0,tile)
  }
  // Wall taps, projecting spout, soap recesses and shower rose.
  for(const u of [3.85,4.126]){
    rod([u,3.38,1.095],[u,3.345,1.095],.038,nickel,steel)
    rod([u,3.346,1.095],[u,3.308,1.095],.014,nickel,steel)
    for(const s of [-1,1])rod([u-.025,3.306,1.095+s*.025],[u+.025,3.306,1.095-s*.025],.006,nickel,steel)
    box([u,3.124,.707],[.11,.063,.098],black,.009)
  }
  rod([3.988,3.38,1.095],[3.988,3.301,1.095],.028,nickel,steel)
  rod([3.988,3.301,1.095],[4.022,3.288,1.026],.012,nickel,steel)
  rod([3.988,3.137,.712],[3.988,3.093,.712],.033,nickel,steel)
  tube([[3.988,3.12,.712],[3.988,3.013,.712],[3.988,2.994,.674]],.017,nickel,steel)
  rod([4.887,y,2.453],[4.847,y,2.453],.049,nickel,steel)
  tube([[4.875,y,2.453],[4.7,y,2.453],[4.643,y,2.389],[4.633,y,2.345]],.015,nickel,steel)
  f.lathe([4.633,y,2.273],[[0,0],[.064,0],[.064,.014],[.051,.039],[.018,.063],[.018,.076]],nickel,steel)
  f.build()
}

export function frontPassage(scene,home){
  const make=(name,pos=[0,0,6.096])=>fixture(scene,home,name,pos,0,9,[1,1,1],[1,1,1],shader)
  hallway(make('Pasillo del frente · placares y correspondencia',[0,0,6.084]))
  leaf(make('Pasillo del frente · puerta del estudio',[2.929,3.725,6.084]),false)
  leaf(make('Baño del frente · puerta',[5.09,3.495,6.084]),true)
  for(const [name,model] of [['revestimiento',lining],['ventanas y radiador',windows],
    ['lavatorio',basin],['sanitarios',sanitary],['bañera',bathtub]])model(make('Baño del frente · '+name),scene,home)
}
