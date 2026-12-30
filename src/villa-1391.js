import * as T from 'three'

// Villanueva 1391–1399, low end of 23-033-004E. The opening rhythm and
// green canvas follow SV21/SV29. SV3 shows the glazed return along Zabala.
export function galleryTower({box,face,add,flush,wall,glass,lamp,bush,turn}){
  const cream=0xddd5c6,ivory=0xf3f0e8,stone=0xb9a994,ledge=0x9c9085
  const chocolate=0x4b3331,wood=0x724a37,iron=0x282426,bronze=0x5d4b41
  const aqua=0x33877b,metal=25,tint=21,shutter=12
  const unit=(a,b,y,z,d,h,col,k=wall)=>box((a+b)/2,y,z,b-a,d,h,col,k)
  const corner=-Math.PI/4,rot=turn(corner),q=1/Math.sqrt(2)
  const at=(u,v,z)=>[-55.99+q*(u+v),-3.552+q*(v-u),z]
  const bevel=(u,v,z,w,d,h,col,k=wall)=>box(...at(u,v,z),w,d,h,col,k,rot)

  // Six front floors to 19.60 m. Step the taller back of the block as in
  // records 436064, 436080 and 436055, keeping clear of the adjoining tower.
  const base=3.15,roof=19.6,pitch=(roof-base)/6
  unit(-54.46,-36.925,2.337,(roof+base)/2,11.18,roof-base,cream)
  unit(-55.76,-54.34,6.22,(roof+base)/2,16.32,roof-base,cream)
  unit(-54.35,-37.52,11.399,11.208,7.544,22.416,cream)
  unit(-50.04,-37.04,4.525,22.26,6.861,5.88,cream)
  unit(-50.115,-37.013,4.525,25.23,6.97,.135,ivory)
  unit(-43.719,-37.55,15.292,14.027,4.52,28.054,stone)
  unit(-43.826,-37.456,15.292,28.08,4.647,.139,ivory)
  for(const z of [20.784,23.577]){
    for(let j=0;j<5;j++){
      const x=-48.737+2.568*j
      face([x,1.067,z],2.271,1.684,0,iron,glass)
      box(x,.991,z-.885,2.401,.253,.101,ivory)
    }
    unit(-50.091,-37.018,1.011,z+1.235,.464,.189,ivory)
  }
  // Broad, textured fascia aligned with the concrete podium of 1385.
  unit(-54.248,-36.905,-4.43,2.748,2.578,.799,stone,13)
  unit(-54.26,-36.905,-5.727,3.127,.081,.094,cream)
  unit(-54.245,-36.905,-4.05,2.319,3.254,.06,ledge)
  bevel(1.301,.17,2.747,2.79,1.272,.802,stone,13)
  unit(-56.46,-54.308,5.488,2.748,17.969,.798,stone,13)
  unit(-54.41,-36.905,-2.954,.025,5.586,.041,0x938e85,5)
  unit(-54.438,-36.905,.931,1.169,6.139,2.352,iron)
  unit(-55.295,-54.342,5.828,1.171,15.25,2.34,bronze)
  for(const x of [-54,-51.14,-48.045,-44.861,-41.677,-38.493,-37.047])
    box(x,-4.961,1.18,x===-37.047?.276:.404,1.329,2.341,stone,13)
  // Three paneled garages and a narrower service door.
  for(const [x,width] of [[-46.453,2.791],[-43.269,2.791],[-40.085,2.791],[-37.758,1.057]]){
    const n=width<2?1:2,w=width/n
    box(x,-4.74,1.169,width,.29,2.306,chocolate,wall)
    face([x,-4.901,2.127],width-.09,.321,0,0x34322e,tint)
    for(const h of [.08,1.921,2.315])box(x,-4.943,h,width,.078,.06,iron,metal)
    for(let j=0;j<n;j++){
      const u=x+(j+.5-n/2)*w
      for(const h of [.393,.986,1.58]){
        box(u,-4.91,h,w-.122,.057,.502,0x362523)
        box(u,-4.943,h,w-.243,.052,.39,0x573935,wall)
      }
      box(u-w/2+.035,-4.976,1.189,.053,.033,2.172,bronze)
    }
    if(n===2){
      box(x,-4.989,1.31,.213,.027,.222,ivory)
      box(x,-5.007,1.316,.098,.016,.107,0x8e3731)
    }
    box(x+(n===2?0:.35),-5.021,.963,.132,.067,.038,iron,metal)
  }
  for(const x of [-48.045,-44.861,-41.677,-38.493]){
    box(x,-5.256,.204,.408,1.003,.374,cream,13)
    box(x,-5.269,.401,.462,1.037,.068,stone)
    box(x,-5.274,.439,.351,.938,.036,0x514233)
    for(const y of [-5.453,-5.065])bush(x,y,.551,.236)
  }
  for(let j=0;j<5;j++){
    const x=-53.24+j*1.084
    face([x,-4.159,1.235],1.098,2.197,0,iron,glass)
    box(x-.542,-4.174,1.221,.049,.073,2.273,bronze,metal)
    box(x,-4.185,.165,1.096,.078,.096,bronze,metal)
  }
  for(const x of [-53.26,-50.18,-48.635])box(x,-5.261,2.276,.148,.134,.034,0xffe7c0,lamp)
  for(const x of [-51.78,-51.48])box(x,-4.288,1.146,.028,.051,.709,bronze,metal)
  // Glazing and a pair of small dark inset plaques around the chamfer.
  face(at(1.146,.854,1.183),2.44,2.204,corner,iron,glass)
  bevel(1.442,-.499,2.729,1.459,.064,.256,iron)
  for(let i=0;i<2;i++)bevel(1.457,-.54,2.698+.086*i,.851-.17*i,.014,.019,cream)
  unit(-56.326,-55.359,5.675,.442,16.355,.801,stone,13)
  for(let j=0;j<12;j++){
    const y=-1.874+1.288*j
    face([-55.32,y,1.581],1.271,1.525,-Math.PI/2,iron,glass)
    box(-55.384,y-.639,1.602,.091,.062,1.556,bronze,metal)
    bush(-55.865,y,.887,.53)
  }
  flush('1391–1399 · accesos de piedra y portones')

  // Projecting Villanueva balconies on the 12.69 m survey frontage.
  const left=-50.179,right=-37.486,width=right-left
  for(let i=0;i<6;i++){
    const z=base+i*pitch
    unit(left,right,-3.841,z+.052,1.342,.199,cream)
    unit(left,right,-4.486,z+.136,.119,.183,stone)
    unit(left,right,-4.477,z+1.061,.11,.094,wood)
    for(let j=0;j<10;j++){
      const u=left+width*(j+.5)/10
      face([u,-4.444,z+.591],width/10-.031,.791,0,i===1?0x819596:0x494642,tint)
      box(u-width/20,-4.489,z+.609,.038,.051,.902,bronze,metal)
    }
    for(const x of [left,right]){
      box(x,-3.864,z+1.055,.066,1.251,.095,wood)
      face([x,-3.848,z+.587],1.182,.787,-Math.PI/2,iron,tint)
    }
    for(let j=0;j<4;j++){
      const x=left+(j+.5)*width/4
      const drop=i===0?[.22,2.18,1.84,2.19][j]:.147+2.036*Math.abs(Math.sin(i*1.94+j*1.29))
      box(x,-3.288,z+1.345,2.362,.102,2.344,bronze)
      face([x,-3.351,z+1.312],2.257,2.203,0,iron,glass)
      box(x,-3.392,z+1.329,.059,.061,2.241,wood)
      box(x,-3.434,z+2.487-drop/2,2.339,.064,drop,wood,shutter)
      box(x,-3.457,z+2.494-drop,2.407,.091,.041,bronze)
    }
    if(i===1||i===4){
      // Narrow valance and scalloped edge beneath the green awnings.
      const length=i===1?9.58:5.872,x=right-.131-length/2
      const tilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.242)
      box(x,-4.176,z+2.352,length,1.593,.086,aqua,wall,tilt)
      box(x,-4.957,z+2.091,length,.059,.161,aqua)
      const n=Math.round(length/.188)
      for(let j=0;j<n;j++)box(x+length*((j+.5)/n-.5),-4.959,z+2.005,.126,.048,.048,aqua)
      for(const dx of [-length/2,0,length/2])box(x+dx,-4.186,z+2.397,.037,1.597,.046,ivory,metal,tilt)
    }
  }
  unit(left-.07,right+.07,-3.884,roof,1.389,.215,cream)
  for(const z of [4.655,12.911,17.216]){
    box(-49.778,-3.499,z,.82,.45,.542,cream)
    for(let j=-3;j<=3;j++)box(-49.778,-3.739,z+.049*j,.677,.031,.022,iron)
  }
  flush('1391 · galerías continuas y toldos')

  // Window ribbons on the corner and along Zabala. The side projects a
  // little farther than the straight run. Preserve the diagonal of 425615.
  for(let i=0;i<6;i++){
    const z=base+i*pitch
    unit(-54.231,left,-3.328,z+1.367,.161,2.743,bronze,metal)
    for(let j=0;j<3;j++){
      const x=-53.565+1.34*j
      face([x,-3.424,z+1.342],1.289,2.323,0,iron,glass)
      box(x,-3.468,z+.832,1.34,.072,.068,bronze,metal)
    }
    unit(-54.26,left,-3.858,z+.137,1.165,.271,cream)
    face([-52.204,-4.373,z+.655],3.99,.88,0,0x687780,tint)
    unit(-54.221,left,-4.39,z+1.135,.061,.077,bronze)
    for(let j=0;j<10;j++){
      const y=-2.317+j*1.755
      face([-55.808,y,z+1.365],1.736,2.437,-Math.PI/2,iron,glass)
      box(-55.871,y-.869,z+1.365,.065,.037,2.567,bronze,metal)
      face([-56.416,y,z+.716],1.705,.861,-Math.PI/2,0x798686,tint)
      box(-56.431,y-.863,z+.704,.06,.049,.906,bronze,metal)
    }
    box(-55.774,5.58,z+.114,1.418,17.677,.229,cream)
    box(-56.424,5.58,z+1.181,.085,17.618,.085,bronze,metal)
    face(at(1.113,.774,z+1.369),2.59,2.54,corner,iron,glass)
    bevel(1.102,.216,z+.119,2.912,1.038,.233,cream)
    face(at(1.122,-.251,z+.683),2.654,.857,corner,0x788581,tint)
    bevel(1.124,-.24,z+1.121,2.68,.066,.079,bronze)
  }
  unit(-56.461,-54.354,5.597,roof,17.746,.192,cream)
  unit(-54.36,-50.12,-3.789,roof,1.209,.2,cream)
  bevel(1.102,.216,roof,2.912,1.038,.2,cream)
  flush('1399 · ochava y retorno vidriado sobre Zabala')
}
