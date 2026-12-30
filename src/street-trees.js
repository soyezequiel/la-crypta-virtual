import {entranceTree} from './villa-1365-tree.js'
import {deciduous} from './villa-winter'
import {streetTrees} from './street-layout.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {seed} from './artwork'

const pi=Math.PI,tau=2*pi,up=new T.Vector3(0,1,0)
const leaf=6,bark=9,soil=18,palmBark=19,blade=20
const green=[0x778e41,0x567c43,0x6a8430,0x708143,0x466b37]

// A cluster of small leafy shoots. A few twigs break the silhouette while the
// denser centre keeps its coverage as the mip level increases down the block.
export function canopy(){
  const rand=seed(4164),c=document.createElement('canvas')
  c.width=c.height=512
  const g=c.getContext('2d')
  g.translate(256,256)
  const shape=new Path2D('M0 0Q-8 -12 1 -23Q9 -9 0 0Z')
  const fold=new Path2D('M0 0Q-8 -12 1 -23L0 0Z')
  for(let i=0;i<103;i++){
    const a=i*2.4,r=(26+rand()*163)*(1+.092*Math.sin(a*3)+.074*Math.sin(a*5))
    const x=r*Math.sin(a),y=r*Math.cos(a),hue=122+rand()*64-y*.14
    if(i%3===0){
      g.strokeStyle='#674837';g.lineWidth=1.47
      g.beginPath();g.moveTo(x*.25,y*.25);g.quadraticCurveTo(x*.5+15,y*.5-8,x,y);g.stroke()
    }
    for(let j=0;j<23;j++){
      const t=j*2.4+rand(),d=37*rand(),size=.5+.46*rand()
      const l=Math.round(hue+rand()*52)
      g.save()
      g.translate(x+d*Math.cos(t),y+d*Math.sin(t));g.rotate(t+pi/2+rand()-.53)
      g.scale(size*(.73+.52*rand()),size)
      g.fillStyle='rgb('+l+','+l+','+Math.round(l*.89)+')'
      g.fill(shape)
      g.fillStyle='rgba(24,46,24,.25)'
      g.fill(fold);g.restore()
    }
  }
  return new T.CanvasTexture(c)
}

// Three short sprays fan out from each twig. Cross their axes so the
// silhouette stays full from the balcony as well as from the pavement.
function bough(){
  const planes=[[.78,.74,0,0,.098,-.051,.025],[.69,.78,1.47,-.21,-.092,-.063,.041],
    [.72,.73,-.29,1.34,-.024,.12,-.067]]
  return mergeGeometries(planes.map(([w,h,yaw,pitch,dx,dy,dz])=>{
    const g=new T.PlaneGeometry(w,h,3,2),v=g.attributes.position
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),y=v.getY(i)
      v.setZ(i,.041-.31*x*x-.42*y*y+.34*x*y)
    }
    g.computeVertexNormals()
    return g.rotateY(yaw).rotateX(pitch).translate(dx,dy,dz)
  }))
}

function bole(){
  const g=new T.CylinderGeometry(.78,1,1,16,8,true),v=g.attributes.position
  for(let i=0;i<v.count;i++){
    const h=v.getY(i)+.5,a=tau*g.attributes.uv.getX(i)
    const flare=(1-h)**8*(.79+.33*Math.cos(6*a))
    const r=1+flare+.072*Math.sin(5*a+.73*h)-.41*h**6
    v.setXYZ(i,v.getX(i)*r+.18*Math.sin(h*tau),h-.5,v.getZ(i)*r+.12*Math.sin(h*pi))
  }
  g.computeVertexNormals()
  return g
}

function dryLeaf(){
  const g=new T.PlaneGeometry(1,1,5,2)
  const v=g.attributes.position
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i)
    v.setXYZ(i,x,y*(1.01-3.95*x*x)+.077*Math.sin(7*x),x*x*.26-Math.abs(y)*.077)
  }
  g.computeVertexNormals()
  return g
}

// The rachis and its two rows of narrow, drooping leaflets are one mesh.
function frond(){
  const points=[],indices=[]
  function point(t,u){
    points.push(t,u,t*(.71-.84*t)-Math.abs(u)*.71)
    return points.length/3-1
  }
  for(let i=0;i<25;i++){
    const t=i/25
    const k=point(t,-.006)
    point(t,.006);point(t+.04,-.006);point(t+.04,.006)
    indices.push(k,k+2,k+1,k+1,k+2,k+3)
    if(i<3)continue
    for(const sign of [-1,1]){
      const span=sign*.185*Math.sin(pi*t)**.77
      const j=point(t,0)
      point(t+.035,0);point(t+.061,span*.52);point(t+.094,span*.52);point(t+.145,span)
      indices.push(j,j+1,j+2,j+2,j+1,j+3,j+2,j+3,j+4)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.BufferAttribute(new Float32Array(points.length/3*2),2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function createTrees({add,box,flush,shade}){
  const limbs=new T.CylinderGeometry(.66,1,1,8,1,true)
  const trunk=bole(),spray=bough(),pinnae=frond()
  const fallen=dryLeaf()
  function wood(a,b,r,shape=limbs,kind=bark){
    const v=b.clone().sub(a),l=v.length(),extend=shape===limbs?r*.69:0
    const rot=new T.Quaternion().setFromUnitVectors(up,v.normalize())
    add(shape,a.clone().lerp(b,.5).toArray(),[r,l+extend,r],0x766252,kind,rot)
  }
  function bed(base,r,rand){
    const {x,y,z}=base
    box(x,y,z,1.79,1.21,.006,0x765537,soil)
    for(const s of [-1,1]){
      box(x+.89*s,y,z+.006,.045,1.26,.042,0x9b9287,1)
      box(x,y+.61*s,z+.006,1.79,.043,.042,0x9b9287,1)
    }
    const scatter=seed(Math.round(28773*x))
    for(let i=0;i<6;i++){
      const a=(i+scatter()*.54)*tau/6,dx=Math.cos(a),dy=Math.sin(a)
      const start=base.clone().add(new T.Vector3(dx*r*.57,dy*r*.57,r*1.49))
      const bend=base.clone().add(new T.Vector3(dx*.28,dy*.25,.035+scatter()*.032))
      const knee=base.clone().add(new T.Vector3(.44*dx-.08*dy,.32*dy+.07*dx,.024-scatter()*.053))
      wood(start,bend,r*.54)
      wood(bend,knee,r*.33)
      wood(knee,base.clone().add(new T.Vector3(.64*dx,.49*dy,-.04)),r*.22)
    }
    for(let i=0;i<34;i++){
      const a=rand()*tau,d=.39+rand()*.58
      add(fallen,[x+.86*d*Math.cos(a),y+.57*d*Math.sin(a),z+.007],
        [.045+rand()*.059,.019+rand()*.029,.082],i%3?0x94622d:0x69632f,blade,
        new T.Quaternion().setFromEuler(new T.Euler(0,.043,rand()*tau)))
    }
    // A few shoots in the corners of the tree pit. Use the folded leaf
    // mesh already in this draw, and keep the trunk flare clear.
    for(let i=0;i<6;i++){
      const u=x+(i%2?1:-1)*(.43+.34*scatter()),v=y+(scatter()-.5)*.96
      for(let j=0;j<7;j++){
        const a=j*2.4,h=.038+.088*scatter()
        const rotation=new T.Quaternion().setFromEuler(new T.Euler(.18,.42+scatter(),a,'ZXY'))
        add(fallen,[u+.025*Math.cos(a),v+.025*Math.sin(a),z+.28*h],[h,.015,.044],
          j%2?0x586336:0x747934,blade,rotation)
      }
    }
    for(let i=0;i<19;i++){
      const gutter=i<9
      const u=x+(scatter()-.5)*(gutter?4.57:3.6)
      const v=gutter?(y< -15?-19.65:-9.83)+.14*(scatter()-.5):y+(scatter()-.5)*1.74
      if(!gutter&&Math.abs(u-x)<.97&&Math.abs(v-y)<.68)continue
      add(fallen,[u,v,gutter?-.068:z+.002],[.061+.051*scatter(),.031+.026*scatter(),.108],
        i%2?0x9d693a:0x807237,blade,new T.Quaternion().setFromEuler(new T.Euler(0,.03,scatter()*tau)))
    }
  }
  function grow(x,y,h,r,z,near){
    const rand=seed(Math.round(x*44981+y*31667))
    const tint=new T.Color(green[Math.floor(rand()*green.length)])
    const base=new T.Vector3(x,y,z),radius=h*(near ? .021 : .015)
    // Lean the tree by the gate away from the entrance camera. The eastern
    // tree across the street has a narrower crown beside the light fitting.
    const wires=near&&y> -15
    const stem=new T.Vector3(x+.59*rand()-.295,
      y+.3*rand()-.15,z+h*(.373+.092*rand()))
    const crown=new T.Vector3(stem.x+rand()*.64-.31,stem.y+rand()*.57-.28,z+h*.789)
    const wide=1.21+.13*rand(),depth=wires ? .84 : 1.04
    shade(crown.x,crown.y,crown.z,r*(wide+depth)*.5,base,stem,radius)
    if(near)bed(base,radius,rand)
    wood(base,stem,radius,near?trunk:limbs)
    function tipAt(b,d,hgt){
      const end=new T.Vector3(crown.x+Math.cos(b)*r*d*wide,crown.y+Math.sin(b)*r*d*depth,z+h*hgt)
      if(wires&&end.y> -8.32)end.z=Math.max(end.z,6.32+rand()*.45)
      return end
    }
    const arms=near?7+Math.floor(rand()*3):5
    // Start each limb at its own height, with alternate branches filling
    // the upper centre and reaching across the kerb. Leave the wires clear.
    for(let arm=0;arm<arms;arm++){
      const a=arm*2.4+x+rand()*.53,axis=arm===0
      const start=base.clone().lerp(stem,axis?1:.7+rand()*.25)
      const reach=axis ? .165 : .56+.256*rand()
      const high=axis ? .964 : .665+rand()*.197
      const tip=tipAt(a,reach,high)
      const fork=start.clone().lerp(tip,.46+.21*rand())
      fork.x+=r*(rand()-.5)*.27
      fork.y+=r*(rand()-.5)*.24
      const thickness=radius*(axis ? .55 : .39+rand()*.25)
      if(near){
        const shoulder=start.clone().lerp(fork,.51)
        shoulder.x+=r*(rand()-.5)*.12
        shoulder.y+=r*(rand()-.5)*.12
        wood(start,shoulder,thickness)
        wood(shoulder,fork,thickness*.72)
      }else wood(start,fork,thickness)
      for(let side=0;side<2;side++){
        const end=side?tipAt(a+.33+rand()*.53,.28+rand()*.44,.781+.146*rand()):tip
        const elbow=fork.clone().lerp(end,.41+rand()*.25)
        elbow.z+=r*(rand()-.5)*.24
        elbow.x+=r*(rand()-.5)*.34
        wood(fork,elbow,thickness*(side ? .32 : .48))
        wood(elbow,end,thickness*(side ? .208 : .33))
        const count=near?6:3
        for(let j=0;j<count;j++){
          const b=j*2.4+a+side,spread=r*(.066+rand()*.31)
          const from=near&&j<2?elbow:end
          const pos=from.clone().add(new T.Vector3(spread*Math.cos(b),spread*Math.sin(b),spread*(rand()-.43)*1.09))
          if(wires&&pos.y> -8.16)pos.z=Math.max(pos.z,6.14)
          if(near)wood(from,pos,radius*.091)
          const w=r*((near ? .463 : .68)+.302*rand())
          const light=.51+.56*rand()+.66*((pos.z-z)/h-.63)
          const tilt=j===0?1.12:rand()*1.37-.79
          const rot=new T.Quaternion().setFromEuler(new T.Euler(pi/2+tilt,b*.63,b,'ZXY'))
          add(spray,pos.toArray(),[w,w*(.61+.39*rand()),w],tint.clone().multiplyScalar(light),leaf,rot)
        }
      }
    }
  }
  function tree(x,y,h,r,z=0){
    grow(x,y,h,r,z,false)
  }
  function sidewalkTrees(){
    for(const [x,y,h,r] of streetTrees){
      const z=y< -15 ? .046 : .025
      if(x===21.98){
        entranceTree({add,bed,shade,flush},x,y,z)
      }else if([-52.7,-39,-33.96,-52,102,45].includes(x)){
        grow(x,y,h,r,z,true)
        flush('Árbol de vereda')
      }else deciduous({add,wood,bed,shade,flush,trunk},x,y,h,r,z)
    }
  }
  function palm(x,y,h){
    const rand=seed(793),top=new T.Vector3(x-.24,y,h)
    wood(new T.Vector3(x,y,.05),top,.172,trunk,palmBark)
    shade(top.x,y,h,2.48)
    for(let i=0;i<34;i++){
      const a=i*2.4,len=2.36+rand()*.86,tilt=.378-i*.039
      const rot=new T.Quaternion().setFromEuler(new T.Euler(rand()*.44-.22,tilt,a,'ZYX'))
      add(pinnae,top.toArray(),[len,len,len],i<5?0x86713f:green[i%green.length],blade,rot)
    }
    flush('Palmera')
  }
  return {tree,sidewalkTrees,palm}
}
