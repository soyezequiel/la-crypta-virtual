import * as T from 'three'

// 23-032-025B · SV11, 02 and the municipal front photo. The heights of
// the survey are the tops of stepped footprints. Only the terrace outlines
// are derived from them. Floor sections and visible materials are estimates.
export function terraceWest({box,face,pole,add,flush,wall,glass,masonry,lamp,bush,turn}){
  const cream=0xd5cfba,lime=0xe5dfcf,stone=0xb4a98d,clay=0xae7452
  const bronze=0x4b392f,dark=0x282b29,iron=0x333934,metal=25,shutter=12,tint=21
  const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])
  function beam(a,b,z,d,h,col,k=wall){
    const len=Math.hypot(b[0]-a[0],b[1]-a[1])
    box((a[0]+b[0])/2,(a[1]+b[1])/2,z,len+.018,d,h,col,k,turn(angle(a,b)))
  }
  // The two brick ends meet the living rooms at 45 degrees. From 1358
  // the west end and its shaded rolling shutters are in the foreground.
  function windowBay(a,b,z,w,h,drop,balcony=false){
    const t=angle(a,b),rot=turn(t)
    const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2
    const pt=(u,v,h)=>[x+u*Math.cos(t)-v*Math.sin(t),y+u*Math.sin(t)+v*Math.cos(t),z+h]
    const frame=(u,v,H,W,D,h,color,k=wall)=>box(...pt(u,v,H),W,D,h,color,k,rot)
    frame(0,.07,0,w+.157,.154,h+.147,bronze)
    face(pt(0,.161,0),w,h,Math.PI+t,dark,glass)
    for(const u of [-.5,0,.5])frame(u*w,.193,0,.056,.079,h,bronze,metal)
    frame(0,.189,-h/2,w+.16,.183,.073,stone)
    if(drop>0){
      frame(0,.254,(h-drop)/2,w-.026,.053,drop,0x81482c,shutter)
      frame(0,.285,h/2-drop,w,.057,.058,bronze)
    }
    if(balcony){
      for(const u of [-.48,.48])frame(u*w,.365,-h*.27,.032,.038,.77,iron,metal)
      for(const h0 of [.32,.62,1.018])frame(0,.366,-h/2+h0,w,.039,.038,iron,metal)
    }
  }
  // Brick shell from 436164 and 436169, with a recessed top storey.
  box(39.79,-47.57,9.77,14.51,23.06,19.66,clay,masonry)
  box(39.8,-35.18,9.79,10.11,2.95,19.62,clay,masonry)
  box(39.79,-46.44,19.69,14.69,25.95,.19,lime,wall)
  box(39.47,-37.08,8.37,11.53,10.82,16.86,clay,masonry)
  box(34.91,-32.684,7.004,4.808,7.588,14.02,clay,masonry)
  box(32.91,-30.634,8.35,.799,3.127,16.698,clay,masonry)
  for(let i=0;i<6;i++){
    const z=1.54+i*2.8
    for(const side of [-1,1]){
      const x=39.79+side*7.305
      for(const y of [-38.66,-43.42,-48.15,-54.25]){
        face([x,y,z],3.26,1.04,side*Math.PI/2,dark,glass)
        box(x+side*.037,y,z-.55,.197,3.413,.087,stone,wall)
        for(const u of [-.56,.56])box(x+side*.043,y+u,z,.072,.046,1.042,bronze)
      }
    }
    if(i>0&&i<5){
      windowBay([32.67,-28.89],[36.71,-28.89],z,2.939,1.85,[0,1.78,1.38,.64,1.79][i],true)
      windowBay([36.92,-28.85],[39.68,-31.57],z,2.843,2.07,[0,.78,1.96,.25,.38][i])
      beam([36.91,-28.91],[39.68,-31.64],z-.123,.19,2.8,clay,masonry)
    }
    if(i>0){
      for(let j=0;j<2;j++){
        const x=39.74+j*2.48
        windowBay([x,-31.657],[x+2.416,-31.657],z-.094,2.236,2.36,i===3?.442:0)
      }
      windowBay([44.29,-31.57],[47.04,-34.39],z,2.595,1.864,i%2?.32:1.545,true)
      beam([44.28,-31.65],[47.03,-34.47],z-.123,.19,2.803,clay,masonry)
    }
  }
  flush('1352 · laterales y postigos de madera')

  // Faceted terrace fascias with a dark drip below and a metal handrail.
  // All vertices are specified in the street frame. The rear of each slab
  // extends behind the masonry so the angled ends do not float.
  function deck(z,points,back){
    const polygon=new T.Shape(points.concat([[points.at(-1)[0],back],[points[0][0],back]])
      .map(([x,y])=>new T.Vector2(x,y)))
    const slab=new T.ExtrudeGeometry(polygon,{depth:.182,bevelEnabled:false})
    add(slab,[0,0,z-.192],[1,1,1],0x928572,wall)
    for(let j=1;j<points.length;j++){
      const a=points[j-1],b=points[j]
      const width=Math.hypot(b[0]-a[0],b[1]-a[1])
      beam(a,b,z+.206,.176,.851,cream)
      beam(a,b,z-.208,.195,.048,bronze)
      beam(a,b,z+.634,.196,.059,lime)
      beam(a,b,z+1.028,.049,.046,iron,metal)
      const n=Math.ceil(width/1.39)
      for(let k=0;k<=n;k++){
        const t=k/n,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t
        box(x,y,z+.845,.031,.041,.387,iron,metal)
        if(k!==n)box(x,y,z+.207,.026,.181,.762,stone,wall)
      }
    }
  }
  deck(2.8,[[35.83,-28.92],[37.32,-26.33],[46.95,-26.33],[47.01,-33.08]],-35.16)
  deck(5.6,[[35.86,-27.77],[37.32,-26.33],[39.66,-26.33],[42.15,-28.84],[44.3,-31.55]],-33.64)
  deck(8.4,[[37.44,-29.42],[42.15,-28.84],[44.58,-26.42],[47,-28.87],[44.57,-31.28]],-34.32)
  deck(11.2,[[32.51,-28.6],[34.72,-26.55],[36.88,-28.86],[42.02,-31.56],[44.57,-31.28]],-33.62)
  deck(14,[[32.51,-28.87],[42.15,-28.84],[43.44,-30.14],[42.02,-31.56]],-33.53)
  deck(16.8,[[32.55,-31.59],[44.3,-31.55],[46.41,-33.67]],-35.2)
  for(const [x,y,h] of [[47,-28.87,8.53],[44.58,-26.42,8.58],[34.72,-26.55,11.43],
    [36.88,-28.86,14.42],[42.15,-28.84,14.41],[44.3,-31.55,16.97]]){
    box(x,y,h/2,.263,.271,h,cream,wall)
    box(x,y,.173,.376,.379,.354,stone)
  }
  for(const [x,y,z] of [[39.25,-26.85,2.8],[40.2,-27.52,5.6],[44.35,-27.71,8.4],
    [35.01,-27.52,11.2],[38.91,-29.37,14],[40.41,-32.16,16.8]]){
    box(x,y,z+.318,1.36,.391,.548,stone,wall)
    for(const dx of [-.421,0,.421])bush(x+dx,y,z+.766,.364)
  }
  flush('1352 · terrazas escalonadas')

  // Recessed lobby and open garden, meeting the pearly stone wall at
  // the west edge and the shared garage approach at X 49.68.
  box(39.244,-29.435,1.303,12.93,.517,2.67,0x3c3029)
  windowBay([32.92,-29.151],[38.133,-29.151],1.332,4.86,2.43,0)
  windowBay([38.26,-29.151],[45.43,-29.151],1.332,6.994,2.43,0)
  for(const x of [38,43.61,45.91])box(x,-27.153,2.563,.194,.209,.065,0xffdda8,lamp)
  for(const x of [41.681,41.933])pole([x,-28.81,.961],[x,-28.81,1.738],.029,bronze)
  box(36.11,-25.964,.096,14.85,5.87,.193,0x86a553,11)
  box(28.785,-26.46,1.318,.338,6.854,2.644,0xb3a99c,wall)
  box(28.784,-26.46,2.633,.394,6.894,.099,cream,wall)
  for(const [a,b] of [[[28.82,-23.19],[43.55,-23.19]],[[43.55,-23.19],[46.66,-26.294]]]){
    const d=Math.hypot(b[0]-a[0],b[1]-a[1])
    beam(a,b,.222,.281,.425,clay,masonry)
    beam(a,b,1.289,.092,.083,iron,metal)
    face([(a[0]+b[0])/2,(a[1]+b[1])/2,.837],d,.834,Math.PI+angle(a,b),dark,tint)
    const n=Math.ceil(d/1.79)
    for(let i=0;i<=n;i++)
      box(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,.879,.079,.078,.873,iron,metal)
  }
  for(const x of [30.71,31.96,33.86,35.28,39.15,40.32,42.52])
    bush(x,-25.18+.41*Math.sin(x),.896,.992)
  box(48.033,-26.93,.037,3.255,7.972,.067,0x9c9995,5)
  box(48.246,-30.47,1.41,2.863,.234,2.833,0x524338,shutter)
  box(48.136,-26.67,2.79,3.058,7.842,.232,cream,wall)
  beam([43.22,-23.38],[46.93,-27.11],2.796,.246,.281,cream)
  box(48.076,-23.56,1.39,3.105,.09,2.674,0x544740,metal)
  for(let i=0;i<3;i++)windowBay([46.6+i,-23.49],[47.544+i,-23.49],1.36,.856,2.464,0)
  flush('1352 · jardín y portería')
}
