import * as T from 'three'
import {canvas} from './fittings'
import {uvMap} from './prints'
import {seed} from './artwork'

const pi=Math.PI,metal=25,curb=26,cast=27,print=28,iron=0x4d4a46

// Enamel signs and stamped cast iron share one sheet and the existing
// street material. The margin around the artwork keeps mip levels clean.
export function streetSigns(){
  return canvas(1024,512,g=>{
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
  const random=seed(431)
  const plate=(x,y,w,h)=>uvMap(new T.PlaneGeometry(),1024,512,[x,y,x+w,y+h])
  const name=plate(4,4,752,175),sticker=plate(6,207,488,239)
  const turn=a=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),a)
  // Name plates face the visitor coming down either side of the block.
  const sign=name.rotateX(pi/2)
  for(const [x,s] of [[-10,1],[21,-1]]){
    const y=-7.125
    box(x+s*.134,y,2.945,.05,1.49,.37,0x26292b,metal)
    for(const z of [2.848,3.045])box(x,y,z,.224,.222,.034,0x555352,metal)
    add(sign,[x+s*.162,y,2.945],[1.476,1,.352],0xffffff,print,turn(s*pi/2))
  }
  sticker.rotateX(pi/2)
  add(sticker,[-1.885,-17.8,.76],[.76,1,.36],0xffffff,print,turn(pi/2))
  add(plate(781,15,227,141).rotateX(pi/2),[-2.32,-17.15,.51],[.37,1,.195],0xffffff,print,turn(pi))
  flush('Villanueva · carteles')

  // The old street-edge strips reach y = -9.684. The granite curb has a
  // continuous bevel over them and drops to a narrow line of gutter stones.
  const profile=new T.Shape()
  profile.moveTo(.11,-.14)
  for(const [z,y] of [[.007,-.14],[.022,-.125],[.022,.14],[-.11,.14]])profile.lineTo(-z,y)
  profile.closePath()
  const edge=new T.ExtrudeGeometry(profile,{bevelEnabled:false,depth:1}).rotateY(pi/2).translate(-.5,0,0)
  for(let i=-4;i<=4;i++){
    const x=i*21-9.5
    box(x,-14.32,-.182,21,9.41,.21,0x7d7a76,4)
    box(x,-20.91,-.068,21,3.68,.22,0xbebbb6,5)
    box(x,-7.57,-.085,21,3.82,.21,0xc5bfb5,5)
    for(const s of [-1,1]){
      const near=s===1,y=near?-9.58:-19.085
      add(edge,[x,y,near?0:.021],[21,1,1],0x9a948d,curb,turn(near?0:pi))
      box(x,y-s*.255,-.096,21,.234,.047,0x69665f,29)
    }
    flush('Villanueva · adoquines y baldosas')
  }
  // Storm grates, shut-off covers and iron inspection lids are flush
  // with the pavement. The open centre of each grate reads dark at night.
  for(const [x,y] of [[-14.2,-9.927],[2.83,-9.927],[19.3,-9.927],[-5.4,-18.74],[7.77,-18.74]]){
    box(x,y,-.076,.845,.369,.016,0x232321)
    for(const s of [-1,1]){
      box(x+s*.411,y,-.066,.028,.37,.014,iron,metal)
      box(x,y+s*.17,-.066,.794,.025,.014,iron,metal)
    }
    for(let j=-7;j<=7;j++)box(x+.052*j,y,-.066,.023,.319,.011,0x716960,metal)
    box(x,y,-.064,.812,.026,.012,iron,metal)
  }
  const badge=plate(544,229,452,208)
  for(const x of [-7.81,3.28,9.99,18.07]){
    box(x,-6.46,.021,.452,.32,.006,0x4c4642)
    box(x,-6.46,.024,.43,.292,.004,0x868077,metal)
    add(badge,[x,-6.46,.027],[.295,.135,1],0xa39c8f,print)
    for(const s of [-1,1])box(x+s*.178,-6.46,.027,.013,.061,.004,0x262521)
  }
  const lid=new T.CylinderGeometry(1,1,1,40).rotateX(pi/2)
  for(const [x,y,z] of [[-7.29,-13.57,-.077],[5.5,-12.95,-.077],[28.17,-13.32,-.077],
    [7.54,-8.53,.02],[-2.8,-7.94,.02],[12.3,-19.93,.042]]){
    const r=z<0?.36:.26
    add(lid,[x,y,z-.004],[r,r,.017],0x312e2a)
    add(lid,[x,y,z+.002],[.926*r,.926*r,.012],0x635e58,cast,turn(random()*pi))
  }
  flush('Villanueva · desagües y tapas de fundición')
}
