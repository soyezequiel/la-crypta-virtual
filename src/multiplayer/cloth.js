import {BufferAttribute,DataTexture,LinearFilter} from 'three'

// Closed rings around the trunk and each sleeve. The first ring is sewn
// to the skeleton. All lengths are in metres in the unposed GLB frame.
const columns=12,rows=14,width=(columns+1)*2,bytes=width*rows*4
const tau=Math.PI*2,step=1/90
const clamp=(x,limit)=>Math.max(-limit,Math.min(limit,x))

// Short lateral impulse for the interactive fitting room and offline viewers.
export function breeze(age) {
  if (age<0 || age>=1.2) return 0
  return 13*Math.sin(age*10)*Math.sin(age*Math.PI/1.2)
}

function cut(tee,torso,sleeve) {
  const body={start:0,count:6,n:columns,side:0,...torso}
  const sleeves=[-1,1].map((side,i)=>({start:6+4*i,count:4,n:8,side,...sleeve}))
  const nodes=[],links=[]
  for (const panel of [body,...sleeves]) {
    const {start,count,n,side,top,bottom,rx,rz}=panel
    const first=nodes.length
    for (let j=0;j<count;j++) for (let i=0;i<n;i++) {
      const a=tau*i/n,u=Math.sin(a),v=Math.cos(a),t=j/(count-1)
      const index=nodes.length,left=first+j*n+(i+n-1)%n,right=first+j*n+(i+1)%n
      const above=j?index-n:index,below=j<count-1?index+n:index
      const cx=side ? side*(panel.shoulder+panel.reach*t) : 0
      const x=cx+rx*u,y=top+(bottom-top)*t,z=rz*v
      // The gathered waistband and knitted cuffs sit closer to the body.
      const freedom=(tee?1:.82)*t**.78*(1+.12*Math.sin(3*a+.8*j))
      const limit=freedom*(side ? .025 : .039)*(t===1 && !tee ? .72 : 1)
      // Clearance for the upper thighs as each leg passes under the hem.
      const thigh=!tee && !side && t===1 ? Math.sign(u*v)*Math.min(1,Math.abs(u*v)*2.6) : 0
      nodes.push({i:index*3,x,y,z,u,v,side,freedom,limit,left,right,above,below,thigh,hem:!side && t===1,
        at:((start+j)*width+i)*4,wrap:i===0?n*4:0,
        across:1/(2*Math.sin(tau/n)*Math.hypot(rx*v,rz*u)),
        vertical:(count-1)/((top-bottom)*(j===count-1?1:2))})
      if (j) {
        links.push(index,left,1,index,above,1,index,left-n,.34,index,right-n,.34)
      }
    }
  }
  // Structural and diagonal springs resist stretch along the original seam.
  const springs=[]
  for(let k=0;k<links.length;k+=3) {
    const a=nodes[links[k]],b=nodes[links[k+1]]
    const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z
    springs.push({a:3*links[k],b:3*links[k+1],x,y,z,len:Math.sqrt(x*x+y*y+z*z),k:links[k+2]})
  }
  return {body,sleeves,nodes,springs,tee}
}

// Cache only the immutable rest shape. Velocities and offsets belong to garment().
const patterns=new WeakMap()
function pattern(clothing) {
  if(!patterns.has(clothing)) {
    patterns.set(clothing,cut(clothing.type==='shirt',clothing.torso,clothing.sleeve))
  }
  return patterns.get(clothing)
}

// Some imported shirts have one dye flag per triangle, sampled at a single
// corner of the atlas. Rebuild a continuous mask in the unposed mesh instead.
// The fragment shader separates the ink and fur within the edge triangles.
function shirtMask(x,y,z,{hem,collar,backRise=0},body,sleeve) {
  const side=Math.abs(x)
  const torso=body.rx*1.25-side
  const cuff=sleeve.bottom+.72*(side-sleeve.shoulder-sleeve.reach)-.63*sleeve.rx
  const arm=Math.min(y-cuff,sleeve.shoulder+sleeve.reach+1.4*sleeve.rx-side)
  // Follow the hem up the hips and above the base of the tail.
  const hip=Math.min(1,(side/body.rx)**2)
  const waist=hem+.009*hip+backRise*Math.max(0,Math.min(1,-z/body.rz))
  const distance=Math.min(y-waist,collar-y,Math.max(torso,arm),z+1.25*body.rz,body.rz*1.95-z)
  return .5+clamp(distance*10,.5)
}

// Bind once per shared geometry. The pocket, stitching and drawcords use the
// same surface coordinates as the sweatshirt even though they have other dyes.
export function bindCloth(mesh,clothing) {
  const {body,sleeves,tee}=pattern(clothing)
  const {position,skinIndex,uv,uv1}=mesh.geometry.attributes
  const coords=new BufferAttribute(new Float32Array(position.count*2),2)
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    if (clothing.dye) uv1.setX(i,shirtMask(x,y,z,clothing.dye,body,sleeves[0]))
    if (tee && uv1.getX(i)<.5) continue
    const bone=mesh.skeleton.bones[skinIndex.getX(i)].name
    const arm=/^(Shoulder|Arm|Elbow)/.test(bone)
    if (clothing.dye && !arm && !/^(Chest|Spine|Pelvis)$/.test(bone)) continue
    if (!tee && (!arm && bone!=='Chest' && bone!=='Hips' || !uv.getX(i) && y<.92)) continue
    const p=arm?sleeves[+(x>0)]:body
    if(y>=p.top || y<p.bottom-.055) continue
    const t=Math.min(1,(p.top-y)/(p.top-p.bottom))
    const cx=p.side ? p.side*(p.shoulder+p.reach*t) : 0
    const cz=p.side && !tee ? .035*t*t : 0
    const angle=Math.atan2((x-cx)/p.rx,(z-cz)/p.rz)
    coords.setXY(i,.5+p.n*((angle/tau+1)%1),.5+p.start+t*(p.count-1))
  }
  mesh.geometry.setAttribute('clothUV',coords)
}

// The two halves store signed displacements and normal corrections. A copied
// first column lets the GPU interpolate across each seam, including on mobile.
export function clothTexture(capacity=1) {
  const data=new Uint8Array(bytes*capacity).fill(128)
  const texture=new DataTexture(data,width,rows*capacity)
  texture.minFilter=texture.magFilter=LinearFilter
  texture.needsUpdate=true
  return texture
}

export const clothShader=`
  attribute vec2 clothUV;
  uniform sampler2D drape;
  void deformCloth(inout vec3 p,inout vec3 n,int slot) {
    if (clothUV.x==0.) return;
    vec2 coord=(clothUV+vec2(0.,float(slot)*${rows}.))/vec2(textureSize(drape,0));
    vec3 offset=texture2D(drape,coord).rgb*255.-128.;
    vec3 tilt=texture2D(drape,coord+vec2(.5,0.)).rgb*255.-128.;
    p+=offset*.0004;
    n=normalize(n+tilt*.005);
  }
`

function pack(nodes,q,data) {
  for (const p of nodes) {
    const k=p.at,m=k+width*2
    const a=p.left*3,b=p.right*3,c=p.above*3,d=p.below*3
    const i=p.i
    const du=((q[b]-q[a])*p.u+(q[b+2]-q[a+2])*p.v)*p.across
    const dv=((q[d]-q[c])*p.u+(q[d+2]-q[c+2])*p.v)*p.vertical
    data[k]=128+Math.round(q[i]*2500)
    data[k+1]=128+Math.round(q[i+1]*2500)
    data[k+2]=128+Math.round(q[i+2]*2500)
    data[m]=128+Math.round(clamp(-du*p.v*200,127))
    data[m+1]=128+Math.round(clamp(dv*200,127))
    data[m+2]=128+Math.round(clamp(du*p.u*200,127))
    if(p.wrap) {
      data.copyWithin(k+p.wrap,k,k+3)
      data.copyWithin(m+p.wrap,m,m+3)
    }
  }
}

// A local mass-spring surface over the skinned rest shape. Motion of the
// pelvis, arms and player drives the cloth even between network updates.
export function garment(clothing) {
  const {nodes,springs}=pattern(clothing)
  const q=new Float32Array(nodes.length*3),velocity=new Float32Array(q.length)
  const data=new Uint8Array(bytes).fill(128)
  const motion={rise:0,swing:0}
  let last,px,py,pz,angle,swing,carry=0,energy=0
  let vx=0,vy=0,vz=0,turn=0,arm=0
  function reset() {
    last=undefined
    vx=vy=vz=turn=arm=carry=energy=0
    q.fill(0)
    velocity.fill(0)
    data.fill(128)
  }
  function advance(ax,ay,az,spin,flap,wind) {
    const drag=Math.exp(-step*10)
    for(const s of springs) {
      const {a,b}=s
      const x=s.x+q[b]-q[a],y=s.y+q[b+1]-q[a+1],z=s.z+q[b+2]-q[a+2]
      const f=step*s.k*620*(1-s.len/Math.sqrt(x*x+y*y+z*z+.000000001))
      velocity[a]+=x*f;velocity[a+1]+=y*f;velocity[a+2]+=z*f
      velocity[b]-=x*f;velocity[b+1]-=y*f;velocity[b+2]-=z*f
    }
    energy=0
    for(const p of nodes) {
      const {i,limit,freedom,u,v,side}=p
      if (!limit) {
        velocity[i]=velocity[i+1]=velocity[i+2]=0
        continue
      }
      const stiffness=235+(1-freedom)*300
      // Positive game yaw turns toward local -X, and positive arm rotation
      // swings the cuff toward -Z. Inertia pulls in the opposite direction.
      const fx=ax+spin*p.z+wind*(.8+.45*u)
      const fz=az-spin*p.x+side*flap
      const pressure=Math.max(0,fx*u+fz*v)
      const fy=ay+.28*pressure
      let dx=(velocity[i]+step*(fx*freedom-stiffness*q[i]))*drag
      let dy=(velocity[i+1]+step*(fy*freedom-stiffness*q[i+1]))*drag
      let dz=(velocity[i+2]+step*(fz*freedom-stiffness*q[i+2]))*drag
      let x=q[i]+step*dx,y=q[i+1]+step*dy,z=q[i+2]+step*dz
      // Collide against the fitted torso / arm and limit travel at the seams.
      // Keep the hem outside the trousers even when a gust shears it sideways.
      const clearance=Math.max(.034*p.thigh*motion.swing,.32*Math.abs(x*v-z*u))
      const contact=p.hem ? Math.min(limit*.95,clearance) : -Math.min(side ? .005 : .007,limit*.35)
      const overlap=x*u+z*v-contact
      if (overlap<0) {
        x-=u*overlap;z-=v*overlap
        const inward=Math.min(0,dx*u+dz*v)
        dx-=u*inward;dz-=v*inward
      }
      const length2=x*x+y*y+z*z
      if (length2>limit*limit) {
        const scale=limit/Math.sqrt(length2)
        x*=scale;y*=scale;z*=scale
        const outward=Math.max(0,(dx*x+dy*y+dz*z)/(limit*limit))
        dx-=x*outward;dy-=y*outward;dz-=z*outward
      }
      q[i]=x;q[i+1]=y;q[i+2]=z
      velocity[i]=dx;velocity[i+1]=dy;velocity[i+2]=dz
      energy=Math.max(energy,length2+.004*(dx*dx+dy*dy+dz*dz))
    }
  }
  function update(now,position,yaw=0,down=0,wind=0) {
    const x=position?.x||0,y=position?.y||0,z=(position?.z||0)+motion.rise
    const dt=now-last
    if (dt>=0 && dt<1/150) return false
    const delta=yaw-angle
    const da=Math.atan2(Math.sin(delta),Math.cos(delta))
    const teleport=!(dt>0 && dt<.16) || Math.abs(da)>1.1 ||
      (x-px)**2+(y-py)**2+(z-pz)**2>.8**2
    if (teleport) reset()
    const smooth=1-Math.exp(-dt*24)
    const change=(distance,speed)=>teleport?0:(distance/dt-speed)*smooth
    const dx=change(x-px,vx),dy=change(y-py,vy),dz=change(z-pz,vz)
    const rotation=change(da,turn),stride=change(motion.swing-swing,arm)
    px=x;py=y;pz=z;angle=yaw;swing=motion.swing;last=now
    if (teleport) return true
    vx+=dx;vy+=dy;vz+=dz;turn+=rotation;arm+=stride
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    const fx=dx/dt+vx*1.15,fy=dy/dt+vy*1.15
    const ax=clamp(.53*(fx*cos-fy*sin),11)
    const az=clamp(-.53*(fx*sin+fy*cos)+9.81*Math.sin(down*1.5),11)
    const ay=clamp(-.8*dz/dt+9.81*(1-Math.cos(down*1.5)),9)
    const spin=clamp(.72*rotation/dt+turn*2.1,45)
    const flap=clamp(.084*stride/dt,10)
    if (energy<1e-8 && Math.abs(ax)+Math.abs(ay)+Math.abs(az)+Math.abs(spin)+Math.abs(flap)+Math.abs(wind)+Math.abs(motion.swing)<.012) {
      if (!energy) return false
      q.fill(0);velocity.fill(0);energy=carry=0
      data.fill(128)
      return true
    }
    carry+=Math.min(dt,.09)
    if(carry<step) return false
    while(carry>=step) {
      advance(ax,ay,az,spin,flap,wind)
      carry-=step
    }
    pack(nodes,q,data)
    return true
  }
  return {
    motion,update,reset,
    write(texture,index=0){texture.image.data.set(data,index*bytes)},
    get moving(){return energy>0}
  }
}

