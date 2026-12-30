import * as T from 'three'
import {seed} from './artwork'

// Street tree on the seam between the entrance and driveway. Heights are
// inferred from the first slab. The branches are modelled in local metres.
export function entranceTree({add,bed,shade,flush},x,y,z){
  const rand=seed(236514),base=new T.Vector3(x,y,z)
  const points=[],normals=[],uv=[],index=[]
  const twigs=new T.PlaneGeometry()
  const local=(u,v,w)=>new T.Vector3(u,v,w)
  const stem=local(.05,0,3.9)
  bed(base,.201,rand)
  shade(x,y,7.3,3.54,base,base.clone().add(stem),.19,.24)

  // Join tapered rings along a curved centreline. Carry the frame from one
  // ring to the next to avoid a half-turn in the bark at a fork.
  function bough(path,steps,sides){
    const spine=new T.CatmullRomCurve3(path.map(([u,v,w])=>local(u,v,w)))
    let axis=local(1,0,0),prior
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=spine.getPoint(t),tangent=spine.getTangent(t)
      const k=t*(path.length-1),j=Math.min(Math.floor(k),path.length-2)
      const radius=T.MathUtils.lerp(path[j][3],path[j+1][3],k-j)
      axis.addScaledVector(tangent,-axis.dot(tangent)).normalize()
      const other=tangent.clone().cross(axis)
      const start=points.length/3
      for(let s=0;s<sides;s++){
        const angle=s*Math.PI*2/sides
        const n=axis.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other,Math.sin(angle))
        const bump=1+.088*Math.sin(5*angle+t*3)+.053*Math.cos(9*angle-t*4)+.065*rand()
        points.push(...p.clone().addScaledVector(n,radius*bump).toArray())
        normals.push(...n.toArray())
        uv.push(s/sides,t)
        if(i){
          const next=(s+1)%sides
          index.push(prior+s,prior+next,start+s,prior+next,start+next,start+s)
        }
      }
      prior=start
    }
  }
  bough([[0,0,-.06,.3],[.012,0,.27,.213],[0,.016,.96,.202],[-.036,.015,1.69,.206],
    [-.016,.008,2.26,.194],[.001,0,2.44,.23],[.042,.014,2.64,.194],
    [.066,.026,3.46,.167],[.14,.031,4.16,.125],[.02,.17,4.91,.106],
    [.038,.25,5.7,.083],[-.19,.29,6.48,.067],[-.42,.64,7.78,.038],[-.6,.5,8.74,.011]],44,19)
  // Two old pruning cuts, with the expanded collar still visible.
  for(const side of [-1,1]){
    bough([[0,0,2.28,.116],[.134*side,-.04,2.42,.126],[.179*side,-.089,2.526,.076],
      [.191*side,-.1,2.535,.006]],7,11)
  }

  const sprays=[]
  function ramify(start,delta,r,depth){
    const end=start.clone().add(delta)
    const mid=start.clone().lerp(end,.43+rand()*.15)
    const l=delta.length()
    mid.add(local(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(l*.235))
    const elbow=mid.clone().lerp(end,.46)
    elbow.x+=(rand()-.5)*l*.14
    elbow.z+=(rand()-.5)*l*.15
    bough([[...start.toArray(),r],[...mid.toArray(),r*.76],[...elbow.toArray(),r*.57],[...end.toArray(),r*.34]],6,5)
    if(depth){
      const horizontal=rand()*6.28
      for(const sign of [-1,1]){
        const v=delta.clone().multiplyScalar(.58+rand()*.18)
        v.x+=Math.cos(horizontal)*sign*l*.47
        v.y+=Math.sin(horizontal)*sign*l*.49
        v.z+=(rand()-.48)*l*.87
        if(end.y+v.y>2.45)v.y*=-.43
        if(end.y+v.y< -2.2)v.y*=-.55
        if(end.z+v.z<3.6)v.z=Math.abs(v.z)
        ramify(sign===1?end:mid,v,r*(sign===1?.59:.48),depth-1)
      }
    }else{
      const tangent=delta.clone().normalize()
      const length=Math.min(2.12,l*1.13+rand()*.91)
      const q=new T.Quaternion().setFromUnitVectors(local(0,1,0),tangent)
      q.multiply(new T.Quaternion().setFromAxisAngle(local(0,1,0),rand()*Math.PI))
      sprays.push([end.clone().add(base).addScaledVector(tangent,length*.5).toArray(),
        [length*1.03,length,1],0x756c63,30+Math.floor(rand()*3),q])
    }
  }
  for(const path of [
    [[.08,0,3.42,.111],[-.14,.04,3.92,.102],[-.63,.11,4.26,.076],[-1.12,.34,4.35,.059],[-1.99,.46,4.43,.046],[-2.99,.26,4.96,.02]],
    [[.04,.04,3.58,.126],[.23,.08,3.97,.093],[.74,.18,4.29,.081],[1.25,.22,4.33,.062],[1.76,.3,4.59,.039],[2.2,.1,4.81,.024]],
    [[.1,.04,4.06,.102],[.21,-.13,4.51,.078],[.58,-.19,4.98,.062],[1.45,-.62,5.77,.041],[1.93,-.79,6.6,.024]],
    [[.03,.07,4.7,.089],[-.61,-.06,5.18,.071],[-1.15,-.22,5.34,.053],[-1.67,-.4,5.52,.039],[-2.54,-.19,5.75,.02]],
    [[.04,.05,4.03,.096],[-.02,-.45,4.47,.071],[-.62,-1.23,4.92,.051],[-.87,-1.91,5.79,.028]],
    [[.05,.21,5.46,.078],[.31,.24,6.33,.064],[.85,.77,6.78,.043],[1.32,.96,7.54,.027]],
    [[-.09,.3,6.21,.071],[-.71,.51,6.67,.052],[-1.09,.69,6.84,.033],[-2,.74,7.53,.019]]
  ]){
    bough(path.map(([a,b,c,r])=>[a,b,c,r*.8]),path.length*3,9)
    for(let j=1;j<path.length;j++){
      const [u,v,w,r]=path[j]
      for(const sign of [-1,1]){
        const d=local(Math.sign(u)*(.27+rand()*.68),sign*(.2+rand()*.74),rand()*1.22-.29)
        ramify(local(u,v,w),d,r*.245,3)
      }
    }
  }
  // Small epicormic shoots and dried flower bracts occur all along
  // the main crotch, not just at branch tips.
  for(let i=0;i<14;i++){
    const t=i/14
    ramify(local(.13,.02,3.79+t*1.86),
      local((rand()-.5)*1.46,(rand()-.5)*1.7,.22+rand()*.49),.012,2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  add(g,base.toArray(),[1,1,1],0x655746,9)
  flush('1365 · tronco y ramas de invierno')
  for(const args of sprays)add(twigs,...args)
  flush('1365 · ramillas',undefined,61)
}
