import * as T from 'three'
import {seed} from './artwork'
import {surface} from './woodpile'
import pavers from './pavers.json'

const tau=2*Math.PI
const vec=(...args)=>new T.Vector3(...args)
const origin=[0,0,0]

// Project the grain along the stem, tapering each ring towards the growing tip.
function branch(kit,wood,points,radius,tint){
  const curve=new T.CatmullRomCurve3(points)
  const steps=points.length*(radius>.018?5:2),sides=radius>.018?7:4
  const tube=new T.TubeGeometry(curve,steps,radius,sides)
  const {position,uv}=tube.attributes
  for(let j=0;j<=steps;j++){
    const t=j/steps,center=curve.getPointAt(t)
    for(let k=0;k<=sides;k++){
      const i=j*(sides+1)+k
      const p=vec().fromBufferAttribute(position,i).lerp(center,.84*t)
      position.setXYZ(i,p.x,p.y,p.z)
      uv.setXY(i,.01+.46*k/sides,.51+.47*t)
    }
  }
  kit.add(tube,origin,tint,0,wood,'vine')
  return curve
}

function walls(kit,{wood,ivy},rand){
  const foliage=surface()
  function shoot(root,dy,dz,r,green){
    const phase=tau*rand(),steps=Math.ceil(Math.hypot(dy,dz)*6)+3
    const points=[]
    for(let i=0;i<=steps;i++){
      const t=i/steps,arc=Math.sin(t*Math.PI)
      const wave=.115*Math.sin(t*9+phase)+.033*(rand()-.5)
      const p=root.clone().add(vec(arc*(.028*Math.cos(t*9+phase)+(green?-.035:.014)),
        t*dy+arc*wave,t*dz+arc*(.093*Math.cos(t*8+phase)+.037*(rand()-.5))))
      p.z=Math.min(p.z,green?4.094:4.898)
      points.push(p)
    }
    const twig=branch(kit,wood,points,r,green?0xc8baaa:0x77665a)
    if(green||rand()<.13){
      const count=green?Math.ceil(23*twig.getLength()):5
      for(let j=0;j<count;j++){
        const tip=twig.getPointAt(1-j/count),s=.039+rand()*.055
        const a=(j%2?-1:1)*(.39+rand()*.61)
        foliage.leaf(tip,vec((rand()-.5)*s,s*.75,s*.55*a),
          vec(s*(green?-.34:.34),s*a,-s*.77),rand()<.026?3:2,.005)
      }
    }
  }
  function vine(path,r,green=false){
    const points=path.map(([y,z,d])=>vec(green?10.26-d:.14+d,y,green||y<20.68?z:Math.min(z,3.038)))
    const stem=branch(kit,wood,points,r,green?0xafafa5:0x705d51)
    if(!green){
      const twists=[]
      for(let i=0;i<=30;i++){
        const a=i*.88
        twists.push(stem.getPointAt(i/30).add(vec(.028+.024*Math.cos(a),.04*Math.sin(a),.053*Math.cos(a))))
      }
      branch(kit,wood,twists,r*.31,0x877361)
    }
    for(let i=1;i<points.length;i++){
      const p=stem.getPointAt((i-.39)/points.length)
      shoot(p,(rand()-.5)*1.76,(rand()-.28)*1.41,r*(.15+.24*rand()),green)
    }
  }
  // The old woody runners splay out over the stairs, then trail along the coping.
  vine([[18.91,1.32,.07],[18.84,1.72,.06],[18.19,2.15,.09],[17.35,2.35,.05],
    [16.94,2.84,.08],[16.16,3.03,.05],[15.82,3.36,.048],[14.4,3.78,.026],[13.3,4.44,.023]],.044)
  vine([[17.35,2.35,.05],[17.12,2.82,.049],[17.3,3.24,.06],[17.04,3.73,.09],
    [16.39,4.24,.03],[15.55,4.42,.04],[14.95,4.87,.03]],.031)
  vine([[20.55,1.31,.16],[20.58,1.73,.085],[20.93,2.23,.06],[21.28,2.95,.085],
    [21.27,3.5,.07],[21.83,4.14,.05],[22.08,4.76,.04],[22.82,4.87,.03]],.062)
  vine([[20.55,1.31,.16],[20.14,1.76,.12],[19.95,2.52,.06],[19.51,2.94,.075],
    [18.84,3.02,.06],[18.47,3.45,.04],[17.54,3.78,.063],[17.02,4.47,.023]],.043)
  vine([[21.28,2.95,.085],[20.53,2.98,.05],[19.51,2.94,.075],[18.93,2.84,.068],
    [18.37,2.91,.059],[17.97,3.22,.068],[17.84,4.16,.04],[18.18,4.8,.02]],.033)
  vine([[21.28,2.95,.085],[22.02,2.62,.04],[23.09,2.51,.055],
    [23.66,2.33,.056],[24.49,2.39,.033],[25.31,2.12,.023]],.029)
  for(let i=0;i<36;i++){
    const y=14+rand()*13
    shoot(vec(.184,y,y<20.7?4.87:3.05),rand()-.5,-.12-rand()*.79,.004+rand()*.009,false)
  }
  for(let i=0;i<82;i++){
    const y=15.2+rand()*10.3
    shoot(vec(.153,y,1.45+rand()*(y<20.4?2.52:1.2)),1.82*(rand()-.5),.41+rand()*.54,.005+rand()*.006,false)
  }
  for(const start of [22.77,24.64,26.35,31.8,33.27]){
    const drift=rand()*1.7-.85
    vine(Array.from({length:10},(_,i)=>[start+drift*i/9+.17*Math.sin(i*1.32+start),
      1.34+i*.28,.08+.04*Math.cos(i*1.7)]),.024,true)
  }
  for(let i=0;i<170;i++){
    const y=20.2+13.26*rand()
    if(Math.abs(y-28.92)<1.7)continue
    const p=vec(10.22-.15*rand(),y,1.39+rand()*1.96)
    shoot(p,rand()-.5,.3+.58*rand(),.0045,true)
  }
  kit.add(foliage.geometry(),origin,0x95aba6,0,ivy,'vine')
}

// Bent lanceolate leaves for the avocado tree and the potted plants.
function spray(kit,ivy,rand,root,size,tint,count,width=.67){
  const mesh=surface()
  for(let j=0;j<count;j++){
    const a=tau*rand(),len=size*(.59+.56*rand())
    const along=vec(Math.cos(a),Math.sin(a),rand()*1.24-.55).multiplyScalar(len)
    const across=vec(-Math.sin(a),Math.cos(a),rand()-.5).multiplyScalar(len*width)
    // Arch the blade above its stem and curl the tip down.
    function point(u,t){
      const p=root.clone().addScaledVector(along,t).addScaledVector(across,u-.5)
      p.z+=len*(.27*Math.sin(Math.PI*t)-.08*Math.abs(u-.5))
      return [p,u,1-t]
    }
    for(const u of [0,.5])for(let j=0;j<3;j++){
      const a=point(u,j/3),b=point(u+.5,j/3),c=point(u+.5,(j+1)/3),d=point(u,(j+1)/3)
      mesh.triangle(2,a,b,c);mesh.triangle(2,a,c,d)
    }
  }
  kit.add(mesh.geometry(),origin,tint,0,ivy,'shoot')
}

function avocado(kit,{wood,ivy},rand){
  const root=vec(9.56,22.93,1.32)
  kit.barrier(root.toArray(),root.toArray(),.13)
  for(let i=0;i<4;i++){
    const a=i*1.51+.46,dir=vec(Math.cos(a)*.54,Math.sin(a)*.79,0)
    const trunk=branch(kit,wood,[root,root.clone().addScaledVector(dir,.26).add(vec(0,0,.66)),
      root.clone().addScaledVector(dir,.74).add(vec(-.13,.03,1.26)),
      root.clone().addScaledVector(dir,.9).add(vec(-.28,-.1,2.07)),
      root.clone().addScaledVector(dir,1.18).add(vec(-.21,-.1,2.7+rand()*.68))],.055,0x938579)
    for(let j=0;j<10;j++){
      const start=trunk.getPointAt(.27+j*.074),angle=rand()*tau
      const end=start.clone().add(vec(.55*Math.cos(angle),.62*Math.sin(angle),.18+rand()*.64))
      end.x=Math.min(10.11,end.x)
      const twig=branch(kit,wood,[start,start.clone().lerp(end,.43).add(vec(-.04,.09,.02)),end],.017,0xae9a77)
      for(let k=0;k<5;k++){
        const node=twig.getPointAt(.34+k*.165)
        spray(kit,ivy,rand,node,.22,[0x38573e,0x506943,0x274631,0x698648][Math.floor(rand()*4)],9)
        if(k===3&&rand()<.32){
          const fruit=node.clone().add(vec(0,0,-.08))
          kit.rod(node.toArray(),fruit.toArray(),.0024,0x786748)
          kit.bead(fruit.toArray(),[.038,.038,.059],0x4c6629)
        }
      }
    }
  }
}

function planters(kit,{ivy},rand){
  spray(kit,ivy,rand,vec(.51,18.04,1.787),.32,0x456930,37)
  spray(kit,ivy,rand,vec(.77,26.788,1.787),.37,0x5c7339,36,.4)
  for(let i=0;i<16;i++){
    const y=21.504+i*.266
    kit.add(new T.BoxGeometry(.303,.261,.107).rotateZ((rand()-.5)*.024),[.293,y,1.389],
      [0x555337,0x49492e,0x624e39,0x605737][i%4],0,null,'moss')
  }
  kit.barrier([.32,21.45,1.48],[.32,25.52,1.48],.144)
  const planters=[
    [21.62,.105,0xa34631,0x668736],[22.01,.133,0x252526,0x355521],
    [22.51,.118,0x3c3e41,0x849887],[23.18,.126,0x25282a,0x598839],
    [23.68,.137,0x8b462d,0x58385f],[24.27,.084,0xab6041,0x7b9639],
    [24.62,.068,0x443332,0x455f2d],[25.04,.113,0xb56644,0x678339]
  ]
  for(const [y,r,color,leaf] of planters){
    const x=.3+(rand()-.5)*.038,z=1.442
    kit.add(new T.CircleGeometry(r*1.085,24),[x,y,z+.002],0x372e1d,0,null,'pot-shadow')
    const profile=[[.71,0],[.78,.05],[.95,1.39],[1.045,1.4],[1.04,1.63],[.94,1.64],[.91,1.45]]
    const pot=new T.LatheGeometry(profile.map(([u,v])=>new T.Vector2(r*u,r*v)),24)
    kit.add(pot.rotateX(Math.PI/2),[x,y,z],color,0,null,'terracotta')
    const top=z+1.49*r
    kit.rod([x,y,top-.024],[x,y,top],r*.94,0x31261e,0,24)
    for(let j=0;j<7;j++){
      const a=j*tau/7,base=vec(x+.48*r*Math.cos(a),y+.48*r*Math.sin(a),top-.004)
      const tip=base.clone().add(vec(r*.45*Math.cos(a),r*.45*Math.sin(a),r*(.34+rand()*1.24)))
      kit.rod(base.toArray(),tip.toArray(),.0028,0x556139,0,5)
      spray(kit,ivy,rand,tip,r*(.72+rand()*.87),leaf,12,.34+(y%1)*.85)
    }
  }
}

function ground(kit,rand,ivy){
  const leaves=surface(),blades=[surface(),surface(),surface()]
  function tuft(x,y,scale){
    const base=vec(x,y,1.341),mesh=blades[rand()<.11?2:rand()<.55?0:1]
    for(let i=0;i<10;i++){
      const a=rand()*tau,dx=Math.cos(a),dy=Math.sin(a),size=scale*(.45+rand()*.7)
      const w=vec(-dy*.0036,dx*.0036,0)
      const root=base.clone().add(vec(dx*.017,dy*.017,0))
      const tip=root.clone().add(vec(dx*size,dy*size,size*(.4+rand()*.65)))
      mesh.triangle(0,[root.clone().sub(w),0,0],[root.clone().add(w),1,0],[tip,.5,1])
    }
  }
  for(const [x0,y0,x1,y1] of pavers){
    for(let i=0;i<47;i++){
      const a=rand()*tau,dx=Math.cos(a),dy=Math.sin(a)
      const d=(.73+.49*rand())/Math.max(Math.abs(dx),Math.abs(dy))
      const x=(x0+x1+dx*d*(x1-x0))*.5,y=(y0+y1+dy*d*(y1-y0))*.5
      tuft(x,y,.034+rand()*.048)
    }
  }
  for(let i=0;i<64;i++){
    const x=i<40?.26+rand()*.36:9.58+rand()*.57
    const y=i<40?18.54+rand()*2.76:22.78+rand()*3.55
    spray(kit,ivy,rand,vec(x,y,1.349),.09+.105*rand(),i%3?0x466330:0x789349,12,1.)
  }
  for(let i=0;i<470;i++){
    const x=.34+9.61*rand(),y=18.59+14.7*rand()
    if(x>6.29&&y<22.59||
      x>8.7&&Math.abs(y-29.15)<1.48)continue
    for(let k=0;k<6;k++){
      const p=vec(x+.28*(rand()-.5),y+.28*(rand()-.5),1.357+rand()*.019)
      if(pavers.some(([x0,y0,x1,y1])=>p.x>x0&&p.x<x1&&p.y>y0&&p.y<y1))continue
      const s=.026+.025*rand(),angle=rand()*tau
      for(let j=0;j<3;j++){
        const a=angle+tau*j/3
        leaves.leaf(p,vec(-s*Math.sin(a),s*Math.cos(a),0),
          vec(s*Math.cos(a),s*Math.sin(a),s*.34),2,.001)
      }
      if(k<2)tuft(p.x,p.y,.067)
    }
  }
  kit.add(leaves.geometry(),origin,0xbcd39d,0,ivy,'vine')
  blades.forEach((mesh,i)=>kit.add(mesh.geometry(),origin,[0x67843f,0x4f692e,0xa6935e][i],0,null,'vine'))
}

function wallMesh(kit,{wood},rand){
  const start=20.61,span=(34.34-start)/8,base=3.024,height=1.94
  const point=(y,z)=>[.073,y,base+z]
  for(let i=0;i<=8;i++){
    const y=start+i*span
    kit.rod(point(y,-.055),point(y,height+.05),.023,i%3?0x574237:0x443c36,0,8)
    if(i===8)break
    for(const z of [0,height]){
      kit.rod(point(y,z),point(y+span,z),.019,0x403936,0,8)
    }
    for(let j=1;j<38;j++){
      const u=y+span*j/38
      kit.rod(point(u,0),point(u,height),.0033,0x383635,0,4)
    }
    for(let j=1;j<28;j++){
      const z=height*j/28
      kit.rod(point(y,z),point(y+span,z),.0033,0x383635,0,4)
    }
    // Dry runners caught along the upper rail, with loose ends hanging down.
    for(let j=0;j<14;j++){
      const u=y+rand()*span,drop=.16+rand()**3*1.78,drift=rand()-.5
      const points=[]
      for(let k=0;k<=10;k++){
        const t=k/10
        points.push(vec(.106+.029*Math.sin(k+j),T.MathUtils.clamp(u+t*drift+.086*Math.sin(k*.85+j),start,34.34),
          base+height-t*drop+.075*Math.sin(k*1.34+i+j)))
      }
      branch(kit,wood,points,.005+rand()*.008,0x746759)
    }
  }
}

// The shoots bend out over the mural. A separate seed keeps their fine detail
// independent of the canopy layout and the tree that follows it.
function bougainvillea(kit,crowns,shoots){
 const rand=seed(3702),colors=[0x9c307e,0xbc408f,0xd263ad,0xd789c2]
 const batches=new Map()
 function patch(color,points,faces){
   if(!batches.has(color))batches.set(color,{positions:[],indices:[]})
   const {positions,indices}=batches.get(color),offset=positions.length/3
   for(const p of points)positions.push(p.x,p.y,p.z)
   for(const i of faces)indices.push(i+offset)
 }
 function stem(base,tip,r){
   const d=tip.clone().sub(base).normalize()
   const side=vec(0,0,1).cross(d).setLength(r),across=d.cross(side)
   patch(0x586035,[base.clone().sub(side),base.clone().add(side),tip,
     base.clone().sub(across),base.clone().add(across)],[0,1,2,3,4,2])
 }
 for(const [root,end] of shoots){
   const fork=end.clone().add(vec(.12*rand()-.06,.082,.018+rand()*.057))
   stem(root,fork,.006)
   for(const sign of [-1,1]){
     crowns[1].leaf(fork,vec(.022,.062,.022*sign),
       vec(sign*(.06+.047*rand()),-.033,-.034-.068*rand()),2,.008)
   }
   const count=2+Math.floor(rand()*3),phase=rand()*tau
   for(let j=0;j<count;j++){
     const a=phase+j*tau/count,reach=.023+.038*rand()
     const base=end.clone().add(vec(reach*Math.cos(a),.045*rand(),reach*Math.sin(a)))
     stem(fork,base,.003)
     const out=vec(1.3*rand()-.77,-1,1.26*rand()-.91).normalize()
     const side=vec(-out.y,out.x,0).normalize(),up=out.clone().cross(side)
     const radial=t=>side.clone().multiplyScalar(Math.cos(t)).addScaledVector(up,Math.sin(t))
     // Three papery bracts cup a tiny ivory flower. The raised edges and
     // off-centre tips break the silhouette even in a grazing view.
     const size=.029+rand()*.017
     for(let k=0;k<3;k++){
       const angle=a+k*tau/3+.27*rand(),len=size*(.84+.32*rand())
       const along=radial(angle),cross=radial(angle+tau/4)
       const fold=(u,v,h)=>base.clone().addScaledVector(along,u*len)
         .addScaledVector(cross,v*len).addScaledVector(out,h*len)
       patch(colors[Math.floor(rand()*colors.length)],[
         base,fold(.31,-.43,.48),fold(.32,0,.26),fold(.3,.39,.54),
         fold(.68,-.33,.62),fold(.65,0,.45),fold(.72,.28,.68),fold(1,.15*rand()-.1,.4+.48*rand())
       ],[0,1,2,0,2,3,1,4,2,4,5,2,2,5,3,5,6,3,4,7,5,5,7,6])
     }
     const bud=base.clone().addScaledVector(out,.017)
     const rim=Array.from({length:5},(_,i)=>bud.clone().addScaledVector(radial(i*tau/5),.005))
     patch(0xffebc1,[base,...rim],[0,2,1,0,3,2,0,4,3,0,5,4,0,1,5,1,2,3,1,3,4,1,4,5])
   }
 }
 for(const [color,{positions,indices}] of batches){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   g.setAttribute('uv',new T.BufferAttribute(new Float32Array(positions.length/3*2),2))
   g.setIndex(indices)
   g.computeVertexNormals()
   kit.add(g,origin,color)
 }
}

// Ground cover of the left return and the bougainvillea above the painted back wall.
function backGarden(kit,{wood,ivy},rand){
 const crowns=[surface(),surface(),surface()],shoots=[]
 const tints=[0x708d5e,0x9aaf6c,0x588655]
 function clump(x,y,z,r,count){
   for(let j=0;j<count;j++){
     const a=rand()*tau,b=(rand()-.5)*2.2,d=r*Math.sqrt(rand()),s=.121+.124*rand()
     const pos=vec(x+d*Math.cos(a)*Math.cos(b),y+d*Math.sin(a)*Math.cos(b),z+d*Math.sin(b))
     const tilt=a*.62+rand()
     crowns[Math.floor(rand()*3)].leaf(pos,vec(-Math.sin(tilt)*s,Math.cos(tilt)*s,.24*s),
       vec(Math.cos(tilt)*s,Math.sin(tilt)*s,-s*(.12+rand())),rand()<.05?3:2,.015)
   }
 }
 for(let i=0;i<34;i++){
    const y=28.25+i*.299,z=4.106+.995*rand(),size=.461+.354*rand()
    clump(-.064+rand()*.235,y,z,size,133)
    if(i>8&&i<20)clump(.144,y,z-.89*rand(),.568,64)
 }
 for(let i=0;i<31;i++){
    const x=.2+.328*i,y=38.19-.368*x,z=3.959+.212*Math.sin(1.02*x)+.13*rand()
    clump(x,y+.219,z,.416,88)
    if(i%2===0)clump(x,y+.45,z+.193,.527,102)
    if(i<15){
      for(let j=0;j<4;j++)shoots.push([vec(x,y+.1,z),vec(x+rand()*.256,y-.21-rand()*.28,z-.19+rand()*.56)])
    }
 }
 bougainvillea(kit,crowns,shoots)
 for(let i=0;i<23;i++){
   const a=rand()*tau,r=.565+rand()*.865
   clump(1.304+r*Math.cos(a),36.28+r*Math.sin(a),5.675+r*.46+.57*rand(),.911,158)
 }
 for(let j=0;j<6;j++){
   const end=vec(1.274+.62*Math.cos(j),36.39+.97*Math.sin(j),5.746+.514*rand())
   branch(kit,wood,[vec(1.284,36.389,4.5),vec(1.371+.285*Math.cos(j),36.383+.35*Math.sin(j),5.131),end],.104,0x816e5d)
 }
 for(let j=0;j<12;j++){
   const z=1.804+rand()*1.973
   clump(9.988-.3*rand(),31.21+.28*j,z,.733,83)
 }
 for(let j=0;j<3;j++)kit.add(crowns[j].geometry(),origin,tints[j],0,ivy,'vine')
 spray(kit,ivy,rand,vec(.351,31.782,1.511),.477,0x59324c,58,.61)
 for(let i=0;i<5;i++)spray(kit,ivy,rand,vec(6.231,19.723+.47*i,1.384),.52,0x5b7426,28,.56)
 kit.barrier([1.29,36.216,2.19],[1.29,36.216,2.19],.19)
}

export function garden(kit,textures){
  backGarden(kit,textures,seed(1601))
  wallMesh(kit,textures,seed(632))
  walls(kit,textures,seed(543))
  avocado(kit,textures,seed(779))
  planters(kit,textures,seed(841))
  ground(kit,seed(844),textures.ivy)
}
