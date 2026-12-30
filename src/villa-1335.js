import * as T from 'three'

// 23-033-012D, Villanueva 1335. SHP 436068 places the Villanueva edge
// between (107.534,-2.271) and (124.760,-2.362). Its two flanks step out
// towards the cross street / neighbouring garden only behind the front body.
// Levels, detailing and wall finishes are estimated from 06–08, SV16/18/31.
export function cornerTower({box,face,add,flush,wall,glass,masonry,lamp,bush,turn}){
  const ivory=0xd6d5c7,white=0xebe9db,stone=0xbcae9b,iron=0x242323
  const bronze=0x665038,aluminium=0x959896,slate=0x42484a
  const angle=Math.atan2(-.091,17.226),rot=turn(angle)
  const c=Math.cos(angle),s=Math.sin(angle)
  const at=(u,v,z)=>[116.147+c*u-s*v,-2.3165+s*u+c*v,z]
  const block=(u,v,z,w,d,h,col=ivory,k=wall)=>box(...at(u,v,z),w,d,h,col,k,rot)
  const light=(u,v,z,w,h,k=glass,col=slate)=>face(at(u,v,z),w,h,angle,col,k)
  const side=(dir,u,v,z,w,h,k=glass,col=slate)=>face(at(u,v,z),w,h,angle+dir*Math.PI/2,col,k)

  // Deep, shaded entrance plinth. Parallel blade columns are visible below
  // the central glazed bay, with slimmer supports under the cantilevers.
  const base=5.26,height=61.6,floors=19,pitch=(height-base)/floors
  block(0,6.85,.14,22.84,14.08,.34,stone,13)
  block(0,6.46,2.71,12.45,9.51,4.86,0x232421,13)
  block(0,6.47,base-.26,17.226,13.01,.52,ivory)
  block(0,7.82,base-.46,23.15,3.18,.52,ivory)
  block(0,8.3,base-.69,21.38,.22,.34,white)
  block(-4.998,1.58,2.4,2.35,.18,4.15,iron)
  for(const dir of [-1,1]){
    light(-5+dir*.541,1.458,2.09,1.013,3.45)
    block(-5+dir*.155,1.405,1.97,.052,.067,1.22,bronze,25)
    for(const u of [2.74,5.961,8.37]){
      block(dir*u,.479,2.58,.424,1.08,4.93,ivory)
      block(dir*u,.438,.41,.481,1.127,.218,stone,13)
    }
    for(const v of [4.87,9.11,12.31])block(dir*10.38,v,2.54,.426,.69,4.75,white)
    for(let i=0;i<5;i++)side(dir,dir*6.235,2.73+i*1.79,2.4,1.701,4.03)
    for(let i=0;i<2;i++){
      block(dir*(1.03+i*.94),.244,2.58,.247,1.04,4.88,0xbabaaa)
      block(dir*(1.03+i*.94),-.312,3.32,.208,.048,.076,0xffde96,lamp)
    }
  }
  block(0,1.548,2.48,6.997,.385,4.41,0x4d4945,13)
  light(4.65,1.331,2.54,3.05,4.18)
  // The open side of the portico is visible behind the right-hand pier.
  for(const u of [6.55,7.9]){
    block(u,5.14,2.45,.31,.61,4.67,ivory)
    block(u,4.8,4.68,.11,.16,.036,0xffe2ab,lamp)
  }
  for(const u of [-6.057,-5,-3.94,3.12,4.65,6.136])block(u,1.312,2.52,.074,.085,4.44,bronze,25)
  block(-5,1.398,3.91,2.23,.094,.091,bronze,25)
  block(-5,1.383,4.36,2.11,.093,.069,0xffd58c,lamp)
  for(let i=0;i<5;i++){
    const u=-5.12+i*.169
    block(u,-.089,4.896,.078,.077,.037,0xffecd2,lamp)
  }
  // A cast address plaque on the left jamb.
  block(-3.25,-.02,2.12,.871,.26,.36,0x504d44,25)
  for(const [j,n] of [1,3,3,5].entries()){
    const x=-3.547+j*.184
    for(const t of [-1,1])
      block(x+(n===5&&t===1?-.045:.045),-.163,2.12+t*.046,.019,.019,.099,white)
    if(n!==1)for(const t of [-1,0,1])block(x,-.163,2.12+t*.091,.109,.019,.018,white)
  }
  flush('1335 · hall y pilotis')

  // Slabs, narrow wrap-around end windows and paired red-brick spandrels.
  block(0,7.61,(base+height)/2,17.226,12.31,height-base,ivory)
  block(0,16.43,(base+56)/2,17.24,5.038,56-base,ivory)
  for(const dir of [-1,1]){
    block(dir*9.99,10.06,(base+height)/2,3.19,7.831,height-base,white)
    block(dir*10.19,6.25,(base+height)/2,2.368,.33,height-base,0xb77a5a,masonry)
    block(dir*5.61,.67,(base+height)/2,5.92,1.342,height-base,ivory)
    block(dir*2.67,.54,(base+height)/2,.326,1.68,height-base,ivory)
    block(dir*6.95,-.124,(base+height)/2,.227,.49,height-base,white)
    block(dir*8.476,.152,(base+height)/2,.224,.51,height-base,white)
  }
  for(let i=0;i<floors;i++){
    const floor=base+pitch*i,z=floor+pitch/2
    block(0,.962,floor,5.516,2.012,.263,white)
    block(0,.825,z,5.174,.497,pitch-.31,slate)
    light(0,.568,z,5.055,pitch-.37)
    const drop=i===0?.05:.077+(Math.sin(i*5.3)+1)*.82
    block(0,.52,floor+pitch-.17-drop/2,4.972,.061,drop,i%4?bronze:aluminium,12)
    for(const u of [-2.45,-1.225,0,1.225,2.45])block(u,.473,z,.063,.114,pitch-.236,white)
    block(0,.018,floor+.376,5.197,.16,.574,ivory)
    light(0,-.061,floor+.916,5.106,.603,21,0x95ada6)
    for(const u of [-2.504,-1.26,0,1.26,2.504])block(u,-.097,floor+.916,.033,.036,.616,aluminium,25)
    block(0,-.098,floor+1.234,5.187,.049,.047,iron,25)
    for(const dir of [-1,1]){
      block(dir*4.754,-.04,z,3.808,.137,pitch-.324,0xb37058,masonry)
      block(dir*4.77,-.064,floor,4.177,.216,.273,ivory)
      block(dir*7.71,-.077,floor+.526,1.468,.276,1.13,ivory)
      light(dir*7.71,-.107,floor+1.963,1.319,1.706)
      block(dir*7.71,-.129,floor+2.566,1.358,.093,.516,0x9a856f,12)
      block(dir*7.71,-.166,floor+1.128,1.45,.177,.09,stone)
      // The corner windows turn into continuous bands seen from 1347.
      side(dir,dir*8.626,3.18,floor+1.911,5.39,1.727)
      block(dir*8.676,3.061,floor+.562,.224,6.136,1.148)
      for(const v of [.53,1.876,3.222,4.568,5.914])
        block(dir*8.668,v,floor+1.948,.103,.08,1.756,white)
      const h=.151+.939*Math.abs(Math.sin(i*.94+dir))
      block(dir*8.698,4.586,floor+pitch-h/2-.167,.073,2.613,h,bronze,12)
      side(dir,dir*11.598,9.75,z,5.976,2.195)
      block(dir*11.63,10.031,floor+.387,.25,7.632,.787,white)
      for(const v of [7.41,10.32,12.99])block(dir*11.682,v,z,.104,.139,pitch,ivory)
      if(i%4===1){
        block(dir*8.879,2.551,floor+1.03,.422,.933,.589,0xbdbbb2)
        for(let k=0;k<5;k++)block(dir*9.097,2.551,floor+.852+.084*k,.02,.695,.021,slate)
      }
    }
  }
  block(0,7.05,height,17.49,14.24,.298,white)
  block(0,5.6,63,6.41,4.7,2.8,stone)
  const round=new T.CylinderGeometry(1,1,1,24).rotateX(Math.PI/2)
  for(const u of [-5.38,5.22])add(round,at(u,8.51,62.89),[2.802,2.802,2.809],ivory,wall)
  flush('1335 · torre y coronamiento')

  // Cadastral corner reaches (132.28,-5.72) before returning diagonally
  // along García. A low curved wall carries the dark vertical railings.
  const curb=(a,b,drive=false)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
    const ang=turn(Math.atan2(dy,dx)),x=(a[0]+b[0])/2,y=(a[1]+b[1])/2
    if(!drive){
      box(x,y,.237,len+.035,.207,.447,stone,13,ang)
      box(x,y,.462,len+.024,.241,.057,ivory,wall,ang)
    }
    for(const z of [drive?.096:.564,1.812])box(x,y,z,len+.012,.041,.042,iron,25,ang)
    const n=Math.ceil(len/.137),z0=drive?.09:.487
    for(let i=0;i<n;i++){
      const u=a[0]+dx*i/n,v=a[1]+dy*i/n,t=i%15===0&&len>1?.05:.023
      box(u,v,(z0+1.961)/2,t,t,1.961-z0,iron,25,ang)
    }
  }
  const curved=(cx,cy,r,start,end,n)=>Array.from({length:n+1},(_,i)=>{
    const a=start+(end-start)*i/n
    return [cx+r*Math.cos(a),cy+r*Math.sin(a)]
  })
  const left=[[100.41,-5.685],...curved(108.95,-4.946,.74,-Math.PI/2,0,7),[109.69,-4.1]]
  const right=[[112.36,-4.1],...curved(113.1,-4.946,.74,-Math.PI,-Math.PI/2,7),
    [132.25,-5.686],[134.61,-2.296],[131.61,5.93],[129.62,11.29]]
  for(const points of [left,right]){
    for(let j=1;j<points.length;j++)curb(points[j-1],points[j])
    // Close each planter behind the fence with a single non-rectangular lawn.
    const outline=points===left?[...points,[109.69,2.92],[104.34,3.91],[100.47,4.12]]:
      [...points,[128.15,11.29],[128.14,3.74],[124.64,2.86],[124.52,-1.98],[112.36,-1.98]]
    const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)))
    add(new T.ShapeGeometry(shape),[0,0,.426],[1,1,1],0x91a540,11)
    for(let i=0;i<outline.length;i++){
      const [x,y]=outline[i],[u,v]=outline[(i+1)%outline.length]
      box((x+u)/2,(y+v)/2,.145,Math.hypot(u-x,v-y),.096,.55,stone,13,turn(Math.atan2(v-y,u-x)))
    }
  }
  for(const x of [109.69,112.36])box(x,-4.1,1.02,.083,.085,1.985,iron,25)
  curb([109.69,-4.1],[112.36,-4.1],true)
  for(let i=0;i<14;i++)box(111.025,-5.57+i*.403,.021+i*.012,2.605,.392,.041+i*.024,ivory,wall)
  for(const x of [100.91,101.98,102.92,103.79,104.74,105.69,106.55,107.48,108.45,
    113.49,114.5,115.63,117.76,119.02,120.05,123.39,124.08,124.86,126.04,129.66,130.62]){
    bush(x,-3.88+.47*Math.sin(x),.793,.44+.21*Math.abs(Math.sin(x*1.91)))
  }
  for(const [x,y] of [[104.6,-1.33],[105.68,-.48],[126.49,-2.02],[130.15,.24],[130.59,2.07]]){
    bush(x,y,1.12,1.31)
    bush(x+.31,y+.17,1.81,.94)
  }
  flush('1335 · jardín, ochava y acceso')
}
