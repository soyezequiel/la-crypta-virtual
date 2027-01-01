import * as T from 'three'
import {faucet} from './plumbing.js'
import {fixture,steel,walnut,fabric,alloy,led} from './pieces'
import {canvas} from './fittings'
import shader from './powder-room.glsl?raw'

const pi=Math.PI,china=0xf7f4eb,nickel=0xb7b5ae,brass=0xab8351,black=0x1e1c21,oak=0x492f26

function flushWater(scene,x){
 const progress={value:0}
 const water=new T.Mesh(new T.CircleGeometry(1,32).scale(.078,.102,1),new T.ShaderMaterial({
   uniforms:{progress},
   transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
   vertexShader:`
     varying vec2 bowl;
     void main(){
       bowl=uv*2.-1.;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
   fragmentShader:`
     uniform float progress;
     varying vec2 bowl;
     layout(location=1) out vec4 properties;
     void main(){
       float r=length(bowl);
       float angle=atan(bowl.y,bowl.x+.0001);
       float flow=sin(3.*angle+10.*r+21.*progress);
       float ring=.5+.5*cos(31.*r+22.*progress+.85*flow);
       float foam=smoothstep(.58,.98,ring)*(.51+.49*flow);
       float surge=smoothstep(0.,.12,progress)*(1.-smoothstep(.58,1.,progress));
       gl_FragColor=vec4(mix(vec3(.125,.306,.34),vec3(.68,.88,.87),foam),
         surge*(1.-smoothstep(.86,1.,r))*(.43+.52*foam));
       properties=vec4(0.);
     }`
 }))
 water.name='Remolino del inodoro'
 water.position.set(x,8.574,3.639)
 water.visible=false
 scene.add(water)
 return (fraction)=>{
   water.visible=fraction<1
   progress.value=fraction
 }
}

// Profile rings support off-centre drains, a straight back and a rounded apron.
export function porcelain(profile){
 const g=new T.PlaneGeometry(1,1,48,profile.length-1),p=g.attributes.position
 profile.forEach(([x,y,w,d,z,k=1],i)=>{
   const pow=v=>Math.sign(v)*Math.pow(Math.abs(v),k)
   for(let j=0;j<=48;j++){
     const a=j*pi/24
     p.setXYZ(i*49+j,x+w*pow(Math.cos(a)),y+d*pow(Math.sin(a)),z)
   }
 })
 g.computeVertexNormals()
 return g
}
function panelDoor(scene,home){
 const f=fixture(scene,home,'Baño · hoja de doble terminación',[7.95,7.874,3.391],0,3,[1,1,1],[1,1,1],shader)
 const {box,rod,oval,add}=f
 // Resting open at -12°, viewed from the hall. Hinge axis is the mesh origin.
 const rot=-12*pi/180,co=Math.cos(rot),si=Math.sin(rot)
 const at=(x,y,z)=>[x*co-y*si,y*co+x*si,z]
 const wood=(x,y,z,w,d,h,c)=>add(new T.BoxGeometry(w,d,h).rotateZ(rot),at(x,y,z),c,walnut)
 for(const s of [-1,1]){
   const color=s<0?oak:0xf5eee1
   wood(.393,s*.008,1.014,.787,.016,2.028,color)
   for(const x of [.045,.393,.741])wood(x,s*.019,1.014,.09,.018,2.028,color)
   for(const [z,h] of [[.074,.148],[.54,.095],[1.19,.104],[1.98,.096]])
     wood(.393,s*.023,z,.783,.021,h,color)
   for(const [lo,hi] of [[.15,.491],[.588,1.137],[1.243,1.93]])for(const x of [.219,.566]){
     const shadow=s<0?0x27170f:0xa8998c
     for(const edge of [-1,1]){
       wood(x+edge*.123,s*.019,(lo+hi)/2,.021,.023,hi-lo,shadow)
       wood(x+edge*.125,s*.027,(lo+hi)/2,.012,.021,hi-lo,color)
     }
     for(const z of [lo,hi]){
       wood(x,s*.021,z,.253,.018,.022,shadow)
       wood(x,s*.026,z,.253,.024,.014,color)
     }
   }
   for(const h of [.485,.59,1.134,1.243]){
     wood(.393,s*.031,h,.755,.014,.027,s<0?0x23160d:0xa8998c)
     wood(.393,s*.036,h,.755,.019,.017,color)
   }
   rod(at(.713,.019*s,.947),at(.713,.069*s,.947),.016,brass,alloy)
   oval(at(.713,.083*s,.947),[.035,.028,.035],0x6a5338,alloy)
   oval(at(.713,.029*s,.87),[.016,.005,.026],0x524236,alloy)
   for(const z of [.22,.99,1.84])rod(at(.005,.022*s,z),at(.005,.022*s,z+.088),.008,brass,alloy)
 }
 f.build(null,'wc')
}

export function powderRoom(scene,home,stickers){
 panelDoor(scene,home)
 const {box,add,rod,tube,oval,lathe,build}=fixture(scene,home,'Baño de cortesía · revestimientos y artefactos',[0,0,3.4],0,3,[1,1,1],[1,1,1],shader)
 const tile=0xf1ede2,green=0x366048
 box([9.043,7.945,.002],[2.002,1.99,.009],0x34302b,0,13)
 // The wall beside the WC runs all the way to the door jamb.
 const perimeter=[[10.021,7.942,.029,1.985],[9.04,6.971,2,.037],[9.52,8.92,1.04,.035]]
 const wcWall=[8.532,8.469,.954,.929]
 for(const [x,y,w,d] of [...perimeter,[8.061,7.973,.034,.098],[8.061,7.003,.034,.109],wcWall]){
   const h=1.66
   box([x,y,h/2],[w,d,h],tile,.004,12)
   box([x,y,.069],[w+.009,d+.009,.136],black,.003)
   box([x,y,h+.026],[w+.008,d+.008,.052],black,.004)
 }
 // The upper lining follows the sloped soffit below the walnut treads.
 // Keep the flat part up to the start of the flight at y=8.15.
 const plaster=0xf2efe7
 box([9.04,6.971,2.076],[2,.025,.722],plaster)
 box([9.52,8.92,1.805],[1.04,.023,.18],plaster)
 box([10.021,7.55,2.076],[.017,1.20,.722],plaster)
 const lining=new T.BoxGeometry(.017,.785,1)
 const points=lining.attributes.position
 for(let i=0;i<points.count;i++){
   const t=points.getY(i)/.785+.5
   points.setZ(i,points.getZ(i)<0?1.715:2.39-.555*t)
 }
 lining.computeVertexNormals()
 add(lining,[10.021,8.5425,0],plaster)
 const [wallX,wallY,wallW,wallD]=wcWall
 box([wallX,wallY,2.006],[wallW-.014,wallD-.013,.592],0xf0ede7)
 // Return of the timber screen, with a translucent white panel below its rail.
 for(const [y,d] of [[6.822,.312],[7.963,.15]]){
   box([7.817,y,1.04],[.037,d,2.08],0xf6f1df,0,16)
   box([7.802,y,.522],[.058,d,.093],oak,.005,walnut)
   box([7.805,y,.062],[.059,d,.124],oak,.004,walnut)
   for(const s of [-1,1])box([7.79,y+s*d/2,1.037],[.061,.047,2.102],oak,.004,walnut)
 }
 box([8.338,6.635,.058],[1.102,.026,.132],oak,.003,walnut)
 for(const y of [7.03,7.925]){
   box([8.096,y,1.032],[.021,.088,2.066],china,.003)
   box([8.112,y,1.032],[.018,.026,2.061],0xe2d9c9,.003)
 }
 box([8.099,7.477,2.042],[.034,.982,.09],china,.005)
 box([9.016,7.522,2.316],[1.961,1.135,.046],china)
 box([8.474,8.514,2.315],[.888,.863,.044],china)
 // Enamel basin, recessed bowl, overflow, waste trap and two cross handles.
 const cx=9.812,cy=7.338
 add(porcelain([[cx,cy,.002,.002,.67],[cx,cy,.116,.199,.671,.77],
   [cx,cy,.187,.255,.728,.75],[cx,cy,.204,.265,.768,.67],[cx,cy,.205,.265,.806,.67],
   [cx,cy,.20,.261,.818,.67],[cx-.037,cy,.138,.208,.818,.89],
   [cx-.037,cy,.133,.204,.795,.93],[cx-.037,cy,.11,.169,.747],
   [cx-.009,cy,.064,.103,.717],[cx,cy,.024,.024,.714],[cx,cy,.001,.001,.712]]),[0,0,0],china)
 box([9.999,cy,.874],[.055,.532,.205],china,.028)
 rod([cx,cy,.712],[cx,cy,.717],.024,nickel,steel,24)
 rod([cx,cy,.717],[cx,cy,.719],.017,black,0,24)
 rod([cx,cy,.664],[cx,cy,.498],.023,nickel,steel)
 tube([[cx,cy,.54],[cx,cy,.448],[cx+.061,cy,.44],[cx+.089,cy,.531],[10.005,cy,.532]],.019,nickel,steel)
 for(const y of [cy-.128,cy+.128]){
   lathe([9.92,y,.817],[[.032,0],[.033,.012],[.019,.024],[.014,.059],[.026,.068],[.018,.077],[0,.08]],nickel,steel,18)
   rod([9.924,y,.707],[9.924,y,.577],.01,nickel,steel)
   rod([9.924,y,.58],[10.01,y,.58],.014,nickel,steel)
 }
 faucet(scene,home,'powder',[-1,1].map(s=>[9.92,cy+s*.128,4.294]),[9.839,cy,4.251],4.112)
 tube([[9.926,cy,.809],[9.926,cy,.877],[9.898,cy,.885],[9.841,cy,.876],[9.839,cy,.851]],.013,nickel,steel)
 box([9.993,cy,1.118],[.033,.139,.069],0xa79a88,.006)
 box([9.974,cy,1.097],[.062,.142,.018],china,.005)
 box([9.988,7.35,1.432],[.035,.712,.417],0x404239,.004)
 box([9.968,7.35,1.432],[.007,.69,.402],0xe5eaef,.002,7)
 for(const y of [7.076,7.595])box([9.96,y,1.199],[.055,.108,.054],black,.003)
 box([9.833,7.024,1.341],[.135,.079,.208],china,.02)
 box([9.826,7.069,1.35],[.026,.007,.101],0xaaa69d)
 // High casement, black border, exposed feeds and wall sconce.
 box([9.42,7.002,1.872],[.428,.021,.73],0x8c99a3,.003,15)
 for(const x of [9.194,9.42,9.646])box([x,7.022,1.871],[.028,.048,.763],china,.002)
 for(const h of [1.493,1.68,1.87,2.06,2.25])box([9.42,7.022,h],[.478,.043,.024],china,.002)
 tube([[9.965,7.795,1.723],[9.965,7.092,1.723],[9.965,7.059,1.758],[9.965,7.059,2.293]],.014,green,0,16)
 rod([10.002,cy,1.902],[9.96,cy,1.902],.062,brass,alloy,28)
 tube([[9.968,cy,1.905],[9.89,cy,1.907],[9.85,cy,1.981],[9.85,cy,2.097]],.013,brass,alloy)
 lathe([9.85,cy,2.048],[[.014,0],[.028,.025],[.035,.029],[.031,.039],[.019,.056],[.019,.089],[.026,.092]],brass,alloy)
 oval([9.85,cy,2.17],[.037,.037,.048],0xffecc8,led)
 // High cistern, draw cord, drain pipe and flush cover.
 const x=9.472
 box([x,8.788,1.744],[.468,.22,.274],china,.039)
 for(const z of [1.619,1.633,1.653,1.831,1.85,1.879])box([x,8.786,z],[.47,.224,.016],china,.006)
 box([x,8.786,1.896],[.48,.228,.032],china,.014)
 lathe([x,8.79,1.518],[[.05,0],[.057,.058],[.102,.072],[.159,.103]],china)
 rod([x,8.792,.28],[x,8.792,1.52],.032,0xaa623e)
 for(const z of [.35,.446,1.38,1.43,1.497])rod([x,8.792,z],[x,8.792,z+.028],.041,z>1.47?china:0x955237)
 for(const z of [.39,1.198])box([x,8.794,z],[.094,.085,.024],nickel,.006,steel)
 tube([[x+.205,8.804,1.753],[9.927,8.804,1.746],[9.965,8.804,1.73],[9.965,7.768,1.723]],.014,green)
 tube([[x,8.792,1.518],[x,8.792,1.438],[x-.02,8.835,1.392],[x-.02,8.835,1.333]],.029,0xb96e47)
 const cord=fixture(scene,home,'Cadena',[0,0,0],0,3,[1,1,1],[1,1,1],shader)
 cord.rod([0,0,0],[0,0,-.808],.003,china)
 cord.rod([0,0,-.801],[0,0,-.867],.012,china)
 add(porcelain([[x,8.56,.135,.176,.007,.4],[x,8.56,.141,.186,.048,.43],[x,8.56,.102,.151,.125],
   [x,8.56,.116,.162,.19],[x,8.585,.166,.237,.302],[x,8.582,.186,.255,.374],
   [x,8.582,.186,.256,.393],[x,8.564,.14,.19,.392],
   [x,8.564,.128,.173,.343],[x,8.574,.077,.102,.235],[x,8.584,.051,.073,.191],[x,8.584,.001,.001,.185]]),[0,0,0],china)
 // Two rounded edges, a narrow joint and a very shallow crown under the decals.
 const lid=fixture(scene,home,'Tapa con calcos',[-x,-8.752,-.42],0,3,[1,1,1],[1,1,1],shader)
 const seat=rows=>lid.add(porcelain(rows.map(([scale,z])=>[x,8.564,.185*scale,.25*scale,z,.91])),[0,0,0],china)
 add(porcelain([[x,8.564,.14,.19,.393],[x,8.564,.185,.25,.395],[x,8.564,.185,.25,.411],
   [x,8.564,.178,.242,.418],[x,8.564,.133,.183,.418],[x,8.564,.14,.19,.393]]),[0,0,0],china)
 oval([x,8.574,.234],[.079,.103,.003],0x608689)
 seat([[.04,.42],[.94,.42],[.982,.425],[.982,.444],[.97,.451],[.93,.456],
   ...Array.from({length:13},(_,i)=>{const r=.90-i*.075;return [r,.465-.009*r*r]})])
 // Bound each print in the measured photo grid to leave the enamel between them reflective.
 const islands=[
   [198,22,267,3,293,7,316,106,239,134,203,104],
   [24,129,154,57,180,91,55,169,24,159],
   [126,153,159,165,113,260,82,250],
   [203,149,257,146,281,179,263,250,222,255,189,233],
   [340,134,398,105,454,135,447,199,387,222,342,190],
   [0,308,20,277,106,341,87,378],
   [123,256,207,259,225,348,132,362],
   [294,221,375,224,395,272,362,324,305,314,277,275],
   [224,346,255,306,306,316,389,332,355,393,237,393],
   [185,415,236,402,272,436,236,513,171,487],
   [201,609,236,591,271,607,267,659,213,659]
 ]
 for(const points of islands){
   const shape=new T.Shape()
   for(let j=0;j<points.length;j+=2){
     if(j===0)shape.moveTo(points[j],points[j+1])
     else shape.lineTo(points[j],points[j+1])
   }
   const print=new T.ShapeGeometry(shape),{position:p,uv}=print.attributes
   for(let i=0;i<p.count;i++){
     const u=p.getX(i),v=p.getY(i),t=v/668
     const dx=(u-253+26*t)*.00063/(.92+.12*t),dy=.188-.402*t
     const r2=(dx/.185)**2+(dy/.25)**2
     p.setXYZ(i,dx,dy,.466-.009*r2)
     uv.setXY(i,u/456,1-v/668)
   }
   print.computeVertexNormals()
   lid.add(print,[x,8.564,0],china,17,stickers)
 }
 const cover=new T.Group(),chain=new T.Group()
 cover.position.set(x,8.752,3.82)
 lid.build(cover);cord.build(chain)
 chain.position.set(9.787,8.797,5.13)
 scene.add(cover,chain)
 home.wcs=[{cover,chain,axis:'x',angle:-1.48,offset:new T.Vector3(0,-.218,.026),
   flush:new T.Vector3(9.787,8.797,4.30),water:flushWater(scene,x),open:false,progress:0}]
 // Coupling, retaining band and white socket at the back of the bowl.
 lathe([x,8.792,.393],[[.049,0],[.049,.04],[.044,.048],[.04,.05],[.04,.058],[.032,.061]],china)
 lathe([x,8.792,.508],[[.032,0],[.039,.005],[.039,.029],[.043,.033],[.042,.04],[.032,.041]],0xb56840)
 rod([x,8.792,.564],[x,8.792,.583],.034,nickel,steel,32)
 // Porcelain brush holder to the right of the lid.
 lathe([9.747,8.772,.01],[[0,0],[.064,0],[.073,.018],[.071,.204],[.062,.214],[.053,.213],[.052,.193],[0,.19]],china)
 rod([9.747,8.772,.20],[9.747,8.772,.391],.01,china)
 oval([9.747,8.772,.208],[.05,.05,.024],0xb5a896)
 for(const [u,v,h,c] of [[9.817,7.196,.316,black],[9.159,8.542,.292,0xe3e0d9]]){
   lathe([u,v,0],[[.088,.007],[.127,h-.043],[.128,h],[.118,h],[.11,h-.082],[0,h-.083]],c)
   lathe([u,v,h-.035],[[.121,0],[.13,.018],[.132,.039],[.115,.041],[.112,.012]],0x2e2629)
 }
 oval([9.159,8.547,.307],[.131,.128,.017],china)
 for(const y of [8.053,8.693])rod([10.01,y,1.068],[9.922,y,1.068],.026,black)
 rod([9.923,8.053,1.068],[9.923,8.693,1.068],.013,black)
 const towel=new T.PlaneGeometry(.445,.429,44,15),p=towel.attributes.position
 for(let i=0;i<p.count;i++){
   const u=p.getX(i),v=p.getY(i)
   p.setXYZ(i,.017*Math.cos(u*73)*(.45-v)-.017+.038*v,u,v+.006*Math.sin(35*u))
 }
 towel.computeVertexNormals()
 add(towel,[9.92,8.357,.869],0xb8746b,fabric)
 // One escutcheon. Two nearly coincident caps used to alternate in stereo.
 rod([10.007,8.577,1.298],[9.987,8.577,1.298],.062,nickel,steel,28)
 for(const z of [1.457]){
   rod([10.007,8.59,z],[9.96,8.59,z],.021,nickel,steel,20)
   oval([9.953,8.59,z],[.015,.025,.025],brass,alloy)
 }
 rod([9.997,8.577,1.298],[9.938,8.577,1.298],.016,nickel,steel)
 add(new T.PlaneGeometry(.276,.166).rotateX(pi/2),[9.184,8.899,1.349],0xffffff,0,canvas(480,280,(g,w,h)=>{
   g.fillStyle='#f3eee3';g.fillRect(0,0,w,h);g.fillStyle='#24201d';g.textAlign='center'
   g.font='65px Georgia';g.fillText('☠  ☠  ☠  ☠',240,80)
   g.font='900 44px Arial';g.fillText('NO TIRAR PAPELES',240,150);g.fillText('EN EL INODORO',240,205)
   g.lineWidth=5;g.strokeStyle='#6f7771';g.strokeRect(5,5,w-10,h-10)
 }))
 build()
}
