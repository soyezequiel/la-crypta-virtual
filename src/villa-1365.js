import * as T from 'three'

// 023-033-008A. Projected outer edge of 436146, adjusted 62 cm toward 1367
// to meet the retained courtyard. The envelope steps down at the rear.
export function rightNeighbor({box,face,pole,add,flush,wall,glass,masonry,lamp,bush,turn}){
  const dx=26.288-16.28,dy=4.963-2.028
  const width=Math.hypot(dx,dy),angle=Math.atan2(dy,dx),rot=turn(angle)
  const c=dx/width,s=dy/width
  const point=(u,v,z)=>[15.66+c*u-s*v,-4.963+s*u+c*v,z]
  const block=(u,v,z,w,d,h,col,k=wall)=>box(...point(u,v,z),w,d,h,col,k,rot)
  const panel=(u,v,z,w,h,col,k)=>face(point(u,v,z),w,h,angle,col,k)
  const white=0xf5f4ef,cement=0xc7bbaa,stone=0xdfd3c5,shade=0x897e73
  const alloy=0xf4f4ef,bronze=0x784327,brass=0x9c7440,dark=0x2b2a27
  const metal=25,frosted=21,shutter=12,balconyGlass=23,doorGlass=24
  const warm=0xffdfb0
  const panes=[]
  const clear=(p,w,h,a,col,kind=balconyGlass)=>panes.push([p,w,h,a,col,kind])

  // Replace the street end of the old brick block. The original courtyard
  // returns start at Y=3.07 and their first slab is at Z=21.44.
  box(18.94,11.13,10.71,10.72,16.08,21.50,cement,masonry)
  // Leave the first 4.9 metres of the ground floor clear behind the doors.
  block(width/2,5.87,28.147,width-.16,6.48,50.106,white,wall)
  block(.09,5.72,26.55,.25,6.27,53.13,cement,masonry)
  block(width-.09,5.72,26.55,.25,6.27,53.13,cement,masonry)
  box(18.84,9.46,43.09,10.66,12.46,15.03,cement,masonry)
  box(18.84,17.46,41.61,10.66,3.7,12.05,cement,masonry)
  block(6.48,9.02,54.45,4.45,6.84,3.1,cement,wall)
  block(6.48,9.02,56,4.69,7.05,.14,white)
  block(width/2,4.71,53.21,width+.06,4.35,.22,white)
  // Projecting slabs reach 50.4 m. Storey heights and blind positions
  // are approximations from SV1, SV30 and the municipal facade photograph.
  const first=3.54,pitch=(50.4-first)/18
  function guard(a,b,n,h){
    const dx=b[0]-a[0],dy=b[1]-a[1],span=Math.hypot(dx,dy),w=span/n
    const yaw=Math.atan2(dy,dx),q=turn(yaw)
    const at=(t,z)=>[a[0]+dx*t,a[1]+dy*t,a[2]+z]
    for(let j=0;j<n;j++){
      clear(at((j+.5)/n,.04+h/2),w-.021,h-.02,yaw,0xb7cfc9)
      box(...at(j/n,h/2+.035),.035,.046,h+.058,alloy,metal,q)
    }
    box(...at(1,h/2+.035),.035,.046,h+.058,alloy,metal,q)
    for(const dz of [.03,h+.041])box(...at(.5,dz),span,.046,.036,alloy,metal,q)
  }
  // The lowest terrace continues over the car ramp. The narrow upper
  // cantilevers are set back behind the white fascia of this canopy.
  const west=[15.3,-4.963,first],east=[28.53,-2.31,first]
  const terrace=new T.Shape([west,east,[28.53,.46],[25.1,.46],[14.65,-2.424]]
    .map(([x,y])=>new T.Vector2(x,y)))
  const canopy=new T.ExtrudeGeometry(terrace,{depth:.44,bevelEnabled:false})
  add(canopy,[0,0,3.10],[1,1,1],white,wall)
  const lipAngle=Math.atan2(east[1]-west[1],east[0]-west[0])
  box(21.915,-3.6365,3.508,13.493,.047,.061,alloy,metal,turn(lipAngle))
  guard(west,east,13,.851)
  guard(west,[14.65,-2.424,first],2,.851)
  guard(east,[28.53,.46,first],2,.851)
  // A continuous trellis grows from the long planter behind the first guard.
  // The same curved, folded leaf is instanced across the vine and small pots.
  const blade=new T.BufferGeometry()
  blade.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0,-.43,.14,.34,.43,.14,.34,0,0,.53,-.34,.09,.76,.34,.09,.76,0,-.09,1
  ],3))
  blade.setAttribute('uv',new T.Float32BufferAttribute([
    .5,0,0,.34,1,.34,.5,.53,0,.76,1,.76,.5,1
  ],2))
  blade.setIndex([0,1,3,0,3,2,1,4,3,2,3,5,3,4,6,3,6,5])
  blade.computeVertexNormals()
  let state=1365
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const colors=[0x405039,0x56663f,0x2b432d,0x5a713b,0x758549,0x647036]
  function sprout(a,b,count,r){
    pole(a,b,r,0x5d583b)
    for(let i=0;i<count;i++){
      const dir=i%2?1:-1,t=(i+.15+rand()*.75)/count
      const len=.071+.084*rand(),yaw=dir*.84+rand()*.55
      const tilt=new T.Quaternion().setFromEuler(
        new T.Euler(rand()*.67-.27,dir*(.67+1.77*rand()),yaw,'ZXY'))
      const stem=a.map((u,j)=>u+(b[j]-u)*t)
      add(blade,stem,[len*.67,len,len],colors[Math.floor(rand()*6)],0,tilt)
    }
  }
  const trellis=(u,v,z)=>[24.175+u,-2.656+u*Math.tan(lipAngle)+v,z]
  box(...trellis(2,.22,3.75),4.09,.44,.43,0x786758,wall,turn(lipAngle))
  for(let i=0;i<=4;i++){
    box(...trellis(i,.25,4.48),.035,.054,1.83,alloy,metal)
    if(i<4)face(trellis(i+.5,.27,4.475),.996,1.795,lipAngle,0xb3b4a5,frosted)
  }
  for(const h of [4.14,4.58,4.96,5.376])
    box(...trellis(2,.239,h),4.114,.041,h>5?.065:.022,h>5?white:0x817461,metal,turn(lipAngle))
  for(let i=0;i<20;i++){
    const x=.119+i*.197
    let last=trellis(x,.189,3.92)
    const height=1.14+rand()*.38
    for(let j=0;j<5;j++){
      const stem=trellis(x+.114*Math.sin(i+j*1.7),.13-.17*rand(),3.92+height*(j+1)/5)
      sprout(last,stem,8,.009)
      const tip=trellis(x+(.12+.15*rand())*(j%2?-1:1),-.17*rand(),stem[2]-.15+rand()*.21)
      sprout(stem,tip,6,.005)
      last=stem
    }
  }
  flush('1365 · terraza sobre la rampa')
  for(let i=0;i<19;i++){
    const z=first+pitch*i
    if(i){
      const edge=Math.min(.96,.154+i*.258)
      const depth=2.736-edge
      block(5.05,edge+depth/2,z-.228,width+.246,depth,.456,white)
      block(5.05,edge,z-.031,width+.252,.037,.053,alloy)
      block(5.05,edge+depth/2,z-.458,width+.15,depth-.121,.02,0xded7ce)
      const left=-.229,right=10.329
      guard(point(left,edge+.049,z),point(right,edge+.049,z),9,.89)
      for(const u of [left,right])guard(point(u,edge+.049,z),point(u,2.46,z),2,.89)
      for(const u of [1.63,3.97,7.55]){
        block(u,edge+.657,z-.481,.114,.119,.052,dark,metal)
        block(u,edge+.657,z-.513,.075,.073,.021,warm,lamp)
      }
    }
    // A full-height cheek splits the living room and paired shuttered openings.
    block(5.69,1.91,z+1.11,.29,1.62,2.22,0xdcd8ce)
    block(10.19,1.92,z+1.11,.35,1.61,2.22,stone)
    block(.38,2.43,z+1.11,.52,.51,2.22,0xd5d2ca)
    for(const [u,w,parts] of [[3.02,4.75,3],[7.96,4.06,2]]){
      block(u,2.59,z+1.066,w+.08,.116,2.13,dark,0)
      panel(u,2.51,z+1.06,w-.04,2.041,dark,glass)
      for(let j=0;j<=parts;j++)
        block(u-w/2+w*j/parts,2.46,z+1.06,.056,.066,2.124,i?bronze:alloy,metal)
      if(parts===2){
        for(const j of [-1,1]){
          if(!i){
            panel(u+j*w/4,2.374,z+1.05,w/2-.045,1.98,0xddf1e3,0)
            block(u+j*w/4,2.318,z+1.944,w/2-.024,.075,.166,bronze,metal)
            block(u+j*w/4,2.315,z+.135,w/2-.024,.061,.143,0xafc5b8)
            if(j<0)block(u,2.331,z+1.054,.069,.122,2.072,white)
            continue
          }
          const drop=.175+(((i*7+j*3+14)%11)/10)**2*1.83
          block(u+j*w/4,2.388,z+2.103-drop/2,w/2-.04,.067,drop,0x966952,shutter)
          block(u+j*w/4,2.35,z+2.083-drop,w/2-.04,.09,.047,0x694b3c)
        }
      }
    }
    if(i<2){
      for(const [u,h] of [[.61,.67],[1.24,.42],[2.18,.53],[3.48,.71],[4.16,.46]]){
        if(i===1&&u>1.6)continue
        block(u,1.188,z+.127,.351,.35,.254,0x75452f)
        for(let j=0;j<7;j++){
          const t=j*2.41
          sprout(point(u,1.188,z+.215),point(u+.298*Math.sin(t),1.187+.284*Math.cos(t),z+.194+h*(.4+.54*rand())),8,.008)
        }
      }
    }else if(i===4||i===7){
      const u=1.69+i*.285
      block(u,1.33,z+.166,1.14,.46,.305,0x8b6546)
      for(let k=-1;k<=1;k++)bush(...point(u+k*.386,1.34,z+.383),.328)
    }
    if(i>=7){
      for(const [u,sign] of [[-.068,-1],[width+.068,1]]){
        face(point(u,5.76,z+1.5),1.13,1.16,angle+sign*Math.PI/2,dark,glass)
        block(u,5.76,z+.884,.24,1.26,.085,stone)
      }
    }
  }
  flush('1365 · torre de balcones vidriados')

  // The stone jambs and shallow soffit surround a glazed entrance.
  // Clear the entire sight line from the two doors to a second set of
  // frames. The foyer beyond the entrance is an inferred, closed set.
  const level=.54
  block(2.299,4.814,.255,3.96,6.25,.57,0x8f8069)
  block(2.31,4.658,3.038,4.024,6.64,.107,0xab957c)
  for(const u of [.296,4.05]){
    block(u,1.652,1.55,.471,1.226,3.1,0xd5c6a9)
    block(u,1.017,1.539,.423,.062,3.07,0xc4b79e)
    block(u,5.059,1.701,.396,5.844,2.728,0x816d55)
    block(u,4.94,.616,.443,5.91,.17,0x7c6753)
  }
  block(2.15,1.521,2.934,3.763,1.531,.147,0x9c907e)
  block(2.15,.752,3.014,3.803,.092,.156,stone)
  block(2.233,7.026,1.765,3.75,.19,2.57,0x685538)
  // A bright inner court visible in the gap between the two entrance leaves.
  // Daylight comes through a pale transom over darker panes and a planter.
  block(2.442,6.887,1.743,2.62,.084,2.332,0x2d261e)
  panel(2.436,6.821,2.095,2.477,1.482,0xfaf4ca,lamp)
  panel(2.436,6.807,1.748,2.454,.722,0xd3e0ce,0)
  panel(2.436,6.81,1.006,2.453,.644,0x82907c,0)
  for(const u of [1.285,2.092,2.878,3.597])
    block(u,6.762,1.762,.047,.063,2.161,0x594e3b,metal)
  for(const h of [.754,1.326,2.754])block(2.437,6.763,h,2.45,.077,.071,0x605541)
  block(1.597,6.437,.848,.671,.47,.53,0x64533f)
  for(let j=0;j<11;j++){
    const t=2.4*j
    sprout(point(1.596,6.427,1.073),point(1.596+.405*Math.cos(t),6.42+.281*Math.sin(t),1.346+rand()*.39),9,.009)
  }
  // Slender timber framing, polished stone floor, concierge plinth
  // and ceiling fixtures visible through the street glazing.
  for(const u of [.612,1.72,2.615,3.514])
    block(u,5.557,1.756,.051,.072,2.43,0x5c402b)
  for(const h of [.592,2.54,2.926])block(2.06,5.557,h,3.22,.072,.047,0x5c402b)
  for(const v of [3.1,4.36,5.62,6.73]){
    block(2.172,v,2.964,.298,.145,.04,brass,metal)
    block(2.172,v,2.938,.226,.114,.027,warm,lamp)
    block(2.172,v,level+.005,3.39,.012,.009,shade)
  }
  for(const u of [1.389,2.238,3.087])block(u,5.052,level+.004,.011,5.63,.008,shade)
  for(let i=0;i<5;i++){
    block(.534,3.389+i*.651,1.683,.051,.591,2.046,i%2?0x63442e:0x73533c)
    block(3.806,3.389+i*.651,1.685,.055,.582,1.763,0x66462e)
  }
  block(1.077,3.34,.964,1.184,.772,.847,0x3d3932)
  block(1.081,3.29,1.414,1.257,.883,.053,0x9d9782)
  block(1.086,2.942,.738,1.161,.054,.087,0x72533f)
  for(let i=0;i<13;i++)block(.549+i*.09,2.938,1.072,.057,.045,.54,0x59442f)
  block(.814,3.104,1.591,.257,.252,.291,0x6a4433)
  for(let j=0;j<9;j++){
    const t=2.4*j
    sprout(point(.813,3.108,1.718),point(.83+.246*Math.cos(t),3.1+.212*Math.sin(t),1.872+rand()*.311),8,.007)
  }
  block(1.339,3.404,1.694,.36,.056,.224,0x262324)
  block(1.339,3.411,1.52,.079,.063,.171,0x332d25)
  for(const v of [3.251,4.073,4.895])block(3.485,v,.808,.641,.081,.514,0x4a382e)
  for(const v of [3.66,4.48]){
    block(3.431,v,.973,.659,.738,.139,0x5d4e45)
    block(3.671,v,1.211,.183,.741,.523,0x483731)
  }
  for(const u of [.557,1.779,2.671,3.567,3.831])
    block(u,2.198,1.727,.044,.081,2.374,bronze,metal)
  for(const h of [.57,2.459,2.578,2.859])block(2.19,2.199,h,3.331,.097,.057,bronze,metal)
  block(2.191,2.18,2.517,3.337,.104,.116,0x793c1b)
  for(const h of [2.467,2.561])block(2.191,2.118,h,3.333,.021,.021,0xad6d39)
  for(const [u,w] of [[1.168,1.18],[2.225,.847],[3.119,.851],[3.695,.215]]){
    clear(point(u,2.211,1.512),w,1.855,angle,0x9db6a4,doorGlass)
    clear(point(u,2.211,2.719),w,.236,angle,0x7b947f,doorGlass)
  }
  for(const u of [2.595,2.747]){
    pole(point(u,2.069,1.174),point(u,2.069,1.785),.018,brass)
    for(const h of [1.191,1.771])pole(point(u,2.062,h),point(u,2.186,h),.018,brass)
  }
  block(2.738,2.141,2.717,.599,.048,.212,0x272822,metal)
  const strokes=[[0,.112,.118,.02],[.06,.056,.02,.112],[.06,-.056,.02,.112],
    [0,-.112,.118,.02],[-.06,-.056,.02,.112],[-.06,.056,.02,.112],[0,0,.118,.02]]
  for(const [i,digit] of ['12','01236','023456','02356'].entries()){
    for(const key of digit){
      const [u,h,w,t]=strokes[key]
      block(2.597+i*.091+u*.49,2.098,2.716+h*.49,w*.49,.017,t*.49,0xc8ab76,metal)
    }
  }
  for(const u of [.744,3.648]){
    block(u,1.408,2.831,.098,.109,.085,dark,metal)
    block(u,1.408,2.776,.067,.087,.033,warm,lamp)
  }
  // Flush service doors on the right half, with small square vents.
  block(7.327,3.447,1.51,6.145,4.313,3.229,0xc6b293)
  block(6.126,1.26,1.705,3.784,.137,2.634,0x79674f)
  for(let j=0;j<8;j++){
    const u=4.481+.471*j
    block(u,1.187,1.71,.46,.084,2.618,0xbfaf94)
  }
  for(const u of [6.249,7.492])for(let k=0;k<4;k++)for(let j=0;j<4;j++)
    block(u-.154+j*.105,1.137,2.161-k*.104,.055,.024,.056,0x423421)
  block(8.238,1.176,1.503,.441,.644,3.117,stone)
  block(10.274,1.567,1.531,.342,1.773,3.13,stone)
  block(11.949,1.58,3.013,3.32,3.27,.184,stone)
  block(13.379,2.102,1.558,.334,.441,3.117,stone)
  flush('1365 · vestíbulo y portero')
  for(const args of panes)face(...args)
  flush('1365 · vidrio transparente de puerta y barandas')

}
