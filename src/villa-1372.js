import * as T from 'three'

// 23-032-001. Boundary from Parcelas, footprints 425730 and 425727.
// Utility wall and garage face Villanueva (03, 04 and SV7/22). The iron
// entrance on the chamfer and roof details are also visible in USIG 2007.
export function walledEstate({box,face,pole,add,flush,tree,wall,glass,lamp,bush,turn}){
  const white=0xeae8df,trim=0xf5f3e7,stone=0xc7bdb0,greige=0xbcb7ae,slate=0x4d535e
  const iron=0x303436,brass=0x947545,dark=0x181c20,grit=13,metal=25,pi=Math.PI
  const circle=new T.RingGeometry(.82,1,10).rotateX(pi/2)
  const finial=new T.OctahedronGeometry(1)
  const bead=new T.SphereGeometry(1,8,5)
  const axis=(a,b)=>{
    const w=Math.hypot(b[0]-a[0],b[1]-a[1]),c=(b[0]-a[0])/w,s=(b[1]-a[1])/w
    const angle=Math.atan2(s,c),rot=turn(angle)
    const at=(u,v,z)=>[a[0]+u*c-v*s,a[1]+u*s+v*c,z]
    const block=(u,v,z,l,d,h,color,k=wall)=>box(...at(u,v,z),l,d,h,color,k,rot)
    return {at,block,w,angle,rot}
  }

  // Recessed garage door, pedestrian leaf and painted service parapet.
  // The adjoining sandstone portal at X −14.64 belongs to the other parcel.
  box(-17.89,-30.81,2.192,6.497,15.73,4.392,white,wall)
  box(-17.89,-22.952,4.41,6.529,.201,.073,stone,wall)
  box(-17.193,-22.902,1.366,4.732,.126,2.67,0x0e1014)
  for(let i=0;i<8;i++){
    const x=-19.204+i*.574
    box(x,-22.814,1.338,.552,.089,2.531,i%3===1?0x22222b:dark,metal)
    for(const u of [-.24,.24])box(x+u,-22.761,1.356,.032,.028,2.449,0x202027,metal)
  }
  box(-20.438,-22.897,1.215,.96,.133,2.37,iron)
  box(-20.438,-22.811,1.215,.881,.066,2.242,dark,metal)
  for(const z of [.313,1.337,2.158])box(-20.438,-22.768,z,.773,.022,.034,iron,metal)
  box(-20.072,-22.758,1.09,.047,.051,.212,brass,metal)
  box(-19.78,-22.894,2.331,.164,.129,.214,iron,metal)
  box(-19.78,-22.82,2.335,.083,.046,.092,0x68c798,lamp)
  for(const x of [-20.9,-19.788,-14.772])box(x,-22.947,.171,.24,.149,.283,greige,grit)
  // Narrow ornamental crest, visible over the carriage gate.
  for(const s of [-1,1])add(circle,[-17.163+s*.109,-22.925,3.174],[.14,1,.18],stone,metal)
  for(let j=0;j<3;j++)box(-17.163,-22.894,3.019+j*.053,.377-.068*j,.033,.033,stone,metal)
  flush('1372 · portones oscuros')

  // Recessed service wing. Coarse and fine courses follow the changing
  // height of the wall. Flattened grille windows sit in deep bronze reveals.
  box(-28.744,-30.064,1.736,15.409,11.868,3.474,0xe0ddd1,wall)
  box(-25.965,-27.65,3.75,9.871,7.035,.631,white,wall)
  box(-28.744,-24.114,3.492,15.466,.181,.078,stone,wall)
  for(let j=0;j<6;j++){
    const x=-22.83-j*1.764
    box(x,-24.097,1.911,1.512,.107,.673,0xb9ac98,grit)
    box(x,-24.019,1.911,1.358,.071,.546,0x65533f,metal)
    box(x,-23.979,1.911,1.233,.026,.417,0x332f2b,metal)
    for(const dir of [-1,1])box(x+dir*.233,-23.957,1.911,.025,.016,.429,0x50412f,metal)
    box(x,-23.98,1.583,1.536,.122,.062,stone,wall)
  }
  box(-40.755,-27.11,1.524,9.261,5.96,3.048,white,wall)
  box(-40.624,-24.117,3.091,9.553,.177,.103,stone,wall)
  for(const x of [-41.91,-37.82,-35.17]){
    box(x,-23.863,1.474,1.115,.435,.685,0xd1cdc3,wall)
    box(x+.371,-23.627,1.439,.218,.059,.331,0x8d9184,metal)
    for(let j=0;j<11;j++)box(x-.119,-23.626,1.236+.048*j,.661,.03,.023,0x515652,metal)
    for(const side of [-1,1])box(x+side*.378,-23.894,1.115,.07,.483,.053,iron,metal)
    pole([x+.473,-23.953,1.21],[x+.473,-23.953,.26],.034,stone)
  }
  for(const x of [-44.54,-39.658]){
    box(x,-24.055,1.164,1.333,.226,2.28,stone,wall)
    box(x,-23.912,1.167,1.16,.085,2.233,0x504742,metal)
    box(x,-23.851,1.205,.99,.061,.983,0x433c38,metal)
  }
  flush('1372 · tapia y ventanas altas')

  // Slender ironwork and the low white planting strip turn onto Zabala.
  function fence(a,b,h,detail){
    const {at,block,w,rot,angle}=axis(a,b),m=w/2
    block(m,0,.185,w,.223,.312,white)
    block(m,.006,.341,w,.271,.071,trim)
    for(const z of [.443,h-.209,h-.078])block(m,0,z,w,.044,.038,iron,metal)
    const n=Math.ceil(w/(detail?.156:.176))
    // Keep the posts and finials solid. Group the narrow bars separately
    // so the headset can integrate their projected width over a pixel.
    const bars=new T.BoxGeometry()
    bars.userData.pickets={w,n,angle,center:at(m,0,h/2+.154),height:h-.312}
    for(let j=0;j<=n;j++){
      const u=j*w/n,t=j%13===0?.044:.021
      if(j%13===0||j===n)block(u,0,h/2+.154,t,t,h-.312,iron,metal)
      else add(bars,at(u,0,h/2+.154),[t,t,h-.312],iron,metal,rot)
      if(detail){
        add(finial,at(u,0,h+.054),[.026,.029,.086],iron,metal,rot)
        if(j<n)add(circle,at(u+w/(n*2),0,h-.139),[.075,1,.071],iron,metal,rot)
      }
      if(j%13===0){
        for(const z of [.524,h-.304])block(u,.01,z,.089,.087,.059,iron,metal)
        add(bead,at(u,0,h+.088),[.059,.059,.076],iron,metal,rot)
      }
    }
  }
  fence([-52.544,-23.019],[-21.135,-23.009],2.49,true)
  fence([-55.634,-67.43],[-56.931,-27.39],2.37,false)
  const blade=new T.OctahedronGeometry(1)
  function foliage(x,y,z,r,count){
    for(let j=0;j<count;j++){
      const a=j*2.401+x,k=.248+((j*17)%31)/45
      const q=new T.Quaternion().setFromEuler(new T.Euler(.168+k,.04,a,'ZXY'))
      add(blade,[x+r*k*.49*Math.sin(a),y-r*k*.49*Math.cos(a),z+r*.39],
        [r*.063,r*.033,r*(.623-.14*k)],[0x36512c,0x456534,0x243c27,0x355737][j%4],15,q)
    }
  }
  box(-31.63,-23.622,.214,20.89,.852,.394,0x604b3b,grit)
  for(let j=0;j<57;j++)foliage(-21.433-j*.356,-23.606,.426,.61+.177*Math.sin(j*7.19),13)
  for(let i=0;i<3;i++){
    const x=-21.56-i*.424,h=2.7+Math.sin(i*2.3)*.65
    pole([x,-23.627,.32],[x,-23.63,h],.069,0x6b5542)
    foliage(x,-23.63,h-.443,.851,33)
  }
  for(let j=0;j<11;j++)bush(-43.511-j*.794,-24.074,.592,.612+.061*Math.sin(j))
  flush('1372 · reja y cantero')

  // Chamfered entrance. Two curved masonry shoulders return to a pair
  // of narrow square piers. The lanterns and central gates follow USIG.
  const entrance=axis([-56.931,-27.39],[-52.544,-23.019])
  const {at,block,w,rot}=entrance
  const gate=w/2
  block(gate,-1.342,.059,w,2.67,.155,stone)
  for(const dir of [-1,1]){
    const u=gate+dir*1.633
    block(u,0,1.678,.417,.538,3.391,white)
    for(const [z,d,k] of [[.261,.669,.487],[.57,.569,.127],[2.957,.574,.127],
      [3.121,.631,.169],[3.256,.748,.086],[3.389,.532,.127]]){
      block(u,0,z,d,d,k,trim)
    }
    block(u,0,3.535,.224,.23,.161,iron)
    add(bead,at(u,0,3.784),[.154,.154,.245],0xffeaca,lamp,rot)
    block(u,0,4.04,.292,.292,.05,iron)
    for(let j=0;j<8;j++){
      const t=j/7,h=2.144+.806*(.5+.5*Math.cos(pi*t))
      const x=gate+dir*(1.91+j*.16)
      block(x,0,h/2,.16,.351,h,white)
      block(x,0,h,.16,.421,.09,trim)
    }
    block(u+dir*.562,.202,1.494,.374,.054,.312,iron,metal)
  }
  for(let i=0;i<=24;i++){
    const dx=(i-12)*.115,h=2.61+.389*Math.cos(dx*1.121)
    block(gate+dx,0,h/2,.029,.046,h,iron,metal)
    add(finial,at(gate+dx,0,h),[.041,.036,.092],iron,metal,rot)
    if(i<24)pole(at(gate+dx,0,h-.119),at(gate+dx+.115,0,2.491+.389*Math.cos((dx+.115)*1.121)),.026,iron)
  }
  block(gate,0,.343,2.776,.07,.618,iron,metal)
  for(const z of [.696,2.25])block(gate,0,z,2.79,.069,.046,iron,metal)
  const lawn=new T.Shape([[-52.544,-23.227],[-38,-23.223],[-37.493,-38.75],[-14.758,-38.75],
    [-14.674,-68.17],[-55.385,-68.638],[-56.714,-27.341]].map(p=>new T.Vector2(...p)))
  add(new T.ShapeGeometry(lawn),[0,0,.096],[1,1,1],0x8f974e,11)
  for(const [x,y,h,r] of [[-46.14,-29.63,8.22,3.12],[-39.59,-32.87,9.85,3.19],
    [-34.73,-37.64,7.11,2.84],[-52.46,-37.64,11.96,4.91],[-53.34,-52.38,13.87,5.33]]){
    tree(x,y,h,r,.101)
    bush(x+.98,y+.46,.68,1.17)
    bush(x-.84,y-.46,.71,1.1)
  }
  // Low garden foliage behind the railing leaves visible patches of lawn.
  for(let j=0;j<7;j++)bush(-50.88,-30.19-j*2.643,.79,1.22+Math.cos(j*.86)*.34)
  flush('1372 · ochava sobre Zabala')

  // The residence faces the corner, not parallel to the service wall.
  // Align with the NE edge of 425727, and articulate the roof separately.
  const mansion=axis([-42.247,-52.46],[-25.824,-43.439])
  const center=mansion.w/2,sw=mansion.w
  const b=mansion.block,p=mansion.at
  b(center,-6.5,4.24,sw,13,8.46,white)
  for(const [z,d,h,c] of [[.65,.339,1.265,stone],[1.34,.47,.204,trim],[4.78,.234,.147,stone],
    [4.918,.316,.099,trim],[7.876,.27,.129,stone],[8.014,.414,.163,white],[8.25,.577,.214,trim]]){
    b(center,.026,z,sw+d,d,h,c)
    for(const dir of [-1,1])b(center+dir*sw/2,-6.49,z,d,13+d,h,c)
  }
  const roof=new T.CylinderGeometry(.751,1,1,4,1,false,pi/4).rotateX(pi/2)
  add(roof,p(center,-6.49,9.814),[13.575,9.485,3.048],slate,metal,mansion.rot)
  const arc=new T.RingGeometry(.834,1,12,1,0,pi).rotateX(pi/2)
  const tympanum=new T.CircleGeometry(1,12,0,pi).rotateX(pi/2)
  for(let i=0;i<7;i++){
    const u=1.532+i*(sw-3.064)/6
    b(u,.098,2.896,1.422,.151,2.811,trim)
    face(p(u,.189,2.83),1.213,2.641,mansion.angle+pi,iron,glass)
    add(tympanum,p(u,.187,4.152),[.607,1,.422],iron,metal,mansion.rot)
    add(arc,p(u,.184,4.157),[.725,1,.546],trim,wall,mansion.rot)
    b(u,.056,6.391,1.611,.241,2.67,trim)
    b(u,.195,6.342,1.328,.054,2.399,0xb4b8bf,12)
    b(u,.253,5.067,1.694,.466,.173,white)
    for(const d of [-1,1])b(u+d*.461,.167,4.963,.178,.307,.368,stone)
    if(i%2===1){
      b(u,-.893,9.5,1.786,2.309,2.223,white)
      b(u,.28,9.573,1.274,.137,1.752,0xadb3b4,12)
      b(u,.364,9.581,.063,.057,1.88,trim)
      add(tympanum,p(u,.206,10.594),[.871,1,.352],white,wall,mansion.rot)
      add(arc,p(u,.265,10.608),[.981,1,.497],trim,wall,mansion.rot)
    }
  }
  for(const dir of [-1,1]){
    for(let i=0;i<4;i++){
      const x=center+dir*sw/2,v=-1.62-i*3.23
      for(const z of [2.968,6.379]){
        b(x,v,z,.223,1.75,2.784,trim)
        face(p(x+dir*.122,v,z),1.386,2.566,mansion.angle+dir*pi/2,iron,glass)
        b(x+dir*.092,v,z-1.314,.454,1.91,.146,stone)
      }
      b(x-dir*.96,v,9.569,2.316,1.812,2.198,white)
      b(x+dir*.238,v,9.568,.111,1.386,1.72,0xa7abb1,12)
    }
  }
  for(let i=0;i<11;i++){
    const a=i*pi/10,u=center+Math.cos(a)*2.94,v=Math.sin(a)*1.385
    b(u,v,4.769,1.053,.913,.188,trim)
    b(u,v+.25,5.394,.054,.057,1.146,iron)
    if(i%3===0)pole(p(u,v,1.365),p(u,v,4.731),.172,white)
    if(i<10){
      const next=p(center+Math.cos(a+pi/10)*2.94,Math.sin(a+pi/10)*1.385+.25,5.944)
      pole(p(u,v+.25,5.944),next,.035,iron)
    }
  }
  flush('1372 · mansarda orientada a la ochava')
}

