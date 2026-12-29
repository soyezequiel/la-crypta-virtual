import * as T from 'three'

const iron=0x363d42,band=0x73797c,black=0x171b1f
const lamp=7,wood=9,metal=25,pi=Math.PI

// Hardware on Villanueva shares the block's instancing and visibility passes.
export function streetHardware({box,add,pole,flush}){
  const upright=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),pi/2)
  const barrel=new T.CylinderGeometry(1,1,1,8)
  const post=(x,y,z,h,r,c,k=metal)=>add(barrel,[x,y,z+h/2],[r,h,r],c,k,upright)
  const bend=new T.TubeGeometry(new T.CubicBezierCurve3(
    new T.Vector3(0,0,0),new T.Vector3(0,0,.87),
    new T.Vector3(.43,1.36,1.09),new T.Vector3(.6,1.88,1.09)
  ),8,.051,8,false)
  const hood=new T.LatheGeometry([[.83,0],[1,.033],[.98,.086],[.68,.135],[0,.16]]
    .map(p=>new T.Vector2(...p)),12).rotateX(pi/2)
  const inverted=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),pi)
  function streetlight(center){
    // Offset the foot from the crown of the nearest tree. The lens remains
    // centred on the pool of light on the cobbles.
    const x=center-.6,y=-19.55
    box(x,y,.089,.422,.422,.11,0x8b8986,1)
    box(x,y,.16,.332,.332,.034,iron,metal)
    post(x,y,.17,.26,.146,iron)
    post(x,y,.422,1.91,.107,0x444c50)
    post(x,y,2.31,4.04,.075,iron)
    for(const [z,r] of [[.398,.155],[2.28,.116],[6.24,.085]])post(x,y,z,.066,r,band)
    box(x,y+.104,1.06,.112,.02,.363,iron,metal)
    box(x,y+.116,1.06,.082,.009,.322,band,metal)
    add(bend,[x,y,6.32],[1,1,1],iron,metal)
    add(hood,[center,-17.4,7.346],[.245,.49,1],0x4c5355,metal)
    add(barrel,[center,-17.4,7.334],[.202,.034,.407],black,0,upright)
    // The moving LOD removes cylinder caps. A separate lens stays lit from below.
    add(hood,[center,-17.4,7.32],[.176,.367,.35],0xffe5bc,lamp,inverted)
  }

  // One bowed tube per span. Scaling the length keeps both tips fixed
  // at the insulators even where a driveway changes the spacing.
  const cable=new T.TubeGeometry(new T.QuadraticBezierCurve3(
    new T.Vector3(),new T.Vector3(11,0,-1.64),new T.Vector3(22,0,0)
  ),12,.012,5,false)
  function utility(x,next){
    const y=-7.125
    post(x,y,0,5.2,.108,0x82664e,wood)
    post(x,y,5.16,.095,.115,iron)
    for(let j=0;j<3;j++){
      const z=4.16+.38*j
      post(x,y,z-.039,.078,.119,band)
      box(x,y+.103,z-.073,.076,.181,.034,iron,metal)
      post(x,-7,z-.061,.124,.042,0xb8b2a0,0)
      if(next!=null)add(cable,[x,-7,z],[(next-x)/22,1,1-.104*j],0x222127)
    }
    if(x===-10||x===21){
      // Connect both extensions to the existing cables in the house export.
      box(x,y-.117,3.671,.221,.122,.37,0x484c4c,metal)
      box(x,y-.183,3.671,.19,.02,.302,0x393b3b,metal)
      for(const z of [3.536,3.821])post(x,y,z,.03,.122,band)
      pole([x,-7,4.16],[x+.136,y-.04,3.92],.022,black)
      pole([x+.136,y-.04,3.92],[x+.066,y-.154,3.82],.022,black)
    }
  }

  // Keep each stretch independently cullable. The central 31 m are baked in.
  streetlight(-47.95);streetlight(-26.95)
  utility(-56,-35);utility(-35,-10)
  flush('Villanueva · tendido oeste')
  streetlight(-5.95);streetlight(15.05)
  utility(-10);utility(21,43)
  flush('Villanueva · alumbrado del frente')
  streetlight(36.05);streetlight(57.05)
  utility(43,65);utility(65)
  flush('Villanueva · tendido este')
  container()
  flush('Contenedor')

  function container(){
    const x=-2.96,y=-17.8,shell=0x40464a
    const arch=new T.CylinderGeometry(1,1,1,18,1,false,-pi/2,pi)
    const stripe=new T.BoxGeometry().applyMatrix4(new T.Matrix4().makeShear(0,.69,0,0,0,0))
    const mirror=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),pi)
    const panel=(u,v,z,w,d,h,c,k)=>box(x+u,y+v,z,w,d,h,c,k)
    panel(0,0,.075,1.85,1.095,.155,black)
    panel(0,0,.71,2.094,1.24,1.18,shell)
    panel(0,0,.17,2.123,1.27,.072,0x22272a)
    panel(0,0,1.298,2.213,1.322,.082,black)
    panel(.64,.632,.51,.532,.03,.246,0x272c30)
    add(arch,[x,y,1.336],[1.096,1.283,.391],0x30373e)
    for(const s of [-1,1]){
      add(arch,[x,y+s*.648,1.334],[1.118,.043,.415],0x252b30)
      panel(s*1.055,0,.674,.03,.946,.756,0x353b40)
      panel(s*1.087,0,1.152,.052,.667,.052,band,metal)
      for(const t of [-1,1]){
        panel(s*1.064,t*.291,1.192,.057,.056,.122,iron,metal)
        panel(s*.821,t*.437,.007,.244,.198,.168,black)
        // Leave the small municipal ID plate clear on the street-facing side.
        if(s===1&&t===1){
          panel(.454,.631,.286,.056,.046,.193,0x292d31)
          panel(.454,.631,.942,.056,.046,.613,0x292d31)
        }else panel(s*.454,t*.631,.72,.056,.046,1.061,0x292d31)
        panel(s*.89,t*.632,.957,.139,.018,.505,0xd4482d)
        for(let j=0;j<3;j++)add(stripe,[x+s*.89,y+t*.646,.797+j*.157],
          [.139,.017,.071],0xeee9d8,0,s<0?mirror:undefined)
      }
      panel(0,s*.667,1.375,2.161,.051,.084,black)
      panel(0,s*.649,.912,.165,.089,1.498,0x5b6267,metal)
      panel(0,s*.699,.916,.086,.016,1.024,iron,metal)
      pole([x,y+s*.67,1.615],[x,y+s*.722,1.615],.131,black)
      pole([x,y+s*.718,1.615],[x,y+s*.741,1.615],.08,band)
      panel(0,s*.735,.135,.674,.127,.042,iron,metal)
      for(const t of [-1,1])panel(t*.267,s*.647,.122,.051,.186,.067,band,metal)
    }
    // Hinge over the two vaulted lids and short reinforcing sleeves.
    pole([x,y-.685,1.712],[x,y+.685,1.712],.046,iron)
    for(const s of [-1,1])pole([x,y+s*.49,1.712],[x,y+s*.642,1.712],.063,band)
  }
}
