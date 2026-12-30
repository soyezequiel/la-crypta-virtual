import * as T from 'three'

// 23-033-004E, tall brick section. Front wings from 436079, pilaster and
// upper core from 436077/436067. SV6, SV21, SV29 and view 04 guide the details.
export function brickTower({box,face,pole,add,flush,wall,glass,masonry,lamp,bush,turn}){
  const white=0xede9e1,cream=0xd2c9ba,stone=0xaaa29a,clay=0xa86749,black=0x262424
  const grey=0x96908b,cement=0x9e9689,shade=0x51463d,aluminium=0x9f9e97,oak=0x815335,mahogany=0x4e3330
  const metal=25,tint=21,shutter=12
  const left=-36.9,right=-11.59,mid=(left+right)/2,w=right-left
  const base=3.15,top=47.6,pitch=(top-base)/15
  // The white grade beam links two garage doors, the glazed entrance
  // behind a brick flower bed and a second, open carport on the right.
  box(mid,-.826,2.747,w,9.78,.792,white,wall)
  box(mid,-5.691,3.119,w,.104,.1,cream,wall)
  box(mid,-2.885,2.34,w-.17,5.494,.043,0xbab3a9,wall)
  box(mid,-2.698,.02,w,6.173,.049,0xbdb7ae,5)
  box(mid,1.26,1.172,w,2.32,2.353,0x38302a)
  for(const x of [-36.659,-33.51,-30.35,-27.66,-22.86,-18.76,-15.48,-11.85])
    box(x,-4.964,1.177,.44,1.27,2.357,white,wall)
  // Flush brown panels with small white plaques and narrow transoms.
  for(const x of [-35.083,-31.919]){
    box(x,-4.79,1.189,2.737,.181,2.357,mahogany,wall)
    face([x,-4.893,2.134],2.62,.315,0,0x332b26,tint)
    for(const level of [.31,.948,1.583]){
      for(const dir of [-1,1]){
        box(x+dir*.656,-4.899,level,1.24,.039,.538,0x352628)
        box(x+dir*.656,-4.93,level,1.135,.052,.451,mahogany,wall)
      }
    }
    for(const z of [.038,1.931,2.333])box(x,-4.942,z,2.655,.047,.064,black,metal)
    box(x,-4.97,1.4,.217,.023,.235,white)
    box(x,-4.986,1.416,.102,.021,.117,0x843c2c)
    box(x,-5.011,.939,.147,.079,.039,aluminium,metal)
  }
  // Glossy shaded windows below the podium and a bronze-framed double door.
  box(-25.04,-3.515,1.18,10.582,.608,2.34,black)
  for(let j=0;j<8;j++){
    const x=-29.658+j*1.319
    face([x,-3.857,1.166],1.31,2.269,0,0x3c3634,glass)
    box(x-.655,-3.89,1.166,.059,.092,2.332,mahogany,metal)
    box(x,-3.924,.129,1.319,.121,.18,shade,metal)
  }
  for(const x of [-22.041,-21.519]){
    box(x,-4.036,1.202,.032,.062,.772,oak,metal)
    for(const z of [.83,1.575])box(x,-3.972,z,.035,.134,.033,oak,metal)
  }
  for(const x of [-26.8,-20.18,-16.732,-12.63]){
    box(x,-5.135,2.317,.225,.206,.021,black)
    box(x,-5.135,2.299,.154,.142,.023,0xffdfb1,lamp)
  }
  for(const [x,width] of [[-28.815,2.29],[-25.298,4.34],[-16.879,3.226],[-12.97,1.79]]){
    box(x,-4.984,.273,width,1.519,.486,clay,masonry)
    box(x,-4.984,.543,width+.063,1.548,.088,clay,masonry)
    box(x,-4.984,.599,width-.24,1.319,.042,0x3b3329)
    const n=Math.round(width/.49)
    for(let i=0;i<n;i++)bush(x+width*((i+.5)/n-.5),-4.984,.819,.434+.083*Math.cos(x+i))
  }
  for(const x of [-15.01,-13.868]){
    pole([x,-5.44,.032],[x,-5.44,.708],.078,aluminium)
    pole([x,-5.44,.59],[x,-5.44,.646],.084,cream)
  }
  flush('1385 · garajes artesonados, galería y canteros')

  // Central brick wall and lateral returns. The right wing rotates 16.78°
  // away from the street, unlike the neighbouring straight frontage.
  const angle=Math.atan2(1.025,3.4),side=turn(angle),c=Math.cos(angle),s=Math.sin(angle)
  const wing=Math.hypot(3.4,1.025)
  const local=(u,v,z)=>[-19.535+c*u-s*v,-4.998+s*u+c*v,z]
  const run=(u,v,z,w,d,h,col,k=wall)=>box(...local(u,v,z),w,d,h,col,k,side)
  const height=top-base
  box(-26.46,1.082,base+height/2,12.82,8.89,height,clay,masonry)
  box(-23.581,-4.089,base+height/2,8.064,1.84,height,clay,masonry)
  box(-28.19,-4.162,(base+50.4)/2,1.249,1.651,50.4-base,clay,masonry)
  run(.464,7.797,base+height/2,6.175,12.1,height,clay,masonry)
  run(-5.166,11.297,base+height/2,5.468,5.06,height,clay,masonry)
  run(.683,11.698,49,4.815,2.673,2.8,cream)
  for(const x of [-27.46,-23.58,-19.724])
    box(x,-5.039,(base+top)/2,.337,.187,height,white,wall)
  for(const x of [-32.727,-28.77])box(x,-3.684,(base+top)/2,.26,.997,height,clay,masonry)
  box(-26.53,1.02,47.698,12.94,8.95,.223,white,wall)
  run(.464,7.788,47.687,6.271,12.19,.23,white)

  function balcony(rightSide,z,floor){
    const width=rightSide?wing:3.75
    const at=rightSide?local:(u,v,h)=>[-32.572+u,-5.007+v,h]
    const a=rightSide?angle:0
    const block=(u,v,h,w,d,l,col,k=wall)=>box(...at(u,v,h),w,d,l,col,k,rightSide?side:undefined)
    const middle=width/2,depth=rightSide?1.775:1.67
    // Projecting white slab and return, warm wooden cap on tinted panels.
    block(middle,depth/2,z+.019,width,depth+.12,.258,white)
    block(middle,depth/2,z-.121,width-.089,depth+.023,.035,stone)
    block(middle,.035,z+.231,width,.172,.239,white)
    for(let j=0;j<3;j++){
      const u=width*(j+.5)/3
      face(at(u,.061,z+.737),width/3-.048,.731,a,0x49392d,tint)
    }
    for(let j=0;j<4;j++)block(j*width/3,.044,z+.708,.046,.068,.848,black,metal)
    block(middle,.044,z+1.151,width+.02,.094,.089,oak)
    const edge=rightSide?width:0
    face(at(edge,depth/2,z+.697),depth-.108,.798,a+Math.PI/2,0x46372d,tint)
    block(edge,depth/2,z+1.166,.088,depth,.083,oak)
    block(edge,depth/2,z+.279,.162,depth,.311,white)
    // Two sliding leaves are recessed behind the balcony.
    for(let j=0;j<2;j++){
      const u=width*(j+.5)/2
      face(at(u,depth-.116,z+1.398),width/2-.123,2.434,a,black,glass)
      const drop=.135+.842*(1+Math.sin(4.4*floor+1.4*j+a))
      block(u,depth-.179,z+2.64-drop/2,width/2-.116,.072,drop,oak,shutter)
    }
    for(const u of [.056,middle,width-.056])block(u,depth-.168,z+1.393,.089,.17,2.493,cream)
  }
  for(let i=0;i<15;i++){
    const z=base+i*pitch
    balcony(false,z,i)
    balcony(true,z,i)
    // A pair of shaded bedroom windows between the three full-height piers.
    for(const [j,x] of [-25.544,-21.63].entries()){
      box(x,-5.04,z+1.469,2.132,.123,1.619,black)
      face([x,-5.118,z+1.469],2.055,1.531,0,black,glass)
      box(x,-5.153,z+1.474,.042,.087,1.613,mahogany,metal)
      const h=i===0?1.527:.16+1.39*Math.max(0,Math.cos(i*1.82+j*2.42))
      box(x,-5.185,z+2.263-h/2,2.062,.046,h,0x724934,shutter)
      box(x,-5.162,z+.647,2.213,.182,.084,shade)
      box(x,-5.123,z+2.347,2.341,.231,.245,clay,masonry)
    }
    for(const v of [3.76,7.95,10.832]){
      face(local(wing+.014,v,z+1.468),1.071,1.571,angle+Math.PI/2,black,glass)
      run(wing+.067,v,z+.64,.175,1.25,.119,cement)
      face([-32.894,v-4.99,z+1.412],1.242,1.491,-Math.PI/2,black,glass)
    }
  }
  // A lower shared terrace across the three fields at the first floor.
  box(mid,-5.472,3.109,w,.562,.175,white,wall)
  box(mid,-5.587,4.119,w,.095,.091,oak)
  for(let i=0;i<18;i++){
    const x=left+(i+.5)*w/18
    face([x,-5.565,3.627],w/18-.048,.804,0,0x483628,tint)
    box(x-w/36+.022,-5.581,3.646,.042,.049,.87,black,metal)
  }
  box(right-.022,-5.581,3.646,.042,.049,.87,black,metal)
  flush('1385 · paños de ladrillo y balcones en ángulo')

  const grille=new T.CircleGeometry(1,12).rotateX(Math.PI/2)
  for(const [i,x] of [[1,-27.03],[2,-24.31],[2,-20.17],[4,-25.01],[5,-21.69],[7,-26.91],
    [9,-24.414],[9,-20.285],[10,-25.4],[13,-21.338]]){
    const h=base+i*pitch+.332
    box(x,-5.205,h,.735,.33,.492,cream,wall)
    add(grille,[x-.077,-5.378,h],[.184,1,.184],shade,metal)
    for(let j=-3;j<=3;j++)box(x-.077,-5.387,h+j*.045,.353,.018,.016,grey,metal)
    for(const u of [-.25,.25])box(x+u,-5.212,h-.264,.055,.453,.054,black,metal)
  }
  for(const i of [1,3,5,8,13]){
    const z=base+i*pitch
    const [x,y]=i%3===1?local(1.66,.526,z):[-30.49,-4.52]
    box(x,y,z+.354,1.115,.394,.393,0x786455,13)
    for(let j=-1;j<=1;j++)bush(x+.374*j,y,z+.706,.341)
  }
  flush('1385 · equipos y macetas',undefined,53)
}
