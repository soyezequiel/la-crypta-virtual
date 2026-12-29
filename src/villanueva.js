import * as T from 'three'
import {seed} from './artwork'

// Street-facing elevations only. Measurements estimated from the curb and door heights.
export function streetFronts({box,face,pole,add,flush,tree,wall,glass,rail,leaf,masonry,lamp}){
  const random=seed(202406)
  const pi=Math.PI,stone=0xb1a28a,plaster=0xdfd7c5,iron=0x272829,trim=0xf2ecdf
  const hedge=new T.IcosahedronGeometry(1,1),knob=new T.SphereGeometry(1,10,7)
  const spear=new T.OctahedronGeometry(1),cap=new T.CircleGeometry(1,20,pi,pi).rotateX(-pi/2)
  const brass=0xa28454,bronze=0x433530,slate=0x475358,oak=0x774931
  const grass=11,shutter=12,grit=13,shrub=15,slats=16
  function bush(x,y,z,r){
    add(hedge,[x,y,z],[r*.88,r*.72,r*.73],0x3a5124,shrub)
    for(let j=0;j<8;j++){
      const a=j*2.4
      face([x+Math.sin(a)*r*.59,y+Math.cos(a)*r*.53,z+random()*r*.44],
        r*1.57,r*1.46,a+1.7,j%2?0x4d6334:0x617739,leaf,.4+.23*Math.sin(a))
    }
  }

  // Cut the raised garden and ironwork around the stair leading to the main arch.
  const entry=6.28,lawn=new T.PlaneGeometry()
  for(const [a,b] of [[-4,entry-1.1],[entry+1.1,20]]){
    const x=(a+b)/2,w=b-a
    box(x,-26.32,.51,w,8,1.05,stone,grit)
    box(x,-22.42,.48,w,.46,.97,stone,grit)
    box(x,-22.39,1.012,w,.54,.098,0x95836d,wall)
    add(lawn,[x,-25.66,1.576],[w,6.39,1],0xb8c267,grass,
      new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.17))
    for(const z of [1.17,2.09,2.29,2.357])box(x,-22.45,z,w,.052,.041,iron)
  }
  box(entry,-22.67,.024,2.21,1,.057,stone,wall)
  for(let j=0;j<14;j++){
    const z=.053+(j+1)*.164,y=-23.25-.28*j
    box(entry,y,z*.5,2.22,.28,z,stone,grit)
    box(entry,y+.013,z,2.22,.301,.043,plaster,wall)
  }
  box(entry,-27.62,1.175,2.22,1.19,2.35,plaster,wall)
  for(const s of [-1,1]){
    const x=entry+s*1.1
    box(x,-25.5,.513,.18,5.5,1.026,stone,grit)
    box(x,-25.5,.985,.183,5.419,1.391,stone,grit,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.17))
    box(x,-27.55,1.658,.195,1.209,1.384,stone,wall)
    pole([x,-23.15,1.473],[x,-27.08,3.28],.037,iron)
    for(let j=0;j<=15;j++){
      const t=j/15,y=-23.15-3.93*t
      pole([x,y,1.23+t*.686],[x,y,1.473+t*1.807],.014,iron)
    }
    box(x,-22.45,1.32,.389,.505,2.62,plaster,grit)
    box(x,-22.45,.39,.473,.571,.778,stone,wall)
    box(x,-22.45,2.632,.486,.597,.137,trim,wall)
    box(x,-22.45,2.743,.346,.405,.092,iron)
    add(knob,[x,-22.45,2.95],[.179,.179,.218],0xffedc6,lamp)
    box(entry+s*.47,-22.45,.342,.933,.085,.462,iron)
    for(const z of [.61,1.94])box(entry+s*.47,-22.45,z,.937,.07,.052,iron)
    for(let j=0;j<=7;j++){
      const u=j/7,a=entry+s*(.024+.883*u),h=2.56-.346*u*u
      box(a,-22.45,(h+.48)/2,j===0?.045:.024,.041,h-.48,iron)
      add(spear,[a,-22.45,h],[.043,.036,.114],brass)
      if(j) pole([a,-22.45,h-.131],[a-s*.127,-22.45,2.429-.346*((j-1)/7)**2],.022,iron)
    }
  }
  for(let j=0;j<17;j++){
    const x=-4+j*1.5
    if(Math.abs(x-entry)<1.32)continue
    box(x,-22.46,1.82,.06,.064,1.62,iron)
    add(knob,[x,-22.46,2.69],[.051,.051,.078],iron)
    if(j%2===0)box(x,-22.177,.56,.117,.043,.061,0x2c251e)
  }
  for(let j=0;j<174;j++){
    const x=-3.96+j*.138
    if(Math.abs(x-entry)<1.271)continue
    box(x,-22.456,1.79,.021,.027,1.39,iron)
    add(spear,[x,-22.454,2.49],[.034,.029,.087],iron)
    if(j%2===0){
      pole([x-.116,-22.457,2.24],[x,-22.457,2.094],.012,iron)
      pole([x+.116,-22.457,2.24],[x,-22.457,2.094],.012,iron)
    }
  }
  for(const x of [15.78,18.52]){
    pole([x,-22.46,1.04],[x,-22.46,3.12],.061,iron)
    add(knob,[x,-22.46,3.18],[.146,.146,.146],0xf8edce,lamp)
  }
  for(let i=0;i<10;i++)bush(-3.25+random()*4.43,-24.4-random()*2,2.134,.88+random()*.87)
  for(const x of [3.28,10.13,15.86,17.84,19.1])bush(x,-26.52,2.17,.49+random()*.63)
  tree(-2.21,-25.4,7.61,2.61,1.51)
  tree(16.75,-25.6,6.65,2.2,1.55)
  flush('Jardín elevado y herrería')

  // The villa has a two-storey centre, a recessed terrace and five arched bays.
  const front=-28.32
  box(8.6,front-2.04,3.56,16.87,4.1,5.03,plaster,grit)
  box(10.52,front-2.15,7.92,12.73,4.32,4.65,plaster,grit)
  for(const [x,w,h] of [[8.6,17,6.03],[10.52,12.91,10.15]]){
    for(const [delta,depth,tint] of [[-.28,.31,stone],[-.17,.46,plaster],[0,.63,trim],[.118,.35,stone]])
      box(x,front+.083,h+delta,w,depth,.115,tint,wall)
    for(let u=-w*.5+.25;u<w*.5;u+=.38)box(x+u,front+.21,h-.245,.093,.31,.18,plaster,wall)
  }
  for(const x of [.36,4.35,10.26,16.7]){
    const h=x<1?5:9
    box(x,front+.094,1+h/2,.39,.17,h,plaster,wall)
    for(let j=0;j<h*2;j++)box(x,front+.165,1.26+j*.486,.47,.12,.451,plaster,wall)
  }
  const baluster=new T.LatheGeometry([[.108,0],[.108,.075],[.068,.105],[.094,.253],
    [.091,.331],[.049,.564],[.061,.625],[.098,.647],[.098,.704]].map(p=>new T.Vector2(...p)),8).rotateX(pi/2)
  for(let j=0;j<11;j++)add(baluster,[.49+j*.346,front+.03,6.168],[1,1,1],plaster,wall)
  box(2.28,front+.04,6.92,4.08,.31,.14,plaster,wall)
  for(const x of [.36,4.21])box(x,front+.04,6.509,.326,.342,.726,stone,wall)
  for(const [x,drop] of [[2.29,.83],[entry,0],[8.54,.19],[12.32,1.55],[14.62,.54]]){
    const w=1.71
    box(x,front+.07,3.46,w+.22,.18,2.27,stone,wall)
    add(cap,[x,front+.166,4.53],[.93,1,.94],stone,wall)
    add(cap,[x,front+.186,4.53],[.83,1,.81],iron,glass)
    for(let j=1;j<8;j++){
      const a=j*pi/8
      pole([x,front+.203,4.53],[x+.83*Math.cos(a),front+.203,4.53+.81*Math.sin(a)],.018,bronze)
    }
    box(x,front+.223,4.53,w,.112,.099,bronze)
    const door=x===entry,frame=door?oak:bronze
    box(x,front+.182,3.44,w,.043,2.15,frame,door?slats:0)
    for(const s of [-1,1]){
      const u=x+.412*s
      face([u,front+.212,door?3.767:3.446],.734,door?1.271:1.984,pi,iron,glass)
      box(u,front+.226,door?3.76:3.487,.03,.026,door?1.333:2.062,frame)
      for(const z of [3.126,3.833])box(u,front+.227,z,.75,.031,.045,frame)
      if(door){
        box(u,front+.227,2.765,.655,.041,.526,bronze)
        box(u,front+.258,2.765,.576,.033,.442,oak,slats)
        const a=x+s*.096
        pole([a,front+.29,3.19],[a,front+.29,3.662],.024,brass)
        for(const z of [3.19,3.662])pole([a,front+.208,z],[a,front+.29,z],.021,brass)
        const lampX=x+1.139*s
        box(lampX,front+.109,3.95,.097,.186,.324,bronze)
        box(lampX,front+.24,3.95,.142,.132,.249,0xffe1ad,lamp)
        for(const z of [3.811,4.09])box(lampX,front+.24,z,.193,.182,.049,bronze)
      }
    }
    if(drop){
      box(x,front+.275,4.499-drop/2,w-.066,.066,drop,0xb8b4a5,shutter)
      box(x,front+.279,4.496-drop,w-.05,.083,.05,stone)
      face([x,front+.404,2.733],w+.04,.692,pi,iron,rail)
      pole([x-.911,front+.409,3.078],[x+.911,front+.409,3.078],.026,iron)
      for(const s of [-1,1])pole([x+s*.87,front+.409,3.078],[x+s*.87,front+.22,3.078],.026,iron)
    }
    box(x,front+.24,2.319,w+.38,.42,.142,trim,wall)
    for(const s of [-1,1])box(x+s*.89,front+.22,3.46,.097,.13,2.23,plaster,wall)
    for(let j=0;j<14;j++){
      const p=t=>[x+.891*Math.cos(t*pi/14),front+.226,4.535+.889*Math.sin(t*pi/14)]
      pole(p(j),p(j+1),.078,trim)
    }
    box(x,front+.227,5.41,.234,.27,.33,plaster,wall)
    box(x,front+.232,5.547,.318,.301,.08,trim,wall)
    for(const s of [-1,1])box(x+s*.89,front+.239,4.53,.237,.248,.134,trim,wall)
  }
  for(const x of [5.98,8.61,11.99,14.69]){
    box(x,front+.086,7.968,1.57,.263,2.76,stone,wall)
    face([x,front+.228,7.95],1.32,2.47,pi,iron,glass)
    for(const a of [-.71,0,.71])box(x+a,front+.255,7.95,a?.12:.048,.14,2.55,trim,wall)
    for(const z of [8.93,9.31,9.46,6.66])box(x,front+.21,z,z===8.93?1.4:1.87,.39,.114,plaster,wall)
    box(x,front+.45,6.56,1.94,.94,.14,stone,wall)
    face([x,front+.929,7.08],1.91,.92,pi,iron,rail)
    for(const z of [7.48,8.203])box(x,front+.273,z,1.31,.066,.055,trim,wall)
    box(x,front+.929,7.551,1.97,.067,.064,iron)
    for(const a of [-.94,.94]){
      face([x+a,front+.55,7.08],.76,.92,pi/2,iron,rail)
      box(x+a,front+.55,7.551,.067,.76,.064,iron)
      box(x+a,front+.929,7.1,.05,.05,1,iron)
      box(x+a*.667,front+.43,6.412,.177,.633,.182,plaster,wall)
    }
    if(x===8.61||x===14.69){
      box(x,front+.723,6.787,1.28,.311,.307,0x97604c,wall)
      for(let i=-1;i<=1;i++)bush(x+i*.409,front+.76,7.043,i?.225:.285)
    }
  }
  box(10.52,front-1.85,10.39,13.22,4.54,.39,0x544942,wall)
  for(const x of [4.35,10.26,16.7]){
    box(x,front+.253,10.519,.507,.438,.656,stone,wall)
    box(x,front+.253,10.838,.651,.512,.124,trim,wall)
  }
  for(const x of [.655,16.393])pole([x,front+.114,1.83],[x,front+.114,x<1?6.04:10.18],.056,0x6f6353)
  flush('Casa de arcos')

  // Shared steel thresholds and glazed transoms, facing either sidewalk.
  function garage(x,y,w,h,s,color){
    const frame=0x303436
    box(x,y,h/2,w,.102,h,color,slats)
    const n=Math.round(w/1.06),bay=w/n
    for(let i=0;i<n;i++){
      const a=x+(i-(n-1)/2)*bay
      box(a,y+.07*s,h-.46,bay-.127,.045,.39,frame)
      face([a,y+.096*s,h-.46],bay-.175,.298,s>0?pi:0,iron,glass)
      box(a,y+.068*s,.243,bay-.12,.048,.221,frame)
      box(a,y+.096*s,.244,bay-.184,.026,.163,color,slats)
    }
    for(let i=0;i<=n;i++)box(x-w/2+i*bay,y+.079*s,h/2,.051,.083,h,iron)
    for(const z of [.096,.395,h-.71,h-.201,h-.031])box(x,y+.074*s,z,w,.072,.074,frame)
    box(x,y+.077*s,h+.061,w+.18,.386,.133,stone,wall)
    for(const a of [-1,1]){
      const u=x+a*(w/2-.072)
      for(const z of [.564,1.89])box(u,y+.122*s,z,.127,.025,.095,slate)
    }
  }

  // The dark double garage and the white setback immediately to its right.
  box(-7.73,-25.8,1.948,7.48,7.1,3.97,stone,grit)
  box(-7.73,-22.33,3.91,7.67,.39,.16,stone,wall)
  for(let j=0;j<16;j++)box(-11.19+j*.459,-22.2,3.56,.174,.117,.44,0x625544,wall)
  garage(-6.87,-22.16,4.32,2.59,1,0x453d36)
  box(-10.13,-22.186,1.32,1.35,.186,2.628,bronze,slats)
  face([-10.13,-22.085,1.715],1.138,1.436,pi,slate,glass)
  face([-10.13,-22.039,1.715],1.168,1.466,pi,iron,rail)
  pole([-9.648,-21.992,.881],[-9.648,-21.992,1.493],.023,brass)
  for(const z of [.881,1.493])pole([-9.648,-21.992,z],[-9.648,-22.116,z],.023,brass)
  for(const x of [-10.941,-9.238,-4.515]){
    box(x,-22.133,1.347,.266,.341,2.756,stone,grit)
    box(x,-21.957,2.235,.135,.087,.344,bronze)
    box(x,-21.9,2.235,.11,.048,.244,0xffd9a8,lamp)
  }
  box(-7.747,-22.11,2.76,7.036,.585,.123,trim,wall)
  box(-15.2,-25.68,1.634,7.42,7.15,3.38,trim,wall)
  garage(-15.03,-22.085,5.55,2.435,1,slate)
  box(-15.03,-22.01,2.67,6.37,.61,.257,trim,wall)
  for(let i=0;i<7;i++)bush(-12.19-i*.92,-24.73,3.54,.81)
  flush('Cocheras de enfrente')

  // The recessed double doors sit behind the pillars. Keep the closer
  // garage forward of the side balcony already baked into the party wall.
  function lobby(x,y,w,brick){
    const frame=brick?bronze:slate,lintel=brick?0xaaa192:0xbeb9ad
    const mid=x-w*.26,span=w*.348
    face([mid,y-.064,1.44],span,2.672,0,iron,glass)
    for(const a of [-.5,-.25,0,.25,.5])box(mid+a*span,y-.124,1.434,.06,.123,2.687,frame)
    for(const z of [.091,.314,2.245,2.72])box(mid,y-.148,z,span,.105,.094,frame)
    for(const a of [-1,1]){
      const u=mid+a*.129
      box(u,y-.28,1.215,.047,.047,.706,brass)
      for(const z of [.862,1.568])box(u,y-.223,z,.04,.122,.04,brass)
    }
    for(const a of [-.466,-.056,.458]){
      const u=x+w*a
      box(u,y-.337,1.44,.459,.72,2.91,lintel,grit)
      box(u,y-.377,.224,.514,.759,.432,slate,wall)
      box(u,y-.378,2.634,.525,.834,.192,trim,wall)
      box(u,y-.728,2.04,.128,.081,.421,frame)
      box(u,y-.773,2.04,.089,.034,.298,0xffe2bb,lamp)
    }
    const bell=x-w*.056
    box(bell,y-.722,1.365,.236,.068,.426,bronze)
    box(bell,y-.76,1.365,.212,.023,.402,brass)
    box(bell,y-.777,1.504,.14,.022,.069,iron)
    for(let j=0;j<5;j++)for(const a of [-1,1]){
      box(bell+a*.042,y-.776,1.217+.047*j,.07,.021,.027,trim)
      box(bell+a*.042+.014,y-.789,1.217+.047*j,.011,.01,.016,iron)
    }
    box(mid,y-.576,2.802,span+.98,1.371,.106,frame)
    for(const a of [-.28,0,.28])box(mid+a*span,y-.883,2.737,.232,.236,.032,0xffe0ab,lamp)
    box(mid,y-.421,.044,span+.113,.84,.072,stone,wall)
    box(mid,y-.48,.083,1.704,.66,.012,0x4e4941)
    const width=w*.514-.462
    garage(x+w*.201,y-(brick?.239:.476),width,2.609,-1,brick?0x594237:0x424850)
    for(const a of [-1,1])box(x+w*.201+a*width/2,y-.378,1.44,.097,.66,2.856,frame)
  }

  // Depth in the adjoining flats: dark lobbies, shutters and cantilevered balconies.
  function flats(x,w,baseY,levels,brick,balcony){
    const col=brick?0xa6715d:0xd5d3cd
    box(x,baseY+.51,levels*1.48,w,1.08,levels*2.96,col,brick?masonry:wall)
    lobby(x,baseY,w,brick)
    const wide=w*balcony,mid=x+w*(brick?.095:0)
    for(let j=1;j<levels;j++){
      const z=j*2.96
      box(mid,baseY-.11,z+1.42,wide,.22,2.82,0x434040)
      face([mid,baseY-.23,z+1.394],wide-.2,2.64,0,iron,glass)
      for(let k=0;k<4;k++){
        const a=mid+(k-1.5)*wide/4
        box(a-wide/8,baseY-.273,z+1.39,.098,.17,2.75,trim,wall)
        const h=.11+random()**2*2.46
        box(a,baseY-.286,z+2.76-h/2,wide/4-.15,.085,h,brick?0xaa8062:0xbdbaae,shutter)
        box(a,baseY-.309,z+2.744-h,wide/4-.124,.079,.044,iron)
      }
      box(mid+wide/2,baseY-.273,z+1.39,.098,.17,2.75,trim,wall)
      box(mid,baseY-.867,z+2.791,wide+.4,1.62,.106,0x807c71,wall)
      box(mid,baseY-.866,z,wide+.72,1.82,.222,trim,wall)
      box(mid,baseY-1.671,z+.164,wide+.72,.213,.127,0xc8c2b7,wall)
      box(mid,baseY-1.71,z+1.21,wide+.41,.065,.061,iron)
      face([mid,baseY-1.71,z+.71],wide+.41,1.042,0,iron,rail)
      for(const a of [-1,1]){
        face([mid+a*(wide/2+.2),baseY-.915,z+.71],1.594,1.04,pi/2,iron,rail)
        box(mid+a*(wide/2+.2),baseY-1.318,z+1.21,.065,.817,.059,iron)
        box(mid+a*(wide/2+.22),baseY-.467,z+1.44,.24,.97,2.89,col,brick?masonry:wall)
      }
      for(const a of [-.5,-.25,0,.25,.5])box(mid+a*(wide+.396),baseY-1.71,z+.704,.049,.074,.984,iron)
      // Short canvas awnings shade individual bays without closing the balcony.
      if(j%4===(brick?2:3)){
        const u=mid+(j===2?1:-1)*wide*.25,dye=brick?0xa35339:0x315a57
        const pitch=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.364)
        for(let k=0;k<9;k++){
          const a=u+(k-4)*wide/18
          box(a,baseY-1.226,z+2.405,wide/18,1.884,.042,k%2?plaster:dye,0,pitch)
          box(a,baseY-2.102,z+1.992,wide/18,.04,.164,k%2?plaster:dye)
        }
        for(const s of [-1,1]){
          const a=u+s*(wide/4-.078)
          box(a,baseY-1.228,z+1.62,.034,1.935,.034,iron,0,
            new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.434))
        }
      }
      if(j%3!==2){
        const a=mid+wide*(random()-.5)*.64
        box(a,baseY-1.388,z+.349,1.93,.445,.43,0x98907f,wall)
        for(let k=-1;k<=1;k++)bush(a+k*.57,baseY-1.35,z+.68,.324)
      }
    }
    box(mid,baseY-.875,levels*2.96,wide+.72,1.79,.215,trim,wall)
    for(const s of [-1,1]){
      const u=mid+s*(wide/2+.275)
      box(u,baseY-1.031,levels*1.48+1.434,.112,.112,levels*2.96-2.868,slate)
    }
    if(brick){
      // Stairwell windows occupy the blank brick pier beside the balconies.
      const bay=mid-wide/2-(x-w/2),u=x-w/2+bay*.49
      for(let j=1;j<levels;j++){
        const z=j*2.96+1.58,b=Math.min(1.46,bay*.52)
        box(u,baseY-.079,z,b+.173,.133,1.529,stone,wall)
        face([u,baseY-.157,z],b,1.394,0,iron,glass)
        box(u,baseY-.18,z,.056,.065,1.397,trim)
        box(u,baseY-.193,z-.746,b+.257,.326,.108,trim,wall)
      }
    }
    flush('Departamentos y balcones')
  }
  box(-.465,-4.08,12.53,.629,1.16,25.12,0xd7d3c9,wall)
  box(-.803,-4.082,12.53,.057,1.17,25.12,0xb4aea2,wall)
  box(-5.51,-4.25,.014,10.77,2.84,.025,0x868582,5)
  flats(-5.55,10.78,-4.356,9,false,.768)
  flats(-21,19.92,-4.22,10,true,.54)
  flats(18.26,9.29,-4.04,7,true,.5)
  // The existing side balconies end at the party wall. Return the
  // ironwork to the plaster and sit a few clay pots behind it.
  for(let j=1;j<7;j++){
    const z=.722+j*2.89
    for(const y of [-4.673,-3.282]){
      for(let i=0;i<3;i++)box(.053-i*.084,y,z+.423,.021,.022,.858,iron)
      box(-.014,y,z+.046,.295,.026,.031,iron)
    }
    if(j%3!==0){
      box(-.012,-3.924,z+.146,.236,.747,.285,0x924c33,wall)
      box(-.012,-3.924,z+.278,.247,.773,.047,0xb46b4c,wall)
      for(const s of [-1,0,1])bush(.022,-3.924+s*.227,z+.394,.209)
    }
  }
  // Adjoining side windows over the passage and a tiled planter at its mouth.
  for(let j=1;j<7;j++){
    const z=j*2.96+1.648
    for(const y of [-2.018,.922]){
      box(13.524,y,z,.159,1.627,1.758,plaster,wall)
      face([13.432,y,z],1.425,1.568,-pi/2,iron,glass)
      box(13.412,y,z,.062,.051,1.574,trim)
      box(13.39,y,z-.846,.346,1.761,.111,trim,wall)
      const h=.158+.83*random()
      box(13.379,y,z+.781-h*.5,.058,1.449,h,0xbdaca1,shutter)
    }
  }
  box(11.91,-3.743,.139,2.81,3.88,.046,0x798943,grass)
  box(11.91,-5.69,.091,2.88,.113,.184,0xa99987,wall)
  for(let i=0;i<7;i++)bush(10.937,-1.75-i*.56,1.05,.916)
  box(13.15,-5.15,.399,.76,.68,.492,0x825c48,masonry)
  box(13.15,-5.15,.662,.842,.757,.078,stone,wall)
  bush(13.15,-5.15,.853,.541)
  box(-5.54,-5.16,.036,10.72,1.097,.026,0x999791,5)
  flush('Retiro sobre la vereda')
}
