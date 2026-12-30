import * as T from 'three'
import {canvas} from './fittings'
import {uvMap} from './prints'
import {zabala,garcia,kerb,opposite,binY,streetEnd} from './street-layout.js'

const pi=Math.PI,metal=25,curb=26,cast=27,print=28,iron=0x4d4a46

// Enamel signs and stamped cast iron share one sheet and the existing
// street material. The margin around the artwork keeps mip levels clean.
export function streetSigns(){
  return canvas(1024,1024,g=>{
    g.textAlign='center'
    g.fillStyle='#ecece5'
    g.fillRect(0,520,1024,96)
    g.fillStyle='#504834'
    g.font='bold 62px Arial'
    g.fillText('UNIVERSIDAD DE BELGRANO',512,589)
    g.fillStyle='#fff'
    g.fillRect(0,640,594,124)
    g.fillStyle='#233978'
    g.font='bold 87px Arial'
    g.fillText('PARK ZONE',298,731)
    g.fillStyle='#b42527'
    g.fillRect(640,640,374,128)
    g.fillStyle='#fff'
    g.font='bold 108px Arial'
    g.fillText('PARE',827,745)
    for(const [x,title] of [[0,'Zabala'],[505,'Teodoro García']]){
      g.fillStyle='#292928'
      g.fillRect(x,797,494,100)
      g.fillStyle='#fff'
      g.font='bold 54px Arial'
      g.fillText(title,x+247,865)
    }
    g.fillStyle='#d76141'
    g.fillRect(0,912,1024,96)
    for(let i=0;i<22;i++){
      g.fillStyle=['#f1bf4c','#99b753','#ed8852','#83a6a8'][i%4]
      g.fillRect(100+i*38,912,38,35+(i*19)%61)
    }
    g.font='bold 57px Arial'
    g.fillStyle='#182835'
    g.fillText('60 AÑOS   ·   UNIVERSIDAD DE BELGRANO',512,981,790)
    for(const x of [0,924]){
      g.fillStyle='#e9e7de'
      g.fillRect(x,912,100,96)
      g.fillStyle='#17212d'
      g.font='bold 67px Arial'
      g.fillText('UB',x+50,983,94)
    }
    g.fillStyle='#faf6e6'
    g.fillRect(0,763,560,31)
    g.fillStyle='#8b1410'
    g.font='bold 29px Arial'
    g.fillText('PROHIBIDO ESTACIONAR',280,789,532)
    g.textAlign='start'
    g.fillStyle='#252b30';g.fillRect(0,0,1024,512)
    g.strokeStyle='#f4eadb';g.lineWidth=4
    g.beginPath();g.roundRect(13,13,734,156,13);g.stroke()
    g.fillStyle='#fff9ed';g.font='bold 118px Arial'
    g.fillText('Villanueva',76,133)
    g.fillStyle='#e2b35e';g.fillRect(82,32,142,6)
    g.fillStyle='#343b3d';g.fillRect(0,200,500,272)
    g.fillStyle='#fff6dc';g.fillRect(24,230,448,4)
    g.font='bold 70px Arial';g.fillText('BASURA',24,325)
    g.font='bold 34px Arial';g.fillText('NO RECICLABLE',26,382)
    g.fillStyle='#e9b54b';g.fillRect(24,410,448,10)
    g.fillStyle='#fff6dc'
    g.fillRect(372,275,99,13);g.fillRect(398,260,46,12)
    g.fill(new Path2D('M379 298L464 298L453 382L390 382Z'))
    g.fillStyle='#343b3d'
    for(let i=0;i<3;i++)g.fillRect(402+i*16,310,6,57)
    g.fillStyle='#d0c9b9';g.fillRect(540,224,463,217)
    g.fillStyle='#454341';g.lineWidth=8;g.strokeStyle='#454341'
    g.strokeRect(556,240,431,185)
    g.textAlign='center';g.font='bold 59px Arial';g.fillText('AGUA',772,316)
    g.font='bold 40px Arial';g.fillText('BUENOS AIRES',772,380)
    g.fillStyle='#ebd7ae';g.fillRect(779,12,231,149)
    g.fillStyle='#27313a';g.font='bold 53px Consolas';g.fillText('BA 028',895,84)
    for(let j=0;j<47;j++)g.fillRect(802+j*4,97,1+j%3,35)
  })
}

export function streetFloor({box,add,flush}){
  const plate=(x,y,w,h)=>uvMap(new T.PlaneGeometry(),1024,1024,[x,y,x+w,y+h])
  const name=plate(4,4,752,175),sticker=plate(6,207,488,239)
  const turn=a=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),a)
  // Name plates face the visitor coming down either side of the block.
  const sign=name.rotateX(pi/2)
  for(const [x,s] of [[-55,1],[138,-1]]){
    const y=-7.125
    box(x+s*.134,y,2.945,.05,1.49,.37,0x26292b,metal)
    for(const z of [2.848,3.045])box(x,y,z,.224,.222,.034,0x555352,metal)
    add(sign,[x+s*.162,y,2.945],[1.476,1,.352],0xffffff,print,turn(s*pi/2))
  }
  add(plate(0,763,560,31).rotateX(pi/2),[-18.409,-19.19,.73],[.94,1,.29],0xffffff,print,turn(-pi/2))
  const disc=new T.CircleGeometry(.327,32).rotateY(-pi/2)
  add(disc,[-25.36,-8.85,2.41],[1,1,1],0x24458d)
  for(const z of [2.25,2.41,2.57])box(-25.415,-8.85,z,.021,.21,.044,0xffffff)
  box(-25.414,-8.751,2.41,.018,.054,.36,0xffffff)
  sticker.rotateX(pi/2)
  add(sticker,[-1.885,binY,.76],[.76,1,.36],0xffffff,print,turn(pi/2))
  add(plate(781,15,227,141).rotateX(pi/2),[-2.32,binY+.65,.51],[.37,1,.195],0xffffff,print,turn(pi))
  flush('Villanueva · carteles')

  // The old street-edge strips reach y = -9.684. The granite curb has a
  // continuous bevel over them and drops to a narrow line of gutter stones.
  const profile=new T.Shape()
  profile.moveTo(.11,-.14)
  for(const [z,y] of [[.007,-.14],[.022,-.125],[.022,.14],[-.11,.14]])profile.lineTo(-z,y)
  profile.closePath()
  const edge=new T.ExtrudeGeometry(profile,{bevelEnabled:false,depth:1}).rotateY(pi/2).translate(-.5,0,0)
  // The 2608 axis ends at a T on Zabala and at an oblique crossing on García.
  // Use a continuous foundation underneath the pavement and the garden strips.
  box(75,-59.2,-.47,422,106.8,.48,0x8d897d,1)
  box(-68,38,-.47,136,88,.48,0x8d897d,1)
  box(148.25,38,-.47,275.5,88,.48,0x8d897d,1)
  box(43,-14.69,-.195,210,10.43,.236,0x7d7a76,4)
  for(const s of [1,-1]){
    const near=s===1,y=near?kerb:opposite,z=near?.02:.041
    const a=zabala+5.28,b=streetEnd(y)-5.25,w=b-a,x=(a+b)/2
    const depth=near?3.78:3.13
    // Continue behind the site boundary into recessed ground-floor entries.
    if(near)for(const [l,r] of [[a,0],[10.45,b]])box((l+r)/2,-1.38,-.102,r-l,9,.215,0x978f84,5)
    else box(x,-32.05,-.088,w,18,.24,0x9f9482,5)
    box(x,y+s*depth/2,z-.11,w,depth,.22,near?0xc5bfb5:0xbebbb6,5)
    add(edge,[x,y,z-.02],[w,1,1],0x9a948d,curb,turn(near?0:pi))
    box(x,y-s*.255,-.096,w,.234,.047,0x69665f,29)
    for(const u of [a+3,b-3,1.7,74]){
      box(u,y,z+.006,5.74,.216,.009,0xcf9e3a,1)
    }
    flush('Villanueva · cordón y vereda')
  }
  for(const [x,angle] of [[zabala,0],[garcia,Math.atan(.36)]]){
    const cross=(a,b,z,w,d,h,color,k=1)=>box(x+a*Math.cos(angle)-b*Math.sin(angle),
      -14.37+a*Math.sin(angle)+b*Math.cos(angle),z,w,d,h,color,k,turn(angle))
    cross(0,0,-.18,10.65,140,.223,0x635f5a)
    for(const side of [1,-1]){
      for(const s of [-1,1]){
        cross(7*side,s*38,-.083,3.58,60,.188,0xb5ab9a,5)
        cross(5.38*side,s*38,.015,.24,60,.055,0xd6a23e)
        if(side===1)for(let j=-4;j<=4;j++)cross(j*1.05,s*7.3,-.061,.51,2.65,.018,0xe6e1cb)
      }
    }
    if(x===garcia)cross(3.95,0,-.063,1.35,94,.023,0x687f6e)
    const u=x===zabala?-55:138
    add(plate(x===zabala?0:505,797,494,100).rotateX(pi/2),[u,-7.27,2.54],[1.47,1,.32],0xffffff,print)
    flush(x===zabala?'Cruce · Zabala':'Cruce · Teodoro García')
  }
  for(let i=-4;i<=4;i++){
    const y=-14.64+i*1.06
    box(-58.8,y,-.065,2.67,.52,.014,0xe7e1d6)
  }
  const stop=new T.CircleGeometry(.43,8,pi/8).rotateX(pi/2)
  box(141.07,-20.61,1.36,.074,.074,2.72,0x999995,metal)
  add(stop,[141,-20.61,2.53],[1,1,1],0xf3ebda,1,turn(-pi/2))
  add(stop,[140.99,-20.61,2.53],[.92,1,.92],0xb42527,0,turn(-pi/2))
  add(plate(640,640,374,128).rotateX(pi/2),[140.977,-20.61,2.53],[.565,1,.196],0xffffff,print,turn(-pi/2))
  flush('Sendas peatonales y PARE')
  // Storm grates, shut-off covers and iron inspection lids are flush
  // with the pavement. The open centre of each grate reads dark at night.
  for(const [x,y] of [[-51,-9.92],[74.8,-9.92],[132.8,-9.92],[116.55,-19.56],[-14.2,-9.927],[2.83,-9.927],[26.58,-9.927],[-5.4,-19.56],[7.77,-19.56]]){
    box(x,y,-.076,.845,.369,.016,0x232321)
    for(const s of [-1,1]){
      box(x+s*.411,y,-.066,.028,.37,.014,iron,metal)
      box(x,y+s*.17,-.066,.794,.025,.014,iron,metal)
    }
    for(let j=-7;j<=7;j++)box(x+.052*j,y,-.066,.023,.319,.011,0x716960,metal)
    box(x,y,-.064,.812,.026,.012,iron,metal)
  }
  const badge=plate(544,229,452,208)
  for(const x of [-38.72,-7.81,3.28,9.99,18.07,49.32,57.17,77.88,90.29,104.48,130.18]){
    box(x,-6.46,.021,.452,.32,.006,0x4c4642)
    box(x,-6.46,.024,.43,.292,.004,0x868077,metal)
    add(badge,[x,-6.46,.027],[.295,.135,1],0xa39c8f,print)
    for(const s of [-1,1])box(x+s*.178,-6.46,.027,.013,.061,.004,0x262521)
  }
  const lid=new T.CylinderGeometry(1,1,1,40).rotateX(pi/2)
  for(const [x,y,z] of [[-7.29,-13.57,-.077],[5.5,-12.95,-.077],[28.17,-13.32,-.077],[73.26,-15.84,-.077],[146.2,-16.6,-.069],
    [7.54,-8.53,.02],[-2.8,-7.94,.02],[12.3,-20.33,.042]]){
    const r=z<0?.36:.26
    add(lid,[x,y,z-.004],[r,r,.017],0x312e2a)
    add(lid,[x,y,z+.002],[.926*r,.926*r,.012],0x635e58,cast,turn(((x+y)%1)*pi))
  }
  flush('Villanueva · desagües y tapas de fundición')
}
