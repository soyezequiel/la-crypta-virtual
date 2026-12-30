import * as T from 'three'

// 23-032-010A. Main frontage from 425701, curved stairwell from 425673,
// canopy footprint from 425672. SV15/26/27/34 and view 06 take precedence
// over the older cadastral photo of the cleared lot.
export function university({box,face,pole,add,flush,tree,wall,glass,masonry,lamp,bush,label,turn}){
  const pi=Math.PI,steel=0x51565b,iron=0x22252a,alloy=0xc3c4c2,grey=0x868989
  const cream=0xd4cfc2,white=0xf2f2ee,sand=0xa3947a,clay=0x994834,yellow=0xd6a425
  const metal=25,blind=12,tint=21
  const span=(a,b,y,z,d,h,c,k=wall)=>box((a+b)/2,y,z,b-a,d,h,c,k)
  const pier=new T.CylinderGeometry(1,1,1,16).rotateX(pi/2)
  const globe=new T.SphereGeometry(1,10,6)
  const post=(x,y,r,z,h,c)=>add(pier,[x,y,z],[r,r,h],c,metal)
  function sash(x,y,z,w,h,drop,parts){
    box(x,y,z,w+.126,.092,h+.12,steel,metal)
    face([x,y+.062,z],w,h,pi,iron,glass)
    for(let j=1;j<parts;j++)box(x-w/2+w*j/parts,y+.087,z,.048,.051,h,alloy,metal)
    if(drop>.01)box(x,y+.114,z+(h-drop)/2,w+.036,.056,drop,grey,blind)
    box(x,y+.068,z-h/2-.046,w+.246,.22,.076,alloy)
  }

  // The historic 8.40 m main piece is below the three visible rows of
  // glazing. Keep the survey setbacks, and infer a taller parapet from SV34.
  span(82.398,108.39,-35.046,5.265,9.712,10.53,white)
  span(82.354,108.25,-30.247,10.531,.281,.146,cream)
  span(96.781,121.054,-36.256,5.155,7.274,10.31,white)
  span(102.447,115.362,-43.509,4.247,6.883,8.49,white)
  span(82.398,108.209,-30.127,.647,.165,1.296,grey)
  for(let j=0;j<8;j++){
    const x=84.025+3.165*j
    sash(x,-30.152,8.683,1.614,1.554,[.32,1.22,.43,.32,.93,.19,.37,1.45][j],2)
    sash(x,-30.152,5.752,2.709,1.372,[.33,.22,.19,1.31,1.36,.26,.08,1.32][j],3)
    if(j<3||j>5)sash(x,-30.152,2.455,2.617,1.97,j%2?1.91:1.38,3)
  }
  for(let j=0;j<4;j++){
    const x=114.794+j*1.679
    sash(x,-32.572,8.714,1.065,1.296,j===1?.89:.09,1)
    sash(x,-32.572,5.973,1.176,1.454,j===3?.17:1.411,1)
  }
  // The recessed middle opening is covered by a deep lintel and pier.
  box(96.691,-30.013,2.238,9.146,.456,2.605,0x303435)
  for(const x of [92.09,94.992,98.311,101.269]){
    box(x,-29.695,2.25,.385,.838,2.68,cream)
    face([x+.634,-29.712,2.248],.853,2.431,pi,iron,glass)
  }
  box(96.537,-29.618,3.559,11.411,1.073,.211,white)
  label([0,520,1024,616],96.57,-30.031,4.318,15.452,1.077)
  // Curved glass stair tower and upright coloured university banner.
  for(let i=0;i<12;i++){
    const a=pi*(i+.5)/12-pi/2,x=110.934-2.698*Math.sin(a),y=-32.845+2.698*Math.cos(a)
    const rot=turn(a)
    box(x,y,5.562,.761,.109,11.134,white,wall,rot)
    if(i>=2&&i<=9){
      face([x-.073*Math.sin(a),y+.073*Math.cos(a),5.34],.698,9.566,pi+a,0x999c95,tint)
      box(x-.362*Math.cos(a)-.115*Math.sin(a),y-.362*Math.sin(a)+.115*Math.cos(a),
        5.327,.058,.095,9.621,cream,wall,rot)
      for(let j=1;j<11;j++)box(x-.094*Math.sin(a),y+.094*Math.cos(a),.551+j*.866,.722,.076,.04,alloy,metal,rot)
    }
  }
  post(110.934,-32.845,2.776,11.143,.112,alloy)
  box(106.816,-29.887,6.454,1.861,.142,6.473,0xb7423a,wall)
  for(let j=0;j<9;j++)
    box(106.81,-29.8,3.742+j*.541,1.837,.036,.522,[0x36895c,0xb95050,0xdd803c][j%3],wall)
  label([926,913,1020,1005],106.81,-29.765,8.949,1.825,1.343)
  flush('1324 · sede universitaria y escalera curva')

  // Raised entrance, seven treads with yellow nosings, roof soffit and
  // two round columns. Leave the actual fence opening between the pillars.
  const center=118.058
  span(115.193,120.935,-28.017,3.644,9.212,.314,steel)
  span(115.361,120.763,-28.049,3.464,8.993,.066,cream)
  for(const x of [115.865,120.225])post(x,-24.746,.143,1.754,3.519,steel)
  for(const x of [116.083,118.023,120.005]){
    for(const y of [-24.656,-27.068,-29.627,-31.725]){
      post(x,y,.078,3.428,.022,iron)
      add(pier,[x,y,3.409],[.053,.053,.024],0xffedce,lamp)
    }
  }
  span(115.302,120.981,-26.635,.036,7.088,.069,0x9b8c77,5)
  span(115.301,120.719,-30.794,.509,3.592,1.006,cream)
  for(let i=0;i<7;i++){
    const h=.069+(i+1)*.135,y=-26.765-i*.351
    box(center,y,h/2,4.128,.354,h,0x8f8576,wall)
    box(center,y+.141,h+.007,4.14,.06,.029,yellow)
  }
  for(const dir of [-1,1]){
    const x=center+dir*2.054
    pole([x,-26.539,.997],[x,-29.297,2.057],.024,alloy)
    pole([x,-26.539,.077],[x,-26.539,.997],.027,alloy)
    pole([x,-29.297,1.028],[x,-29.297,2.057],.027,alloy)
  }
  for(let j=0;j<4;j++){
    const x=center+(j-1.5)*.958
    face([x,-32.435,2.254],.946,2.42,pi,iron,glass)
    box(x+.477,-32.367,2.255,.067,.089,2.432,iron,metal)
  }
  label([926,913,1020,1005],center,-32.317,2.48,1.095,1.094)
  flush('1324 · escalinata y marquesina')

  // Alternating sections of warm render and brick, dark welded wire above.
  function frontage(a,b){
    const n=Math.ceil((b-a)/2.323),d=(b-a)/n
    for(let i=0;i<n;i++){
      const x=a+(i+.5)*d
      box(x,-23.177,.437,d,.26,.879,i%3===2?clay:sand,i%3===2?masonry:wall)
      box(x-d/2,-23.146,1.649,.066,.09,1.698,iron,metal)
      face([x,-23.116,1.643],d,1.374,pi,iron,3)
    }
    span(a,b,-23.173,.917,.317,.096,sand)
    span(a,b,-23.117,2.351,.063,.076,iron,metal)
    box(b,-23.145,1.644,.067,.09,1.685,iron,metal)
  }
  frontage(78.128,115.431)
  frontage(120.858,122.393)
  for(const [x,w] of [[114.34,1.801],[121.589,1.18]]){
    box(x,-23.239,.904,w,.336,1.814,sand,wall)
    box(x,-23.051,1.183,w*.813,.064,.927,0x17294c,metal)
    box(x+.156,-23.002,1.423,.082,.041,.168,alloy,metal)
  }
  span(78.201,115.433,-26.662,.378,6.842,.757,0x989956,11)
  for(const [x,h,r] of [[81.682,6.52,2.976],[84.31,5.272,2.211],[103.758,3.493,1.247]])
    tree(x,-26.881,h,r,.744)
  for(const x of [87.02,90.334,100.284,108.11,112.615,114.157])bush(x,-25.553,1.086,.457)
  for(const x of [94.053,110.393]){
    post(x,-25.885,.051,2.001,2.774,iron)
    for(const s of [-1,0,1]){
      const z=s?3.418:3.697
      pole([x,-25.885,3.058],[x+s*.302,-25.885,z],.036,iron)
      add(globe,[x+s*.302,-25.885,z],[.134,.134,.143],0xffe0ad,lamp)
    }
  }
  flush('1324 · reja y jardín')

  // Park entrance at 70.49–78.12. The private descent is suggested by
  // the dark tunnel and curb gradient, above the shared sidewalk mesh.
  const park=74.397
  box(park,-28.382,.05,7.327,10.455,.055,0x6e6c64,5)
  box(park,-32.027,1.438,7.29,.183,2.938,0x17171a)
  box(park,-28.176,2.931,7.417,8.279,.364,0x605c53,wall)
  for(const x of [70.766,78.026]){
    box(x,-27.493,1.538,.217,8.692,3.09,sand,wall)
    box(x,-23.315,1.756,.121,.158,3.544,iron,metal)
    box(x,-23.208,2.302,.156,.057,.082,0x47ab61,lamp)
  }
  for(const x of [71.106,park,77.687]){
    box(x,-27.705,.148,.145,8.624,.155,yellow)
    box(x,-27.705,.229,.074,8.624,.021,0xf1c544)
  }
  for(const dir of [-1,1]){
    const x=park+dir*1.726,y=-24.109+dir*.704
    box(x,-24.109,.085,.152,1.618,.013,yellow)
    for(const s of [-1,1])
      box(x+.236*s,y-.226*dir,.088,.121,.719,.017,yellow,0,turn(-s*dir*.76))
    box(x,-23.482,2.576,2.227,.115,.391,dir>0?0xd46a2e:0x559344,wall)
    post(park+dir*.316,-27.883,.119,.598,1.112,iron)
    box(x,-27.884,1.136,2.89,.073,.102,white)
    for(let j=-2;j<=2;j++)box(x+j*.547,-27.839,1.136,.218,.019,.104,clay)
  }
  box(park,-23.63,3.434,7.532,.352,1.237,white,wall)
  box(76.711,-23.436,3.431,2.873,.046,1.212,0xe65331)
  label([0,640,594,764],73.093,-23.427,3.434,4.371,1.047)
  flush('Park Zone · rampa y barreras')
}
