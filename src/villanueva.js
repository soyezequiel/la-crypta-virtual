import * as T from 'three'
import {seed} from './artwork'

// Street-facing elevations only. Measurements estimated from the curb and door heights.
export function streetFronts({box,face,pole,add,flush,tree,wall,glass,rail,leaf,masonry,lamp}){
  const random=seed(202406)
  const pi=Math.PI,stone=0xb1a28a,plaster=0xdfd7c5,iron=0x272829,trim=0xf2ecdf
  const hedge=new T.IcosahedronGeometry(1,2),knob=new T.SphereGeometry(1,8,5)
  const round=new T.CylinderGeometry(1,1,1,20)
  const grass=11,shutter=12,grit=13,shrub=15,slats=16
  function bush(x,y,z,r){
    add(hedge,[x,y,z],[r,r*.76,r*.84],0x3a5124,shrub)
    for(let j=0;j<8;j++){
      const a=j*2.4
      face([x+Math.sin(a)*r*.6,y+Math.cos(a)*r*.56,z+random()*r*.44],
        r*1.51,r*1.49,a+1.7,j%2?0x4d6334:0x617739,leaf,.2)
    }
  }

  // Raised lawn and dressed stone at the base of the wrought iron fence.
  box(8,-26.32,.51,24,8,1.05,stone,grit)
  box(8,-22.42,.48,24,.46,.97,stone,grit)
  box(8,-22.39,1.012,24,.54,.098,0x95836d,wall)
  add(new T.PlaneGeometry(),[8,-25.66,1.576],[24,6.39,1],0xb8c267,grass,
    new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.17))
  for(let j=0;j<17;j++){
    const x=-4+j*1.5
    box(x,-22.46,1.82,.06,.064,1.62,iron)
    add(knob,[x,-22.46,2.69],[.051,.051,.078],iron)
    if(j%2===0)box(x,-22.177,.56,.117,.043,.061,0x2c251e)
  }
  for(let j=0;j<174;j++){
    const x=-3.96+j*.138
    box(x,-22.456,1.79,.021,.027,1.39,iron)
    add(knob,[x,-22.454,2.49],[.032,.032,.072],iron)
    if(j%2===0){
      pole([x-.116,-22.457,2.24],[x,-22.457,2.094],.012,iron)
      pole([x+.116,-22.457,2.24],[x,-22.457,2.094],.012,iron)
    }
  }
  for(const z of [1.17,2.09,2.29,2.357])box(8,-22.45,z,24,.052,.041,iron)
  for(const x of [15.78,18.52]){
    pole([x,-22.46,1.04],[x,-22.46,3.12],.061,iron)
    add(knob,[x,-22.46,3.18],[.146,.146,.146],0xf8edce,lamp)
  }
  for(let i=0;i<10;i++)bush(-3.25+random()*4.43,-24.4-random()*2,2.134,1+random()*1.16)
  for(const x of [3.28,10.13,15.86,17.84,19.1])bush(x,-26.52,2.17,.49+random()*.63)
  tree(-2.21,-25.4,7.61,2.61,1.09)
  tree(16.75,-25.6,6.65,2.2,1.09)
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
  for(let j=0;j<11;j++)box(.49+j*.328,front+.03,6.49,.183,.21,.83,plaster,wall)
  box(2.28,front+.04,6.92,4.08,.31,.14,plaster,wall)
  for(const x of [2.29,6.28,8.54,12.32,14.62]){
    const w=1.71
    box(x,front+.07,3.46,w+.22,.18,2.27,stone,wall)
    add(round,[x,front+.076,4.53],[.948,.115,.94],stone,wall)
    add(round,[x,front+.126,4.53],[.83,.106,.81],0xa19e95,shutter)
    box(x,front+.167,3.46,w,.113,2.24,iron)
    const open=x===6.28?.67:.08
    box(x,front+.209,3.46+open/2,w-.04,.076,2.19-open,0xc3bfb6,shutter)
    box(x,front+.24,2.319,w+.38,.42,.142,trim,wall)
    for(const s of [-1,1])box(x+s*.89,front+.22,3.46,.097,.13,2.23,plaster,wall)
    for(let j=0;j<14;j++){
      const p=t=>[x+.887*Math.cos(t*pi/14),front+.209,4.535+.875*Math.sin(t*pi/14)]
      pole(p(j),p(j+1),.074,plaster)
    }
    box(x,front+.227,5.41,.25,.27,.33,plaster,wall)
  }
  for(const x of [5.98,8.61,11.99,14.69]){
    box(x,front+.086,7.968,1.57,.263,2.76,stone,wall)
    face([x,front+.228,7.95],1.32,2.47,pi,iron,glass)
    for(const a of [-.71,0,.71])box(x+a,front+.255,7.95,a?.12:.048,.14,2.55,trim,wall)
    for(const z of [8.93,9.31,9.46,6.66])box(x,front+.21,z,z===8.93?1.4:1.87,.39,.114,plaster,wall)
    box(x,front+.45,6.56,1.94,.94,.14,stone,wall)
    face([x,front+.929,7.043],1.91,.92,pi,iron,rail)
    for(const a of [-.94,.94])face([x+a,front+.55,7.043],.76,.92,pi/2,iron,rail)
  }
  box(10.52,front-1.85,10.39,13.22,4.54,.39,0x544942,wall)
  flush('Casa de arcos')

  // The dark double garage and the white setback immediately to its right.
  box(-7.73,-25.8,1.948,7.48,7.1,3.97,stone,grit)
  box(-7.73,-22.33,3.91,7.67,.39,.16,stone,wall)
  for(let j=0;j<16;j++)box(-11.19+j*.459,-22.2,3.56,.174,.117,.44,0x625544,wall)
  for(const [x,w] of [[-6.87,4.32],[-10.13,1.36]]){
    box(x,-22.17,1.302,w,.21,2.59,iron,slats)
    for(const a of [-1,1])box(x+a*w*.51,-22.158,1.33,.163,.303,2.72,stone,grit)
    box(x,-22.123,2.665,w+.28,.28,.173,0x857765,wall)
    box(x,-22.05,1.27,.054,.098,2.47,0x161616)
  }
  box(-15.2,-25.68,1.634,7.42,7.15,3.38,trim,wall)
  box(-15.03,-22.085,1.218,5.55,.19,2.435,iron,slats)
  box(-15.03,-22.01,2.67,6.37,.61,.257,trim,wall)
  for(let i=0;i<7;i++)bush(-12.19-i*.92,-24.73,3.54,.81)
  flush('Cocheras de enfrente')

  // Depth in the adjoining flats: dark lobbies, shutters and cantilevered balconies.
  function flats(x,w,baseY,levels,brick,balcony){
    const col=brick?0xa6715d:0xd5d3cd
    box(x,baseY+.18,levels*1.48,w,.42,levels*2.96,col,brick?masonry:wall)
    box(x,baseY-.08,1.48,w-.4,.14,2.94,0x282829,slats)
    face([x-w*.263,baseY-.184,1.42],w*.36,2.67,0,0x2c3134,glass)
    for(const a of [-.466,-.056,.458])box(x+w*a,baseY-.28,1.44,.41,.61,2.91,trim,wall)
    for(const a of [-.374,-.263,-.141])box(x+w*a,baseY-.25,1.46,.06,.102,2.8,iron)
    for(const a of [-.276,.255])box(x+w*a,baseY-.62,2.787,.27,.29,.069,0xffe0ab,lamp)
    const wide=w*balcony,mid=x+w*(brick?.095:0)
    for(let j=1;j<levels;j++){
      const z=j*2.96
      box(mid,baseY-.11,z+1.42,wide,.22,2.82,0x434040)
      face([mid,baseY-.23,z+1.394],wide-.2,2.64,0,iron,glass)
      for(let k=0;k<4;k++){
        const a=mid+(k-1.5)*wide/4
        box(a-wide/8,baseY-.273,z+1.39,.098,.17,2.75,trim,wall)
        const h=.11+random()**2*2.46
        box(a,baseY-.286,z+2.76-h/2,wide/4-.15,.085,h,brick?0x915e47:0xbdbaae,shutter)
      }
      box(mid,baseY-.867,z+2.791,wide+.4,1.62,.106,0x807c71,wall)
      box(mid,baseY-.866,z,wide+.72,1.82,.222,trim,wall)
      box(mid,baseY-1.671,z+.164,wide+.72,.213,.127,0xc8c2b7,wall)
      box(mid,baseY-1.71,z+1.21,wide+.41,.065,.061,iron)
      face([mid,baseY-1.71,z+.71],wide+.41,1.042,0,iron,rail)
      for(const a of [-1,1]){
        face([mid+a*(wide/2+.2),baseY-.915,z+.71],1.594,1.04,pi/2,iron,rail)
        box(mid+a*(wide/2+.22),baseY-.467,z+1.44,.24,.97,2.89,col,brick?masonry:wall)
      }
      if(j%3!==2){
        const a=mid+wide*(random()-.5)*.64
        box(a,baseY-1.388,z+.349,1.93,.445,.43,0x98907f,wall)
        for(let k=-1;k<=1;k++)bush(a+k*.57,baseY-1.35,z+.68,.324)
      }
    }
    box(mid,baseY-.875,levels*2.96,wide+.72,1.79,.215,trim,wall)
    flush('Departamentos y balcones')
  }
  box(-.465,-4.08,12.53,.629,1.16,25.12,0xd7d3c9,wall)
  box(-.803,-4.082,12.53,.057,1.17,25.12,0xb4aea2,wall)
  box(-5.51,-4.25,.014,10.77,2.84,.025,0x868582,5)
  flats(-5.55,10.78,-4.356,9,false,.768)
  flats(-21,19.92,-4.22,10,true,.54)
  flats(18.26,9.29,-4.04,7,true,.5)
  box(11.91,-3.78,.041,2.83,3.95,.075,0x798943,grass)
  for(let i=0;i<7;i++)bush(10.937,-1.75-i*.56,1.05,.916)
  box(13.15,-5.15,.313,.76,.68,.549,0x825c48,masonry)
  bush(13.15,-5.15,.853,.541)
  // Driveway, stone skirting and steel entry details.
  for(const x of [-5.66,-10.63]){
    box(x,-4.69,1.34,.14,.17,.29,0x555455)
    box(x,-4.79,1.38,.077,.048,.071,0xbed398,lamp)
  }
  for(const x of [-2.94,-3.94,-1.93]){
    box(x,-4.493,1.27,.044,.07,2.49,0x434546)
  }
  box(-2.89,-4.496,2.312,4.97,.084,.048,0x515354)
  box(-5.54,-5.16,.036,10.72,1.097,.026,0x999791,5)
  flush('Retiro sobre la vereda')
}


export function sidewalk({add,box,face,flush,pole}){
  const rand=seed(804),bark=9,pi=Math.PI
  const lid=new T.BoxGeometry()
  const stem=new T.CylinderGeometry(.79,1,1,8,1,true)
  const axis=new T.Vector3(0,1,0)
  function wood(a,b,r){
    const vec=b.clone().sub(a),m=a.clone().lerp(b,.5)
    add(stem,m.toArray(),[r,vec.length()+r*.68,r],0x584a41,bark,
      new T.Quaternion().setFromUnitVectors(axis,vec.normalize()))
  }
  function fork(start,angle,r,len,slope,depth){
    const next=start.clone()
    for(let j=0;j<3;j++){
      angle+=rand()*.53-.265
      const tilt=slope+rand()*.37-.18
      const v=new T.Vector3(Math.cos(angle)*Math.sin(tilt),Math.sin(angle)*Math.sin(tilt),Math.cos(tilt))
      const tip=next.clone().addScaledVector(v,len/3)
      wood(next,tip,r)
      r*=.86
      next.copy(tip)
      if(j===1&&depth>1)fork(tip,angle+2.24,r*.44,len*.48,slope+.18,depth-2)
    }
    if(depth===0){
      for(let j=0;j<3;j++){
        const t=angle+j*2.17,d=len*(.27+.49*rand())
        wood(next,next.clone().add(new T.Vector3(d*Math.cos(t),d*Math.sin(t),d*(rand()+.26))),.005)
      }
    }
    if(depth>0){
      fork(next,angle-.3,r*1.01,len*(.76+rand()*.19),slope*.86,depth-1)
      fork(next,angle+.64+rand(),r*.85,len*.75,slope+.34,depth-1)
    }
  }
  for(const [x,y,h] of [[5.41,-8.51,7.56],[-10.84,-8.54,10.7],[14.22,-8.48,8.46],
    [-18.9,-8.47,8.43],[1.59,-20.19,10.37],[8.95,-20.17,11.28],[17.91,-20.26,8.76],[-12.51,-20.36,7.76]]){
    const z=y<-15?.046:.025
    box(x,y,z,1.79,1.21,.006,0x594d3f,9)
    for(const s of [-1,1]){
      box(x+.89*s,y,z+.006,.045,1.26,.042,0x9b9287,1)
      box(x,y+.61*s,z+.006,1.79,.043,.042,0x9b9287,1)
    }
    const mid=new T.Vector3(x+rand()*.23-.15,y+.07,h*.164)
    const top=new T.Vector3(x+rand()*.38-.25,y-.05,h*.29)
    wood(new T.Vector3(x,y,0),mid,h*.021)
    wood(mid,top,h*.017)
    for(let j=0;j<5;j++){
      fork(j===1?mid:top,j*2.4+x,h*.012,h*(.19+rand()*.09),.34+rand()*.41,4)
    }
    flush('Árbol de vereda')
  }
  // Rounded split lid, hinges and chevrons on the municipal container.
  const x=-2.96,y=-17.8
  add(new T.PlaneGeometry(),[x,y,-.071],[3.16,2.23,1],0x787775,10)
  box(x,y,.651,2.09,1.23,1.25,0x383940,1)
  box(x,y,1.284,2.22,1.35,.11,0x23252b)
  for(let j=0;j<12;j++){
    const t=(j+.5)*pi/12
    add(lid,[x+1.066*Math.cos(t),y,1.35+.364*Math.sin(t)],
      [Math.hypot(1.066*Math.sin(t),.364*Math.cos(t))*.277,1.279,.083],0x343842,0,
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.atan2(.364*Math.cos(t),1.066*Math.sin(t))))
  }
  for(const s of [-1,1]){
    box(x+s*.864,y+.634,.94,.145,.026,.47,0xdb4d26)
    for(let j=0;j<3;j++)box(x+s*.864,y+.65,.79+j*.146,.145,.017,.068,0xede4d7)
    box(x+s*.86,y,.01,.184,.89,.178,0x15191a)
    box(x+s*.403,y+.632,.644,.052,.043,1.17,0x21242a)
  }
  box(x,y+.648,.781,.236,.082,1.637,0x545864,1)
  for(let i=0;i<3;i++)box(x,y+.701,1.48-i*.14,.074,.021,.054,0x181920)
  box(x,y+.632,1.397,2.17,.056,.126,0x24282f)
  flush('Contenedor')
}
