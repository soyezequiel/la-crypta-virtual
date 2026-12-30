import * as T from 'three'

// 23-032-025A. The terraces recede in a zigzag from Villanueva. Outline
// points are in the block frame from 436135, 436118/120, 436132 and 436629.
// Vertical details, shutters and openings are estimated from SV13/24 and USIG.
export function terraceEast({box,face,pole,add,flush,wall,glass,masonry,lamp,bush,turn}){
  const plaster=0xcbbfa9,edge=0xe6dccb,iron=0x35302d,wood=0x784633,ochre=0xb67a54
  const dark=0x211d1b,concrete=0x93846f,metal=25
  const local=(a,b)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],w=Math.hypot(dx,dy),angle=Math.atan2(dy,dx),rot=turn(angle)
    const point=(u,v,z)=>[a[0]+(dx*u-dy*v)/w,a[1]+(dy*u+dx*v)/w,z]
    const beam=(u,v,z,l,d,h,color,k=wall)=>box(...point(u,v,z),l,d,h,color,k,rot)
    const panel=(u,v,z,l,h,color,k=glass)=>face(point(u,v,z),l,h,angle+Math.PI,color,k)
    return {w,beam,panel,point}
  }
  const prism=outline=>new T.ExtrudeGeometry(new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y))),
    {depth:1,bevelEnabled:false})
  const eachEdge=(path,fn)=>{
    for(let i=1;i<path.length;i++)fn(local(path[i-1],path[i]),i-1)
  }
  const back=[[53.33,-37.03],[56.05,-34.15],[65.36,-33.79],[67.51,-35.91]]
  const mass=prism([...back,[68.3,-60.91],[53.87,-61.13]])
  add(mass,[0,0,.02],[1,1,19.58],ochre,masonry)
  add(mass,[0,0,19.6],[1,1,.14],plaster,wall)
  const bay=[[62.79,-28.93],[65.34,-26.69],[67.21,-28.27],[67.46,-34.65]]
  add(prism([...bay,[67.48,-36],[62.64,-34.3]]),[0,0,2.85],[1,1,8.35],ochre,masonry)
  const ledge=prism([[53.54,-34.45],[55.41,-32.33],[66.1,-31.92],[67.41,-33.42],
    [67.49,-36.82],[53.29,-37.07]])
  add(ledge,[0,0,15.28],[1,1,1.52],ochre,masonry)
  const landing=[[52.93,-29.41],[55.41,-26.59],[58.26,-29.11]]
  const terrace=[[58.26,-29.11],[60.63,-26.42],[62.7,-26.42],[64.13,-27.76]]
  const upper=[[55.68,-32.02],[57.07,-30.45],[58.26,-29.11],[62.81,-28.93],[65.98,-28.83]]
  const slab1=prism([...landing,...terrace.slice(1),[66.11,-31.93],[65.43,-35],[53.24,-37.12]])
  const slab2=prism([...upper,[66.11,-31.93],[65.43,-35],[53.33,-37.09]])
  const slab3=prism([...landing,[62.81,-28.93],[66.11,-31.93],[65.43,-35],[53.24,-37.12]])
  function opening({w,beam,panel},z,h,drop,id){
    const glassWidth=w-.43
    beam(w/2,.044,z+h/2,glassWidth+.14,.124,h+.128,wood,masonry)
    panel(w/2,.116,z+h/2,glassWidth,h,dark)
    for(const x of [.214,w/2,w-.214])
      beam(x,.151,z+h/2,.075,.081,h+.089,iron,metal)
    for(const offset of [-.052,h+.05])
      beam(w/2,.174,z+offset,glassWidth+.167,.231,.118,iron,metal)
    if(drop>0){
      const height=drop*h
      beam(w/2,.212,z+h-height/2,glassWidth-.055,.064,height,id%2?0x754534:0x784c3c,12)
      beam(w/2,.261,z+h-height,glassWidth,.051,.034,iron,metal)
    }
    if(id%3===1)beam(w/2,.281,z+.44,glassWidth+.11,.047,.062,iron,metal)
  }
  function balcony(path,z){
    eachEdge(path,({w,beam})=>{
      beam(w/2,0,z+.237,w+.049,.183,.828,plaster)
      beam(w/2,.004,z-.169,w+.092,.217,.099,concrete)
      beam(w/2,.008,z+.64,w+.024,.217,.069,edge)
      beam(w/2,.017,z+1.036,w+.057,.053,.05,iron,metal)
      const n=Math.ceil(w/1.328)
      for(let j=0;j<=n;j++)beam(w*j/n,.036,z+.835,.033,.049,.415,iron,metal)
      for(let j=0;j<n;j++)beam((j+.53)*w/n,.094,z+.231,.014,.014,.751,concrete)
    })
  }

  for(const [x,y] of [[54.22,-32.23],[55.49,-26.92],[58.29,-29.38],[61.61,-26.81],[65.12,-29.64]]){
    const h=x<58?8.47:x<59?14:5.77
    box(x,y,h/2,.287,.297,h,plaster,wall)
    box(x,y,.294,.316,.339,.56,concrete,wall)
  }
  for(const [path,z,surface] of [[landing,2.85,slab1],[landing,5.6,slab1],[landing,8.4,slab3],
    [upper,11.2,slab2],[upper,14,slab2]]){
    add(surface,[0,0,z-.173],[1,1,.186],wood,wall)
    balcony(path,z)
    if(z<8)balcony(terrace,z)
    for(let j=0;j<7;j++)box(59.72,-30.67-j*.418,z-.186,4.24,.046,.058,0x59402b)
  }
  for(let i=0;i<3;i++){
    eachEdge(bay,(e,k)=>opening(e,3.58+i*2.8,1.704,
      [[.98,.98,.28],[.95,.78,.53],[.07,.28,.8]][i][k],i+k))
  }
  for(let j=0;j<7;j++){
    eachEdge(back,(e,i)=>opening(e,j*2.8+.255,2.23,j===0?0:Math.abs(Math.sin(j*1.31+i))*.76,j+i))
    const z=j*2.8+1.51
    for(const [x0,x1,y0,y1,s] of [[53.34,53.85,-37.04,-61.13,-1],[67.51,68.31,-36.49,-60.91,1]]){
      for(let k=1;k<=5;k++){
        const x=x0+(x1-x0)*k/6+s*.056,y=y0+(y1-y0)*k/6
        face([x,y,z],2.294,1.461,s*Math.PI/2,iron,glass)
        box(x+s*.091,y,z-.741,.241,2.39,.082,wood)
        box(x+s*.081,y,z+.411,.118,2.275,.612,wood,12)
      }
    }
  }
  for(let i=0;i<4;i++){
    const y=-30.31-i*1.043
    box(64.111,y,14.938,3.97,.196,.231,wood)
  }
  for(const x of [62.39,65.84])box(x,-31.917,14.431,.204,.223,1.144,ochre,masonry)
  flush('1348 · ladrillo y terrazas escalonadas')

  // Black glass and brick enclosure interrupted by the garage ramp.
  const line=[[49.73,-23.33],[53.261,-23.182],[63.36,-23.171],[66.32,-24.97],[66.71,-27.34]]
  eachEdge(line,({w,beam,panel})=>{
    beam(w/2,0,.159,w+.027,.223,.282,ochre,masonry)
    beam(w/2,0,.296,w,.25,.06,wood)
    beam(w/2,0,1.137,w,.073,.053,iron,metal)
    panel(w/2,0,.714,w,.767,0x354237,21)
    const n=Math.ceil(w/1.31)
    for(let i=0;i<=n;i++)beam(i*w/n,0,.728,.061,.071,.84,iron,metal)
  })
  eachEdge([[66.71,-27.34],[66.91,-31.18]],({w,beam})=>beam(w/2,0,.472,w,.163,.948,concrete))
  box(68.567,-27.06,.015,3.65,8.1,.051,0x777260,13)
  box(68.65,-31.03,1.21,3.534,.239,2.43,dark,12)
  box(68.65,-30.873,2.567,3.716,.889,.249,concrete)
  box(70.281,-26.96,1.337,.219,7.941,2.69,concrete)
  box(70.146,-23.187,1.065,.275,.164,.33,0x625443,metal)
  box(70.127,-23.068,1.132,.161,.073,.058,0xffc786,lamp)
  const lawn=prism([...line,[66.54,-32.42],[50.13,-34.159]])
  add(lawn,[0,0,-.012],[1,1,.12],0x827f44,11)
  box(52.47,-28.723,.112,2.627,10.453,.141,0x9b9485,wall)
  for(let j=0;j<5;j++)box(52.47,-29.432-j*.344,.19+j*.057,2.147,.358,.141+j*.117,plaster)
  for(const x of [53.88,54.68,55.47,57.27,58.13,59.76,60.51,61.71,62.31,63.36,64.31,65.38]){
    bush(x,-24.836+.263*Math.cos(2*x),.501,.586+.222*Math.sin(x*3))
  }
  for(const x of [55.71,56.83,60.72,64.54]){
    const y=-25.54,h=.931+.537*Math.cos(8.731*x)
    pole([x,y,.069],[x,y,h],.063,wood)
    for(let j=0;j<11;j++){
      const a=j*2.4
      face([x+Math.cos(a)*.451,y+Math.sin(a)*.451,h+.206],1.19,.658,a,0x587342,6,.613)
    }
  }
  flush('1348 · retiro y entrada de cochera')
}

