import * as T from 'three'

// 23-033-011. The balcony and the adjacent bay are on two distinct
// parallel alignments in 436030. The party walls run back at ~15.4°.
export function whiteTower({box,face,pole,add,flush,wall,glass,masonry,lamp,bush,turn}){
  const dx=88.575-82.716,dy=-2.818+4.433
  const edge=Math.hypot(dx,dy),angle=Math.atan2(dy,dx),rot=turn(angle)
  const c=dx/edge,s=dy/edge
  const pt=(u,v,z)=>[82.716+c*u-s*v,-4.433+s*u+c*v,z]
  const block=(u,v,z,w,d,h,col,k=wall)=>box(...pt(u,v,z),w,d,h,col,k,rot)
  const windowPane=(u,v,z,w,h,col,k=glass)=>face(pt(u,v,z),w,h,angle,col,k)
  const width=edge+4.24,white=0xf7f6f3,cream=0xe0dbcd,grey=0xa6a39c
  const clay=0xa05e43,oak=0x6e4a32,iron=0x282728,bronze=0x705538
  const dark=0x393636,metal=25,tint=21,blind=12

  // Main body, two lower rear wings and the tall stair core. Keep the
  // recessed entrance, garden path and covered driveway open to view.
  const first=2.68,roof=53.2,pitch=(roof-first)/16
  block(width/2,8.07,(roof+first)/2,width,11.5,roof-first,cream)
  block(.084,6.98,(roof+first)/2,.17,13.65,roof-first,clay,masonry)
  block(width-.202,7.17,roof/2,.404,13.2,roof,clay,masonry)
  block(.19,7.1,first/2,.38,11.47,first,clay,masonry)
  block(4.69,8.09,first/2,8.86,11.44,first,0x423932)
  block(8,1.61,(roof+first)/2,3.94,1.96,roof-first,cream)
  block(width/2,6.95,roof-.094,width+.1,13.88,.19,white)
  block(9.36,11.93,28,5.84,13.41,56,cream)
  block(9.36,11.93,55.97,6.05,13.5,.13,white)
  block(5.89,16.95,25.2,4.65,7.06,50.4,clay,masonry)
  block(7.1,24.34,22.4,3.51,10.04,44.8,cream)
  // The brick pier on the right continues around a stack of small side
  // windows. The exact rhythm behind the front is inferred.
  for(let i=0;i<16;i++){
    const z=first+pitch*i+1.49
    block(width+.043,3.72,z,.09,2.44,pitch,white)
    face(pt(width+.103,3.72,z),1.25,1.19,angle+Math.PI/2,iron,glass)
    block(width+.138,3.72,z-.626,.188,1.39,.1,grey)
    for(const v of [6.31,10.23]){
      face(pt(-.014,v,z),1.02,1.45,angle-Math.PI/2,iron,glass)
      block(-.091,v,z-.773,.202,1.21,.111,white)
    }
  }
  flush('1347 · medianeras y cuerpos escalonados')

  // June 2024, views 07/08. Solid white sills, deep left balconies with
  // transparent wind screens, narrower paired openings against the brick.
  // The placement of individual shutters above the canopy is an estimate.
  const drops=[1.84,.17,1.85,.32,1.79,.71,.1,1.38,.11,.14,1.88,.13,.6,1.67,.2,.18]
  const screens=[.25,.14,.74,.41,.91,.38,1.65,.24,.62,.5,.18,.62,.39,1.24,.32,.2]
  const bay=(edge+width-.42)/2
  for(let i=0;i<16;i++){
    const z=first+pitch*i
    // The right volume is set back 60 cm, visible below every balcony.
    block(edge/2,1.186,z+.102,edge,2.432,.204,cream)
    block(edge/2,1.221,z+.002,edge-.1,2.31,.034,0xb9b5ac)
    block(edge/2,.048,z+.59,edge,.174,1.18,white)
    block(edge/2,.049,z+1.178,edge+.022,.193,.039,0xf3f1ea)
    block(bay,.646,z+.446,3.906,.178,.895,white)
    block(bay,.636,z+.892,3.917,.224,.068,white)
    block(bay,.65,z+pitch-.105,3.909,.242,.21,white)
    block(edge-.121,1.442,z+1.664,.255,1.818,pitch-.26,cream)
    block(.262,1.919,z+1.627,.245,.947,pitch-.218,white)
    // A sliding screen at balcony level. Keep it lighter than the glass
    // in the recess. The limits of the glazing vary from floor to floor.
    const enclosed=[2,7,11,12,14].includes(i)
    const screenH=enclosed?pitch-1.23:.739
    const screenY=.159
    for(let j=0;j<4;j++){
      const u=.115+(j+.5)*1.446
      if(enclosed)windowPane(u,screenY,z+1.195+screenH/2,1.428,screenH,0x697472,tint)
      windowPane(u,2.249,z+1.511,1.417,2.462,iron)
      block(u-.718,2.209,z+1.518,.055,.064,2.54,0xebebe5)
      block(u-.718,screenY-.05,z+1.195+screenH/2,.031,.041,screenH,grey,metal)
    }
    block(3.02,screenY-.099,z+1.194+screenH,5.871,.05,.049,bronze,metal)
    block(3.015,2.174,z+2.81-screens[i]/2,5.562,.066,screens[i],0x90775c,blind)
    // A dark recess behind teak roller blinds, and a cross-shaped white frame.
    const h=drops[i]
    block(bay,.596,z+1.944,3.82,.134,2.04,dark)
    for(const dir of [-1,1]){
      const x=bay+.886*dir
      windowPane(x,.507,z+1.901,1.693,1.91,iron)
      block(bay+1.819*dir,.424,z+1.91,.105,.251,2.04,white)
      block(x,.341,z+2.91-h*.5,1.709,.041,h,oak,blind)
      block(x,.308,z+2.906-h,1.738,.089,.045,0x51392b)
    }
    block(bay,.409,z+1.667,3.57,.128,.103,white)
    block(bay,.328,z+1.916,.105,.166,1.998,white)
    block(bay,.297,z+2.968,3.782,.29,.092,white)
  }
  flush('1347 · antepechos y persianas de madera')

  // Glazed lobby and wooden door under the white overhang. The driveway
  // canopy follows the separate low parcel volume 436048.
  for(let j=0;j<4;j++){
    windowPane(.887+j*1.339,1.825,1.358,1.34,2.532,iron)
    block(.218+j*1.339,1.796,1.327,.048,.074,2.576,bronze,metal)
  }
  block(5.847,1.18,1.315,.443,1.84,2.634,cream)
  block(8.011,1.97,1.311,3.882,.661,2.626,0x644b33,16)
  block(8.012,1.614,1.314,.046,.061,2.592,iron)
  for(const side of [-1,1]){
    block(8.015+side*.116,1.542,1.179,.025,.068,.833,bronze,metal)
    for(const z of [.788,1.568])block(8.015+side*.116,1.589,z,.031,.113,.029,bronze,metal)
  }
  for(const x of [1.32,4.43,7.63,9.16]){
    block(x,1.21,2.654,.203,.19,.037,iron)
    block(x,1.21,2.63,.137,.14,.019,0xffe8bf,lamp)
  }
  block(13.65,3.238,2.456,6.68,5.392,.73,white)
  block(13.68,3.162,2.093,6.54,5.198,.026,grey)
  block(16.79,3.271,1.034,.324,5.497,2.068,clay,masonry)
  block(14.439,5.634,1.04,4.2,.344,2.083,0x292929)
  block(11.265,4.959,1.04,1.784,1.431,2.085,clay,masonry)
  block(12.305,3.255,.278,.17,4.897,.556,white)
  box(99.88,-2.299,1.136,.404,6.686,2.317,clay,masonry)
  box(99.882,-5.65,1.446,.142,.051,.316,iron,metal)
  box(99.882,-5.692,1.355,.084,.039,.09,0x68df87,lamp)
  box(99.882,-5.692,1.511,.084,.039,.09,0x75312e)
  box(94.013,-.15,.023,11.67,11.19,.039,0xd1bd9d,5)
  box(93.42,-2.4,.058,2.367,6.033,.089,0xb99479,5)
  box(89.923,-5.577,.067,3.533,.339,.13,0xc8ac86)
  flush('1347 · acceso y cochera cubierta')

  // Planting bed in the setback. The straight street edge remains parallel
  // to the sidewalk even though the building above is oblique.
  box(78.21,-1.738,1.043,.422,7.887,2.12,clay,masonry)
  box(78.21,-1.738,2.134,.479,7.915,.098,clay,masonry)
  box(83.319,-2.633,.127,9.778,5.992,.256,0xa3ab61,11)
  box(82.67,-5.61,.274,8.735,.252,.538,clay,masonry)
  box(82.67,-5.61,.548,8.779,.298,.07,clay,masonry)
  box(87.812,-5.451,.534,1.592,.503,1.031,0xaa9986)
  box(87.812,-5.717,1.012,1.688,.133,.126,0xc2bbb0,wall)
  for(const x of [87.485,88.144]){
    box(x,-5.711,.59,.615,.063,.707,dark,metal)
    for(let i=-1;i<=1;i++)box(x+i*.106,-5.748,.739,.029,.023,.17,iron)
  }
  box(93.511,-3.05,.195,2.246,4.747,.24,clay,masonry)
  box(93.511,-3.05,.321,2.12,4.604,.019,0x867d4a,11)
  for(let i=0;i<15;i++)bush(78.884+i*.539,-5.185,.665,.371+.083*Math.sin(i*1.39))
  for(let i=0;i<6;i++)bush(79.539+i*.435,-3.697+i*.665,.949,.501+.417*Math.abs(Math.cos(i)))
  for(let i=0;i<4;i++)bush(93.51+.32*Math.sin(i),-3.926+i*.758,.77,.674)
  // Narrow, pointed foliage in the two taller clusters against the glass.
  const blade=new T.PlaneGeometry(1,1,1,5)
  const p=blade.attributes.position
  for(let i=0;i<p.count;i++){
    const v=p.getY(i)+.5
    p.setXYZ(i,p.getX(i)*(1-v*v),v,.38*v*v)
  }
  blade.computeVertexNormals()
  for(const [x,y,h] of [[81.75,-3.67,1.96],[82.17,-3.72,1.58],[93.257,-1.723,1.534]]){
    pole([x,y,.249],[x+.11,y,h],.048,0x665342)
    for(let j=0;j<28;j++){
      const a=2.4*j,xRot=1.31+.235*(j%7)
      const rotLeaf=new T.Quaternion().setFromEuler(new T.Euler(xRot,0,a,'ZXY'))
      add(blade,[x+.11,y,h-.04*(j%9)],[.085,.83,.794],j%3?0x59803d:0xa2ab54,wall,rotLeaf)
    }
  }
  flush('1347 · canteros de ladrillo y vegetación')
}
