import * as T from 'three'

// 23-032-024. Use the surveyed property line rather than stacking rotated
// boxes at the corner. The tall windows, cast trim, grille patterns and
// garage follow 05, SV17, SV20 and the front-on 2007 cadastral photograph.
// The SHP's 2.8/5.6 m strata do not resolve the vaulted hall or its crest.
export function redCorner({box,pole,add,flush,wall,lamp,label,turn}){
  const ivory=0xe9e1d5,bright=0xffefd4,red=0xa04338,oxblood=0x813129,rose=0xba5842
  const iron=0x201c1c,shade=0x291f1c,green=0x11352a,metal=25,pi=Math.PI
  const cap=new T.CircleGeometry(1,18,0,pi).rotateX(pi/2)
  const bow=new T.RingGeometry(.835,1,20,1,0,pi).rotateX(pi/2)
  const band=new T.RingGeometry(.936,1,20,1,0,pi).rotateX(pi/2)
  const curl=new T.RingGeometry(.842,1,12).rotateX(pi/2)
  const knob=new T.OctahedronGeometry(1)
  const tile=new T.CylinderGeometry(.082,.073,.593,8,1,true,-pi/2,pi).rotateX(-.29)
  const tiles=[0xb95c38,0x9a4831,0xbb6845,0x914a38,0xad5233]
  const corners=[[130.008,-22.957],[139.602,-22.95],[142.879,-25.264],
    [146.623,-35.414],[143.884,-36.514],[140.808,-37.365],[132.203,-37.367],
    [129.019,-34.47],[129.024,-27.14],[130.008,-27.14]]
  const shape=new T.Shape(corners.map(xy=>new T.Vector2(...xy)))
  const body=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false})
  add(body,[0,0,.003],[1,1,7.16],ivory,wall)
  add(body,[0,0,7.163],[1,1,.294],oxblood,wall)

  // Street-facing roof tiles with dark timber rafter tails. The narrow
  // carriage door terrace along Villanueva has a lower, independent eave.
  function eave(at,rot,width,z){
    const row=Math.ceil(width/.157)
    for(let j=0;j<row;j++){
      const u=(j+.5)*width/row
      add(tile,at(u,.192,z),[1,1,1],tiles[(j*7+Math.floor(j/4))%5],wall,rot)
    }
    for(let j=.24;j<width-.1;j+=.453)
      box(...at(j,.195,z-.211),.116,.495,.119,0x583b2e,wall,rot)
  }

  // Separate local axes ensure real returns at both side junctions.
  function frontage(start,end,style){
    const dx=end[0]-start[0],dy=end[1]-start[1]
    const length=Math.hypot(dx,dy),angle=Math.atan2(dy,dx),rot=turn(angle)
    const at=(u,v,z)=>[start[0]+(dx*u-dy*v)/length,start[1]+(dy*u+dx*v)/length,z]
    const block=(u,v,z,w,d,h,color,k=wall)=>box(...at(u,v,z),w,d,h,color,k,rot)
    const ornament=(g,u,v,z,w,h,color,k=wall)=>add(g,at(u,v,z),[w,1,h],color,k,rot)
    const scroll=(u,v,z,w,h)=>ornament(curl,u,v,z,w,h,iron,metal)
    const mid=length/2
    block(mid,.024,.468,length+.05,.086,.922,red)
    block(mid,.051,.93,length+.051,.094,.077,rose)
    block(mid,.05,.136,length+.042,.1,.22,oxblood)
    block(mid,.073,7.142,length+.05,.406,.257,ivory)
    block(mid,.081,6.998,length+.074,.287,.067,bright)
    if(style!=='corner')eave(at,rot,length,7.391)

    function pilaster(x,w){
      block(x,.06,3.93,w,.136,6.421,red)
      for(const [z,dy,h,f,color] of [[.53,.211,.885,.092,red],[.943,.22,.063,.114,rose],
        [6.384,.19,.077,.119,ivory],[6.473,.26,.114,.196,bright],[6.725,.201,.412,.142,red],
        [6.963,.325,.103,.218,ivory],[7.06,.43,.086,.303,bright]]){
        block(x,.051,z,w+f,dy,h,color)
      }
    }
    function balcony(x,z){
      block(x,.361,z-.036,2.148,.744,.131,oxblood)
      block(x,.344,z-.132,2.041,.683,.074,red)
      for(const s of [-1,1]){
        block(x+s*.83,.338,z-.184,.11,.588,.101,iron)
        pole(at(x+s*.83,.108,z-.594),at(x+s*.83,.61,z-.211),.024,iron)
        for(const u of [0,.3,.6])block(x+s*.992,.101+u,z+.463,.036,.038,.948,iron,metal)
        for(const h of [.083,.214,.846,.948])block(x+s*.992,.413,z+h,.044,.649,.038,iron,metal)
      }
      for(const h of [.08,.217,.841,.953])block(x,.712,z+h,2.037,.048,h>.9?.053:.023,iron,metal)
      for(let i=-6;i<=6;i++)block(x+i*.164,.711,z+.486,.021,.021,.912,iron,metal)
      for(let j=-2;j<=2;j++){
        const u=x+j*.397
        scroll(u,.728,z+.535,.147,.248)
        for(const side of [-1,1])scroll(u+side*.086,.738,z+.527,.063,.091)
      }
    }
    function window(x,w,sill,spring,rise,trim,grille=true){
      const r=w/2,h=spring-sill
      block(x,.053,sill+h/2,w+.032,.065,h+.025,shade)
      ornament(cap,x,.087,spring,r+.014,rise+.011,shade)
      block(x,.095,sill+h/2,w-.124,.033,h-.089,0x282622,metal)
      ornament(cap,x,.113,spring,r-.062,rise-.064,0x242221,metal)
      ornament(bow,x,.078,spring,r+.224,rise+.233,trim)
      ornament(band,x,.119,spring,r+.162,rise+.169,trim===red?rose:bright)
      ornament(band,x,.115,spring,r+.226,rise+.24,trim===red?oxblood:ivory)
      for(const dir of [-1,1]){
        const u=x+dir*(r+.13)
        block(u,.115,spring,.243,.16,.086,trim)
        block(u,.107,spring-.075,.175,.112,.069,trim)
        add(knob,at(u,.121,spring-.149),[.055,.059,.111],trim,wall,rot)
      }
      for(const a of [.105,.51,.916])
        block(x,.124,sill+h*a,w,.049,.037,iron,metal)
      for(let j=-4;j<=4;j++){
        const u=r*j/4.43,k=h+rise*Math.sqrt(1-(u/r)**2)
        block(x+u,.139,sill+k/2,.021,.033,k,iron,metal)
        if(grille&&j%2===0){
          scroll(x+u,.151,sill+h*.58,.066,.156)
          scroll(x+u,.15,sill+h*.16,.056,.084)
        }
      }
      for(let i=1;i<8;i++){
        const a=i*pi/8
        pole(at(x,.142,spring),at(x+r*Math.cos(a),.142,spring+rise*Math.sin(a)),.012,iron)
      }
    }

    if(style==='corner'){
      pilaster(.34,.725)
      pilaster(length-.34,.725)
      window(mid,1.314,3.061,5.024,.641,red)
      block(mid,.068,2.096,1.314,.094,1.491,shade)
      for(let i=-4;i<=4;i++)block(mid+i*.146,.14,2.09,.022,.041,1.483,iron,metal)
      for(const z of [1.474,2.194,2.684])block(mid,.134,z,1.317,.038,.039,iron,metal)
      // The white parapet rises in reverse curves. A burgundy quatrefoil
      // is inset at its centre. The paired volutes return into the eaves.
      const crown=t=>7.317+1.352/(1+Math.exp(10*(t-.554)))+.433*Math.exp(-t*t*6.28)
      const profile=new T.Shape()
      profile.moveTo(0,7.04)
      for(let j=0;j<=42;j++){
        const u=length*j/42,z=crown(Math.abs(mid-u)/mid)
        profile.lineTo(u,z)
        if(j>0){
          const prev=u-length/42
          pole(at(prev,.112,crown(Math.abs(mid-prev)/mid)),at(u,.112,z),.073,red)
        }
      }
      profile.lineTo(length,7.04)
      profile.closePath()
      const gable=new T.ExtrudeGeometry(profile,{depth:.31,bevelEnabled:false}).rotateX(pi/2)
      add(gable,at(0,.101,0),[1,1,1],ivory,wall,rot)
      const motif=i=>{
        const a=pi*i/18,r=.427+.041*Math.cos(4*a)
        return at(mid+r*Math.cos(a),.184,8.099+r*Math.sin(a))
      }
      for(let i=0;i<36;i++)pole(motif(i),motif(i+1),.061,red)
      for(const s of [-1,1]){
        ornament(cap,mid+s*1.289,.158,7.75,.245,.252,red)
        ornament(curl,mid+s*1.289,.168,7.75,.268,.272,red)
      }
      return
    }

    // The end bay next to the chamfer is a single high window above
    // unbroken plaster. The two-storey bay beside it has a projecting balcony.
    const near=style==='villa'
    const twin=near?length*.244:length*.791
    const tall=near?length*.734:length*.272
    if(near){
      pilaster(.288,.628)
      pilaster(4.726,.823)
      pilaster(length-.356,.72)
    }else{
      block(length*.795,.028,3.948,length*.404,.091,6.186,red)
      pilaster(.345,.72)
      pilaster(length*.58,.654)
      pilaster(length-.346,.72)
    }
    window(tall,1.467,3.078,5.103,.697,red)
    window(twin,1.386,1.462,2.508,.32,near?red:bright)
    window(twin,1.472,3.936,5.685,.389,near?red:bright,false)
    block(twin,.11,1.419,1.79,.286,.089,oxblood)
    block(twin,.112,1.342,1.582,.224,.102,red)
    balcony(twin,3.924)
    if(!near){
      const x=mid-.749
      block(x,.102,3.781,.081,.218,6.256,0x5c5951,metal)
      for(const z of [1.265,3.226,5.438])block(x,.128,z,.145,.221,.057,iron,metal)
    }else{
      label([505,797,999,897],start[0]+length-.452,.244+start[1],2.521,.946,.198,pi)
    }
  }

  frontage(corners[0],corners[1],'villa')
  frontage(corners[1],corners[2],'corner')
  frontage(corners[2],corners[3],'lateral')
  // Two stepped chimney stacks behind the parapet.
  for(const [x,y,h] of [[131.31,-25.29,9.51],[144.21,-34.616,9.19]]){
    box(x,y,(h+7.16)/2,.522,.571,h-7.16,red,wall)
    for(const [k,w,col] of [[-.57,.598,ivory],[-.42,.671,red],[-.21,.717,oxblood],[-.11,.802,rose]])
      box(x,y,h+k,w,w,.094,col,wall)
    box(x,y,h-.073,.468,.493,.251,iron)
    box(x,y,h+.079,.777,.811,.117,red,wall)
  }
  flush('1314 · ochava, arcos y herrería')

  // Opening on Villanueva 1318. A dark sectional door, matching
  // pedestrian leaf and roof terrace behind a thin tiled coping.
  const y=-22.978
  box(126.228,-26.332,1.842,7.556,6.687,3.68,ivory,wall)
  box(126.228,y,3.544,7.58,.226,.151,red,wall)
  box(126.228,y+.018,3.651,7.61,.353,.091,oxblood,wall)
  box(126.228,y+.036,3.686,7.66,.416,.061,0x613c32)
  for(let i=0;i<47;i++)add(tile,[122.499+i*.162,y+.018,3.787],[1.019,1,1],tiles[(i*3)%5],wall)
  // Low base course only at the piers. The leaves run to pavement level.
  for(const [x,w] of [[122.737,.529],[127.648,.568],[129.491,.918]])
    box(x,y+.002,.116,w,.111,.156,0xb9ac93,wall)
  for(const [x,w,h] of [[125.176,4.313,2.52],[128.504,.906,2.354]]){
    box(x,y+.013,h/2,w+.092,.069,h+.13,0x181914)
    box(x,y+.061,h/2,w,.032,h,green,metal)
    for(const side of [-1,1])box(x+side*(w/2-.035),y+.088,h/2,.071,.033,h,green,metal)
    for(let i=0;i<=7;i++)box(x,y+.083,.053+i*(h-.062)/7,w,.021,.021,0x0e271f,metal)
    if(w<1){
      box(x+.321,y+.11,1.098,.074,.041,.263,0x68573c,metal)
      box(x+.264,y+.149,1.134,.171,.063,.045,0xc7a459,metal)
    }
  }
  box(129.308,y+.08,1.474,.139,.085,.223,0x625744,metal)
  box(129.308,y+.133,1.493,.061,.026,.044,0xdbbc78,lamp)
  // No parking plaque with a crossed E above the carriage opening.
  box(125.18,y+.064,2.958,.303,.065,.382,0xf9dca4,wall)
  add(curl,[125.18,y+.108,2.985],[.12,1,.132],red)
  for(const z of [2.925,2.984,3.043])box(125.18,y+.127,z,.097,.013,.021,iron)
  box(125.14,y+.124,2.985,.023,.012,.14,iron)
  pole([125.091,y+.143,2.896],[125.269,y+.143,3.073],.011,red)
  box(129.891,-23.039,3.794,.264,.291,7.489,red,wall)
  for(const z of [3.839,5.179])box(126.968,-23.378,z,5.989,.047,.043,iron,metal)
  for(let i=0;i<=42;i++){
    const x=124.015+i*.141
    box(x,-23.377,4.533,i%7?.023:.048,.034,1.52,iron,metal)
    add(knob,[x,-23.377,5.338],[.039,.042,.103],iron,metal)
  }
  flush('1318 · portón verde y terraza')
}

