import * as T from 'three'
import {rack,soda,tumblerFactory} from './drinkware.js'
import {fixture,steel,crystal,led,walnut} from './pieces'
import {canvas} from './fittings'
import shader from './lower-passage.glsl?raw'

const {PI,cos,sin}=Math
const white=0xf3efea,tile=0xe9dfcc,black=0x201c1c,metal=0xbebdb8,ivory=0xf3e8d6
const plaster=11,enamel=12,checker=13,pebbled=14,aged=15

// The old shelving in the beverage pantry shares buffers with the rest of
// the front rooms. Remove only those shelves and archive boxes in both LODs.
export function clearPantry({lo,size,glass,leaf},hi,v){
  if(glass||leaf||lo[0]>5.87||hi[0]<4.60||lo[1]>.77||hi[1]<.37||lo[2]>1.82||hi[2]<0)return
  const [sx,sy,sz]=size.map(x=>x/65535)
  let mask
  for(let i=0;i<v.length;i+=10){
    const m=v[i+3]
    if(m!==18&&m!==19&&m!==39&&m!==77)continue
    const x=lo[0]+v[i]*sx,y=lo[1]+v[i+1]*sy,z=lo[2]+v[i+2]*sz
    if(x<4.60||x>5.87||y<.37||y>.77||z<0||z>1.82)continue
    mask??=new Uint8Array(v.length/10)
    mask[i/10]=1
  }
  if(!mask)return
  return indices=>{
    let end=0
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      if(mask[a]&&mask[b]&&mask[c])continue
      indices[end++]=a
      indices[end++]=b
      indices[end++]=c
    }
    return indices.subarray(0,end)
  }
}

function finishes({box,rod,build}){
  // Extend the transverse checkerboard down the narrow run and around the
  // corner. The original thresholds remain level with the cement in each room.
  box([3.545,3.94,-.001],[1.058,7.222,.014],white,0,checker)
  box([4.73,8.071,-.001],[3.436,1.04,.014],white,0,checker)
  box([5.236,2.93,-.004],[2.324,1.042,.014],white,0,checker)
  for(const [x,y,w,d] of [[4.067,4.594,.192,.823],[5.566,2.354,.846,.127],[6.413,2.91,.162,.938]])
    box([x,y,.004],[w,d,.009],black)
  box([3.55,3.94,2.901],[1.057,7.222,.014],white,0,plaster)
  box([4.68,8.071,2.873],[3.37,1.04,.096],white,0,plaster)
  box([5.2,2.93,2.901],[2.39,1.05,.014],white,0,plaster)
  function wall(x,y,w,d){
    box([x,y,1.993],[w,d,1.84],white,0,plaster)
    box([x,y,.587],[w+.008,d+.008,.929],tile,0,enamel)
    box([x,y,.062],[w+.014,d+.014,.123],black,.003)
    box([x,y,1.064],[w+.019,d+.019,.032],ivory,.006)
  }
  for(const [x,a,b] of [[3.024,3.411,7.481],[3.112,2.618,3.425],[3.112,.332,1.678],
    [4.009,.332,2.351],[4.009,3.464,4.077],[4.009,5.105,7.548]]){
    wall(x,(a+b)/2,.021,b-a)
  }
  wall(3.565,.343,.913,.027)
  wall(3.063,3.421,.091,.025)
  wall(5.26,3.438,2.177,.025)
  wall(4.59,2.421,.88,.024)
  wall(6.202,2.421,.264,.024)
  for(const [x,y] of [[3.125,3.438],[3.046,3.44],[4.186,3.415],[4.175,2.442]]){
    rod([x,y,.124],[x,y,1.059],.013,ivory)
  }
  // Painted reveals over the two doors, plus the shallow return at the high opening.
  for(const [y,h] of [[4.595,1.037],[2.91,1.119]]){
    box([4.014,y,2.52],[.019,h,.77],white,0,plaster)
    for(const side of [-1,1]){
      const v=y+side*(h*.5-.036)
      box([3.976,v,1.029],[.032,.067,2.06],white,.003)
      box([3.955,v,1.026],[.014,.013,2.067],ivory,.003)
    }
    box([3.976,y,2.063],[.035,h+.017,.077],white,.003)
  }
  box([3.122,2.14,2.51],[.034,.979,.817],white,0,plaster)
  for(const [y,d] of [[4.167,1.454],[6.896,1.151]])box([3.044,y,2.005],[.02,d,1.85],white,0,plaster)
  box([3.043,5.611,1.134],[.035,1.44,.092],ivory,.005)
  box([3.061,5.611,2.568],[.073,1.44,.686],white)
  box([3.038,5.611,1.692],[.013,1.44,1.072],0xc6c7ce,0,plaster)
  box([3.594,5.705,2.859],[.326,.204,.061],white,.01)
  box([3.594,5.705,2.824],[.267,.149,.014],0xf2e8d2,.004,led)
  build()
}

function notice(){
  return canvas(512,406,(c,w,h)=>{
    c.fillStyle='#151218';c.fillRect(0,0,w,h)
    c.strokeStyle='#c62543';c.lineWidth=17;c.strokeRect(25,25,w-50,h-50)
    c.fillStyle='#e5173d';c.beginPath();c.arc(256,155,99,0,2*PI);c.fill()
    c.fillStyle='#fffaff';c.fillRect(178,134,156,42)
    c.font='bold 67px Arial';c.textAlign='center';c.fillText('NO PASAR',256,339)
  })
}

// Local -Y runs along the leaf to the latch. The annex is closed on arrival.
// All glazing, fittings and the notice follow the same interactive hinge.
function serviceDoor({box,rod,oval,add,build},annex){
  const plank=(v,z,w,h,t=.042,color=white)=>box([0,-v,z],[t,w,h],color,.002)
  for(const v of [.047,.759])plank(v,1.018,.094,2.023)
  plank(.403,.582,.625,1.154)
  plank(.403,1.984,.646,.087)
  for(const [z,h] of [[.088,.154],[.497,.083],[1.106,.105]])plank(.403,z,.648,h,.056)
  for(const s of [-1,1]){
    for(const [z,h] of [[.288,.253],[.797,.515]]){
      for(const end of [-1,1]){
        box([s*.026,-.403+end*.299,z],[.023,.027,h+.023],white,.004)
        box([s*.026,-.403,z+end*h*.5],[.023,.621,.026],white,.004)
        box([s*.022,-.403+end*.278,z],[.014,.012,h-.032],tile,.002)
        box([s*.022,-.403,z+end*(h/2-.021)],[.014,.559,.011],tile,.002)
      }
    }
    rod([s*.022,-.749,.973],[s*.037,-.749,.973],.024,metal,steel,20)
    rod([s*.037,-.749,.973],[s*.079,-.749,.973],.012,metal,steel)
    oval([s*.083,-.749,.973],[.027,.031,.027],metal,steel)
    oval([s*.025,-.749,.897],[.005,.013,.021],0x4f4a45,steel)
    for(const z of [.24,1.04,1.813])rod([s*.025,0,z],[s*.025,0,z+.088],.008,metal,steel)
  }
  for(const v of [.099,.303,.503,.707])plank(v,1.549,.027,.794,.049)
  for(const z of [1.158,1.55,1.941])plank(.403,z,.616,.026,.048)
  box([0,-.403,1.552],[.011,.608,.784],annex?0x353235:0x59524f,0,pebbled)
  if(annex)add(new T.PlaneGeometry(.185,.147).rotateX(PI/2).rotateZ(-PI/2),[-.041,-.403,1.075],0xffffff,0,notice())
  build(null,annex?'annex':'front')
}

function wrapping(){
  return canvas(448,692,(c,w,h)=>{
    const red=c.createLinearGradient(0,0,0,498)
    red.addColorStop(0,'#a51330');red.addColorStop(.65,'#d01938');red.addColorStop(1,'#f9f2e4')
    c.fillStyle='#fff8ea';c.fillRect(0,0,w,h);c.fillStyle=red;c.fillRect(0,0,w,501)
    function snowflake(x,y,r){
      c.save();c.translate(x,y);c.scale(r,r)
      c.strokeStyle='#fff8ea';c.lineCap='round';c.lineWidth=.081
      for(let i=0;i<6;i++){
        c.rotate(PI/3);c.beginPath();c.moveTo(0,0);c.lineTo(0,.965)
        for(const s of [-1,1])for(const v of [.37,.59]){
          c.moveTo(0,v);c.lineTo(.23*s,v+.19)
        }
        c.stroke()
      }
      c.restore()
    }
    for(const row of [[20,85,79],[178,56,28],[358,31,77],[115,248,71],[281,192,116],[437,261,63],[187,371,53],[389,369,34],[21,355,42]])snowflake(...row)
    for(let i=0;i<73;i++){
      c.fillStyle='#fffbeb';c.beginPath();c.arc(i*137%448,17+i*i*7%392,2+i%6,0,2*PI);c.fill()
    }
    for(let i=0;i<6;i++){
      c.fillStyle=i%2?'#51795d':'#3e6d55'
      const y=476+i*29,r=32+i*16
      c.beginPath();c.moveTo(224,y);c.lineTo(224-r,y+63);c.lineTo(224+r,y+63);c.fill()
    }
    c.fillStyle='#c69953';c.font='44px Arial';c.fillText('★',203,480)
  })
}

function cartons({add,box,build}){
  const paper=wrapping()
  // Two cartons high at the ends and three in the middle.
  for(let j=0;j<10;j++){
    const y=5.679-j*.218,count=j<3||j===9?2:3
    for(let i=0;i<count;i++){
      const x=3.15+.004*sin(i*79+j),z=.173+i*.34
      const g=new T.BoxGeometry(.184,.214,.337)
      // Use height for V on all four sides and fold the red part over the lid.
      const {uv,position,normal}=g.attributes
      for(let u=0;u<uv.count;u++){
        if(normal.getZ(u))uv.setY(u,.55+.43*uv.getY(u))
        else uv.setXY(u,.5+(normal.getX(u)?position.getY(u)/.214:position.getX(u)/.184),.5+position.getZ(u)/.337)
      }
      add(g.rotateZ(.013*sin(4*i+j)),[x,y,z],0xfff8f5,0,paper)
      if(i===count-1){
        box([x,y,z+.169],[.002,.212,.002],0x90243a)
        box([x,y+.01,z+.17],[.019,.049,.002],0x531b25,.001)
      }
    }
  }
  build()
}

function crate({box},x,y,z,w,d,h,color){
  box([x,y,z+.009],[w,d,.018],color)
  for(const s of [-1,1]){
    for(const a of [-1,1])box([x+s*(w/2-.009),y+a*(d/2-.009),z+h/2],[.018,.018,h],color)
    for(const b of [.031,h*.54,h-.062,h-.011]){
      box([x,y+s*d/2,z+b],[w+.013,.012,.013],color)
      box([x+s*w/2,y,z+b],[.012,d+.012,.013],color)
    }
    for(let i=1;i<18;i++)box([x+w*(i/18-.5),y+s*(d/2-.003),z+h*.414],[.009,.009,h*.796],color)
    for(let i=1;i<11;i++)box([x+s*(w/2-.003),y+d*(i/11-.5),z+h*.414],[.009,.009,h*.796],color)
    for(const a of [-1,1]){
      box([x+a*w*.341,y+s*(d/2-.004),z+h-.036],[w*.31,.009,.046],color)
      box([x+s*(w/2-.004),y+a*d*.341,z+h-.036],[.009,d*.31,.046],color)
    }
  }
}

function bend(f,scene,home,unit){
  const {box,add,rod,lathe,build}=f
  // The blue panel and the corner are visible from both arms of the passage.
  const display=home.keyDisplay=canvas(420,142,c=>{
    c.fillStyle='#071f9b';c.fillRect(0,0,420,142)
    c.fillStyle='#b9d6ff';c.font='bold 47px Consolas,monospace'
    c.fillText('LACRIPTA',14,57);c.fillText('DIC 15/26 03:54p',14,119,391)
  })
  box([4.922,2.467,1.308],[.178,.057,.222],white,.009)
  box([4.922,2.496,1.362],[.169,.009,.099],black,.005)
  add(new T.PlaneGeometry(.149,.057).rotateX(PI/2).rotateZ(PI),[4.922,2.502,1.372],0xffffff,led,display)
  box([4.922,2.498,1.25],[.168,.011,.101],0xeeeae2,.005)
  for(let i=0;i<7;i++)rod([4.967-.015*i,2.501,1.326],[4.967-.015*i,2.505,1.326],.003,i<2?0x64da34:0x666973,i<2?led:0,8)
  const x=4.777,y=3.289
  let top
  for(const z of [.006,.24,.474]){
    const lower=top
    top=rack(scene,home,unit('Cajón de vasos'),crate,x,y,z,.468,.257,.231,0x45494e)
    if(lower){
      const above=top
      lower.covered=()=>above.group.position.distanceToSquared(above.home)<.04&&lower.mode==='home'
    }
  }
  const glass=tumblerFactory(scene,home)
  for(let i=0;i<6;i++)for(let j=0;j<3;j++){
    const item=glass(x-.182+i*.073,y-.075+j*.075,.493)
    top.pack(item,item.home.clone().sub(top.home),true)
  }
  for(let i=0;i<4;i++){
    const z=i*.046
    lathe([4.367,3.287,z],[[0,0],[.101,.004],[.126,.422],[.135,.426],[.135,.452],[.121,.452],[.096,.022],[0,.018]],0x211f23,0,22)
  }
  // Scuffs along the worn sill and scraps of striped packing tape.
  for(let j=0;j<2;j++){
    const y=3.348+j*.033
    box([6.283,y,1.01],[.008,.032,1.76],0xd9b448)
    for(let i=0;i<15;i++)box([6.277,y,.187+i*.114],[.005,.032,.041],black)
  }
  box([6.412,2.916,.008],[.141,.918,.016],0x645d5d,.003)
  build()
}

function pantry(f,scene,home,unit){
  const {box,rod,tube,lathe,build}=f
  box([5.251,.998,.001],[2.148,1.319,.007],0x676266,0,aged)
  box([5.253,1.966,.001],[2.148,.617,.007],0x676266,0,aged)
  for(const [x,y,w,d] of [[5.244,.353,2.15,.038],[6.316,1.303,.029,1.89],[4.191,1.306,.029,1.91]]){
    box([x,y,1.44],[w,d,2.876],0xd8d2c7,0,aged)
    box([x,y,1.191],[w+.019,d+.019,.596],tile,0,enamel)
    box([x,y,1.495],[w+.021,d+.021,.018],black)
  }
  for(const [x,y,w,d] of [[5.248,.593,2.111,.454],[6.104,1.519,.424,1.395]]){
    box([x,y,.85],[w,d,.094],tile,.004,enamel)
    box([x,y,.893],[w+.008,d+.008,.013],black,.003)
    box([x,y,.905],[w,d,.012],tile,0,enamel)
  }
  for(let i=0;i<10;i++){
    soda(scene,home,4.283+.113*i,.477,.912,i)
    if(i%4!==3)soda(scene,home,4.341+.111*i,.632,.912,i+3,i%3===0)
  }
  for(let i=0;i<5;i++)soda(scene,home,6.16,1.544+.126*i,.912,5+i)
  rack(scene,home,unit('Cajón negro'),crate,5.663,.604,.912,.418,.29,.173,black)
  box([6.099,1.187,.915],[.324,.481,.012],0x797976,.004,steel)
  box([6.101,1.192,.924],[.279,.43,.009],0x302e2e,.004)
  tube([[6.28,1.192,1.125],[6.219,1.192,1.125],[6.207,1.192,1.089]],.013,metal,steel)
  rod([6.244,1.146,1.146],[6.244,1.235,1.146],.008,metal,steel)
  for(const [x,y] of [[4.476,.606],[5.025,.606],[4.487,1.312]]){
    rack(scene,home,unit('Cajón verde'),crate,x,y,.005,.465,.358,.309,0x567536)
  }
  for(let i=0;i<6;i++)soda(scene,home,5.38+i*.131,.55,.005,i+1,true)
  lathe([4.402,1.087,.005],[[0,0],[.112,0],[.116,.24],[.099,.31],[.043,.37],[.043,.41],[0,.41]],0x647d8f)
  rod([4.402,1.087,.417],[4.402,1.087,.445],.044,0x25538e)
  build()
}

function foldedBoards({box,build}){
  // Only the furniture visible from the end of the return, clear of the aisle.
  for(const x of [7.35,7.958]){
    for(let i=0;i<6;i++)box([x-.238+.094*i,.548,.914],[.088,.044,1.813],i%2?0xb27b51:0x98664a,.003,walnut)
    for(const z of [.127,1.662])box([x,.577,z],[.556,.048,.092],0x94633e,.004,walnut)
    for(const s of [-1,1])box([x+s*.194,.621,.908],[.058,.039,1.61],0x996345,.004,walnut)
  }
  box([7.565,.712,.693],[.839,.079,1.376],0x36363c,.012)
  build()
}

// Two returns of the same joinery above the narrow table. Work in the
// plane of each sash so the outer casing, beads and stool share a profile.
function cornerWindows({box,build}){
  for(const side of [false,true]){
    const mid=side?9.255:5.13,w=side?.834:1.58
    const near=side?6.407:8.66
    function trim(u,v,z,width,depth,h,paint=white){
      if(side)box([near+v,mid+u,z],[depth,width,h],paint,.002)
      else box([mid+u,near+v,z],[width,depth,h],paint,.002)
    }
    const low=side?1.066:1.10,top=side?2.133:2.101
    for(const s of [-1,1]){
      const d=s*.092
      for(const a of [-1,1]){
        trim(a*(w/2-.013),d,(top+low)/2,.059,.04,top-low)
        trim(a*(w/2+.009),s*.114,(top+low)/2,.012,.009,top-low,ivory)
      }
      trim(0,d,top+.016,w+.037,.04,.042)
      trim(0,s*.114,top+.024,w+.037,.009,.012,ivory)
      trim(0,s*.072,1.602,w-.08,.04,.047)
      if(!side)for(const u of [-.385,0,.385])
        trim(u,s*.058,1.601,.043,.047,.996)
    }
    trim(0,0,low-.019,w+.074,.258,.043)
    trim(0,0,low-.051,w+.034,.211,.021,ivory)
  }
  build()
}

export function lowerPassage(scene,home){
  const unit=(name,origin=[0,0,0])=>fixture(scene,home,'Pasillo · '+name,origin,0,12,[1,1,1],[1,1,1],shader)
  finishes(unit('damero y arrimaderos'))
  serviceDoor(unit('puerta vidriada del anexo',[4.095,4.996,0]),true)
  serviceDoor(unit('puerta de la despensa',[5.157,2.34,0]),false)
  cartons(unit('cajas navideñas'))
  bend(unit('vasos y teclado'),scene,home,unit)
  pantry(unit('despensa de bebidas'),scene,home,unit)
  foldedBoards(unit('tableros del cuarto delantero'))
  cornerWindows(unit('ventanas de la esquina'))
}
