import * as T from 'three'
import {logGeometry} from './woodpile'

const tau=2*Math.PI
const p=(x,y,z)=>[2.56+x,26.57+y,1.35+z]

function tileUV(g,tile,u=0,v=0,width=1,height=1){
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(tile%2+.012+.976*(u+width*uv.getX(i)))*.5,
      (1-Math.floor(tile/2)+.012+.976*(v+height*uv.getY(i)))*.5)
  }
  return g
}

export function brazier({add,rod,box,barrier},rand,{wood,brazier:atlas}){
  const iron=0x51443c
  barrier(p(0,0,.48),p(0,0,.48),.414)
  barrier(p(-.56,-.17,.66),p(-.56,.17,.66),.071)
  for(let i=0;i<4;i++){
    const a=tau*(i+.5)/4,dx=Math.cos(a),dy=Math.sin(a)
    rod(p(.296*dx,.296*dy,.001),p(.281*dx,.281*dy,.48),.018,iron,0,12,'chain')
  }
  const profile=[[0,.382],[.165,.387],[.276,.409],[.345,.449],[.395,.49],
    [.407,.518],[.415,.668],[.416,.681],[.409,.683],[.406,.675],[.397,.529],[.372,.498],[.26,.447],[0,.425]]
  const bowl=new T.LatheGeometry(profile.map(pt=>new T.Vector2(...pt)),96).rotateX(Math.PI/2)
  // Keep the patina at the same physical scale around the circumference.
  const uv=bowl.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setY(i,(bowl.attributes.position.getZ(i)-.382)*2.7)
  add(bowl,p(0,0,0),0xd2c1ae,0,atlas,'rusted-bowl')
  for(const [r,h] of [[.414,.678],[.405,.516]]){
    add(tileUV(new T.TorusGeometry(r,.005,8,96),2),p(0,0,h),0xab9281,0,atlas)
  }
  // Two flat straps carry the pale side board. Bolt heads and washers sit proud of the shell.
  for(const s of [-1,1]){
    box(p(-.492,s*.182,.651),[.335,.009,.024],iron,0,.002)
    box(p(-.38,s*.182,.62),[.011,.028,.079],iron,0,.003)
  }
  const board=new T.BoxGeometry(.155,.407,.019)
  add(tileUV(board,1,.05,.09,.84,.8),p(-.593,0,.671),0xf8eddd,0,wood,'washed-board')
  for(const s of [-1,1])rod(p(-.593,s*.18,.678),p(-.593,s*.18,.682),.005,iron,0,12)
  for(let i=0;i<10;i++){
    const a=i*tau/10+.11,c=Math.cos(a),s=Math.sin(a)
    rod(p(.408*c,.408*s,.586),p(.419*c,.419*s,.586),.016,iron,0,20,'chain')
    rod(p(.417*c,.417*s,.586),p(.431*c,.431*s,.586),.011,0x7d6d5c,0,6,'chain')
  }
  for(const s of [-1,1]){
    rod(p(s*.191,-.36,.635),p(s*.191,-.389,.635),.012,iron,0,12,'chain')
    add(new T.TorusGeometry(.017,.0048,8,18).rotateX(Math.PI/2),p(s*.191,-.393,.63),0x776960,0,null,'chain')
  }
  for(let i=0;i<17;i++){
    const t=i/8-1
    const link=new T.TorusGeometry(.0116,.0037,7,16).scale(1.53,1,1)
    link.rotateX(i%2?.45:1.49).rotateY(-.72*t).rotateZ(.34*t)
    add(link,p(.188*t,-.431+.037*t*t,.547+.077*t*t),i%3?0x716f6a:0x615d56,0,null,'chain')
  }

  // Uneven ember bed drops below the lip at the perimeter.
  const bed=new T.LatheGeometry([[.001,.687],[.09,.686],[.19,.677],[.29,.655],
    [.36,.626],[.398,.596]].map(pt=>new T.Vector2(...pt)),64).rotateX(Math.PI/2)
  const pos=bed.attributes.position
  for(let i=0;i<pos.count;i++)bed.attributes.uv.setXY(i,.5+pos.getX(i)*1.23,.5+pos.getY(i)*1.23)
  add(tileUV(bed,1),p(0,0,0),0xf2ded6,0,atlas,'hot-coal')
  for(let i=0;i<82;i++){
    const a=rand()*tau,r=.368*Math.sqrt(rand()),size=.023+.027*rand()
    const g=new T.DodecahedronGeometry(1,0).scale(size*(1.05+rand()*.8),size*.70,size*(.40+rand()*.41))
    const patch=.10+rand()*.16
    tileUV(g,rand()<.72?1:3,rand()*(1-patch),rand()*(1-patch),patch,patch)
    g.rotateY(rand()*.55-.27).rotateZ(rand()*tau)
    add(g,p(r*Math.cos(a),r*Math.sin(a),.694-.59*r*r+rand()*.024),0xf2dfd1,0,atlas,'hot-coal')
  }
  function split(x,y,h,axis,radius,arc,roll,charred){
    const log=logGeometry(rand,axis,radius,arc,roll,charred)
    add(log.body,p(x,y,h),charred?0x99857b:0xcbac91,0,wood,'hearth-split')
  }
  for(const [x,y,h,axis,r] of [[-.29,-.14,.637,[.29,-.085,.014],.049],
    [.026,-.257,.645,[.27,.115,.043],.055],[-.28,.14,.636,[.18,.112,.014],.052]]){
    const charcoal=logGeometry(rand,axis,r,tau,.93,true,true)
    const uv=charcoal.body.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,.55+uv.getX(i)*.76,.53+(uv.getY(i)-.5)*.62)
    add(charcoal.body,p(x,y,h),0xd8c6be,0,atlas,'hot-coal')
    add(charcoal.ends,p(x,y,h),0x493c37,0,wood)
  }
  split(-.17,-.22,.650,[.22,.36,.068],.106,3.65,-.6,true)
  split(.195,-.23,.645,[-.07,.33,.11],.118,3.45,-1.80,false)
  split(-.10,-.29,.634,[.138,.21,.051],.088,2.90,1.5,false)
  const crown=logGeometry(rand,[.538,.093,-.056],.162,tau,1.13,true,true)
  add(crown.body,p(-.28,.006,.743),0xc8c7c3,0,atlas,'burning-bark')
  add(crown.ends,p(-.28,.006,.743),0x958478,0,wood,'hearth-split')
}
