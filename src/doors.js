import {Raycaster} from 'three'
import {overlapsChair} from './chairs.js'
import {depotSwing,depotHinge} from './depot-layout.js'

// Closed-to-open rotation around the vertical hinge. Rest axes match the export.
function leaf(id,x,y,dx,dy,turn,thickness=.04) {
  return {id,x,y,dx,dy,turn,radius:.20+thickness,meshes:[]}
}
function group(label,open,parts){
  return {label,parts,open,t:open?1:0,blocked:false}
}
const smooth=t=>t*t*(3-2*t)
function angle(part,t){
  return (smooth(t)-part.rest)*part.turn*Math.PI/2
}
function distance(part,t,x,y){
  const a=angle(part,t), c=Math.cos(a), s=Math.sin(a)
  const dx=part.dx*c-part.dy*s,dy=part.dy*c+part.dx*s
  x-=part.x;y-=part.y
  const length2=dx*dx+dy*dy
  const f=length2?Math.max(0,Math.min(1,(dx*x+dy*y)/length2)):0
  return Math.hypot(x-f*dx,y-f*dy)
}
function hit(group,t,x,y){
  return group.parts.some(p=>distance(p,t,x,y)<p.radius)
}
export class Doors{
  constructor(clusters=[],openings=[],sight=null){
    this.revision=0
    this.pointerRay=new Raycaster()
    this.barriers=[]
    this.chairs=[]
    this.sight=sight
    this.addBarrier([3.30,-5.774,.94],[5.8,-5.774,.94],.164)
    this.addBarrier([7.56,9.397,4.04],[7.95,9.397,4.04],.045)
    this.addBarrier([9.02,13.608,3.83],[9.02,14.124,3.83],.012)
    this.list=[
      group('puerta del anexo',false,[leaf('annex',4.095,4.996,0,-.806,-1)]),
      group('portón',false,[leaf('left',.69,3.344,.926,0,1,.093),leaf('right',2.546,3.344,-.928,0,-1,.093)]),
      group('puerta lateral',false,[leaf('side',3.05,1.69,0,.92,-1,.048)])
    ]
    for(const [label,z,open,leaves] of openings){
      const d=group(label,open&&leaves[0][0]!=='library',leaves.map(([name,x,y,dx,dy,angle])=>{
        // Keep the parcels clear of the swing and the bathroom door ajar.
        if(name==='library')return leaf(name,x,y,0,.799,1,.021)
        if(name==='bathA')return leaf(name,x,y,.32,-.852,-Math.atan2(.852,.32)*2/Math.PI,.021)
        // The rear bathroom opens against the curtain, hinged on the right.
        if(name==='bathB')return leaf(name,5.655,10.226,0,.848,-1,.021)
        if(name==='storage')return leaf(name,depotHinge[0],depotHinge[1],.836*Math.cos(depotSwing),.836*Math.sin(depotSwing),depotSwing*2/Math.PI,.021)
        return leaf(name,x,y,dx,dy,angle/90,.021)
      }))
      d.floor=z
      this.list.push(d)
    }
    for(const d of this.list)for(const part of d.parts){
      d.floor??=0
      part.rest=d.t
      part.meshes=clusters.filter(c=>c.leaf===part.id)
    }
    this.light={value:[1,0,0]}
    for(const {m} of clusters)m.material.uniforms.openings=this.light
  }
  addBarrier([x,y,z],[u,v,w],r,furniture){
    this.barriers.push({furniture,x,y,z:(z+w)*.5,dx:u-x,dy:v-y,radius:r+.20,rest:0,turn:0})
  }
  blocks(x,y,level,from){
    const foot=level/25-.4
    if(this.furniture?.(x,y,foot,from))return true
    // If a chair falls onto the visitor, let them step back out.
    for(const b of this.chairs)if(overlapsChair(b,x,y,foot,1.67,.185)&&
      !(from&&overlapsChair(b,from.x,from.y,foot,1.67,.185)))return true
    for(const b of this.barriers){
      if(b.stored||this.furniture&&b.furniture)continue
      if(b.z>foot&&b.z<foot+1.67&&Math.abs(x-b.x)<=Math.abs(b.dx)+b.radius&&Math.abs(y-b.y)<=Math.abs(b.dy)+b.radius&&distance(b,0,x,y)<b.radius)return true
    }
    return this.list.some(d=>Math.abs(level/25-.4-d.floor)<.88 && hit(d,d.t,x,y))
  }
  visible(d,x,y,u,v){
    if(!this.sight)return true
    const layer=d.floor<2?0:d.floor<5?1:2
    const steps=Math.ceil(Math.hypot(u,v)*36)
    for(let i=1;i<steps-2;i++){
      const ix=Math.round((x+1+u*i/steps)*25)
      const iy=Math.round((y+11+v*i/steps)*25)
      if(ix<0||ix>=300||iy<0||iy>=1250)continue
      const bit=(layer*1250+iy)*300+ix
      if(this.sight[bit>>3]&(1<<(bit&7)))return false
    }
    return true
  }
  nearby(camera,yaw){
    const {x,y,z}=camera.position

    let best=Infinity,choice=null
    for(const d of this.list){
      if(Math.abs(z-d.floor-1.56)>.9)continue
      const id=d.parts[0].id
      if(id==='annex'&&(x<2.99||y<2.64||(x>4.17&&(y<4.09||y>5.12))))continue
      if(id==='side'&&(y>3.35||x>4.2||(x>3.1&&y>3.14)))continue
      if(id==='left'&&(x>2.86||y<1.23))continue
      for(const p of d.parts){
        if(Math.abs(x-p.x)>3.2||Math.abs(y-p.y)>3.2)continue
        const dist=Math.min(distance(p,d.t,x,y),distance(p,0,x,y)+.1)
        if(dist>(id==='left'||id==='main'?2.48:1.92))continue
        const a=angle(p,d.t)
        const u=p.x+.52*(p.dx*Math.cos(a)-p.dy*Math.sin(a))-x
        const v=p.y+.52*(p.dx*Math.sin(a)+p.dy*Math.cos(a))-y
        const aim=(a,b)=>(a*Math.sin(yaw)+b*Math.cos(yaw))/Math.max(.001,Math.hypot(a,b))
        const r=angle(p,0),ax=p.x+.55*(p.dx*Math.cos(r)-p.dy*Math.sin(r))-x,ay=p.y+.55*(p.dx*Math.sin(r)+p.dy*Math.cos(r))-y
        const facing=Math.max(this.visible(d,x,y,u,v)?aim(u,v):-2,
          this.visible(d,x,y,ax,ay)?aim(ax,ay)-.12:-2)
        if(facing===-2)continue
        if(facing<.54&&dist>.4&&!d.blocked)continue
        const score=dist-1.24*facing-(d.blocked?1:0)
        if(score<best){best=score;choice=d}
      }
    }
    return choice
  }
  // For a direct tap require the actual leaf or its fittings, even when the
  // assisted centre prompt is pointing at the empty space in the doorway.
  hit(camera,event){
    camera.updateMatrixWorld()
    const ray=this.pointerRay
    ray.far=Infinity
    ray.setFromCamera({x:event.clientX*2/innerWidth-1,y:1-event.clientY*2/innerHeight},camera)
    let choice
    const {x,y,z}=camera.position
    for(const d of this.list){
      if(Math.abs(z-d.floor-1.56)>.9)continue
      for(const part of d.parts){
        const reach=part.id==='main'||d.parts[0].id==='left'?2.48:1.92
        if(distance(part,d.t,x,y)>reach)continue
        for(const {m} of part.meshes){
          if(!m.visible)continue
          const hit=ray.intersectObject(m,false)[0]
          if(!hit)continue
          const u=hit.point.x-x,v=hit.point.y-y
          if(Math.hypot(u,v)>reach||!this.visible(d,x,y,u,v))continue
          ray.far=hit.distance
          choice=d
        }
      }
    }
    return choice
  }
  tap(camera,event){
    return this.operate(this.hit(camera,event))
  }
  operate(choice){
    if(!choice)return false
    choice.open=!choice.open;choice.blocked=false
    this.onIntent?.(choice)
    return true
  }
  toggle(walker){
    this.operate(this.nearby(walker.camera,walker.yaw))
  }
  step(dt,pos){
    let moved=false
    this.list.forEach((d,index)=>{
      const target=Number(d.open)
      if(target===d.t){d.lastMotion=undefined;return}
      const before=d.t,wasBlocked=d.blocked
      const now=performance.now()
      const elapsed=d.lastMotion===undefined?dt:Math.max(0,(now-d.lastMotion)*.001)
      if(d.lastMotion!==undefined)d.lastMotion=now
      const delta=elapsed/(index===1?.94:.66)
      d.blocked=false
      // Sweep in substeps. If occupied, wait until the visitor clears the swing.
      for(let left=delta;left>0&&d.t!==target;left-=.009){
        const t=d.t+Math.sign(target-d.t)*Math.min(.009,left,Math.abs(target-d.t))
        if(Math.abs(pos.z-1.56-d.floor)<1&&hit(d,t,pos.x,pos.y)||this.chairInSwing(d,t)){d.blocked=true;break}
        d.t=t;moved=true
      }
      if(Math.abs(d.t-target)<1e-10)d.t=target
      if(before!==d.t){
        this.revision++
        if(before===0||before===1||wasBlocked||d.direction!==d.open){
          this.onMotion?.(d,before===0?'unlatch':'swing')
        }
        d.direction=d.open
        if(d.t===target)this.onMotion?.(d,target?'open':'close')
      }
      if(d.blocked&&!wasBlocked)this.onMotion?.(d,'blocked')
      if(index<3)this.light.value[index]=smooth(d.t)
      for(const part of d.parts){
        const a=angle(part,d.t),c=Math.cos(a),s=Math.sin(a)
        for(const {m,lo} of part.meshes){
          const u=lo[0]-part.x,v=lo[1]-part.y
          m.position.set(part.x+c*u-s*v,part.y+s*u+c*v,lo[2])
          m.rotation.z=a
          m.updateMatrix()
        }
      }
    })
    return moved
  }
  chairInSwing(d,t){
    for(const part of d.parts){
      const a=angle(part,t),c=Math.cos(a),s=Math.sin(a)
      const u=part.dx*c-part.dy*s,v=part.dy*c+part.dx*s
      const count=Math.ceil(Math.hypot(u,v)/.1)
      for(const b of this.chairs){
        if(distance(part,t,b.group.position.x,b.group.position.y)>b.contactRadius+.1)continue
        for(let i=0;i<=count;i++)if(overlapsChair(b,part.x+u*i/count,part.y+v*i/count,d.floor,2,.06))return true
      }
    }
    return false
  }
}
