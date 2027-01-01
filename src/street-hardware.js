import {roadCones,poles,lights,binX,binY} from './street-layout.js'
import * as T from 'three'

const iron=0x363d42,band=0x73797c,black=0x171b1f
const lamp=7,wood=9,metal=25,pi=Math.PI

// Hardware on Villanueva shares the block's instancing and visibility passes.
export function streetHardware({box,add,pole,flush,scene,actions}){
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
    const x=center-.6,y=-20.36
    box(x,y,.089,.422,.422,.11,0x8b8986,1)
    box(x,y,.16,.332,.332,.034,iron,metal)
    post(x,y,.17,.26,.146,iron)
    post(x,y,.422,1.91,.107,0x444c50)
    post(x,y,2.31,4.04,.075,iron)
    for(const [z,r] of [[.398,.155],[2.28,.116],[6.24,.085]])post(x,y,z,.066,r,band)
    box(x,y+.104,1.06,.112,.02,.363,iron,metal)
    box(x,y+.116,1.06,.082,.009,.322,band,metal)
    add(bend,[x,y,6.32],[1,1,1],iron,metal)
    add(hood,[center,-18.21,7.346],[.245,.49,1],0x4c5355,metal)
    add(barrel,[center,-18.21,7.334],[.202,.034,.407],black,0,upright)
    // The moving LOD removes cylinder caps. A separate lens stays lit from below.
    add(hood,[center,-18.21,7.32],[.176,.367,.35],0xffe5bc,lamp,inverted)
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
    if(x===-10){
      // Connect the western extension to the existing aerial cables.
      box(x,y-.117,3.671,.221,.122,.37,0x484c4c,metal)
      box(x,y-.183,3.671,.19,.02,.302,0x393b3b,metal)
      for(const z of [3.536,3.821])post(x,y,z,.03,.122,band)
      pole([x,-7,4.16],[x+.136,y-.04,3.92],.022,black)
      pole([x+.136,y-.04,3.92],[x+.066,y-.154,3.82],.022,black)
    }
  }

  // End the retained span on a short service mast behind the party pier.
  post(8.33,-7.125,0,4.53,.084,0x82664e,wood)
  post(10.69,-5.33,2.45,.43,.029,iron)
  for(const z of [3.48,3.86,4.337]){
    const end=2.63+(z-3.48)*.24
    const span=new T.QuadraticBezierCurve3(new T.Vector3(8.33,-6.99,z),
      new T.Vector3(9.51,-6.16,(z+end)/2-.21),new T.Vector3(10.69,-5.33,end))
    add(new T.TubeGeometry(span,12,.011,6,false),[0,0,0],[1,1,1],black)
    box(8.33,-7.054,z,.086,.192,.038,iron,metal)
    post(8.33,-6.99,z-.055,.11,.039,0xb8b2a0)
    post(10.69,-5.33,2.61+(z-3.48)*.24,.044,.043,band)
  }
  // Keep each stretch independently cullable.
  for(const x of lights)streetlight(x)
  for(const [i,x] of poles.entries()){
    utility(x,x===-10?null:poles[i+1])
    if(i%3===2)flush('Villanueva · alumbrado y cables')
  }
  // Short portable cones and the temporary parking sign in 03 and 04.
  const marker=new T.CylinderGeometry(.029,.178,.67,14).rotateX(pi/2)
  const bandGeom=new T.CylinderGeometry(.083,.105,.095,14).rotateX(pi/2)
  for(const [x,y] of roadCones){
    box(x,y,-.046,.41,.41,.06,0x343337,metal)
    add(marker,[x,y,.311],[1,1,1],0xf4651c,1)
    add(bandGeom,[x,y,.37],[1,1,1],0xfffce1,1)
    add(bandGeom,[x,y,.524],[.663,.663,.72],0xfffce1,1)
  }
  for(const y of [-19.63,-18.75]){
    post(-18.36,y,-.076,1.12,.027,black)
    box(-18.36,y,-.04,.47,.117,.054,black)
  }
  box(-18.36,-19.19,.731,.08,1.021,.504,0xf2e9d9,1)
  post(-25.36,-8.85,.012,2.57,.047,0x494c49)
  flush('Villanueva · señalización transitoria')
  container()
  flush('Contenedor')

  function container(){
    const x=binX,y=binY,shell=0x40464a
    const stripe=new T.BoxGeometry().applyMatrix4(new T.Matrix4().makeShear(0,.69,0,0,0,0))
    const mirror=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),pi)
    const panel=(u,v,z,w,d,h,c,k)=>box(x+u,y+v,z,w,d,h,c,k)
    panel(0,0,.075,1.85,1.095,.155,black)
    // Open shell, rolled rim and bags below the two independently hinged lids.
    for(const s of [-1,1]){
      panel(s*1.022,0,.71,.05,1.24,1.18,shell)
      panel(0,s*.596,.71,2,.048,1.18,shell)
      panel(s*1.066,0,1.298,.081,1.322,.082,black)
      panel(0,s*.623,1.298,2.052,.076,.082,black)
    }
    const sack=new T.IcosahedronGeometry(1,1)
    for(const [a,b,z,r] of [[-.55,0,.65,.5],[.54,.11,.55,.44],[0,-.22,.72,.36],[.34,.26,.86,.27]]){
      add(sack,[x+a,y+b,z],[r,r*.88,r],0x24282b)
      panel(a,b,z+r,.11,.075,.068,0x353a3e)
    }
    panel(0,0,.17,2.123,1.27,.072,0x22272a)
    panel(.64,.632,.51,.532,.03,.246,0x272c30)
    for(const s of [-1,1]){
      panel(s*1.055,0,.674,.03,.946,.756,0x353b40)
      for(const t of [-1,1]){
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
    flush('Contenedor')
    for(const s of [-1,1]){
      const lid=actions.lid(scene,new T.Vector3(x,y,1.712),s)
      const arch=new T.CylinderGeometry(1,1,1,12,1,false,s<0?-pi/2:0,pi/2)
      add(arch,[0,0,-.376],[1.096,1.283,.391],0x30373e)
      box(s*1.096,0,-.39,.058,1.31,.072,black)
      box(s*1.136,0,-.56,.052,.667,.052,band,metal)
      for(const t of [-1,1]){
        box(s*1.121,t*.291,-.474,.057,.056,.178,iron,metal)
        add(arch,[0,t*.648,-.378],[1.118,.043,.415],0x252b30)
      }
      flush('Tapa del contenedor',lid)
    }
  }
}
