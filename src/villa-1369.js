import * as T from 'three'

// 23-033-006A, seen from Villanueva 1377, 1369 and the two oblique views
// at 1385 and 1358. The existing side wall and balcony returns stay in place.
export function leftNeighbor({box,face,add,flush,wall,glass,lamp}){
  const white=0xf6f5ef,cream=0xddd8cf,reveal=0x8b8883,shade=0x605d5c
  const zinc=0x959694,steel=0xb9b9b7,iron=0x232427,black=0x17171b,bronze=0x583d30
  const metal=25,shutter=12
  const drum=new T.CylinderGeometry(1,1,1,24).rotateX(Math.PI/2)
  const barrel=(x,y,z,r,h,c,k=metal)=>add(drum,[x,y,z],[r,r,h],c,k)
  const slab=(left,right,front,back,z,h,c,k=wall)=>
    box((left+right)/2,(front+back)/2,z,(right-left),back-front,h,c,k)

  // The source has old windows and condensers up to Y -4.20, and a
  // projecting side balcony up to -4.745. Set the glass entry in front of it.
  const left=-11.46,right=-.15,front=-6.09
  // These three slabs share the exposed side at x=right. Butt their edges
  // together so the pier, lintel and wall never draw over the same pixels.
  const facade=-4.235,soffit=2.55
  slab(left,right,facade,-3.62,12.48,24.98,cream)
  slab(left,-11,-4.21,4.1,12.5,25,cream)
  slab(left,-10.74,-5.84,facade,(.01+soffit)/2,soffit-.01,white)
  slab(-.37,right,-5.81,facade,(.01+soffit)/2,soffit-.01,white)
  slab(left,right,-5.91,facade,soffit+.46,.92,cream)
  slab(left+.03,right-.03,-5.945,-4.21,2.552,.077,white)
  slab(-10.74,-.38,-5.79,-4.22,2.498,.064,shade)
  slab(-10.74,-4.784,-5.784,-4.19,.018,.03,0x777675,5)
  slab(-4.78,-.37,-5.805,-4.18,.032,.054,0xece9df)
  // Four black folding sections with a high glazed strip. The two central
  // transoms have a muted reddish reflection in the June 2024 panorama.
  const gateL=-10.69,gateR=-4.995,bay=(gateR-gateL)/4
  slab(gateL,gateR,-4.359,-4.19,1.245,2.49,black)
  for(let j=0;j<4;j++){
    const x=gateL+(j+.5)*bay
    box(x,-4.373,.969,bay-.041,.041,1.797,0x202229,metal)
    box(x,-4.407,2.154,bay-.156,.035,.457,0x141419)
    box(x,-4.43,2.154,bay-.213,.02,.406,j===1||j===2?0x3e2224:0x292c33,metal)
    for(const z of [.135,1.842,2.423])box(x,-4.458,z,bay-.036,.07,.052,iron,metal)
    for(let i=-5;i<=5;i++)box(x+i*.117,-4.399,.992,.012,.012,1.64,0x111318)
  }
  for(let i=0;i<=4;i++)box(gateL+i*bay,-4.437,1.26,.049,.071,2.43,black,metal)
  for(const x of [-10.705,-4.99])box(x,-4.501,1.261,.102,.43,2.52,reveal,metal)
  // A continuous shopfront with a circular metallic pier and a low plinth.
  barrel(-4.79,-5.133,1.265,.342,2.495,steel)
  for(const z of [.071,2.451])barrel(-4.79,-5.133,z,.354,.089,zinc)
  const a=-4.438,b=-.367
  slab(a,b,-4.817,-4.219,1.258,2.47,iron)
  for(let i=0;i<4;i++){
    const x=a+(b-a)*(i+.5)/4
    face([x,-4.833,1.261],.996,2.319,0,iron,glass)
    box(x-.505,-4.864,1.248,.022,.032,2.372,steel,metal)
    box(x,-4.864,.158,1.007,.028,.102,zinc,metal)
  }
  for(const z of [.08,2.436])box(-2.4,-4.87,z,4.089,.08,.074,steel,metal)
  for(const x of [-2.51,-2.296]){
    box(x,-4.978,1.168,.026,.029,1.044,steel,metal)
    for(const z of [.682,1.65])box(x,-4.913,z,.033,.13,.035,steel,metal)
  }
  // Vertical signal on the left jamb, intercom at the party wall.
  box(-11.093,-5.91,2.239,.165,.144,.368,iron,metal)
  for(const [z,tint,k] of [[2.311,0x7e2423,0],[2.156,0x39e392,lamp]]){
    box(-11.093,-5.989,z,.088,.026,.09,tint,k)
    box(-11.093,-6.008,z+.061,.131,.088,.021,black)
  }
  box(-.262,-5.825,1.424,.152,.055,.39,zinc,metal)
  for(let i=0;i<7;i++)box(-.264,-5.862,1.288+i*.038,.086,.022,.016,iron)
  for(const x of [-9.68,-6.3,-3.29,-1.22]){
    barrel(x,-5.475,2.459,.093,.028,iron)
    barrel(x,-5.475,2.442,.071,.009,0xffe6c1,lamp)
  }
  flush('1369 · cochera plegable y acceso vidriado')

  // Baked return tops are at .722 + 2.89*n. Continue this rhythm around
  // the corner. The 19.6, 22.4 and 25.2 m survey pieces suggest a setback
  // at the top. The hidden machinery block reaches the 28 m survey peak.
  const zAt=n=>.722+n*2.89
  const l=-11.105,r=-.874
  const drop=[[.15,.12,.33],[.25,1.18,.21],[.27,.12,.16],
    [1.65,.31,.27],[.32,.55,1.92],[.19,1.98,.44],[1.28,.17,.87]]
  for(let i=1;i<=7;i++){
    const z=zAt(i),edge=i===7?-5.243:front
    slab(l-.078,r+.079,edge,-4.19,z-.088,.176,white)
    slab(l-.081,r+.082,edge+.05,-4.217,z-.196,.04,0xaba8a4)
    slab(l-.068,r+.067,edge+.02,-4.213,z+.012,.026,reveal)
    // Side reveals close off the original window mesh, while the dark
    // glazed doors, rolled blinds and sill recede from the railing.
    for(const x of [left+.175,-.513])box(x,-4.47,z+1.305,x< -2?.35:.721,.62,2.793,white,wall)
    for(let j=0;j<3;j++){
      const x=-9.45+3.429*j,w=2.192,h=drop[i-1][j]
      box(x,-4.265,z+1.316,w+.21,.075,2.533,reveal)
      box(x,-4.313,z+1.31,w+.106,.063,2.472,bronze)
      for(const side of [-1,1]){
        face([x+side*.546,-4.354,z+1.292],1.033,2.304,0,iron,glass)
        box(x+side*1.082,-4.377,z+1.292,.054,.069,2.352,bronze)
      }
      box(x,-4.374,z+1.302,.068,.061,2.36,bronze)
      box(x,-4.438,z+2.479-h*.5,w+.077,.044,h,0xa39b8c,shutter)
      box(x,-4.456,z+2.48-h,w+.083,.068,.045,bronze)
      box(x,-4.37,z+.072,w+.22,.24,.093,cream,wall)
      barrel(x,edge+.558,z+2.645,.074,.021,iron)
      barrel(x,edge+.558,z+2.631,.057,.009,0xe4c99a,i%3===j?lamp:0)
    }
    // Dark balusters are physical at this distance, including both returns.
    const y=edge+.083
    for(const top of [.088,1.033]){
      box((l+r)/2,y,z+top,r-l,.055,.047,iron,metal)
      for(const x of [l,r])box(x,(y-4.64)/2,z+top,.043,-4.64-y,.047,iron,metal)
    }
    for(const x of [l,r])for(let j=0;j<10;j++)
      box(x,y+(-4.64-y)*j/10,z+.555,.024,.023,.947,iron,metal)
    for(let j=0;j<=80;j++){
      const x=l+(r-l)*j/80,w=j%10===0?.044:.018
      box(x,y,z+.552,w,w,.981,iron,metal)
    }
    for(const x of [l,r])box(x,y,z+1.841,.032,.032,1.59,iron,metal)
    if(i!==7)for(const x of [-9.72,-5.96,-2.27])box(x,y+.02,z+1.832,.022,.022,1.58,iron)
  }
  slab(l-.12,r+.12,-5.27,-4.12,zAt(8)-.125,.25,white)
  slab(-10.82,-.23,-4.314,-3.67,24.442,1.452,cream)
  slab(-10.97,-.18,-4.39,4.38,25.19,.176,white)
  slab(-9.13,-4.33,1.13,9.47,26.57,2.86,0xd4cec2)
  slab(-9.24,-4.22,1.02,9.58,28.009,.121,cream)
  flush('1369 · balcones y retiros')

  // Curved, tapering blades for the three dark pots and the white troughs.
  const blade=new T.PlaneGeometry(1,1,1,4)
  const {position}=blade.attributes
  for(let j=0;j<position.count;j++){
    const v=position.getY(j)+.5
    position.setXYZ(j,position.getX(j)*(1-v**3),v,v*v*.25)
  }
  blade.computeVertexNormals()
  function clump(x,y,z,size){
    for(let j=0;j<9;j++){
      const a=2.4*j+x
      const rot=new T.Quaternion().setFromEuler(new T.Euler(1.63+j*.062,0,a,'ZXY'))
      const h=size*(.65+.35*Math.abs(Math.cos(a*3)))
      add(blade,[x+.051*Math.sin(a),y+.051*Math.cos(a),z],
        [.082,h,h],j%3===1?0x71834c:0x314725,wall,rot)
    }
  }
  for(const [i,x] of [[1,-10.31],[1,-8.565],[1,-6.95],[3,-8.28],[4,-9.44],[6,-10.06]]){
    const z=zAt(i)
    barrel(x,-5.64,z+.262,.211,.483,iron)
    barrel(x,-5.64,z+.474,.224,.065,black)
    clump(x,-5.64,z+.472,.487)
  }
  for(const i of [1,2,4,5,6]){
    const z=zAt(i),x=i===4?-8.925:-2.759
    box(x,-5.74,z+.245,3.42,.484,.421,white,wall)
    box(x,-5.74,z+.456,3.29,.391,.021,0x433833)
    for(let j=-5;j<=5;j++)clump(x+j*.292,-5.74,z+.46,.23+.094*Math.sin(i+j*5))
  }
  flush('1369 · jardineras y sansevierias',undefined,49)
}
