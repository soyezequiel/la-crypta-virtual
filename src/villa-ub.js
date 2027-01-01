import * as T from 'three'

// Zabala 1837, across the T junction. The 58.8 m envelope and bearing
// come from 23-046-015B (437502, 434832 and 434830). The lower terraces,
// flags and details follow the June 2024 appearance in 03, SV5 and SV33.
export function campusTower({box,face,pole,add,flush,tree,wall,glass,lamp,bush,label,turn}){
  const a=Math.atan2(28.536,-1.061),c=Math.cos(a),s=Math.sin(a),rotation=turn(a)
  const p=(u,v,z)=>[-95.52+c*u-s*v,-9.94+s*u+c*v,z]
  const block=(u,v,z,w,d,h,col,k=wall)=>box(...p(u,v,z),w,d,h,col,k,rotation)
  const pane=(u,v,z,w,h,col,k=glass)=>face(p(u,v,z),w,h,a,col,k)
  const bar=(u,v,z,t,q,h,r,color)=>pole(p(u,v,z),p(t,q,h),r,color)
  const concrete=0xd2c4ab,shade=0x998e7d,edge=0xe6dece,white=0xf0ede5
  const bronze=0x493631,slate=0x393e42,metal=25,steel=0xb6b8ae,glassRail=21
  const paving=0xa5a18e,green=0x637e36,iron=0x222322

  // Long sunshades project beyond the continuous bronze window ribbons.
  block(0,8.14,29.29,36.38,15.78,59.02,shade)
  block(7.41,18.44,29.29,22.2,8.42,59.02,concrete)
  block(1.3,7.41,59.62,28.99,8.11,1.82,concrete)
  block(3.12,6.59,60.86,14.75,5.31,.77,shade)
  block(0,7.81,58.81,37.72,17.63,.31,edge)
  const pitch=(58.8-6.57)/17
  for(let i=0;i<17;i++){
    const z=6.57+i*pitch
    const inset=i>=15?.68:0
    const w=36.24-inset*2
    block(0,.064,z+1.48,w,.42,2.91,slate)
    pane(0,-.178,z+1.61,w-.125,2.57,slate)
    for(let j=0;j<=15;j++)
      block((j-7.5)*w/15,-.241,z+1.63,.068,.122,2.64,bronze,metal)
    block(0,-.29,z+2.53,w,.068,.061,bronze,metal)
    block(0,-.36,z+.71,w,.65,.58,0x665d55)
    block(0,-.85,z+.449,w+1.55,2.29,.876,concrete)
    block(0,-1.997,z+.843,w+1.62,.094,.115,edge)
    block(0,-1.922,z-.011,w+1.41,.127,.084,shade)
    for(const sign of [-1,1]){
      block(sign*(w/2+.41),5.87,z+.433,.78,15.62,.86,concrete)
      face(p(sign*18.22,6.82,z+1.84),13.57,1.87,a+sign*Math.PI/2,slate,glass)
    }
    if(i===1||i===8||i===14){
      const u=i===1?-2.84:i===8?8.08:-8.54
      block(u,-.913,z+1.118,11.12,1.43,.55,concrete)
      pane(u,-1.737,z+1.749,11.11,.838,0x909e9c,glassRail)
      for(let j=-3;j<=3;j++)block(u+j*1.82,-1.755,z+1.757,.049,.06,.955,steel,metal)
      block(u,-1.757,z+2.178,11.23,.091,.046,steel,metal)
    }
  }
  // The ground floor has a deep canopy, dark glazing and a bright reception.
  block(0,-5.91,6.262,36.48,11.93,.621,concrete)
  block(0,-11.949,6.219,36.48,.301,.798,concrete)
  block(0,-12.072,5.851,36.37,.078,.106,shade)
  block(0,-6.2,3.79,35.38,.36,4.49,0x1a1c20)
  for(let j=0;j<14;j++){
    const u=(j-6.5)*2.5
    pane(u,-6.413,3.231,2.42,2.91,iron)
    pane(u,-6.413,5.179,2.42,.92,slate)
    block(u-1.25,-6.487,3.762,.118,.196,4.08,bronze,metal)
  }
  for(const z of [1.875,4.704,5.664])block(0,-6.49,z,35.12,.16,.112,bronze,metal)
  for(const sign of [-1,1]){
    block(sign*16.96,-8.99,3.795,1.04,5.67,4.07,concrete)
    block(sign*14.025,-10.82,3.795,.61,.74,4.19,bronze)
    for(const j of [0,1,2]){
      const u=sign*(1.9+j*4.08)
      block(u,-8.41,5.889,1.47,.476,.189,0xcde1aa,lamp)
      block(u,-11.65,5.87,.387,.292,.209,0xd3e6a3,lamp)
    }
  }
  // The printed face owns the front of the sign at street-view distances.
  label([0,912,1024,1008],...p(-2.15,-2.202,8.31),27.1,1.906,a)
  block(-2.15,-2.002,8.31,27.26,.21,2.009,slate)
  for(const sign of [-1,1]){
    block(-2.15+sign*13.59,-2.15,8.31,.08,.105,2.009,slate)
    block(-2.15,-2.15,8.31+sign*.978,27.1,.105,.05,slate)
  }
  flush('Zabala 1837 · Torre Universitaria')

  // Preserve the cross street and outer footway. The last tread and
  // landing share a finished height. Four separate rails follow the pitch.
  block(0,-10.482,.61,36.74,11.22,1.89,shade)
  block(0,-10.482,1.59,36.8,11.22,.154,paving)
  block(0,-2.291,.683,36.71,5.67,1.923,shade)
  block(0,-13.051,-.094,41.24,15.45,.229,0xa99e8b,5)
  const step=.395,rise=.164
  for(let i=0;i<10;i++){
    const v=-19.84+i*step,z=.026+(i+1)*rise
    block(-10.52,v,z/2,12.51,step+.004,z,paving)
    block(-10.52,v-.014,z-.013,12.56,step+.037,.051,edge)
    block(-10.52,v-.211,z-.057,12.41,.042,.029,shade)
  }
  for(const u of [-16.62,-12.55,-8.49,-4.413]){
    for(const h of [.583,.981])
      bar(u,-19.91,.15+h,u,-16,1.76+h,.038,steel)
    for(const j of [0,3,6,9]){
      const v=-19.84+j*step
      bar(u,v,.03+j*rise,u,v,1.16+j*rise,.034,steel)
    }
    bar(u,-16,2.743,u,-15.12,2.743,.038,steel)
  }
  // Full-height glass doors and timber transoms at the top of the stair.
  for(let j=0;j<4;j++){
    const u=-14.37+j*2.59
    block(u,-10.015,3.108,2.577,.145,2.878,bronze)
    for(const sign of [-1,1]){
      pane(u+sign*.628,-10.115,3.063,1.163,2.479,iron)
      bar(u+sign*.141,-10.24,2.423,u+sign*.141,-10.24,3.3,.026,steel)
    }
    block(u,-10.01,4.876,2.526,.171,.535,slate)
  }
  // Stepped planting beds, clipped shrubs and low black guardrails.
  for(const [v,z,w] of [[-19.61,.42,12.55],[-18.34,.97,12.95],[-16.95,1.55,13.08]]){
    block(2.31,v,z/2,w,1.31,z,0xc9c7b4)
    block(2.31,v,z,w+.071,1.396,.102,white)
    block(2.31,v,z+.075,w-.27,1.11,.071,green,11)
  }
  for(const u of [-4,8.61]){
    for(let i=0;i<10;i++)block(u,-19.84+i*step,.152+i*rise,.32,step+.02,.23,white)
  }
  block(2.31,-19.995,1.478,12.73,.052,.077,iron)
  for(const u of [-3.91,-.79,2.32,5.43,8.53])block(u,-19.995,.956,.061,.057,1.031,iron)
  block(12.92,-18.01,.594,8.14,4.12,1.354,edge)
  block(12.92,-18.01,1.284,8.27,4.29,.162,concrete)
  block(12.92,-20.073,.736,6.31,.083,.344,shade)
  for(const u of [8.92,16.92])block(u,-17.9,1.45,.34,4.25,.315,white)
  flush('Zabala 1837 · escalinata y hall')

  // Dense crown in front of the upper glazing and a narrow central tree.
  for(const u of [-2.83,.25,3.29,6.52]){
    bush(...p(u,-18.28,1.37),.87)
    bush(...p(u+1.42,-16.86,2.13),.83)
  }
  for(let i=0;i<15;i++)bush(...p(-3.43+i*.827,-19.45,.73),.42)
  for(const [u,v,h,r,z] of [[2.31,-18.27,9.23,3.48,1.04],[-19.54,-14.54,11.57,4.25,.034]]){
    const [x,y]=p(u,v,0)
    tree(x,y,h,r,z)
  }
  for(const u of [-17.44,17.57]){
    bar(u,-20.44,.041,u,-20.44,5.42,.094,slate)
    for(const sign of [-1,1]){
      bar(u,-20.44,5.14,u+sign*.754,-20.44,5.99,.04,slate)
      block(u+sign*.754,-20.44,6.041,.58,.35,.17,slate,metal)
      block(u+sign*.754,-20.44,5.946,.44,.268,.05,white,lamp)
    }
  }
  flush('Zabala 1837 · jardineras')

  // Cloth hangs lengthwise, with a slightly twisted hem. Colour sequence
  // is a visual approximation of the mast line, not an identification.
  const fabric=new T.PlaneGeometry(1,1,5,7)
  const pos=fabric.attributes.position
  for(let j=0;j<pos.count;j++){
    const t=.5-pos.getY(j),u=pos.getX(j)
    pos.setXYZ(j,u*(1-.35*t)+.159*t*t,.11*Math.sin(u*9+t*3)*(.26+t),.5-t)
  }
  fabric.computeVertexNormals()
  const colors=[0x79a6cb,0xebe9dd,0x3f7546,0x9f3c3b,0xe9c53d,0x304c81]
  for(let j=0;j<16;j++){
    const u=8.64+j*.685,v=-15.37+.033*j
    bar(u,v,1.28,u,v,10.49,.046,steel)
    block(u,v,1.485,.166,.174,.324,slate,metal)
    bar(u-.55,v,10.21,u,v,10.21,.026,steel)
    add(fabric,p(u-.27,v,8.951),[.51,.64,2.51],colors[(j*7+Math.floor(j/3))%6],0,turn(a+.24*Math.sin(j)))
  }
  flush('Zabala 1837 · mástiles')
}
