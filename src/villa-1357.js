import * as T from 'three'

// 23-033-010. The balcony fronts run parallel to Villanueva while the
// side returns follow the oblique party lines of footprint 436036.
export function gardenTower({box,face,pole,add,flush,wall,glass,rail,lamp,bush,turn}){
  const slope=(73.847-67.984)/(16.831+4.362)
  const yaw=Math.atan(slope),rot=turn(yaw),length=Math.hypot(1,slope)
  const white=0xe7e1d5,stucco=0xcac4b9,band=0xb9b3a8,bronze=0x634b3f,steel=0xd8d6cc
  const dark=0x383a3a,dust=0x867d70,metal=25,blind=12
  const left=59.786,right=73.847,front=-4.42,w=right-left,center=(left+right)/2
  const first=2.99,top=47.6,pitch=(top-first)/15
  // Shear a unit box once for each distinct plan, then reuse the same
  // geometry for every slab. It keeps the right wall in profile from 1347.
  function skewed(width,depth){
    const g=new T.BoxGeometry()
    g.applyMatrix4(new T.Matrix4().makeShear(0,0,-slope*depth/width,0,0,0))
    return (x,y,z,h,col)=>add(g,[x-slope*(y-front),y,z],[width,depth,h],col,wall)
  }
  const body=skewed(w,26.65),slab=skewed(w+.16,2.58)
  body(center,11.107,(first+top)/2,top-first,stucco)
  skewed(w-.16,24.36)(center,10.48,1.43,2.91,0x78736a)
  skewed(w+.16,28.93)(center,10.024,top,.241,white)
  skewed(w-.34,28.42)(center,10.028,top+.287,.469,band)
  const side=(dir,y,offset=0)=>(dir<0?left:right)-slope*(y-front)+dir*offset*length
  const sideBox=(dir,y,z,d,h,offset,t,col,k=wall)=>
    box(side(dir,y,offset),y,z,t,d,h,col,k,rot)
  // Low-contrast courses and sash spacing match the white flank in 07/08.
  for(const dir of [-1,1]){
    for(const y of [-1.94,3.76,10.28,17.11,22.92])
      sideBox(dir,y,25.21,.091,44.63,.049,.111,band)
    for(let i=0;i<15;i++){
      const z=first+i*pitch
      sideBox(dir,10.93,z-.082,27.31,.19,.071,.159,band)
      sideBox(dir,10.93,z+.028,27.31,.044,.108,.116,white)
      for(const [j,y] of [1.33,5.23,8.97,15.63,20.56].entries()){
        const span=j===0?2.27:j===1?1.08:j===2?1.47:1.89
        const h=j===1?1.16:1.51
        const drop=.08+((i*11+j*5+dir+2)%8)**2/49*(h-.07)
        sideBox(dir,y,z+1.63,span+.15,h+.11,.038,.087,bronze)
        face([side(dir,y,.103),y,z+1.63],span,h,yaw+dir*Math.PI/2,dark,glass)
        sideBox(dir,y,z+1.63,.055,h,.121,.061,steel)
        sideBox(dir,y,z+1.6-h/2,span+.26,.096,.136,.29,white)
        sideBox(dir,y,z+1.63+(h-drop)/2,span,.001+drop,.154,.052,j===0?0x7b5c50:0xa5a298,blind)
      }
    }
  }
  // Enclosed service galleries mark the central vertical seam.
  for(const dir of [-1,1]){
    sideBox(dir,12.23,25.17,2.92,44.41,.21,.47,band)
    face([side(dir,12.23,.463),12.23,25.2],2.76,44.28,yaw+dir*Math.PI/2,0x788783,21)
    for(const y of [10.93,11.79,12.67,13.53])sideBox(dir,y,25.25,.066,44.51,.522,.128,white)
    for(let i=0;i<15;i++)sideBox(dir,12.23,first+i*pitch+.95,2.83,.082,.501,.119,steel)
  }
  flush('1357 · laterales y galerías')

  const disc=new T.CircleGeometry(.194,12).rotateY(Math.PI/2)
  for(const dir of [-1,1])for(let i=0;i<15;i++){
    const z=first+i*pitch
    for(const [j,y] of [3.25,7.23,14.25,18.73].entries()){
      if((i*7+j*3+2)%6<2)continue
      const h=z+(j%2===0?1.264:.71)
      sideBox(dir,y,h,.833,.546,.264,.455,0xd7d4c8)
      sideBox(dir,y,h-.325,.923,.084,.281,.539,band)
      add(disc,[side(dir,y,.506),y,h],[1,1,1],0x555652,metal,rot)
      for(let l=-1;l<=1;l++)sideBox(dir,y,h+l*.098,.365,.037,.529,.024,steel)
      sideBox(dir,y+.325,h+.113,.113,.066,.498,.022,0x596b79)
    }
  }
  flush('1357 · compresores laterales',undefined,75)

  // Living rooms behind fine vertical rails, retractable striped awnings.
  const cloth=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.282)
  for(let i=0;i<15;i++){
    const z=first+i*pitch
    slab(center,-3.221,z-.19,.397,white)
    box(center,-4.502,z-.363,w+.105,.083,.078,band)
    face([center-.571,-2.261,z+1.238],w-.38,2.43,0,dark,glass)
    for(let j=0;j<=5;j++){
      const x=left-.43+j*2.68
      box(x,-2.365,z+1.265,.234,.449,2.593,white)
      if(j===5)continue
      const drop=.08+((j*7+i*3)%9)**2*.034
      box(x+1.34,-2.328,z+2.456-drop/2,2.483,.077,drop,
        (i+j)%4===0?0x927f6a:0x7d4d37,blind)
    }
    face([center,-4.408,z+.528],w-.12,1.001,0,white,rail)
    for(const h of [.052,1.046])box(center,-4.405,z+h,w,.057,.057,white,metal)
    for(let j=0;j<=6;j++)box(left+j*w/6,-4.406,z+.546,.058,.081,1.055,white,metal)
    for(const dir of [-1,1]){
      face([side(dir,-3.29),-3.29,z+.53],2.345,1.041,yaw+dir*Math.PI/2,white,rail)
      sideBox(dir,-3.29,z+1.043,2.397,.054,.017,.061,white,metal)
    }
    if([1,4,7,12].includes(i)){
      const mid=i===7?69.61:63.25
      for(let j=0;j<9;j++){
        const x=mid+(j-4)*.673,col=j%2?0x42786d:0x306458
        box(x,-3.66,z+2.117,.676,1.827,.06,col,0,cloth)
        box(x,-4.539,z+1.764,.677,.045,.181,col)
      }
      for(const x of [mid-2.96,mid+2.96])pole([x,-2.754,z+1.154],[x,-4.52,z+1.872],.021,steel)
    }
  }
  flush('1357 · balcones corridos')

  const column=new T.CylinderGeometry(1,1,1,16).rotateX(Math.PI/2)
  for(const x of [60.134,64.273,69.302,73.388])
    add(column,[x,-3.524,1.343],[.332,.332,2.681],white,wall)
  box(71.198,-2.19,1.39,4.93,.167,2.702,bronze)
  face([71.198,-2.318,1.347],4.75,2.489,0,dark,glass)
  for(let i=0;i<5;i++)box(68.862+i*1.17,-2.371,1.376,.071,.083,2.513,bronze)
  box(71.435,-3.94,.052,3.66,3.638,.079,0xd8d1ba,5)
  for(const x of [70.994,71.412])pole([x,-2.52,.79],[x,-2.52,1.7],.033,steel)
  for(const x of [70.11,72.42])box(x,-3.49,2.584,.169,.169,.062,0xffefce,lamp)
  // Garage set back behind a paved entrance, off the street grid.
  box(56.13,-1.79,.032,5.42,7.729,.054,0x94948f,5)
  box(56.09,1.97,1.423,5.36,.318,2.842,stucco)
  box(56.08,1.781,1.325,4.66,.128,2.543,0xa69a88,blind)
  box(56.24,1.62,2.762,5.857,.504,.241,white)
  for(const x of [53.59,58.65])box(x,1.35,1.34,.32,.919,2.68,stucco)
  for(const [lo,hi] of [[59.16,69.49],[73.42,77.945]]){
    const x=(lo+hi)/2,span=hi-lo
    box(x,-2.73,.131,span,5.81,.244,0x89a445,11)
    box(x,-5.594,.23,span,.246,.446,white)
    face([x,-5.659,.783],span,.726,0,white,rail)
    box(x,-5.659,1.146,span,.066,.057,white,metal)
    for(const u of [lo,hi]){
      box(u,-5.649,.774,.075,.076,.825,white,metal)
      face([u,-4.529,.723],2.262,.839,Math.PI/2,white,rail)
    }
    for(let i=0;i<Math.floor(span*.93);i++)bush(lo+.617+i*1.033,-3.611,.738,.628)
  }
  box(62.2,-5.674,.629,1.265,.182,1.152,0xab976e)
  for(const dir of [-1,1]){
    pole([62.2+dir*.57,-5.781,.201],[62.2-dir*.57,-5.781,1.117],.022,white)
  }
  box(62.201,-5.781,.627,.034,.04,1.024,white)
  flush('1357 · cochera, cerco y jardín')
}
