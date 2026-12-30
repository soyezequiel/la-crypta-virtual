import * as T from 'three'

// Villanueva 1356–1362. X increases towards Teodoro García (left as seen
// from the street). SHP 436154/436152 determine the two frontage planes.
// SV2, SV9, SV22 and SV32 guide the elevations. Details are approximations.
export function estate({box,face,pole,add,flush,tree,wall,glass,lamp,bush}){
  const stone=0xc9bba2,ivory=0xe4d9c4,ledge=0xeee2ca,patina=0x998b77
  const iron=0x252525,bronze=0x493a2f,slate=0x626976,grit=13,shutter=12,metal=25
  const pi=Math.PI,front=-33.22,wing=-32.38,gate=22.38,railY=-23.14
  const ball=new T.SphereGeometry(1,8,5)
  const point=new T.OctahedronGeometry(1)
  const ring=new T.RingGeometry(.82,1,12).rotateX(-pi/2)
  const key=new T.CircleGeometry(1,18,0,pi).rotateX(pi/2)
  const arc=new T.RingGeometry(.88,1,20,1,0,pi).rotateX(pi/2)
  const bead=(x,y,z,r,c=iron,k=metal)=>add(ball,[x,y,z],[r,r,r],c,k)
  const loop=(x,y,z,w,h)=>add(ring,[x,y,z],[w,1,h],iron,metal)
  const tint=(i,a,b)=>Math.sin(i*28.93)>.12?a:b

  // Dark three-panel garage and weathered stone parapet, between the low
  // wing and the neighbouring white garage. Survey footprint 425802.
  const gx=-11.01
  box(gx,-28.96,1.92,7.16,10.99,3.85,0x938474,grit)
  for(const x of [gx-3.39,gx+3.39])box(x,-23.31,1.98,.42,.47,3.97,stone,grit)
  box(gx,-23.37,1.37,6.42,.26,2.73,0x17191b)
  for(let j=-1;j<=1;j++){
    const x=gx+j*2.12
    box(x,-23.202,1.17,2.095,.061,2.22,0x292929,metal)
    for(const side of [-1,1]){
      box(x+side*1.038,-23.156,1.37,.041,.03,2.69,iron)
      box(x+side*.518,-23.196,2.45,.949,.054,.25,0x18181a)
    }
    for(const z of [.075,2.265,2.642])box(x,-23.153,z,2.13,.048,.069,iron)
  }
  box(gx,-23.31,3.25,7.23,.467,1.11,0xafa18a,grit)
  box(gx,-23.047,2.803,7.25,.111,.056,0x665a4a,wall)
  for(let i=0;i<23;i++){
    const x=gx-3.407+i*.3097
    box(x,-23.35,4.03,.15,.33,.52,tint(i,0x9d907b,0xb9a78e),grit)
    for(const z of [3.84,4.27])box(x,-23.35,z,.219,.38,.072,stone,wall)
  }
  box(gx,-23.333,4.347,7.25,.57,.147,stone,wall)
  flush('1362 · portón de tres paños')

  // Low, continuous raised lawn, curved planting bands and the approach
  // to the side entrance. Keep the forecourt clear across the central bay.
  box(6.61,-28.61,.32,28.14,10.56,.6,0x706448,grit)
  const slope=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.122)
  box(6.61,-28.513,1.19,28.14,10.512,.82,0x949843,11,slope)
  box(24.38,-35.74,.047,8.21,24.7,.13,0xb19e88,wall)
  for(let i=0;i<12;i++){
    box(gate,-26.32-i*.304,.155+i*.092,2.55,.312,.185+i*.184,stone,wall)
    box(gate,-26.176-i*.304,.24+i*.184,2.59,.076,.052,ledge,wall)
  }
  box(gate,-31.84,1.132,2.65,4.15,2.258,stone,wall)
  for(const side of [-1,1]){
    const x=gate+side*1.30
    pole([x,-26.21,1.26],[x,-29.73,3.31],.045,iron)
    for(let i=0;i<12;i++)box(x,-26.32-i*.304,.68+i*.184,.035,.035,1,iron)
  }
  for(const [x,y,r] of [[-3,-29.4,1.22],[-1,-30,.89],[4.8,-31.4,1.07],[5.57,-31.3,.82],
    [9.78,-31.83,.79],[11.2,-31.81,.52],[15.3,-31.74,.73],[17,-31.9,1.09],[20.45,-30.34,.92]]){
    bush(x,y,2.14+r*.37,r)
  }
  for(let j=0;j<19;j++){
    const x=15+j*.28,y=-29.56+Math.sin(j*.19)*1.58
    bush(x,y,1.93+(j%4)*.04,.34+.09*Math.cos(j))
  }
  tree(-4.92,-28.32,7.86,2.92,1.44)
  tree(25.86,-30.4,8.18,1.96,.1)
  flush('1358 · talud y acceso lateral')

  // Ironwork follows the masonry plinth. The interval is shared by the
  // square pickets, lance tips and thin circular ornaments.
  const rail=(a,b)=>{
    const w=b-a,x=(a+b)*.5,n=Math.round(w/.148)
    box(x,railY,.49,w,.34,.94,0xa09279,grit)
    for(const [z,d,h,col] of [[.17,.39,.236,0x827562],[.36,.36,.058,patina],
      [.91,.38,.061,patina],[.98,.426,.084,0xb7a68c]])
      box(x,railY,z,w,d,h,col,wall)
    for(const z of [1.076,2.226,2.465])box(x,railY,z,w,.054,.046,iron,metal)
    for(let j=0;j<=n;j++){
      const u=a+w*j/n,post=j%14===0||j===n,t=post?.055:.025
      box(u,railY,1.79,t,t,1.57,iron,metal)
      add(point,[u,railY,2.566],[.041,.042,.119],iron,metal)
      if(post){
        for(const z of [1.12,2.41])box(u,railY,z,.081,.081,.087,iron,metal)
        bead(u,railY,2.697,.053,iron)
      }
      if(j%2===1)loop(u-w*.5/n,railY,2.341,.077,.105)
    }
  }
  rail(-7.46,20.58)
  rail(27.87,28.54)
  // A narrow pedestrian leaf beside the crowned carriage gates.
  for(const x of [20.88,23.88,26.14,27.59]){
    const high=x<25,h=high?2.94:2.54,w=high?.476:.411
    box(x,railY,h/2,w,.46,h,0xb9aa90,grit)
    for(const [z,f,k] of [[.32,1.23,.62],[.675,1.15,.092],[h-.272,1.17,.095],
      [h-.14,1.32,.158],[h,1.51,.112],[h+.092,1.26,.069]])
      box(x,railY,z,w*f,w*f,k,stone,wall)
    if(high){
      box(x,railY+.243,h-.74,.218,.064,.78,patina,grit)
      box(x,railY+.274,h-.74,.176,.037,.64,stone,wall)
    }
    box(x,railY,h+.186,.22,.22,.13,iron,metal)
    bead(x,railY,h+.38,.164,0xf9e5c4,lamp)
  }
  for(const [x,w,h] of [[gate,2.513,2.19],[25.01,1.75,2.31],[26.85,1,2.18]]){
    const main=x===gate,n=main?18:Math.round(w/.12)
    const crest=t=>h+(main?.74:.19)*(1-(2*t-1)**2)
    box(x,railY,.294,w,.066,.491,iron,metal)
    for(const z of [.076,.522,.61,1.96])box(x,railY+.028,z,w,.061,.043,iron,metal)
    for(let j=0;j<=n;j++){
      const t=j/n,u=x+(t-.5)*w,top=crest(t)
      box(u,railY,(top+.44)/2,j%9===0?.049:.022,.036,top-.44,iron,metal)
      if(j<n)pole([u,railY,top],[u+w/n,railY,crest((j+1)/n)],.027,iron)
      if(main&&j%3===0)add(point,[u,railY,top+.049],[.041,.041,.116],iron)
    }
    if(main){
      for(const side of [-1,1]){
        const cx=x+side*.628
        box(cx,railY+.038,.295,1.14,.025,.352,0x343333,metal)
        for(const z of [.829,1.76])for(const t of [-1,1])loop(cx+t*.233,railY+.043,z,.179,.161)
        loop(cx,railY+.045,1.287,.285,.404)
        loop(cx,railY+.045,2.31,.227,.198)
        for(const d of [-1,1])loop(cx+d*.269,railY+.036,2.169,.141,.121)
        bead(x+side*.076,railY+.087,1.14,.043,0xb39a56)
      }
    }
  }
  for(const [x,z] of [[24.04,1.39],[27.56,1.53]]){
    box(x,railY+.251,z,.16,.071,.291,bronze,metal)
    bead(x,railY+.295,z-.049,.029,stone)
  }
  flush('1356 · reja, columnas y faroles')

  // Main elevation and recessed lower wing. The central bay is wider
  // than the two side windows. Small vertical slots flank this axis.
  const mainX=13.8,sideX=1.93
  function shell(x,y,w,d,h){
    box(x,y-d/2,h/2,w,d,h,0xdbcdb4,grit)
    box(x,y+.041,1.14,w,.091,2.28,stone,grit)
    for(const [dz,depth,height,c] of [
      [-.821,.235,.061,stone],[-.672,.272,.085,ivory],[-.55,.385,.133,patina],
      [-.316,.633,.12,ivory],[-.171,.716,.081,stone],[-.042,.813,.137,ledge]]){
      box(x,y+.025,h+dz,w+depth-.104,depth,height,c,wall)
    }
    for(let i=-w/2+.19;i<w/2;i+=.367){
      box(x+i,y+.19,h-.469,.135,.234,.186,stone,wall)
    }
    for(const z of [.24,1.97,2.24]){
      box(x,y+.087,z,w+.11,.25,.113,stone,wall)
    }
    for(const side of [-1,1]){
      const u=x+side*(w/2-.246)
      box(u,y+.108,h/2,.482,.213,h-.63,stone,grit)
      for(let j=0;j<Math.floor((h-.86)/.456);j++)
        box(u,y+.212,.294+.456*j,.489,.053,.439,ivory,wall)
      box(u,y+.235,h-.832,.547,.09,.19,ledge,wall)
    }
  }
  shell(mainX,front,14.34,18.79,10.43)
  shell(sideX,wing,9.426,5.57,6.45)
  box(21.54,-39.712,2.8,1.144,12.861,5.6,stone,grit)
  box(17.64,-54.1,5.6,4.35,15.21,11.2,stone,grit)
  // Just behind the street gate, an open arch and stone parapet.
  const passageX=22.618
  for(const x of [21.43,23.8]){
    box(x,front,3.68,.508,1.61,3.14,ivory,grit)
    box(x,front+.13,4.87,.626,1.87,.156,stone,wall)
  }
  box(passageX,front,5.976,3.04,1.62,.851,ivory,wall)
  add(arc,[passageX,front+.846,4.86],[1.25,1,1.041],ivory,wall)
  for(const side of [-1,1])for(let j=0;j<12;j++){
    const x=side*(j+.5)*.098,base=4.86+Math.sqrt(Math.max(0,1-x*x/1.41))*.92
    box(passageX+x,front,(base+6.01)/2,.102,1.51,6.01-base,stone,wall)
  }

  // Half-oval fan heads, shutters, glazing bars and the carved central keys.
  function archedWindow(x,y,w,top,drop,centre=false){
    const z=2.37,dy=top-z,rx=w/2,rz=centre?.677:.762
    box(x,y+.102,(z+top)/2,w+.15,.167,dy+.043,patina,grit)
    box(x,y+.201,(z+top)/2,w+.036,.072,dy,bronze)
    face([x,y+.246,(z+top)/2],w-.053,dy-.036,pi,iron,glass)
    for(const d of [-1,0,1]){
      box(x+d*rx,y+.261,(z+top)/2,.047,.046,dy,ivory)
      if(d)box(x+d*(rx+.082),y+.254,(z+top)/2,.112,.134,dy,ivory,wall)
    }
    for(let k=1;k<4;k++)box(x,y+.26,z+dy*k*.25,w,.043,.034,ivory)
    add(key,[x,y+.29,top],[rx,1,rz],0xb7b2a6,shutter)
    box(x,y+.297,top-drop/2,w-.051,.045,drop,0xb7b2a6,shutter)
    box(x,y+.318,top-drop,w,.081,.057,0x9a917e,metal)
    for(const [k,d,c] of [[1.173,.242,stone],[1.092,.313,ledge],[1.025,.335,patina]]){
      add(arc,[x,y+d,top],[rx*k,1,rz*k],c,wall)
    }
    box(x,y+.235,z,w+.41,.5,.142,stone,wall)
    box(x,y+.277,z+.086,w+.47,.52,.054,ledge,wall)
    const keystone=top+rz+.04
    box(x,y+.31,keystone,.244,.188,.344,ivory,wall)
    box(x,y+.33,keystone+.183,.352,.206,.075,ledge,wall)
    add(point,[x,y+.412,keystone],[.103,.086,.162],stone,wall)
    for(const d of [-1,1]){
      box(x+d*(rx+.074),y+.3,top,.184,.14,.095,stone,wall)
      bead(x+.186*d,y+.337,keystone+.079,.074,stone,wall)
    }
  }
  archedWindow(-.83,wing,1.86,4.46,.96)
  archedWindow(2.82,wing,1.235,4.46,2.03)
  archedWindow(5.23,wing,.86,4.39,2.01)
  for(const [x,w,drop] of [[8.72,1.481,1.31],[mainX,2.46,2.136],[18.88,1.484,2.11]]){
    archedWindow(x,front,w,4.72,drop,x===mainX)
  }
  for(const side of [-1,1]){
    const u=mainX+side*2.16
    for(const [z,h] of [[3.73,1.45],[8.24,1.63]]){
      box(u,front+.064,z,.365,.132,h,0x4e453b)
      box(u,front+.147,z+.148,.336,.052,h-.301,0xaea38f,shutter)
      box(u,front+.121,z-h/2,.51,.29,.084,ledge,wall)
    }
    for(const v of [u-.544,u+.544])box(v,front+.08,5.98,.069,.1,7.3,ivory,wall)
  }
  flush('1358 · ventanales y piedra labrada')

  function frenchWindow(x,central){
    const w=central?1.724:1.432,d=central?.872:.401
    const z=6.368,h=2.8
    box(x,front+.051,z+h/2,w+.33,.149,h+.25,stone,wall)
    box(x,front+.122,z+h/2,w+.062,.085,h+.11,bronze,metal)
    face([x,front+.181,z+h/2],w-.08,h-.09,pi,iron,glass)
    for(const i of [-1,0,1])
      box(x+i*(w/2-.034),front+.212,z+h/2,i===0?.066:.1,.099,h,ivory,wall)
    for(const a of [.072,2.16,2.723])box(x,front+.223,z+a,w,.091,.083,ivory)
    for(const [dz,width] of [[2.84,.44],[3.01,.62],[3.12,.74]]){
      box(x,front+.217,z+dz,w+width,.349,.146,ivory,wall)
    }
    box(x,front+.146+d/2,z-.069,w+.494,d+.29,.248,stone,wall)
    box(x,front+.15+d/2,z+.053,w+.58,d+.312,.078,ledge,wall)
    const y=front+d+.21,width=w+.18
    for(const q of [-1,1]){
      const u=x+q*width*.357
      box(u,front+.225,z-.363,.16,d*.61+.19,.41,stone,wall)
      for(let j=0;j<4;j++)box(u,front+.13,z-.56+j*.091,.214,.41+.157*j,.093,ivory,wall)
      for(const dz of [.183,.703,.994])box(x+q*width/2,y-d*.49,z+dz,.039,d,.043,iron)
      for(let j=0;j<5;j++)box(x+q*width/2,y-d*j*.2,z+.567,.032,.032,.889,iron)
    }
    for(const dz of [.161,.77,.994])box(x,y,z+dz,width+.093,.048,.045,iron)
    const n=central?4:3
    for(let j=0;j<n;j++){
      const a=x+width*((j+.5)/n-.5)
      loop(a,y,z+.478,width/n*.436,.278)
      loop(a,y,z+.478,width/n*.251,.18)
      box(a,y,z+.55,.023,.035,.847,iron)
      for(const i of [-1,1])loop(a+i*.115,y,z+.874,.064,.095)
    }
  }
  for(const x of [8.72,mainX,18.88])frenchWindow(x,x===mainX)
  const baluster=new T.LatheGeometry([[.065,0],[.069,.072],[.043,.103],[.091,.246],
    [.055,.355],[.036,.521],[.077,.566],[.073,.609]].map(p=>new T.Vector2(...p)),6).rotateX(pi/2)
  for(const [x,y,w] of [[sideX,wing,9.32],[passageX,front+.66,2.88]]){
    const n=Math.floor(w/.237)
    for(let j=1;j<n;j++)add(baluster,[x+(j/n-.5)*w,y,6.45],[1,1,1],ivory,wall)
    box(x,y,7.137,w+.22,.404,.171,ivory,wall)
    for(const j of [-1,0,1])box(x+j*(w/2-.1),y,6.75,.324,.313,.751,stone,wall)
  }

  // Truncated, continuous zinc roof with three segmental dormers.
  const roof=new T.CylinderGeometry(.85,1,1,4,1,false,pi/4).rotateX(pi/2)
  add(roof,[mainX,-42.586,11.719],[10.205,13.27,2.654],slate,metal)
  for(let j=0;j<19;j++){
    const dx=(j-9)*.767
    pole([mainX+dx,front+.04,10.42],[mainX+dx*.85,front-1.379,13.015],.019,0x62626a)
  }
  for(const x of [8.72,mainX,18.88]){
    box(x,front-1.052,11.39,2.087,2.012,1.955,stone,wall)
    box(x,front+.003,11.36,1.57,.071,1.546,0xaaa69f,shutter)
    add(key,[x,front+.038,12.103],[.781,1,.297],0xaaa69f,shutter)
    for(const f of [1.061,.976,.92])
      add(arc,[x,front+.18-f*.1,12.102],[1.016*f,1,.55*f],ivory,wall)
    for(const q of [-1,1])box(x+q*.913,front+.03,11.253,.221,.235,1.741,ivory,wall)
    box(x,front+.128,10.59,2.33,.379,.157,ledge,wall)
  }
  flush('1358 · balcones, balaustres y buhardillas')
}

