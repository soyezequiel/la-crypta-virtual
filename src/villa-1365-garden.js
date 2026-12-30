import * as T from 'three'

// 1365, front garden facing Villanueva. The kerbs follow the street, while
// the lobby behind the landing rotates with the parcel. Depths, plant
// heights and the hidden end of the driveway are inferred from SV1.
export function entryGarden({box,pole,add,flush,wall,lamp,turn}){
  const white=0xeeeae1,stone=0xcdc1ad,trim=0xf5f4eb,beige=0xb8a88e
  const metal=25,iron=0x444440,bronze=0xb28a4c,brass=0xd9ac58
  const pi=Math.PI,tau=2*pi
  let state=1365
  const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const pick=palette=>palette[Math.floor(random()*palette.length)]
  const grey=0x998d80
  const v=(x,y,z)=>new T.Vector3(x,y,z)
  const rotation=(yaw,tilt,twist=0)=>new T.Quaternion().setFromEuler(new T.Euler(tilt,twist,yaw,'ZXY'))
  const section=(a,b)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],angle=Math.atan2(dy,dx)
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2]
    return (z,d,h,color,k=wall)=>box(...mid,z,Math.hypot(dx,dy),d,h,color,k,turn(angle))
  }
  function bed(points){
    const outline=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    const dirt=new T.ExtrudeGeometry(outline,{depth:1,bevelEnabled:false})
    add(dirt,[0,0,.021],[1,1,.446],0x9eaf5d,11)
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],side=section(a,b)
      side(.254,.158,.471,white)
      side(.493,.184,.04,trim)
      side(.061,.167,.066,stone)
    }
  }
  // Low white planter returns and splayed approach to the brass handrails.
  bed([[10.76,-5.685],[16.238,-5.685],[16.833,-4.258],[16.833,-3.32],
    [15.41,-3.32],[15.38,-1.185],[13.645,1.21],[10.76,1.21]])
  bed([[19.917,-5.685],[24.814,-5.685],[24.81,-2.36],[24.48,-1.589],
    [19.029,-1.87],[19.02,-3.32],[18.898,-3.32],[18.902,-4.272]])
  const entrance=17.866
  const landing=new T.Shape([[16.238,-5.685],[19.917,-5.685],[18.902,-4.251],[16.833,-4.251]]
    .map(([x,y])=>new T.Vector2(x,y)))
  add(new T.ExtrudeGeometry(landing,{depth:.165,bevelEnabled:false}),[0,0,.009],[1,1,1],stone,wall)
  // The treads end just below the oblique marble sill at Z=.540.
  box(17.53,-2.383,.268,3.33,1.91,.532,stone,wall)
  for(let i=0;i<4;i++){
    const t=i/4
    box(18.078-.209*t,-5.657+t*1.397,.177,3.44-1.61*t,.012,.005,beige)
  }
  for(let i=0;i<8;i++){
    const length=i===0||i===7?.56:1.29
    box(16.614+i*.41,-5.65+length*.5,.177,.012,length,.005,beige)
  }
  for(let i=0;i<3;i++){
    const y=-4.109+i*.312,z=.249+i*.141
    box(entrance,y,z*.5,2.08,.311,z,beige,wall)
    box(entrance,y-.014,z-.017,2.091,.335,.036,0xe9e2d5,wall)
    box(entrance,y-.167,z-.05,2.082,.019,.018,0x8c8174)
    for(const x of [17.431,18.311])box(x,y,z+.002,.004,.31,.005,grey)
  }
  for(const x of [16.927,18.805]){
    for(const [y,h,top] of [[-4.181,.249,1.117],[-3.487,.531,1.439],[-3.042,.534,1.439]]){
      pole([x,y,h],[x,y,top],.025,bronze)
      pole([x,y,h],[x,y,h+.036],.059,brass)
    }
    pole([x,-4.203,1.106],[x,-3.473,1.444],.033,brass)
    pole([x,-3.49,1.439],[x,-3.028,1.439],.033,brass)
  }
  // Plaster pier against the house boundary, with a small cream fixture.
  box(10.753,-5.5,1.298,.438,.538,2.596,white,wall)
  box(10.753,-5.5,2.617,.571,.614,.084,stone,wall)
  box(10.753,-5.5,2.671,.586,.642,.041,trim,wall)
  box(10.753,-5.824,2.307,.204,.141,.217,0xc8b998,wall)
  box(10.753,-5.891,2.271,.146,.051,.108,0xf8dfb8,lamp)
  box(10.607,-2.221,.935,.217,6.048,1.87,white,wall)
  // Mirrored access panels on the projecting service box in the right lawn.
  box(22.37,-5.636,.294,1.065,.551,.542,white,wall)
  box(22.37,-5.636,.577,1.145,.617,.061,trim,wall)
  for(const x of [22.156,22.584]){
    box(x,-5.921,.291,.389,.034,.459,0x7b7970,metal)
    box(x,-5.943,.291,.34,.019,.412,0xaaa999,metal)
    for(let j=0;j<6;j++)box(x,-5.958,.376+j*.019,.259,.009,.008,0x6a6b65,metal)
    box(x,-5.961,.22,.219,.011,.044,0x9c8870)
    box(x+.107,-5.958,.299,.027,.018,.042,iron,metal)
  }
  flush('1365 · gradas y servicios')

  // Left strip with pedestrian kerb, central ramp, cross drain, short
  // painted stops and stippled control cabinets under the side return.
  const rampAngle=-.0143,slope=rotation(0,rampAngle)
  const grade=y=>.155+(y+5.718)*Math.tan(rampAngle)
  box(29.073,-1.0,grade(-1)-.055,8.37,9.435,.108,0xb0a591,wall,slope)
  for(let j=0;j<7;j++){
    const y=-5.511+j*1.29
    box(29.073,y,grade(y),8.296,.019,.005,grey,wall,slope)
  }
  for(const [x,d,h] of [[25.02,.267,.061],[26.596,.338,.108],[32.863,.282,.088]]){
    box(x,-1.12,grade(-1.12)+h*.5,d,9.19,h,stone,wall,slope)
    box(x,-1.12,grade(-1.12)+h,d+.014,9.213,.017,white,wall,slope)
  }
  box(29.869,-5.625,.173,6.18,.128,.021,0x46443d,metal)
  for(let i=0;i<72;i++)box(26.86+i*.084,-5.624,.188,.022,.121,.014,grey,metal)
  for(const x of [28.031,30.498]){
    box(x,-4.263,.169,1.389,.222,.077,0xc79732,wall,slope)
    for(const side of [-1,1])box(x+side*.336,-4.263,.214,.226,.234,.012,0xb5a476)
  }
  box(33.114,1.408,1.522,.301,14.274,3.044,0xe4ddd1,wall)
  box(33.114,1.408,3.069,.409,14.328,.092,white,wall)
  box(32.975,1.412,1.979,.051,14.243,.031,0xc7bba9,wall)
  box(32.991,1.41,2.51,.095,14.231,1.031,0xcebeaa,wall)
  // Steps in wall render and the raised party wall along the brick tower.
  for(const y of [-5.49,-3.1,-.63,1.83,4.38,6.84,8.27]){
    box(33.024,y,1.585,.357,.391,3.174,stone,wall)
    box(33.024,y,3.209,.419,.438,.08,trim,wall)
    for(const z of [.64,1.322,1.87,2.48,2.94])box(32.823,y,z,.08,.395,.106,white,wall)
  }
  for(const y of [-3.1,1.83]){
    box(32.736,y,1.348,.087,.262,.304,stone,wall)
    box(32.686,y,1.36,.027,.132,.185,0xefdcbc,lamp)
  }
  // Garage beyond the crest is approximate. The navigable strip ends on Villanueva.
  box(29.181,8.357,1.899,8.101,.329,3.801,0xbcaf9e,wall)
  box(29.121,6.015,-.032,8.159,4.61,.121,0xa1998c,wall)
  box(25.114,5.78,1.63,.225,5.217,3.261,beige,wall)
  box(29.061,5.784,3.333,8.015,5.183,.263,0xab9c88,wall)
  box(27.422,3.838,1.512,4.22,.419,3.045,stone,wall)
  box(29.64,5.822,1.54,.298,4.511,3.161,stone,wall)
  for(let j=0;j<3;j++){
    const x=25.954+j*1.279
    box(x,3.62,1.521,1.256,.117,2.961,0x998773,wall)
    box(x-.62,3.543,1.521,.023,.061,2.981,0x766958,metal)
    if(j===2)for(let k=0;k<5;k++)for(let n=0;n<4;n++)
      box(x-.241+n*.158,3.55,1.667+k*.119,.059,.055,.066,0x37322e)
  }
  box(29.049,3.339,3.218,8.221,.839,.359,white,wall)
  box(29.049,3.247,3.027,8.195,.782,.043,0x786e63,wall)
  for(const x of [25.22,32.646])box(x,3.061,1.52,.354,1.121,3.039,stone,wall)
  box(31.27,8.127,1.298,3.147,.189,2.624,0x605b54,12)
  for(const y of [4.54,6.14,7.74]){
    box(31.27,y,3.046,3.23,.23,.352,stone,wall)
    box(31.27,y,2.856,1.33,.082,.038,0xffe7c1,lamp)
  }
  box(29.19,3.527,.54,.423,.116,.679,0xcac3b5,wall)
  box(29.19,3.457,.534,.338,.064,.573,0x918671,metal)

  // Convex traffic mirror on a bracket and slender freestanding post.
  const origin=v(26.5,-2,2.126),yaw=-.31
  const q=turn(yaw)
  const local=(x,y,z=0)=>v(x,y,z).applyQuaternion(q).add(origin).toArray()
  pole([25.011,-5.078,.231],local(-.665,.093),.024,0x696352)
  pole(local(-.707,.09),local(.09,.09),.032,iron)
  pole(local(-.665,.09,-.352),local(-.665,.09,.196),.027,iron)
  const disk=new T.CircleGeometry(1,36).rotateX(pi/2)
  add(disk,local(0,.034),[.303,1,.303],iron,metal,q)
  // SphereGeometry's polar axis starts at +Y. Rotate it to face the road
  // so the entire curved face sits ahead of the backing, including the rim.
  const lens=new T.SphereGeometry(1,36,6,0,tau,0,.364).rotateX(pi)
  add(lens,local(0,.74),[.772,.772,.772],0xd4e4e6,35,q)
  flush('1365 · rampa y espejo')

  // Rounded privet core and clipped boxwood. Real leaves interrupt the
  // silhouette, without a repeated line of faceted spherical bushes.
  const core=new T.SphereGeometry(1,16,9),vertices=core.attributes.position
  const rounded=a=>Math.sign(a)*Math.pow(Math.abs(a),.487)
  for(let i=0;i<vertices.count;i++){
    vertices.setXYZ(i,rounded(vertices.getX(i)),rounded(vertices.getY(i)),rounded(vertices.getZ(i)))
  }
  core.computeVertexNormals()
  add(core,[11.355,-1.771,1.489],[.448,3.619,1.004],0x253722,15)
  add(core,[11.961,-2.085,.554],[.204,3.031,.101],0x5d7224,15)
  const crown=new T.IcosahedronGeometry(1,1)
  const plants=[
    [19.873,-2.402,.759,.49,.482,.336],
    [20.558,-2.621,.831,.525,.438,.382],
    [21.243,-2.71,.861,.546,.421,.368],
    [21.986,-2.736,.894,.588,.411,.412],
    [22.658,-2.62,.815,.456,.374,.344],
    [23.955,-2.472,.812,.428,.417,.31],
    [24.208,-3.157,.764,.436,.492,.347],
    [24.325,-3.843,.69,.287,.322,.268]]
  for(const [x,y,z,w,d,h] of plants)add(crown,[x,y,z],[w*.878,d*.846,h*.883],0x294023,15)
  box(21.995,-2.753,.482,4.771,1.11,.051,0x493b29)
  const rock=new T.IcosahedronGeometry(1,0)
  const pebbles=[0xc5b092,0xb3a190,0x897966,0x998576,0xc7bca9]
  for(let j=0;j<52;j++){
    const x=19.267+j*.097,y=-3.541+.123*Math.sin(j*.159)
    const r=.035+random()*.051
    add(rock,[x,y,.487+random()*.026],[r,r*1.25,r*.731],pick(pebbles),wall,turn(random()*tau))
  }
  for(let j=0;j<38;j++){
    const x=j<22?10.94+random()*1.045:15.769+random()*.385
    const y=j<22?-5.083-random()*.46:-4.176+random()*.56
    const r=.044+random()*.079
    add(rock,[x,y,.498+random()*.045],[r,r*.831,r*.722],pick(pebbles),wall,turn(random()*tau))
  }
  flush('1365 · ligustro recortado y borde de piedra')

  // A shared rosette has curved blades, each narrower at the tip. Keep the
  // geometry doublesided to catch the shadows on the underside of leaves.
  function sprout(count,broad){
    const positions=[],uv=[],indices=[]
    for(let i=0;i<count;i++){
      const a=i*2.39996,j=positions.length/3
      const extent=.539+.451*random(),reach=.252+.642*random()
      const w=broad?.191:.079
      const blade=(r,t,z)=>{
        positions.push(r*Math.cos(a)-t*Math.sin(a),r*Math.sin(a)+t*Math.cos(a),z)
        uv.push(t/w*.5+.5,z)
      }
      blade(0,0,0)
      blade(reach*.28,-w,extent*.661)
      blade(reach*.238,.14*w,extent*.748)
      blade(reach*.28,w,extent*.661)
      blade(reach,0,extent*(1.151-reach*.61))
      indices.push(j,j+1,j+2,j,j+2,j+3,j+1,j+4,j+2,j+2,j+4,j+3)
    }
    const g=new T.BufferGeometry()
    g.setIndex(indices)
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.computeVertexNormals()
    return g
  }
  const leaf=sprout(4,true),plant=sprout(13,false),blossom=sprout(7,true)
  const darkLeaves=[0x244028,0x344827,0x415828,0x203627,0x45603a,0x324731,0x384c29]
  const lightLeaves=[0x91a748,0x98bc54,0x648138,0x75913d,0x4a6c35,0x9dab4c,0xc4bc62]
  // Staggered, overlapping patches on both visible faces of the clipped hedge.
  for(let i=0;i<1260;i++){
    const t=random(),front=i<214,top=i>1137
    const x=front?11.024+random()*.677:top?11.053+.627*random():11.718+.092*random()
    const y=front?-5.304+random()*.073:-5.145+t*6.112
    const z=top?2.456:.607+random()*(1.751-.146*t)
    const f=.112+.099*random(),r=front?0:pi*.5
    add(leaf,[x,y,z],[f,f,f*.881],pick(darkLeaves),20,rotation(r,.87,random()*tau))
  }
  for(let i=0;i<192;i++){
    const x=11.931+.345*random(),y=-5.17+5.975*random()
    const f=.096+random()*.093
    add(leaf,[x,y,.574],[f,f,f],pick(lightLeaves),20,turn(random()*tau))
  }
  // The taller yucca peeks above the far end of the privet.
  pole([12.184,-.382,.49],[12.303,-.319,2.366],.073,0x685439)
  for(let j=0;j<4;j++){
    const r=.448+j*.059
    add(plant,[12.303,-.319,2.129+j*.061],[r,r,r*1.323],0x365821,20,turn(j*.68))
  }
  for(const [x,y] of [[15.86,-3.795],[16.124,-3.833],[23.45,-2.725],[23.69,-2.04],[23.309,-2.73]]){
    const f=x<17?.31:.812
    add(plant,[x,y,.496],[f,f,f*1.414],0x345523,20,turn(random()*tau))
  }
  // Stagger leaf origins along the outside of individual crowns. A full
  // rectangular core used to occlude nearly all leaves at the front.
  for(const [x,y,z,w,d,h] of plants){
    for(let i=0;i<138;i++){
      const a=i*2.4,t=random()*1.809-.824,k=Math.sqrt(1-t*t),f=.101+random()*.102
      const cx=x+w*Math.cos(a)*k,cy=y+d*Math.sin(a)*k
      const col=pick(x>20&&x<23&&random()<.78||random()<.36?lightLeaves:darkLeaves)
      add(leaf,[cx,cy,z+t*h],[f,f,f],col,20,rotation(a+pi*.5,Math.acos(t),random()*pi))
    }
  }
  for(let i=0;i<217;i++){
    const x=19.42+random()*4.208,y=-3.209+random()*.211,f=.145+.119*random()
    add(leaf,[x,y,.568],[f,f,f],pick(random()<.45?lightLeaves:darkLeaves),20,rotation(random()*tau,.54))
  }
  for(let i=0;i<54;i++){
    const a=random()*tau,r=.061+random()*.083
    const x=23.411+random()*.589,y=-4.267+random()*.561
    const z=.613+random()*.179
    add(leaf,[x,y,.535],[.227,.216,z-.412],0x406832,20,turn(a))
    add(blossom,[x,y,z],[r,r,r*.9],pick([0xe16647,0xe23d45,0xfff5dc,0xf48d66]),20,rotation(a,.581))
    add(rock,[x,y-.032,z+r*.42],[.031,.03,.033],0xffad65,20)
  }
  flush('1365 · brotes, cintas y flores',undefined,34)

  // Short, sparse blades leave the mottled grass map visible underneath.
  for(let i=0;i<651;i++){
    const x=i<320?12.335+random()*3.291:19.96+random()*3.301
    const y=i<320?-5.55+random()*3.67:-5.512+random()*1.817
    const r=random()*.062+.036
    add(leaf,[x,y,.466],[r,r,r*.73],pick([0x527536,0x536c2b,0x72833b,0x9c9547]),20,turn(random()*tau))
  }
  flush('1365 · césped del acceso',undefined,18)
}

