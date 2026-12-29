import {BufferGeometry,CatmullRomCurve3,Float32BufferAttribute,PlaneGeometry,Vector3} from 'three'
import {seed} from './artwork'

const tau=Math.PI*2
const vec=(x,y,z)=>new Vector3(x,y,z)
const base=[1.29,36.216,0]
// Frame of the fork seen from the lawn in photos 140757 and 140839.
// The last coordinate is an absolute height. Turf is at 1.35 m.
const point=(u,v,z)=>vec(.8*u-.6*v,.6*u+.8*v,z)

// Indexed rings and folded leaves are grouped by tint. The workshop
// combines them into two draws, one for bark and one for foliage.
function parts(){
  const groups=new Map()
  function paint(color){
    if(!groups.has(color)){
      const xyz=[],uv=[],faces=[],seams=[]
      groups.set(color,{xyz,uv,faces,seams,vertex(p,u,v){
        uv.push(u,v)
        return xyz.push(p.x,p.y,p.z)/3-1
      }})
    }
    return groups.get(color)
  }
  function build(kit,map,finish){
    const a=vec(),b=vec()
    for(const [color,{xyz,uv,faces,seams}] of groups){
      const mesh=new BufferGeometry()
      mesh.setAttribute('position',new Float32BufferAttribute(xyz,3))
      mesh.setAttribute('uv',new Float32BufferAttribute(uv,2))
      mesh.setIndex(faces)
      mesh.computeVertexNormals()
      const n=mesh.attributes.normal
      for(const [i,j] of seams){
        a.fromBufferAttribute(n,i).add(b.fromBufferAttribute(n,j)).normalize()
        n.setXYZ(i,a.x,a.y,a.z);n.setXYZ(j,a.x,a.y,a.z)
      }
      kit.add(mesh,base,color,0,map,finish)
    }
  }
  return {paint,build}
}

// Transport the cross section along each limb. The same longitudinal
// ridges run through every ring, even around a bend or a swollen joint.
function limb(mesh,points,radii,sides,steps,phase,cut=0){
  const curve=new CatmullRomCurve3(points)
  const count=(points.length-1)*steps
  const dir=vec(),across=vec(-.6,.8,0),side=vec(),radial=vec(),p=vec()
  const width=tau*radii[Math.floor(radii.length/2)]
  let length=phase
  const last=points[0].clone()
  let previous
  function ring(center,r,t,sawn=false){
    const start=mesh.xyz.length/3
    for(let j=0;j<=sides;j++){
      const a=j*tau/sides,c=Math.cos(a),s=Math.sin(a)
      const ripple=.057*Math.cos(5*a+phase+.9*t)+.032*Math.sin(9*a-phase+1.7*t)
        +.026*Math.cos(3*a+phase-2.4*t)+.018*Math.sin(14*a+4*t)
      radial.copy(across).multiplyScalar(c).addScaledVector(side,s)
      p.copy(center).addScaledVector(radial,r*(1+ripple))
      const i=sawn?mesh.vertex(p,.25+.213*c,-.25-.213*s):
        mesh.vertex(p,phase+width*j/sides,length)
      if(previous!==undefined&&j>0){
        const lo=previous+j
        mesh.faces.push(lo-1,lo,i-1,lo,i,i-1)
      }
    }
    mesh.seams.push([start,start+sides])
    previous=start
  }
  for(let i=0;i<=count;i++){
    const t=i/count,j=Math.min(points.length-2,Math.floor(i/steps)),f=i/steps-j
    const r=radii[j]+(radii[j+1]-radii[j])*f
    curve.getTangent(t,dir)
    if(i===0&&Math.abs(dir.dot(across))>.92)across.set(0,0,1)
    side.crossVectors(dir,across).normalize()
    across.crossVectors(side,dir).normalize()
    const center=curve.getPoint(t)
    length+=center.distanceTo(last)
    last.copy(center)
    ring(center,r,t)
  }
  if(!cut)return
  // A rounded lip of living bark rolls into the recessed end grain.
  // Older wounds have a smaller exposed centre.
  const end=points.at(-1),r=radii.at(-1)
  const lip=(f,d,arc)=>{
    length+=arc*r
    ring(end.clone().addScaledVector(dir,r*d),r*f,1)
  }
  lip(.94,.095,.11);lip(.78,.145,.17);lip(cut,.032,.91-cut)
  const centre=end.clone().addScaledVector(dir,r*.032)
  previous=undefined
  ring(centre,r*cut,1,true)
  const middle=mesh.vertex(centre.addScaledVector(dir,-r*.074),.25,-.25)
  for(let j=0;j<sides;j++)mesh.faces.push(previous+j,previous+j+1,middle)
}

function framework(bark,rand){
  function grow(path,sides=16,cut=0){
    limb(bark.paint(0xede0ce),path.map(p=>point(...p)),path.map(p=>p[3]),sides,sides<18?2:3,rand()*tau,cut)
  }
  // The trunk leans slightly over the mural. Its collar spreads above
  // the white stones and the upper stem thickens at the old pollard.
  grow([[0,0,1.27,.284],[0,0,1.417,.247],[.015,.006,1.625,.205],
    [.031,.012,1.937,.184],[.044,.028,2.42,.178],[.066,.044,2.97,.169],
    [.117,.079,3.46,.168],[.149,.108,3.94,.161],[.177,.103,4.34,.177],
    [.191,.116,4.62,.197],[.207,.109,4.885,.248],[.215,.116,5.094,.218],
    [.264,.161,5.302,.181],[.319,.209,5.49,.138],[.337,.221,5.665,.119]],36,.61)
  for(let i=0;i<7;i++){
    const a=i*tau/7+rand()*.31,r=.48+.27*rand()
    const knot=(d,z,width,turn=0)=>[d*Math.cos(a+turn),d*Math.sin(a+turn),z,width]
    grow([knot(.066,1.82,.087),knot(.134,1.586,.114),knot(.244,1.454,.099,.06),
      knot(.412,1.388,.067,.13),knot(r,1.316,.033,-.046)],10)
  }
  grow([[.18,.107,4.64,.173],[.121,.061,4.934,.204],[-.026,.022,5.178,.166],
    [-.188,-.064,5.483,.154],[-.237,-.113,5.769,.127],[-.26,-.092,5.99,.108]],24,.78)
  grow([[-.119,-.04,5.392,.102],[-.334,-.072,5.559,.113],[-.472,-.095,5.787,.084]],16,.62)
  grow([[-.19,-.047,5.494,.098],[-.143,.108,5.744,.092],[-.05,.227,6.027,.068],
    [-.036,.228,6.184,.058]],16,.81)
  grow([[.201,.094,4.751,.147],[.333,.067,4.969,.181],[.467,.029,5.152,.146],
    [.595,-.041,5.354,.113],[.684,-.058,5.58,.093]],22,.76)
  grow([[.424,.058,5.083,.119],[.602,.113,5.177,.099],[.763,.156,5.335,.075]],16,.65)
  grow([[.26,.137,5.114,.113],[.398,.172,5.432,.094],[.431,.127,5.738,.067]],16,.71)
  // Healed cuts on the lawn side, including the prominent knot at the fork.
  grow([[.185,.041,4.769,.163],[.193,-.089,4.821,.128],[.207,-.156,4.824,.097]],22,.46)
  grow([[.151,.031,4.385,.109],[.064,-.01,4.404,.068],[.025,-.042,4.422,.044]],16,.42)
  grow([[.072,.03,3.116,.083],[.128,-.067,3.134,.065],[.161,-.093,3.147,.03]],14,.43)
  grow([[.024,.018,2.434,.068],[-.084,-.068,2.473,.042],[-.104,-.089,2.491,.028]],12,.41)
}

// Each leaf starts on its own twig, folds along the midrib, then droops
// towards a pointed tip. The UVs follow a single blade in the garden atlas.
function blade(mesh,root,a,len,lift,roll){
  const dir=vec(Math.cos(a),Math.sin(a),lift).normalize().multiplyScalar(len)
  const cross=vec(-Math.sin(a),Math.cos(a),roll).multiplyScalar(len*(.213+.04*roll))
  const at=(t,w,bend)=>{
    const p=root.clone().addScaledVector(dir,t).addScaledVector(cross,w)
    p.z+=bend*len
    return mesh.vertex(p,.25+w*.112,.421-.29*t)
  }
  const i=at(0,0,0)
  at(.24,-1,.119);at(.28,0,.16);at(.26,1.03,.105)
  at(.69,-1.01,.082);at(.66,0,.14);at(.67,1.03,.077)
  at(1,0,-.103)
  mesh.faces.push(i,i+1,i+2, i,i+2,i+3,
    i+1,i+4,i+2, i+2,i+4,i+5, i+2,i+5,i+6, i+2,i+6,i+3,
    i+4,i+7,i+5, i+5,i+7,i+6)
}

function regrowth(bark,leaves,rand){
  const colors=[0x354932,0x3c5730,0x42652f,0x55763b,0x668434,0x749441,0x91a949]
  const fine=bark.paint(0xa19977),young=bark.paint(0xc8b69b)
  const step=(p,a,r,h)=>p.clone().add(point(Math.cos(a)*r,Math.sin(a)*r,h))
  function shoot(root,a,up,tone){
    const len=.31+.27*rand()
    const mid=step(root,a,len*.54,up*.61+.054)
    const end=step(mid,a+rand()*.72-.36,len*.46,up*.39-.058)
    limb(fine,[root,mid,end],[.008,.005,.0018],3,1,rand()*tau)
    const count=11+Math.floor(5*rand())
    for(let j=0;j<count;j++){
      const t=(j+.8)/count
      const node=t<.5?root.clone().lerp(mid,2*t):mid.clone().lerp(end,2*t-1)
      const angle=a+.644+j*2.4+rand()*.34
      const fresh=t>.84&&rand()<.39
      const index=Math.min(colors.length-1,tone+Math.floor(rand()*2.7)+(fresh?2:0))
      const length=(.169+.114*rand())*(fresh?.76:1)
      blade(leaves.paint(colors[index]),node,angle,length,up*.72-.91+1.05*rand(),rand()-.5)
    }
  }
  // Leave the open cuts visible between the new shoots. A few lateral
  // limbs reach over the coping while the taller leaders grow behind it.
  const leaders=[
    [-.22,-.09,5.69,-1.72,-.25,6.67],[-.23,-.01,5.73,-.98,.42,7.54],
    [-.073,.184,5.92,-.24,.69,7.99],[.322,.235,5.54,.65,.87,7.75],
    [.426,.13,5.61,1.38,.37,7.16],[.642,-.045,5.47,1.82,-.29,6.37],
    [.554,.044,5.25,1.05,-1.22,6.72],[-.30,-.064,5.577,-1.27,-1.15,6.29],
    [.189,.27,5.22,-.89,1.44,6.79],[.396,.156,5.361,.35,1.63,6.532],
    [.304,.069,5.548,-.15,-.633,7.446],
    [-.31,-.051,5.54,-1.87,-.71,5.88],[.59,.124,5.176,1.62,.91,6.04]
  ]
  for(const [u,v,z,x,y,h] of leaders){
    const a=Math.atan2(y-v,x-u),root=point(u,v,z),end=point(x,y,h)
    const path=[root,step(root,a,.143,.29),
      step(root.clone().lerp(end,.52),a+1.57,rand()*.29-.145,.153),
      step(root.clone().lerp(end,.83),a-1.57,.096,.1),end]
    const stem=new CatmullRomCurve3(path)
    limb(young,path,[.065,.054,.039,.027,.013],8,2,rand()*tau)
    for(let j=0;j<7;j++){
      const t=.32+.68*j/6
      const node=stem.getPoint(t)
      const angle=a+j*2.4+.57*rand(),l=.29+.363*rand()
      const tip=step(node,angle,l,.061+.51*rand())
      const fork=step(node.clone().lerp(tip,.59),angle-1.57,.08,.076)
      limb(young,[node,fork,tip],[.021,.014,.006],4,1,rand()*tau)
      const tone=Math.min(4,Math.max(0,Math.floor((tip.z-5.85)*1.23+rand()*1.83)))
      shoot(fork,angle+1.4,-.14+.3*rand(),tone)
      shoot(tip,angle+.47,.226+.28*rand(),tone)
      shoot(tip,angle-1.12,-.32+.423*rand(),tone)
    }
  }
}

function rootBed(kit,soil,bark,leaves){
  const rand=seed(192)
  kit.add(new PlaneGeometry(1.93,1.26),[base[0],base[1],1.355],0xbeb09c,0,soil,'soil')
  // Small shoots grow between the exposed roots on the path side.
  for(const [u,v,h] of [[-.49,-.29,.28],[-.39,-.34,.19],[-.44,.33,.34],[.16,-.46,.17]]){
    const a=rand()*tau
    const start=point(u,v,1.34),end=point(u+.09*Math.cos(a),v+.084*Math.sin(a),1.34+h)
    limb(bark.paint(0x93904a),[start,end],[.006,.002],4,1,a)
    for(let j=0;j<12;j++){
      const node=start.clone().lerp(end,(j+3)/15)
      blade(leaves.paint(j%2?0x92a742:0x769541),node,a+j*2.4,.071+rand()*.072,rand()-.24,rand()-.5)
    }
  }
}

export function muralTree(kit,{wood,ivy,soil}){
  const bark=parts(),leaves=parts()
  framework(bark,seed(780))
  regrowth(bark,leaves,seed(317))
  rootBed(kit,soil,bark,leaves)
  bark.build(kit,wood,'tree-bark')
  leaves.build(kit,ivy,'tree-leaf')
  kit.barrier([base[0],base[1],2.19],[base[0],base[1],2.19],.19)
}
