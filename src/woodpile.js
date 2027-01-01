import * as T from 'three'
import {MapLoader} from './texture-upload.js'
import woodURL from './firewood.jpg'
import ivyURL from './ivy.webp'
import soilURL from './woodpile-soil.jpg'
import brazierURL from './brazier.jpg'

const tau=2*Math.PI
const floor=1.35
const vec=(x,y,z)=>new T.Vector3(x,y,z)

export async function gardenTextures(){
  const loader=new MapLoader()
  const textures=await Promise.all([woodURL,ivyURL,soilURL,brazierURL].map(url=>loader.loadAsync(url)))
  for(const texture of textures){
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=8
  }
  return {wood:textures[0],ivy:textures[1],soil:textures[2],brazier:textures[3]}
}

// Local texture coordinates stay with the grain as each piece is split and turned.
export function surface(){
  const positions=[],uvs=[]
  return {
    triangle(tile,a,b,c){
      for(const [p,u,v] of [a,b,c]){
        positions.push(p.x,p.y,p.z)
        uvs.push((tile%2+.01+.98*u)*.5,(1-Math.floor(tile/2)+.01+.98*v)*.5)
      }
    },
    leaf(root,across,down,tile,ridge=.012){
      const point=(u,v)=>{
        const p=root.clone().addScaledVector(across,u-.5).addScaledVector(down,1-v)
        p.x-=ridge*(1-Math.abs(2*u-1))*Math.sin((1-v)*1.9)
        return [p,u,v]
      }
      for(const u of [0,.5]){
        const a=point(u,1),b=point(u+.5,1),c=point(u+.5,0),d=point(u,0)
        this.triangle(tile,a,b,c);this.triangle(tile,a,c,d)
      }
    },
    geometry(){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
      g.computeVertexNormals()
      return g
    }
  }
}

export function logGeometry(rand,axis,radius,arc,roll,charred=false,burning=false){
  const mesh=surface(),capMesh=burning?surface():mesh,along=vec(...axis),direction=along.clone().normalize()
  const side=vec(0,1,0).cross(direction).normalize()
  const up=direction.clone().cross(side)
  const round=arc>=tau,steps=Math.ceil(arc*5),outline=[]
  const phase=rand()*tau
  for(let i=0;i<(round?steps:steps+1);i++){
    const a=roll+i/steps*arc
    const r=.94+.055*Math.sin(5*a+phase)+rand()*.055
    outline.push([r*Math.cos(a),r*Math.sin(a)])
  }
  if(!round)outline.push([.06*(rand()-.5),.06*(rand()-.5)])
  const count=outline.length,bend=(rand()-.5)*radius*.32
  const saw=outline.map(()=>(burning?.24:.05)*(rand()-.5)*radius)
  const sections=burning?[0,.048,.18,.37,.57,.74,.92,1]:[0,.08,.48,.92,1]
  const rings=sections.map(t=>outline.map(([a,b],i)=>{
    const scale=1-.08*t+.06*Math.sin(Math.PI*t+phase)
      +(burning?.073*Math.sin(14*t+4*a+b)-.09*Math.pow(Math.abs(2*t-1),8):0)
    return along.clone().multiplyScalar(t).addScaledVector(direction,saw[i]*(2*t-1))
      .addScaledVector(side,a*radius*scale+bend*Math.sin(Math.PI*t))
      .addScaledVector(up,b*radius*scale)
  }))
  const grainOffset=rand()*.23,grainStart=rand()*.13
  for(let i=0;i<count;i++){
    const j=(i+1)%count,bark=round||i<steps,tile=bark?(charred?3:0):1
    const u=bark?grainOffset+.74*i/count:grainOffset
    const v=bark?grainOffset+.74*(i+1)/count:grainOffset+.64
    for(let k=0;k<rings.length-1;k++){
      const lo=grainStart+.85*sections[k],hi=grainStart+.85*sections[k+1]
      const a=[rings[k][i],u,lo],b=[rings[k][j],v,lo]
      const c=[rings[k+1][j],v,hi],d=[rings[k+1][i],u,hi]
      if(burning){
        // The same vertical burn gradient wraps around both sides of the log.
        for(const [vertex,index,t] of [[a,i,sections[k]],[b,j,sections[k]],[c,j,sections[k+1]],[d,i,sections[k+1]]]){
          vertex[1]=t
          const [rx,ry]=outline[index]
          const height=(side.z*rx+up.z*ry)/Math.hypot(rx,ry)
          const latitude=.5+Math.asin(T.MathUtils.clamp(height,-1,1))/Math.PI
          vertex[2]=latitude*(.70+.30*latitude)
        }
      }
      mesh.triangle(burning?0:tile,a,b,c);mesh.triangle(burning?0:tile,a,c,d)
    }
  }
  // Fan from the pith inside the sector, including pieces wider than a half round.
  for(const [end,ring] of [rings[0],rings.at(-1)].entries()){
    const cap=ring.map((p,i)=>[p,.5+.45*outline[i][0],.49+.45*outline[i][1]])
    const center=round?[along.clone().multiplyScalar(end),.5,.49]:cap.at(-1)
    for(let i=0;i<(round?count:steps);i++){
      const j=(i+1)%count
      capMesh.triangle(2,center,cap[end?i:j],cap[end?j:i])
    }
  }
  const body=mesh.geometry()
  body.computeBoundingBox()
  const bottom=body.boundingBox.min.z
  body.translate(0,0,-bottom)
  return {body,ends:burning?capMesh.geometry().translate(0,0,-bottom):null}
}

function firewood({add,barrier},rand,map,y){
  function billet(x,offset,bottom,axis,radius,arc,roll,charred=false){
    add(logGeometry(rand,axis,radius,arc,roll,charred).body,[x,y+offset,bottom],charred?0xa89989:0xe6ddce,0,map)
  }
  billet(9.42,.48,floor,[.54,.16,.022],.167,3.4,.6)
  billet(9.50,.77,floor,[.49,.03,-.015],.18,4.3,-1.25,true)
  billet(9.63,1.04,floor,[.39,-.08,.02],.172,3.7,1.2)
  billet(9.49,.63,floor+.225,[.46,.18,.06],.163,3.55,-.6)
  billet(9.52,.93,floor+.206,[.42,.07,.055],.146,3.2,2.1)
  billet(9.67,.68,floor+.382,[.29,.31,-.085],.13,3.85,.9)
  billet(9.37,.05,floor,[.025,-.017,.365],.184,tau,1.4)
  billet(9.73,-.37,floor,[.16,.025,.58],.154,3.9,2.6,true)
  billet(9.31,-.53,floor,[.34,.16,.058],.094,4.8,.4,true)
  billet(9.13,.81,floor,[.24,-.18,.063],.128,2.45,.2)
  barrier([9.64,y+.39,1.59],[9.76,y+1.05,1.59],.30)
  barrier([9.37,y+.05,1.53],[9.37,y+.05,1.53],.18)
  barrier([9.52,y-.47,1.51],[9.86,y-.36,1.51],.16)
  barrier([9.13,y+.81,1.48],[9.37,y+.63,1.48],.12)
}

export function woodpile(kit,rand,{wood,ivy,soil},y,shrubTips){
  kit.add(new T.PlaneGeometry(1.85,2.83),[9.65,y+.23,floor+.001],0xcbbdaf,0,soil,'soil')
  firewood(kit,rand,wood,y)
  const leaves=surface()
  // Split each blade along its midrib so even edge-on leaves catch light.
  const leaf=leaves.leaf.bind(leaves)
  for(let i=0;i<118;i++){
    const start=(rand()-.5)*4.6,drift=(rand()-.5)*.89,phase=rand()*tau
    const height=.54+rand()*1.66+.29*Math.min(1,Math.abs(start))
    const points=[]
    for(let j=0;j<=14;j++){
      const t=j/14
      const u=start+drift*t+.12*Math.sin(phase+t*6)
      const overhang=Math.min(1,Math.abs(start))*(.12+.13*Math.sin(phase))*(1-t*.74)
      const p=vec(10.04-overhang+.047*Math.sin(phase+t*7),y+u,floor+t*height)
      points.push(p.toArray())
      if(j<2||Math.abs(u)<.57&&p.z>2.13&&rand()<.87)continue
      for(const sign of [-1,1]){
        const size=.065+.071*rand(),tilt=sign*(.24+.62*rand())
        const root=p.clone().addScaledVector(vec(-.15,tilt,.17),size*.35)
        leaf(root,vec(size*(rand()-.53),size*.86,size*tilt),
          vec(-size*(.22+.4*rand()),size*tilt,-size*.86),Math.floor(rand()*3))
      }
    }
    kit.line(points,.0025+.0038*rand(),i%3?0x544739:0x877967,0,18)
  }
  for(let i=0;i<145;i++){
    const angle=rand()*tau,r=Math.sqrt(rand()),size=.035+.065*rand(),turn=rand()*tau
    const x=9.60+.79*r*Math.cos(angle),offset=.22+1.23*r*Math.sin(angle)
    if(x>10.13)continue
    leaf(vec(x,y+offset,floor+.017+rand()*.019),
      vec(size*Math.cos(turn),size*Math.sin(turn),size*.13),
      vec(-size*Math.sin(turn),size*Math.cos(turn),size*.19),rand()<.91?3:2)
    if(i%4===0){
      kit.line([[x,y+offset,floor+.014],[x+.045,y+offset+.034,floor+.023],
        [x+.13*rand(),y+offset+.108,floor+.017]],.0025,0x695443,0,4)
    }
  }
  for(const [x,b,z] of shrubTips){
    if(Math.abs(b-y)<.6&&z>2.19&&z<3.47)continue
    const a=rand()*tau,size=.067+.062*rand()
    leaf(vec(x,b,z),vec(size*Math.cos(a),size*Math.sin(a),size*.18),
      vec(-size*.57*Math.sin(a),size*.57*Math.cos(a),-size*.84),Math.floor(rand()*3))
  }
  kit.add(leaves.geometry(),[0,0,0],0xa0b2a5,0,ivy,'touch-ivy')
}
