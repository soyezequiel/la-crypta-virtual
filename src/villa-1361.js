import * as T from 'three'

// 23-033-009. Narrow oblique frontage, historic glass balcony outline
// 436027 / 436006 and the taller stair core 436005. The additional June
// 2024 view from 1356 sets the oriel spacing on the return facing 1365.
export function pierTower({box,face,pole,add,flush,wall,glass,masonry,lamp,bush,turn}){
  const angle=Math.atan2(2.211,7.792),rot=turn(angle)
  const c=Math.cos(angle),s=Math.sin(angle)
  const point=(u,v,z)=>[40.312+c*u-s*v,-2.269+s*u+c*v,z]
  const block=(u,v,z,w,d,h,col,k=wall)=>box(...point(u,v,z),w,d,h,col,k,rot)
  const pane=(u,v,z,w,h,col,k=glass)=>face(point(u,v,z),w,h,angle,col,k)
  const iron=0x424242,sand=0xb2a08a,trim=0xe7dfd3,brass=0xb89550,slate=0x333435
  const metal=25,brick=0xad674b,light=0xe2ded3,glazing=21
  const width=8.10
  const cylinder=new T.CylinderGeometry(1,1,1,16).rotateX(Math.PI/2)
  const upright=(u,v,z,r,h,col)=>add(cylinder,point(u,v,z),[r,r,h],col,wall)
  const post=(u,v,z,U,V,Z,r,col)=>pole(point(u,v,z),point(U,V,Z),r,col)

  // The historic side strips 436025/436023 are parallel to local V.
  // Bring the brick wall back to the recessed return near the old skyline,
  // leaving a shaded walk underneath the first mirador.
  block(4.05,11.93,14.14,8.10,19.76,22.12,brick,masonry)
  block(4.895,11.935,1.543,6.41,19.75,3.09,brick,masonry)
  block(.827,16.104,1.535,1.799,11.395,3.111,brick,masonry)
  block(.733,6.615,3.061,1.957,8.152,.113,0x9a7258)
  block(1.665,6.932,1.67,.113,4.88,2.853,slate)
  face(point(1.595,6.932,1.67),4.535,2.651,angle-Math.PI/2,slate,glass)
  for(const v of [4.69,5.75,6.931,8.05,9.194])
    block(1.562,v,1.67,.097,.066,2.8,iron,metal)
  block(3.98,11.65,26.6,5.84,20.29,2.8,brick,masonry)
  block(4.025,12.01,25.175,8.26,19.8,.119,light)
  block(4.025,11.57,27.99,6.078,20.614,.148,trim)
  block(4,14.102,29.4,3.5,15.253,2.8,sand,masonry)
  block(4,14.102,30.765,3.717,15.448,.134,trim)
  block(4.02,1.88,24.88,8.12,2.51,.59,trim)
  for(const u of [.48,width-.48]){
    block(u,1.44,12.566,.962,2.69,25.17,brick,masonry)
    // Brickwork wraps into the balcony recess.
    block(u,2.041,14.072,1.066,1.47,21.98,brick,masonry)
  }
  for(const u of [3.02,5.08]){
    upright(u,.59,1.665,.351,2.92,trim)
    upright(u,.59,.29,.374,.17,sand)
  }
  block(4.08,1.45,.108,8.63,3.58,.271,0xbba99b)
  block(4.08,-.358,.225,8.68,.23,.097,light)
  pane(4.04,1.987,1.594,6.174,2.717,slate)
  for(let j=0;j<6;j++)block(1.12+j*1.17,1.935,1.633,.084,.11,2.75,iron,metal)
  block(4.08,1.91,2.56,5.97,.121,.096,iron,metal)
  for(const u of [3.91,4.19])post(u,1.729,1.07,u,1.729,1.77,.03,brass)
  // Small numbering centered on the first balcony fascia.
  const segments=[[0,.112,.118,.022],[.06,.056,.022,.112],[.06,-.056,.022,.112],
    [0,-.112,.118,.022],[-.06,-.056,.022,.112],[-.06,.056,.022,.112],[0,0,.118,.022]]
  for(const [j,digit] of ['12','01236','023456','12'].entries()){
    for(const key of digit){
      const [u,h,w,t]=segments[key]
      block(3.714+j*.204+u,-.25,3.128+h,w,.042,t,brass,metal)
    }
  }
  const pitch=3.12
  for(let i=0;i<7;i++){
    const z=3.34+i*pitch
    block(4.035,.956,z-.185,6.314,2.302,.36,sand)
    block(4.035,-.204,z-.039,6.31,.048,.079,trim)
    block(4.035,1.954,z+1.351,6.13,.169,2.728,0x6c604f)
    pane(4.03,1.839,z+1.211,6.03,2.351,slate)
    for(let j=0;j<5;j++)block(1.034+j*1.5,1.802,z+1.232,.055,.067,2.411,light)
    for(const j of [0,1]){
      const amount=.15+((i*3+j*2)%7)*.256
      block(2.535+j*3,1.773,z+2.38-amount/2,2.937,.066,amount,0x948375,12)
    }
    // Offset smoked panels show the darker reflected skyline above the soffit.
    for(let j=0;j<5;j++){
      pane(1.552+j*1.228,-.09,z+.548,1.202,.946,0x627584,glazing)
      block(1.003+j*1.228,-.127,z+.534,.043,.05,1.092,iron,metal)
    }
    for(const h of [.068,1.06])block(4.033,-.125,z+h,6.221,.075,.064,iron,metal)
    for(const u of [.96,7.106]){
      face(point(u,.949,z+.542),2.083,.968,angle+Math.PI/2,iron,3)
      block(u,.949,z+1.06,.067,2.178,.064,iron,metal)
    }
    for(const u of [2.18,5.83]){
      block(u,.336,z+2.721,.228,.161,.065,iron,metal)
      block(u,.336,z+2.68,.144,.129,.031,0xffcf88,lamp)
    }
  }
  for(let i=0;i<7;i++)face(point(8.112,7.294,4.72+i*pitch),1.644,1.35,angle+Math.PI/2,iron,glass)
  flush('1361 · ladrillo, pilares y voladizos')

  // White projecting boxes over the 1365 ramp. A fixed bottom transom
  // continues through both returns. Frame sizes and blind positions are
  // estimated from the new side view and the 2007 municipal photograph.
  // Bright powder coat and pale rolled slats seen in open shade. The
  // material takes linear instance colours, before exposure and tone map.
  const frame=new T.Color(1.65,1.61,1.55),seal=0x837f79
  const screen=new T.Color(1.51,1.49,1.39)
  const side=(u,v,z,w,h,col=slate,k=glass)=>face(point(u,v,z),w,h,angle-Math.PI/2,col,k)
  const bayV=6.75,reach=.708,half=1.112
  const bayCenters=[5.759,8.838,11.917,14.996,18.075,21.154,24.233]
  const blinds=[[1.107,1.107],[1.076,.235],[.945,.16],[.107,.889],[1.03,.197],[.403,.603],[.422,1.121]]
  for(const [i,z] of bayCenters.entries()){
    const bottom=z-.831,top=z+.831,bar=z-.382
    // Dark recess behind the suspended frame, including side panels.
    block(-.282,bayV,z,.583,2.098,1.522,0x312f2f)
    for(const h of [bottom,top]){
      block(-.348,bayV,h,.79,2.285,.105,frame,0)
      block(-.36,bayV,h-.073,.765,2.24,.036,0xe5ded3)
    }
    for(const d of [-1,1]){
      const v=bayV+d*.551,edge=bayV+d*half,drop=blinds[i][d===1?1:0]
      side(-.642,v,bar+.581,1.051,1.16)
      side(-.644,v,bottom+.241,1.039,.335,i===0?frame:0x9d9687,i===0?12:glazing)
      block(-.674,v,top-.059-drop/2,.031,1.013,drop,screen,12)
      block(-.696,v,top-.065-drop,.037,1.037,.04,frame,0)
      block(-.652,edge,z,.128,.085,1.623,frame,0)
      block(-.036,edge,z,.092,.076,1.62,frame)
      const turnFace=d<0?angle:angle+Math.PI
      face(point(-.354,edge+d*.008,bar+.583),.568,1.074,turnFace,iron,glass)
      face(point(-.354,edge+d*.008,bottom+.223),.559,.336,turnFace,0x839599,glazing)
      block(-.354,edge+d*.031,bar,.656,.069,.087,frame,0)
      block(-.354,edge+d*.021,top-.079,.658,.067,.063,frame)
      if(i===0||i===1||i===4)
        block(-.354,edge+d*.029,top-.481,.522,.031,.749,screen,12)
    }
    for(const v of [bayV-half,bayV,bayV+half]){
      block(-reach,v,z,.103,.087,1.691,frame,0)
      block(-reach+.059,v-.058,z,.046,.015,1.561,seal,metal)
    }
    block(-reach,bayV,bar,.102,2.26,.087,frame,0)
    block(-reach,bayV,top-.071,.107,2.251,.055,frame,0)
  }
  // Two small punched openings, then a wider window and a curved band
  // of projecting glazing. These remain visible above the hedge at 1365.
  for(let i=0;i<7;i++){
    const z=5.588+3.08*i
    for(const [v,w,h] of [[13.664,.89,.814],[15.423,.655,.709],[17.489,1.87,1.344]]){
      const wide=w>1
      block(-.016,v,z,.047,w+.144,h+.131,0x4b3b34)
      side(-.044,v,z,w,h,wide?slate:0x232627,wide?glass:glazing)
      block(-.092,v,z-h/2,.189,w+.163,.073,frame)
      block(-.043,v,z+h/2+.067,.145,w+.214,.133,brick,masonry)
      for(const d of [-1,1])block(-.064,v+d*w/2,z,.067,.048,h,frame)
      if(wide)block(-.078,v,z,.075,.054,h,frame)
      const drop=h*[.13,.54,.07,.4,.81,.19,.38][i]
      block(-.093,v,z+h/2-drop/2,.026,w-.044,drop,wide?0x826048:0x815844,12)
    }
    const curveV=20.06
    block(-.243,curveV,z,.486,2.923,2.852,brick,masonry)
    for(let k=-2;k<=2;k++){
      const delta=k*.19,u=2.54-3.23*Math.cos(delta),v=curveV+3.23*Math.sin(delta)
      const rotBay=turn(angle-delta)
      box(...point(u+.073,v,z),.385,.642,2.967,brick,masonry,rotBay)
      face(point(u-.147,v,z+.052),.618,1.36,angle-Math.PI/2-delta,slate,glass)
      box(...point(u-.167,v,z-.656),.147,.651,.092,light,wall,rotBay)
      box(...point(u-.148,v,z+.632),.076,.633,.209,0x735343,12,rotBay)
    }
  }
  flush('1361 · miradores blancos sobre la rampa de 1365')

  const vent=new T.CircleGeometry(.216,20).rotateX(Math.PI/2)
  const rotVent=turn(angle-Math.PI/2)
  for(const [v,z] of [[8.446,10.981],[8.446,17.139],[8.446,23.297],[17.304,10.84],[18.097,16.912]]){
    block(-.254,v,z,.412,.871,.593,new T.Color(1.256,1.214,1.128),0)
    add(vent,point(-.476,v+.113,z),[1,1,1],0x393631,0,rotVent)
    // Offset the grille and keep its edges within the fan housing.
    for(let j=-2;j<=2;j++)block(-.496,v+.113,z+j*.066,.014,.375-.026*Math.abs(j),.018,0xb3afa4)
    block(-.481,v-.287,z+.175,.014,.141,.054,0x5094a6)
    for(const t of [-.338,.338]){
      block(-.259,v+t,z-.332,.536,.061,.063,iron,metal)
      post(-.032,v+t,z-.601,-.489,v+t,z-.336,.021,iron)
    }
    post(-.114,v-.381,z,-.105,v-.573,z,.026,seal)
    post(-.105,v-.573,z,-.105,v-.573,z+.609,.026,seal)
  }
  flush('1361 · condensadores laterales',undefined,62)

  const fan=new T.CircleGeometry(.207,12).rotateX(Math.PI/2)
  for(let i=0;i<7;i++){
    const z=3.34+i*pitch
    for(const x of i%3===0?[2.62,5.37]:[3.119]){
      const h=z+2.429
      block(x,1.467,h,.789,.411,.544,0xc8c2b2)
      add(fan,point(x-.088,1.249,h),[1,1,1],iron,metal,rot)
      for(let j=-2;j<=2;j++)block(x-.088,1.231,h+j*.067,.39,.027,.021,0xaa9f8c,metal)
      block(x+.255,1.234,h+.134,.165,.037,.08,0x6f8281)
    }
    if(i%2===1){
      block(5.87,.19,z+.295,.81,.36,.52,0x83553c)
      bush(...point(5.88,.19,z+.73),.45)
    }
  }
  flush('1361 · equipos de aire y macetas',undefined,49)

  // The brick path meets the crest of the existing driveway at 1365.
  box(44.27,-2.451,.039,21.69,6.462,.087,0x9c8274,5)
  const slope=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.054)
  box(50.44,-2.094,.165,2.2,5.33,.123,0xbcafa0,wall,slope)
  box(36.1,3.89,.137,5.23,10.96,.29,0x7c8747,11)
  box(36.202,-1.666,.16,5.48,.19,.314,brick,masonry)
  for(const [x,y] of [[34.616,-.56],[36.9,-.684],[35.37,2.52]]){
    box(x,y,.471,.787,.756,.524,0xa78663)
    box(x,y,.729,.85,.832,.107,trim)
    bush(x,y,.93,.571)
  }
  for(let i=0;i<4;i++)bush(34.61+i*.841,4.71,1.075,1.239)
  for(const x of [49.45,51.43]){
    pole([x,-4.73,.692],[x,.52,1.081],.037,light)
    for(let j=0;j<4;j++)pole([x,-4.73+j*1.75,.091],[x,-4.73+j*1.75,.692+j*.13],.035,trim)
  }
  for(const x of [36.4,40.62,44.79]){
    for(const u of [-1.26,1.26])pole([x+u,-5.49,.086],[x+u,-5.49,.321],.032,trim)
    pole([x-1.26,-5.49,.321],[x+1.26,-5.49,.321],.038,trim)
  }
  // Side path and full-height return behind the garage next door.
  box(50.44,8.99,1.29,5.625,15.4,2.75,sand)
  box(50.44,1.328,1.39,5.164,.208,2.55,0xb4a594,12)
  box(50.44,1.122,2.667,5.768,.54,.163,trim)
  flush('1361 · acceso y jardinera lateral')
}
