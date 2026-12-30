import * as T from 'three'
import {pickupFootprint} from './street-layout.js'

// White crew cab in view 08. Estimated dimensions, in metres. X is the nose.
export function pickup({box,add,flush}){
  const [cx,cy]=pickupFootprint
  const at=(x,y,z)=>[cx+x,cy+y,-.078+z]
  const pi=Math.PI,paint=22,metal=25,glass=21
  const white=0xf3f4f4,black=0x191a1c,rubber=0x202123,alloy=0xc1c3c4
  const smoke=0x1e262b,mid=0x585b5d
  const block=(x,y,z,w,d,h,c,k=0,q)=>box(...at(x,y,z),w,d,h,c,k,q)
  const tilt=a=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),a)
  const ellipsoid=new T.SphereGeometry(1,16,8)
  const oval=(x,y,z,w,d,h,c,k)=>add(ellipsoid,at(x,y,z),[w,d,h],c,k)
  const hub=new T.CylinderGeometry(1,1,1,24)
  const axle=(x,y,z,r,d,c,k)=>add(hub,at(x,y,z),[r,d,r],c,k)
  // Loft curved panels into one indexed buffer per finish. Keep seams on
  // separate vertices to avoid averaging normals across the door reveals.
  const groups=new Map()
  function loft(rows,col,k=0,reverse=false){
    if(!groups.has(col))groups.set(col,{positions:[],indices:[],k})
    const {positions,indices}=groups.get(col),n=rows[0].length
    for(const [i,row] of rows.entries())for(const [j,p] of row.entries()){
      const v=positions.length/3
      positions.push(...p)
      if(i&&j){
        const a=v-n-1,b=reverse?v-n:v-1,d=reverse?v-1:v-n
        indices.push(a,b,v,a,v,d)
      }
    }
  }
  const wheels=[-1.567,1.535]
  const archRadius=.463
  const hood=x=>1.269-.193*Math.pow(Math.max(0,x-1.1)/1.446,2)
  const stations=[-2.535,-2.49,-2.43,-2.225,-.974,-.81,-.51,0,.505,.836,2.243,2.42,2.496,2.54]
  for(const x of wheels)for(let j=0;j<=20;j++)
    stations.push(x+archRadius*Math.cos(Math.PI*j/20))
  stations.sort((a,b)=>a-b)
  // Undercarriage and the recessed well liners behind the four tires.
  block(0,0,.42,4.875,1.349,.314,black)
  block(.015,0,.934,4.978,1.677,.164,rubber)
  for(const x of wheels)axle(x,0,.428,.423,1.457,black)
  block(.018,0,1.143,1.997,1.566,.248,white,paint)
  block(1.731,0,1.024,1.455,1.561,.107,white,paint)
  for(const s of [-1,1]){
    loft(stations.map(x=>{
      const distance=Math.min(...wheels.map(w=>Math.abs(x-w)))
      const u=Math.min(1,distance/archRadius)
      const low=distance>archRadius+.001?.34:.391+.446*(1-u**3)**(1/3)
      const w=.929-.12*Math.max(0,Math.abs(x)-2.27)-2.56*Math.max(0,Math.abs(x)-2.409)**2
      const lip=distance<.51?.06:0
      const top=hood(x)
      return [[x,s*.766,low+.013],[x,s*(w+lip-.03),low],[x,s*(w+lip),low+.03],
        [x,s*(w+lip),low+.116],[x,s*(w+.011),low+.163],[x,s*w,top-.093],
        [x,s*(w-.017),top-.028],[x,s*(w-.069),top],[x,s*.749,top]]
    }),white,paint,s>0)
    for(const x of wheels){
      const arc=[]
      for(let j=0;j<=20;j++){
        const u=-Math.cos(j*Math.PI/20),z=.391+.446*(1-Math.abs(u)**3)**(1/3)
        arc.push([[x+u*.458,s*.724,z-.022],[x+u*.458,s*.957,z-.022],
          [x+u*.464,s*.969,z]])
      }
      loft(arc,black,0,s>0)
    }
    // Fine door breaks, separate pulls and a narrow side step.
    for(const x of [-.959,-.035,1.017]){
      const z=x<-.5?.411:.392
      block(x,s*.934,(z+1.236)/2,.008,.015,1.236-z,0x777a7d,metal)
    }
    for(const x of [-.805,.117]){
      oval(x,s*.925,1.089,.105,.021,.036,mid,metal)
      oval(x,s*.956,1.097,.104,.026,.023,white,paint)
    }
    block(-.032,s*.915,.321,2.036,.081,.033,mid,metal)
    // Recessed cab glass and rear quarter light. The sill line and shoulder
    // converge toward the roof. Frames follow the same transverse rake.
    const side=(y,z)=>s*(y-.237*(z-1.238))
    const outline=[[-.971,1.266],[-.901,1.66],[-.851,1.754],[-.747,1.796],
      [-.34,1.814],[.259,1.814],[.491,1.788],[.642,1.723],[.778,1.62],
      [1.096,1.321],[1.165,1.266]]
    loft(outline.map(([x,z])=>[[x,side(.869,1.249),1.249],[x,side(.869,z),z]]),white,paint,s>0)
    for(const pane of [
      [[-.775,1.611],[-.738,1.688],[-.659,1.711],[-.089,1.705]],
      [[.008,1.706],[.405,1.686],[.564,1.642],[.693,1.554],[.952,1.334]]
    ]){
      for(const frame of [true,false]){
        const y=frame?.874:.88
        loft(pane.map(([x,z],j)=>{
          const xx=x+(frame?(j===0?-.019:j===pane.length-1?.019:0):0)
          const bottom=frame?1.249:1.268,top=z+(frame?.019:0)
          return [[xx,side(y,bottom),bottom],[xx,side(y,top),top]]
        }),frame?black:smoke,frame?0:glass,s>0)
      }
    }
    block(-.04,s*.819,1.495,.009,.012,.49,mid,metal,
      new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),s*.23))
    block(.829,s*.897,1.284,.134,.176,.043,black)
    oval(.783,s*.951,1.311,.144,.074,.072,black)
    oval(.795,s*.954,1.333,.139,.069,.066,white,paint)
    oval(.683,s*.956,1.319,.025,.054,.053,smoke,glass)
  }
  const lateral=[-1,-.965,-.88,-.58,0,.58,.88,.965,1]
  const roof=[[-.979,1.259,.871],[-.912,1.695,.765],[-.861,1.771,.743],
    [-.733,1.823,.737],[.17,1.849,.733],[.486,1.82,.739],[.64,1.753,.754],
    [.794,1.633,.775],[1.173,1.259,.868]]
  loft(roof.map(([x,z,w])=>lateral.map(t=>[x,w*t,z-.029*t*t])),white,paint)
  loft([[-.977,1.319,.793],[-.924,1.679,.699]].map(([x,z,w])=>
    lateral.map(t=>[x,w*t,z-.023*t*t])),smoke,glass)
  loft([[.641,1.769,.689],[.797,1.646,.731],[1.185,1.286,.816]].map(([x,z,w])=>
    lateral.map(t=>[x+.027*(1-t*t),w*t,z-.032*t*t])),smoke,glass)
  loft([1.122,1.247,1.567,2.066,2.291,2.441,2.516,2.552].map(x=>
    lateral.map(t=>[x-.034*t*t,t*.844,hood(x)+.041*(1-t*t)-Math.max(0,x-2.45)*.51])),white,paint)
  // Open black-lined bed and protective caps.
  block(-1.743,0,1.01,1.534,1.594,.055,black)
  for(const s of [-1,1]){
    block(-1.752,s*.76,1.144,1.539,.076,.249,rubber)
    block(-1.747,s*.78,1.268,1.57,.079,.018,black)
  }
  block(-1.024,0,1.145,.065,1.519,.246,black)
  for(let i=-6;i<=6;i++)block(-1.761,i*.102,1.04,1.39,.043,.018,0x303033)
  block(-2.499,0,.849,.093,1.693,.841,white,paint)
  block(-2.461,0,1.267,.125,1.564,.021,black)
  block(-2.559,0,1.133,.044,.38,.065,black)
  block(-2.531,0,.427,.138,1.781,.159,mid,metal)
  block(-2.582,0,.544,.035,.454,.119,alloy,metal)
  // Headlamps, chrome inserts, black radiator grille and a shallow lower air dam.
  block(2.475,0,.711,.11,1.729,.579,white,paint)
  block(2.534,0,.911,.054,1.145,.215,black)
  for(const z of [.853,.931,1.009])block(2.566,0,z,.024,1.149,.019,alloy,metal)
  block(2.558,0,.511,.083,1.49,.211,white,paint)
  block(2.588,0,.555,.024,1.379,.187,black)
  block(2.593,0,.661,.014,.456,.112,alloy,metal)
  for(const s of [-1,1]){
    block(2.5,s*.704,.937,.116,.341,.178,black,metal)
    block(2.561,s*.709,.941,.019,.28,.127,0xaaaeb4,metal)
    for(const y of [.649,.77])oval(2.576,s*y,.948,.018,.054,.051,white,metal)
    block(2.544,s*.873,.949,.052,.033,.097,0xea8431)
    block(-2.524,s*.806,.942,.053,.168,.437,0x982225,metal)
    block(-2.553,s*.807,.907,.013,.132,.072,alloy,metal)
    block(2.579,s*.561,.549,.032,.185,.062,mid,metal)
  }
  for(const [col,{positions,indices,k}] of groups){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*positions.length/3),2))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(g,at(0,0,0),[1,1,1],col,k)
  }
  // Axles run along Y. The tire profile includes the shoulder and the
  // raised bead on both sides, leaving space for the five split spokes.
  const tire=new T.LatheGeometry([[.211,-.097],[.232,-.118],[.258,-.122],[.31,-.12],
    [.354,-.111],[.374,-.082],[.377,.082],[.354,.111],[.31,.12],[.258,.122],
    [.232,.118],[.211,.097],[.211,-.097]].map(p=>new T.Vector2(...p)),36)
  for(const x of wheels)for(const s of [-1,1]){
    add(tire,at(x,s*.81,.377),[1,1,1],rubber)
    axle(x,s*.81,.377,.216,.212,alloy,metal)
    axle(x,s*.918,.377,.196,.013,black,metal)
    axle(x,s*.929,.377,.062,.029,alloy,metal)
    axle(x,s*.947,.377,.033,.01,mid,metal)
    for(let i=0;i<5;i++)for(const dir of [-1,1]){
      const a=i*2*pi/5+dir*.153
      block(x+.127*Math.cos(a),s*.931,.377+.127*Math.sin(a),.164,.023,.023,alloy,metal,tilt(-a-dir*.097))
    }
  }
  flush('Villanueva 1347 · pickup blanca de doble cabina')
}
