import {WorldMaterial} from './world-material.js'
import * as T from 'three'
import {pane} from './window-panes.js'
import {faucet} from './plumbing.js'
import {fixture,steel,alloy,led,fabric,walnut} from './pieces'
import {porcelain} from './powder-room'
import shader from './rear-bathroom.glsl?raw'

const {PI,sin,cos}=Math
const white=0xf4f2e9,ceramic=0xfbfaf1,ivory=0xefece2,black=0x19191b,chrome=0xc4c6c8
const bronze=0x674d37,pink=0xc97c80,pipe=0x20623f
const tile=12,terrazzo=13,glass=14,cement=15,vinyl=16
const oldFittings=new Set([5,41,43,56,76,77,81,90,96,101,104,106,135,160,164])

// Retire only the bathroom finishes, shower glass and fixtures from the
// packed meshes. Keep the floor slab, door casing and the exterior elevation.
export function clearBathrooms({lo,size,leaf,glass},hi,v){
  // The packed elevation has separate transparent cover sheets. Remove only
  // these duplicates so an open pane no longer collides with a second shell.
  if(glass&&!leaf){
    const match=i=>{
      if(v[10*i+3]!==164)return false
      const x=lo[0]+size[0]*v[10*i]/65535,y=lo[1]+size[1]*v[10*i+1]/65535,z=lo[2]+size[2]*v[10*i+2]/65535
      if(z>5.98&&z<8.91){
        if(x>=4.09&&x<5.97&&y>.14&&y<.18)return true
        if(x>2.98&&x<3.01&&y>.68&&y<2.94)return true
        if(x>4.13&&x<6.13&&y>13&&y<13.04)return true
      }
      return x>7.62&&x<9.23&&y>17.34&&y<17.37&&z>3.87&&z<5.38
    }
    return indices=>{
      let end=0
      for(let i=0;i<indices.length;i+=3){
        const a=indices[i],b=indices[i+1],c=indices[i+2]
        if(match(a)&&match(b)&&match(c))continue
        indices[end++]=a;indices[end++]=b;indices[end++]=c
      }
      return indices.subarray(0,end)
    }
  }
  if(leaf||lo[0]>6.31||hi[2]<6.06||lo[2]>8.13)return
  const front=hi[0]>=3.14&&hi[1]>=.38&&lo[1]<=3.42
  const rear=hi[0]>=4.1&&hi[1]>=10.30&&lo[1]<=13.17
  if(!front&&!rear)return
  const [sx,sy,sz]=size.map(n=>n/65535)
  let removed
  for(let i=0;i<v.length;i+=10){
    const x=lo[0]+v[i]*sx
    if(x<3.14||x>6.31)continue
    const y=lo[1]+v[i+1]*sy,z=lo[2]+v[i+2]*sz
    // The upper slats of the old closed shutters cover the whole clear
    // band outside the new casements. Keep the sill and the framing.
    if(v[i+3]===105&&x>=4.22&&x<=6.04&&y>=13.04&&y<=13.17&&z>=7.2&&z<=7.71){
      removed??=new Uint8Array(v.length/10)
      removed[i/10]=1
      continue
    }
    if(z<6.06||z>8.13||!oldFittings.has(v[i+3]))continue
    if(!(rear&&x>=4.1&&y>=10.30&&y<=12.79)&&!(front&&y>=.38&&y<=3.42))continue
    removed??=new Uint8Array(v.length/10)
    removed[i/10]=1
  }
  if(!removed)return
  return indices=>{
    let end=0
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      if(removed[a]&&removed[b]&&removed[c])continue
      indices[end++]=a
      indices[end++]=b
      indices[end++]=c
    }
    return indices.subarray(0,end)
  }
}

function lining(f){
  const {box,rod}=f
  box([5.205,11.549,-.006],[2.202,2.492,.016],0x25292b,0,terrazzo)
  box([5.205,11.569,2.156],[2.2,2.51,.014],white)
  for(const [x,y,w,d] of [[4.118,11.545,.031,2.474],[6.291,11.545,.031,2.474],
    [5.932,11.317,.724,.054],[5.987,10.328,.63,.043]]){
    box([x,y,.946],[w,d,1.891],ivory,0,tile)
    box([x,y,.055],[w+.009,d+.009,.11],black,.003)
    box([x,y,1.913],[w+.007,d+.007,.046],black,.002)
    box([x,y,2.042],[w,d,.213],white)
  }
  // Ventilated cupboard and latch next to the jamb.
  box([4.429,10.353,1.019],[.586,.04,2.029],white,.003)
  box([4.43,10.378,.058],[.575,.023,.113],ivory,.004)
  for(const [z,w,h] of [[1.74,.202,.211],[.247,.144,.052]]){
    box([4.426,10.379,z],[w+.015,.013,h+.014],bronze)
    box([4.426,10.388,z],[w,.01,h],black)
    for(let i=-4;i<=4;i++){
      const x=4.426+w*.105*i
      const rows=Math.round(h/.026)
      for(let j=0;j<rows;j++){
        const v=z-h/2+j*h/rows
        for(const s of [-1,1])rod([x-.009*s,10.394,v],[x+.009*s,10.394,v+h/rows],.0017,bronze,alloy,5)
      }
    }
  }
  for(const z of [.21,.982,1.82])rod([4.158,10.382,z],[4.158,10.382,z+.078],.007,bronze,alloy)
  rod([4.681,10.374,.972],[4.681,10.391,.972],.016,bronze,alloy)
  // Square drain between the two porcelain bases.
  box([5.724,12.021,.005],[.147,.147,.004],0xa7a193,.003,steel)
  rod([5.724,12.021,.008],[5.724,12.021,.009],.061,black,0,24)
  for(let i=-4;i<=4;i++)box([5.724,12.021+.013*i,.011],[.124,.006,.003],chrome,0,steel)
  rod([5.724,12.021,.011],[5.724,12.021,.014],.012,bronze,steel)
  f.build()
}

function windowWall(f,scene,home){
  const {box,rod,lathe,add}=f
  // The exterior lintel begins at 7.69 m. Keep the clear band below it
  // open right through the reveal. Plaster returns cover the solid margins.
  for(const [z,h] of [[.576,1.152],[2.047,.206]])box([5.196,12.716,z],[2.191,.061,h],ivory,0,tile)
  for(const [x,w] of [[4.239,.277],[5.504,.194],[6.174,.231]])box([x,12.716,1.55],[w,.061,.8],ivory,0,tile)
  // Twin casements and a separate narrow light over the WC.
  for(const [x,w,y] of [[4.62,.52,12.59],[5.153,.52,12.59],[5.837,.471,12.638]]){
    box([x,y,.945],[w,.026,.414],white,0,glass)
    pane(scene,home,fixture,'rear-'+x,[x,y,7.646],false,w-.04,.789,10)
    for(let i=1;i<4;i++){
      const u=x+w*(i/4-.5)
      rod([u,y-.019,.765],[u,y-.019,1.93],.0032,black,0,6)
    }
    for(let i=1;i<9;i++){
      const z=.762+i*.131
      rod([x-w*.5,y-.019,z],[x+w*.5,y-.019,z],.0032,black,0,6)
    }
    for(const s of [-1,1]){
      const u=x+s*(w/2-.009)
      box([u,y-.041,1.345],[.044,.072,1.262],white,.003,walnut)
      box([u-s*.026,y-.071,1.345],[.011,.017,1.194],ivory,.002)
    }
    for(const z of [.744,1.153,1.547,1.945])
      box([x,y-.046,z],[w-.023,.059,z===.744||z===1.945?.045:.021],white,.002,walnut)
  }
  for(const [x,y,w] of [[4.296,12.561,.093],[4.887,12.534,.086],[5.463,12.533,.099],[5.559,12.458,.076],[6.116,12.61,.084]]){
    box([x,y,1.36],[w,.087,1.324],white,.004,walnut)
    for(const s of [-1,1])box([x+s*w*.39,y-.051,1.36],[.016,.025,1.327],ivory,.003,walnut)
  }
  for(const s of [-1,1]){
    rod([4.887+s*.028,12.499,1.216],[4.887+s*.028,12.454,1.216],.016,bronze,alloy)
    rod([4.887+s*.028,12.454,1.216],[4.887+s*.093,12.45,1.154],.008,bronze,alloy)
  }
  box([4.878,12.532,2.04],[1.282,.122,.156],white,.004)
  for(const z of [1.969,2.077,2.126])box([4.878,12.469,z],[1.328,.075,.034],ivory,.005)
  box([4.83,12.548,.72],[1.393,.291,.047],white,.005,walnut)
  box([4.83,12.445,.67],[1.39,.067,.071],ivory,.003,walnut)
  box([5.192,12.552,.325],[.662,.218,.639],0x6d6a62)
  for(const x of [5.024,5.359]){
    box([x,12.436,.332],[.331,.031,.605],ivory,.004,walnut)
    for(const z of [.14,.53])rod([x+(x<5.1?-.155:.155),12.418,z],[x+(x<5.1?-.155:.155),12.418,z+.042],.004,bronze,alloy)
  }
  rod([5.224,12.417,.346],[5.224,12.389,.346],.01,bronze,alloy)
  box([5.528,12.549,1.042],[.075,.324,2.081],white,.005,walnut)
  box([5.845,12.607,.714],[.603,.137,.044],white,.004,walnut)
  // Missing tiles on the return below the narrow sill.
  for(let i=0;i<15;i++){
    const x=5.621+.081*Math.floor(i*.51)
    box([(x+6.277)/2,12.666,.048+.081*i],[6.277-x,.044,.081],0xbab1a6,0,cement)
  }
  box([6.257,12.577,.374],[.043,.181,.748],0xa89e8f,0,cement)
  for(let i=0;i<4;i++)box([4.206,12.501,.758+.012*i],[.111,.12,.011],0xd2b990,.002)
  box([4.282,12.49,1.048],[.024,.012,.443],0xa69479,.002)
  // Cast-iron radiator, manifolds, return line and the exposed green supply.
  for(const z of [.14,.585])rod([4.169,12.533,z],[4.816,12.533,z],.029,0xaaa9a1)
  for(let i=0;i<8;i++){
    const x=4.257+i*.068
    box([x,12.532,.362],[.042,.148,.521],white,.019)
    if(i===0||i===7)box([x,12.53,.068],[.031,.073,.121],ivory,.012)
  }
  rod([4.158,11.292,.283],[4.158,12.545,.283],.014,pipe)
  rod([4.158,12.539,.283],[4.158,12.539,.136],.014,pipe)
  for(const y of [11.47,11.71,12.12,12.482])rod([4.158,y,.283],[4.158,y+.036,.283],.02,chrome,steel)
  rod([4.158,11.734,.283],[4.213,11.734,.283],.013,chrome,steel)
  box([4.219,11.768,.283],[.013,.087,.017],0x215094,.004)
  // Succulent on the sill.
  lathe([5.365,12.477,.744],[[0,0],[.041,0],[.057,.108],[.056,.118],[.051,.118],[.047,.104],[0,.104]],0x272634)
  rod([5.365,12.477,.848],[5.365,12.477,.929],.004,0x3e6032)
  for(let i=0;i<13;i++){
    const a=i*2.4,r=.029-.001*i
    add(new T.SphereGeometry(1,10,6).scale(.031,.012,.005).rotateY(-.28-.054*i).rotateZ(a),
      [5.365+r*cos(a),12.477+r*sin(a),.855+i*.006],i%2?0x6a9149:0x436138)
  }
  f.build()
}

export function crossTap({lathe,rod,oval},x,y,z){
  lathe([x,y,z],[[.032,0],[.031,.008],[.026,.021],[.016,.029],[.012,.053],[.017,.062],[0,.069]],chrome,steel,24)
}

function washstand(f,scene,home){
  const {add,box,rod,lathe,oval,tube}=f
  const y=11.279,x=4.388
  // Flared foot, hollow basin with a rounded apron, overflow and waste.
  add(porcelain([[x,y,.081,.089,.005,.62],[x,y,.081,.089,.032,.62],[x,y,.068,.073,.356,.64],
    [x,y,.069,.073,.548,.67],[x,y,.09,.092,.669,.7],[x,y,.138,.133,.716]]),[0,0,0],ceramic)
  add(porcelain([[x,y,.01,.01,.646],[x,y,.106,.135,.661],[4.36,y,.16,.192,.701],
    [4.351,y,.199,.244,.739,.68],[4.359,y,.218,.269,.781,.64],[4.359,y,.221,.271,.815,.64],
    [4.359,y,.215,.267,.826,.64],[x,y,.161,.235,.826,.73],[x,y,.155,.225,.817,.72],
    [x,y,.15,.216,.778,.78],[x,y,.126,.18,.733],[x,y,.076,.103,.709],[x,y,.024,.024,.707],
    [x,y,.001,.001,.707]]),[0,0,0],ceramic)
  rod([x,y,.706],[x,y,.711],.026,chrome,steel,28)
  for(let i=0;i<6;i++)rod([x+.013*cos(i*PI/3),y+.013*sin(i*PI/3),.71],[x+.013*cos(i*PI/3),y+.013*sin(i*PI/3),.712],.004,black)
  oval([4.239,y,.779],[.006,.01,.012],black)
  for(const s of [-1,1]){
    crossTap(f,4.194,y+s*.121,.825)
    tube([[4.199,y+s*.122,.771],[4.2,y+s*.118,.633],[4.135,y+s*.116,.61]],.009,chrome,steel)
  }
  faucet(scene,home,'rear',[-1,1].map(s=>[4.194,y+s*.121,6.979]),[4.32,y,6.962],6.806)
  tube([[4.195,y,.823],[4.206,y,.865],[4.244,y,.889],[4.3,y,.893],[4.32,y,.876]],.017,chrome,steel,18,12)
  rod([4.32,y,.875],[4.32,y,.866],.014,chrome,steel)
  rod([4.136,y,.28],[4.372,y,.28],.018,chrome,steel)
  box([4.147,y,.951],[.028,.167,.083],white,.007)
  box([4.162,y,.954],[.006,.15,.068],0x69635e,.003)
  box([4.175,y,.922],[.078,.154,.012],white,.003)
  oval([4.178,y,.941],[.028,.053,.015],0xf38b9c)
  // The live mirror in mirrors.js sits just in front of this backing.
  box([4.147,y,1.48],[.024,.537,.767],0x615c51,.004,steel)
  box([4.161,y,1.48],[.003,.53,.758],0xabb9b9)
  for(const v of [10.909,11.648]){
    box([4.197,v,1.082],[.125,.177,.025],black,.007)
    box([4.147,v,1.104],[.024,.175,.063],black,.004)
    for(const s of [-1,1])box([4.203,v+s*.081,1.098],[.118,.013,.012],black,.004)
  }
  box([4.195,11.737,1.365],[.119,.226,.218],white,.023)
  box([4.256,11.737,1.359],[.004,.012,.073],0xaaa9a4,.002)
  box([4.2,11.644,1.11],[.071,.12,.023],0x2d2430,.01,fabric)
  tube([[4.132,10.728,1.022],[4.185,10.728,1.008],[4.206,10.728,1.042]],.006,chrome,steel)
  // Antique wall sconce with fluted glass drip pan.
  rod([4.136,10.866,1.555],[4.169,10.866,1.555],.054,bronze,alloy,28)
  rod([4.17,10.866,1.555],[4.184,10.866,1.555],.029,bronze,alloy)
  tube([[4.183,10.866,1.555],[4.202,10.866,1.622],[4.366,10.866,1.651],[4.443,10.866,1.684],[4.443,10.866,1.783]],.013,chrome,steel)
  lathe([4.443,10.866,1.755],[[.01,0],[.027,.013],[.028,.04],[.063,.059],[.064,.07],[.021,.064],[.023,.096],[0,.096]],bronze,alloy)
  for(let i=0;i<12;i++)oval([4.443+.046*cos(i*PI/6),10.866+.046*sin(i*PI/6),1.815],[.017,.017,.019],0xe8ddd0,steel)
  lathe([4.443,10.866,1.85],[[.019,0],[.023,.035],[.037,.077],[.031,.095],[.019,.105],[0,.108]],0xfff0cd,led)
  // Two overlapping hems and a small sewn label over the black rail.
  for(const v of [11.814,12.313])box([4.178,v,1.017],[.087,.043,.043],black,.006)
  rod([4.213,11.814,1.017],[4.213,12.313,1.017],.012,black)
  const towel=new T.PlaneGeometry(1,1,46,60),p=towel.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),s=p.getY(i)*2
    const t=Math.max(0,(Math.abs(s)-.1)/.9)
    const arc=Math.max(-1,Math.min(1,s*10))*PI/2
    const wave=.017*sin(24*u+1.7*t)+.008*sin(46*u-2.8*t)
    const v=12.055+u*(.363-.019*t)+.012*sin(t*3)
    const h=1.017+.025*cos(arc)-t*(s>0?.274:.41)+wave*t*.85-.009*cos(u*9)*t
    p.setXYZ(i,4.213+.024*sin(arc)+wave*(.19+t)+.014*sin(t*PI),v,h)
  }
  towel.computeVertexNormals()
  add(towel,[0,0,0],0xc38988,fabric)
  box([4.245,12.158,.735],[.003,.035,.048],0xe9e4d9,0,fabric)
  lathe([4.323,10.62,.003],[[0,0],[.107,0],[.129,.262],[.137,.278],[.119,.279],[.102,.038],[0,.038]],0x343a44)
  for(let i=0;i<18;i++){
    const a=i*PI/9
    oval([4.323+.122*cos(a),10.62+.122*sin(a),.264+.006*sin(a*4)],[.027,.028,.022],0x454a53,fabric)
  }
  f.build()
}

function sanitary(f,scene,home){
  const {add,rod,box,oval,lathe,tube}=f
  const x=5.984,y=12.354
  for(const [u,v] of [[x,y],[6.01,11.671]]){
    add(porcelain([[u,v,.158,.128,.004,.56],[u,v,.158,.128,.023,.56],
      [u,v,.14,.119,.041,.56],[u,v,.104,.092,.069],[u,v,.097,.09,.158],
      [u,v,.118,.107,.204],[u,v,.181,.146,.264]]),[0,0,0],ceramic)
    for(const s of [-1,1])oval([u+.057,v+s*.113,.032],[.009,.009,.007],chrome,steel)
  }
  // Open WC seat and raised lid, without a close-coupled tank.
  add(porcelain([[x,y,.013,.015,.154],[x,y,.112,.108,.176],[x,y,.178,.154,.232],
    [x,y,.218,.176,.31],[x,y,.231,.185,.33],[x,y,.232,.186,.374],
    [x,y,.223,.179,.387],[x-.019,y,.157,.13,.387],[x-.019,y,.16,.131,.363],
    [x,y,.152,.125,.298],[x,y,.066,.074,.233],[x,y,.036,.041,.226]]),[0,0,0],ceramic)
  oval([x,y,.244],[.092,.084,.008],0x74827a)
  add(porcelain([[x-.014,y,.149,.113,.401],[x-.014,y,.209,.175,.4],
    [x-.014,y,.219,.184,.413],[x-.014,y,.215,.181,.43],[x-.014,y,.144,.111,.43],
    [x-.014,y,.141,.107,.419],[x-.014,y,.149,.113,.401]]),[0,0,0],white)
  for(const s of [-1,1])box([6.188,y+s*.074,.411],[.067,.034,.046],white,.008)
  rod([6.205,y-.109,.424],[6.205,y+.109,.424],.012,chrome,steel)
  const lid=fixture(scene,home,'Tapa del fondo',[-6.205,-y,-.424],0,10,[1,1,1],[1,1,1],shader)
  lid.add(new T.SphereGeometry(1,32,20).scale(.021,.178,.223).rotateY(.119),[6.231,y,.631],white)
  lid.add(new T.SphereGeometry(1,32,20).scale(.013,.144,.185).rotateY(.119),[6.218,y,.64],ivory)
  const cover=new T.Group()
  cover.position.set(6.205,y,6.52)
  lid.build(cover);scene.add(cover)
  box([6.255,y,.991],[.037,.16,.119],chrome,.008,steel)
  const button=new T.Mesh(new T.SphereGeometry(1,14,8),new WorldMaterial({color:white}))
  button.scale.set(.022,.039,.039)
  button.position.set(6.227,y,7.087)
  scene.add(button)
  home.wcs.push({cover,button,raisedAtRest:true,axis:'y',angle:1.6,offset:new T.Vector3(.026,0,.207),
    flush:new T.Vector3(6.215,y,7.087),open:true,progress:1})
  rod([6.173,y,.293],[6.29,y,.293],.058,white)
  // Separate bidet with three taps and a recessed soap dish.
  const v=11.671
  add(porcelain([[6.01,v,.01,.01,.192],[6.009,v,.126,.111,.216],
    [6.004,v,.206,.158,.263],[5.997,v,.255,.175,.337,.72],[5.997,v,.273,.181,.379,.7],
    [5.997,v,.268,.178,.399,.72],[5.958,v,.207,.143,.4,.85],[5.958,v,.201,.139,.388,.86],
    [5.958,v,.188,.127,.323],[5.979,v,.15,.093,.289],[6.01,v,.069,.06,.277],
    [6.01,v,.001,.001,.277]]),[0,0,0],ceramic)
  for(const u of [v-.106,v+.106])crossTap(f,6.205,u,.399)
  lathe([6.205,v,.399],[[.036,0],[.028,.021],[.015,.027],[.015,.065],[.021,.067],[.021,.079],[0,.079]],chrome,steel,24)
  faucet(scene,home,'rear-bidet',[-1,1].map(s=>[6.205,v+s*.106,6.553]),[6.132,v,6.562],6.4)
  tube([[6.205,v,.455],[6.153,v,.491],[6.132,v,.466]],.009,chrome,steel)
  oval([6.079,v,.296],[.024,.024,.009],bronze,steel)
  oval([5.859,v,.317],[.018,.018,.012],chrome,steel)
  box([6.264,11.532,.654],[.025,.16,.085],white,.003)
  box([6.249,11.532,.657],[.009,.145,.068],0x8f8a7a)
  for(let i=0;i<6;i++)box([6.246,11.48+i*.02,.636],[.023,.013,.016],ivory,.004)
  rod([6.274,12.016,.282],[6.213,12.016,.282],.021,chrome,steel)
  rod([6.213,11.99,.282],[6.213,12.041,.282],.006,chrome,steel)
  for(const u of [5.67,6.174])box([u,11.391,.992],[.044,.093,.044],black,.005)
  rod([5.67,11.429,.992],[6.174,11.429,.992],.012,black)
  tube([[6.261,12.618,2.12],[6.261,12.618,.888],[6.256,12.621,.302],[6.174,12.577,.266],[6.177,12.366,.265]],.012,ivory)
  lathe([5.698,12.543,0],[[0,0],[.087,0],[.087,.279],[.094,.284],[.094,.289],[0,.289]],chrome,steel,28)
  f.build()
}

function shower(f){
  const {box,rod,tube,add}=f
  box([6.011,10.824,.075],[.551,.982,.148],ceramic,.019)
  box([6.009,10.824,.15],[.432,.864,.009],0x9d9a92,.004)
  rod([5.807,10.333,1.781],[5.807,11.291,1.781],.015,white)
  for(let i=0;i<10;i++)
    add(new T.TorusGeometry(.027,.003,6,16).rotateX(PI/2),[5.806,10.387+i*.093,1.768],chrome,steel)
  const g=new T.PlaneGeometry(1,1,96,54),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)+.5,t=.5-p.getY(i)
    const fold=.041*sin(PI*18*u+.38*t)+.012*sin(PI*36*u-2*t)
    const crease=.006*cos(25*t+.67*cos(10*u))+.012*sin(t*6+u*9)
    p.setXYZ(i,5.809+fold+crease+.064*t**6,10.345+u*.936,1.747-t*1.60+.019*sin(14*u)*t**5)
  }
  g.computeVertexNormals()
  add(g,[0,0,0],0xf2f2ed,vinyl)
  tube([[6.268,10.493,2.033],[6.102,10.493,2.033],[6.052,10.493,2.006],[6.037,10.511,1.966]],.014,chrome,steel)
  rod([6.036,10.511,1.969],[6.036,10.511,1.938],.065,chrome,steel,24)
  f.build()
}

function panelDoor(f){
  const {box,oval,rod}=f
  box([0,.424,1.012],[.041,.848,2.023],white,.002)
  for(const s of [-1,1]){
    for(const [z,h] of [[.389,.552],[1.341,1.156]]){
      for(const side of [-1,1]){
        box([s*.021,.424+side*.334,z],[.019,.034,h],ivory,.004)
        box([s*.021,.424,z+side*h/2],[.019,.703,.034],ivory,.004)
        box([s*.024,.424+side*.312,z],[.012,.01,h-.039],white,.002)
        box([s*.024,.424,z+side*(h/2-.021)],[.012,.627,.01],white,.002)
      }
    }
    rod([s*.021,.771,.981],[s*.036,.771,.981],.023,bronze,alloy)
    rod([s*.036,.771,.981],[s*.084,.771,.981],.011,bronze,alloy)
    rod([s*.084,.771,.981],[s*.084,.657,.981],.012,bronze,alloy)
    oval([s*.084,.657,.981],[.014,.02,.014],bronze,alloy)
    oval([s*.022,.771,.915],[.003,.009,.015],black)
  }
  // Small black figure on the inside panel.
  box([-.021,.411,1.397],[.002,.109,.18],0xd6d1c3)
  oval([-.024,.411,1.452],[.002,.013,.014],black)
  box([-.024,.411,1.41],[.003,.031,.054],black)
  for(const s of [-1,1]){
    rod([-.024,.411+s*.009,1.386],[-.024,.411+s*.016,1.335],.006,black)
    rod([-.024,.411+s*.011,1.433],[-.024,.411+s*.031,1.393],.005,black)
  }
  f.build(null,'bathB')
}

export function rearBathroom(scene,home){
  for(const [label,model] of [['revestimientos',lining],['ventanas y radiador',windowWall],
    ['lavatorio',washstand],['sanitarios',sanitary],['ducha',shower],['puerta',panelDoor]]){
    const origin=model===panelDoor?[5.655,10.226,6.096]:[0,0,6.096]
    model(fixture(scene,home,'Baño del fondo · '+label,origin,0,10,[1,1,1],[1,1,1],shader),scene,home)
  }
}
