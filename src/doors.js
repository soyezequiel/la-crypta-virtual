import {aimRay} from './interactions/ray.js'
import {Raycaster,Vector3,Quaternion} from 'three'
import {overlapsChair} from './chairs.js'
import {depotSwing,depotHinge} from './depot-layout.js'

// Closed-to-open rotation around the vertical hinge. Rest axes match the export.
function leaf(id,x,y,dx,dy,turn,thickness=.04) {
  const main=id==='main'
  return {id,x,y,dx,dy,turn,radius:.20+thickness,meshes:[],
    leverHeight:main?1.093:1.045,leverInset:main||id==='side'?.117:id==='cupboard'?.103:.061,leverLength:main?.157:.126,
    leverDepth:main?.136:id==='cupboard'?.112:thickness+.057}
}
function group(label,open,parts){
  return {label,parts,open,t:open?1:0,blocked:false}
}
const smooth=t=>t*t*(3-2*t)
const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n))
const phase=f=>f===0||f===1?f:.5-Math.sin(Math.asin(1-2*f)/3)
const up=new Vector3(0,0,1),tilt=new Quaternion()
const leverTravel=.47
// The centre of the moving brass rod, in the same frame as pose(). The
// tangent follows the tilt of the lever, the normal faces the chosen side.
function leverPose(d,p,side,point,tangent,normal){
  const a=angle(p,d.t)+Math.atan2(p.dy,p.dx),c=Math.cos(a),s=Math.sin(a)
  const b=leverTravel*(d.press||0),u=Math.cos(b),v=Math.sin(b)
  const len=Math.hypot(p.dx,p.dy)-p.leverInset-p.leverLength*.5*u,depth=side*p.leverDepth
  point.set(p.x+c*len-s*depth,p.y+s*len+c*depth,d.floor+p.leverHeight-p.leverLength*.5*v)
  tangent?.set(c*u,s*u,v)
  normal?.set(-side*s,side*c,0)
}
export function pose(d){
  const p=d.parts[0],a=angle(p,d.t),c=Math.cos(a),s=Math.sin(a)
  for(const {m,lo,lever} of p.meshes){
    const u=lo[0]-p.x,v=lo[1]-p.y
    m.position.set(p.x+c*u-s*v,p.y+s*u+c*v,lo[2])
    m.quaternion.setFromAxisAngle(up,a)
    if(lever)m.quaternion.multiply(tilt.setFromAxisAngle(lever,-leverTravel*(d.press||0)))
    m.updateMatrix()
  }
}
function angle(part,t){
  return ((t<0?-smooth(-t):smooth(t))-part.rest)*part.turn*Math.PI/2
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
    this.addBarrier([7.959,5.936,1.06],[7.959,6.447,1.06],.016)
    this.addBarrier([7.973,5.935,1.06],[8.549,5.935,1.06],.015)
    this.addBarrier([5.014,7.354,1.02],[5.014,7.55,1.02],.026)
    for(const x of [2.035,5.025])this.addBarrier([x,12.78,4.43],[x,13.176,4.43],.038)
    this.list=[
      group('puerta del anexo',false,[leaf('annex',4.095,4.996,0,-.806,-1)]),
      // Inset hinges let the back of each thick leaf clear the stone jamb.
      group('portón',false,[leaf('left',.79,3.344,.826,0,1,.093),leaf('right',2.446,3.344,-.826,0,-1,.093)]),
      group('puerta lateral',false,[leaf('side',3.05,1.69,0,.92,-1,.048)])
    ]
    for(const [label,z,open,leaves] of openings){
      const d=group(label,open&&leaves[0][0]!=='library',leaves.map(([name,x,y,dx,dy,angle])=>{
        // Keep the parcels clear of the swing and the bathroom door ajar.
        if(name==='streetL'||name==='streetR')return leaf(name,x,y,name==='streetL'?1.392:-1.345,0,angle/90,.054)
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
    // Append the second leaves so existing single-door indices stay stable.
    for(const d of this.list.slice()){
      if(d.parts.length!==2)continue
      d.legacyId=d.parts.map(p=>p.id).sort().join('+')
      const twin=group(d.label,d.open,[d.parts.pop()])
      twin.floor=d.floor
      d.twin=twin
      twin.twin=d
      this.list.push(twin)
    }
    if(clusters.some(c=>c.leaf==='ironGate')){
      const gate=group('reja del hall',true,[leaf('ironGate',7.59,8.06,0,.804,-1,.013)])
      gate.floor=3.392
      this.list.push(gate)
    }
    for(const d of this.list)for(const part of d.parts){
      d.floor??=0
      part.rest=d.t
      part.meshes=clusters.filter(c=>c.leaf===part.id)
    }
    this.light={value:[1,0,0]}
    for(const {m} of clusters)m.material.uniforms.openings=this.light
  }
  handles(scene,home,fixture){
    for(const d of this.list)for(const p of d.parts){
      const length=Math.hypot(p.dx,p.dy)
      const {leverHeight,leverInset,leverLength,leverDepth}=p,main=p.id==='main'
      const kit=fixture(scene,home,'Manija · '+d.label,[p.x,p.y,d.floor+leverHeight],
        Math.atan2(p.dy,p.dx),3,[1,.93,.83],[.57,.46,.38])
      const end=length-leverInset
      const u=p.dx/length,v=p.dy/length
      const knob=fixture(scene,home,'Palanca · '+d.label,[p.x+end*u,p.y+end*v,d.floor+leverHeight],
        Math.atan2(v,u),3,[1,.93,.83],[.57,.46,.38])
      for(const s of [-1,1]){
        const r=p.id==='cupboard'?.032:p.radius-.2
        if(!main)kit.rod([end,s*r,0],[end,s*(r+.009),0],.035,0x604733,1,24)
        kit.rod([end,s*r,0],[end,s*leverDepth,0],main?.019:.014,main?0x211d1b:0xcba864,1,16)
        knob.rod([0,s*leverDepth,0],[-leverLength,s*leverDepth,0],main?.016:.013,main?0x211d1b:0xb18c54,1,20)
      }
      const n=home.clusters.length
      kit.build(null,p.id)
      p.meshes.push(...home.clusters.slice(n))
      const first=home.clusters.length
      knob.build(null,p.id)
      for(const chunk of home.clusters.slice(first)){
        chunk.lever=new Vector3(-v,u,0)
        p.meshes.push(chunk)
      }
    }
  }
  handle(camera,hand,contact){
    let choice,best=Infinity
    const point=new Vector3(),eye=camera.position
    for(const d of this.list)for(const p of d.parts){
      if(Math.abs(eye.z-d.floor-1.1)>1.15)continue
      for(const side of [-1,1]){
        leverPose(d,p,side,point)
        const gap=hand.position.distanceTo(point)
        if(gap>.12&&hand.ray.distanceToPoint(point)>.079)continue
        if(gap>=best||gap>1.5||eye.distanceTo(point)>1.95||!this.visible(d,eye.x,eye.y,point.x-eye.x,point.y-eye.y))continue
        best=gap;choice=d
        if(contact){contact.part=p;contact.point=point.clone();contact.side=side}
      }
    }
    return choice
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
      if((id==='left'||id==='right')&&(x>2.86||y<1.23))continue
      for(const p of d.parts){
        if(Math.abs(x-p.x)>3.2||Math.abs(y-p.y)>3.2)continue
        const dist=Math.min(distance(p,d.t,x,y),distance(p,0,x,y)+.1)
        if(dist>(id==='left'||id==='right'||id==='main'?2.48:1.92))continue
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
  hit(camera,event,contact){
    if(event?.side&&event?.position)return this.handle(camera,event,contact)
    camera.updateMatrixWorld()
    const ray=this.pointerRay
    ray.far=Infinity
    aimRay(ray,camera,event)
    let choice
    const {x,y,z}=camera.position
    for(const d of this.list){
      if(Math.abs(z-d.floor-1.56)>.9)continue
      for(const part of d.parts){
        const reach=part.id==='main'||part.id==='left'||part.id==='right'?2.48:1.92
        if(distance(part,d.t,x,y)>reach)continue
        for(const {m} of part.meshes){
          if(!m.visible)continue
          const hit=ray.intersectObject(m,false)[0]
          if(!hit)continue
          const u=hit.point.x-x,v=hit.point.y-y
          if(Math.hypot(u,v)>reach||!this.visible(d,x,y,u,v))continue
          ray.far=hit.distance
          if(contact){contact.part=part;contact.point=hit.point}
          choice=d
        }
      }
    }
    return choice
  }
  // Keep the initial contact point attached to the hand. Convert its
  // angle back through the easing curve used by the desktop animation.
  dragFor(pointer){
    return this.drag?.pointer===pointer?this.drag:this.secondDrag?.pointer===pointer?this.secondDrag:null
  }
  dragging(d){return this.drag?.door===d||this.secondDrag?.door===d}
  grasp(camera,pointer){
    const contact={}
    const door=this.hit(camera,pointer,contact)
    if(!door||!pointer?.position||this.dragFor(pointer)||this.secondDrag)return false
    if(this.drag&&this.drag.door.twin!==door)return false
    const {part,point}=contact
    const x=point.x-part.x,y=point.y-part.y
    if(Math.hypot(x,y)<.08||!part.turn)return false
    // The rendered glove follows the actual leaf, even at a blocked stop.
    // Only physical controller displacement should drive the hinge.
    const input=pointer.controllerPosition??pointer.position
    const start=input.clone(),initial=Math.sign(door.t)*smooth(Math.abs(door.t))
    if(this.reserve?.(door)===false)return false
    const previous=door.stop,open=door.open
    let before=initial,last=performance.now(),speed=0
    door.coast=0
    door.pushed=false
    door.stop=door.t
    door.lastMotion=undefined
    const grip={door,pointer,source:pointer.source,previous,open,
      gripPose(point,tangent,normal){leverPose(door,part,contact.side,point,tangent,normal)},
      get speed(){return performance.now()-last<120?speed:0},move(){
      const now=performance.now(),dt=.001*(now-last)
      const down=start.z-input.z
      // The squeeze gives a short assisted depression. Moving the wrist
      // downwards flexes the handle further before the leaf swings.
      door.pressTarget=clamp(.44+down/.07)
      if(!door.t&&door.pressTarget<.2)return
      const u=x+(input.x-start.x),v=y+(input.y-start.y)
      if(Math.hypot(u,v)<.06)return
      const rotation=Math.atan2(x*v-y*u,x*u+y*v)
      const value=initial+rotation/(part.turn*Math.PI/2)
      const reverse=part.id==='kitchen'&&value<0
      const f=Math.max(0,Math.min(1,reverse?-value:value))
      door.stop=phase(f)
      if(reverse)door.stop*=-1
      door.open=door.stop>=.5
      // Estimate angular velocity over the last few samples. The release
      // frame often repeats the previous pose, especially on a Quest.
      const change=(reverse?-f:f)-before
      if(dt>=.004&&dt<.15&&Math.abs(change)<.35){
        speed+=(clamp(change/dt,-2.4,2.4)-speed)*(1-Math.exp(-dt/.065))
      }else speed=0
      last=now
      before=reverse?-f:f
    }}
    if(this.drag)this.secondDrag=grip
    else this.drag=grip
    return true
  }
  releaseGrip(moving=true,pointer=this.drag?.pointer){
    const grip=this.dragFor(pointer)
    if(!grip)return
    const {door,previous,open,speed}=grip
    door.pressTarget=0
    if(grip===this.drag)this.drag=this.secondDrag??null
    this.secondDrag=null
    door.stop=door.t
    door.open=door.t>=.5
    if(door.parts[0].id==='kitchen'){
      door.open=Math.abs(door.t)>.93
      door.stop=door.open?Math.sign(door.t):0
      door.spring=0
    }else if(moving&&!door.blocked&&Math.abs(speed)>.16){
      // Integrate the decaying angular speed, then return to the animation
      // phase used for collision sweeps and replicated door targets.
      const decay=.34
      door.stop=phase(clamp(smooth(door.t)+speed*decay))
      door.coast=door.stop===door.t?0:decay
      door.open=door.stop>=.5
    }
    door.blocked=false
    if(this.onIntent?.(door)===false){door.stop=previous;door.open=open;door.coast=0}
  }
  // A closed latch cannot be walked through. For a free leaf apply
  // torque away from the approaching body, then let the sweep check it.
  push(from,x,y,level){
    for(const d of this.list){
      if(this.dragging(d)||Math.abs(level/25-.4-d.floor)>.88||Math.abs(d.t)<.012)continue
      const p=d.parts[0]
      const gap=distance(p,d.t,x,y)
      if(gap>=p.radius||gap>=distance(p,d.t,from.x,from.y))continue
      const sign=distance(p,d.t+.012,x,y)>distance(p,d.t-.012,x,y)?1:-1
      const kitchen=p.id==='kitchen'
      const stop=clamp(d.t+sign*.13,kitchen?-1:0)
      if(stop===d.t||!kitchen&&sign*(d.stop-d.t)>.08)continue
      if(this.canPush?.(d)===false)continue
      d.stop=stop
      d.open=Math.abs(stop)>=.5
      d.coast=.09
      d.pushed=true
    }
  }
  tap(camera,event){
    return this.operate(this.hit(camera,event))
  }
  operate(choice){
    if(!choice||this.canPush?.(choice)===false)return false
    choice.coast=0
    choice.pushed=false
    const previous=choice.stop
    choice.stop=undefined
    choice.open=!choice.open;choice.blocked=false
    if(this.onIntent?.(choice)===false){choice.open=!choice.open;choice.stop=previous}
    return true
  }
  toggle(walker){
    this.operate(this.nearby(walker.camera,walker.yaw))
  }
  step(dt,pos){
    let moved=false
    this.list.forEach((d,index)=>{
      const press=d.press||0,wanted=d.pressTarget||0
      if(press!==wanted){
        d.press=wanted+(press-wanted)*Math.exp(-dt*24)
        if(Math.abs(d.press-wanted)<.01)d.press=wanted
        pose(d)
        moved=true
      }
      let target=d.stop??Number(d.open)
      const returning=d.parts[0].id==='kitchen'&&!target&&!this.dragging(d)
      if(returning){
        // Exact damped oscillator, independent of display refresh rate.
        // After a long pause sweep to the rest position without replaying
        // several stale oscillations through the user's hands.
        const v=d.spring||0,decay=Math.exp(-2.6*dt)
        const c=Math.cos(4.7*dt),s=Math.sin(4.7*dt)/4.7
        const angle=decay*(d.t*c+(v+2.6*d.t)*s)
        d.spring=decay*(v*c-(2.6*v+(4.7**2+2.6**2)*d.t)*s)
        if(dt>=1||Math.abs(angle)+Math.abs(d.spring)<.018)d.spring=0
        else target=Math.max(-1,Math.min(1,angle))
      }else d.spring=0
      if(target===d.t){d.lastMotion=undefined;return}
      const before=d.t,wasBlocked=d.blocked
      const now=performance.now()
      const elapsed=d.lastMotion===undefined?dt:Math.max(0,(now-d.lastMotion)*.001)
      if(d.lastMotion!==undefined)d.lastMotion=now
      const gate=index===1||d.twin===this.list[1]
      let delta=returning||this.dragging(d)?Math.abs(target-d.t):elapsed/(gate ? .94 : .66)
      if(d.coast&&!returning&&!this.dragging(d)){
        const blend=1-Math.exp(-dt/d.coast)
        delta=d.pushed?Math.abs(target-d.t)*blend:
          Math.abs(phase(smooth(d.t)+(smooth(target)-smooth(d.t))*blend)-d.t)
        if(Math.abs(target-d.t)<.003)delta=Math.abs(target-d.t)
      }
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
        if(d.t===target&&(target===0||target===1))this.onMotion?.(d,target?'open':'close')
      }
      if(d.blocked)d.spring=0
      if(d.blocked&&!wasBlocked)this.onMotion?.(d,'blocked')
      if(d.blocked&&d.coast){d.stop=d.t;d.open=Math.abs(d.t)>=.5}
      if(d.t===target||d.blocked){
        d.coast=0
        if(d.pushed){
          d.pushed=false
          if(d.parts[0].id==='kitchen')d.stop=Math.abs(d.t)>.93?Math.sign(d.t):0
          d.open=Math.abs(d.stop)>=.5
          this.onIntent?.(d)
        }
      }
      if(index<3)this.light.value[index]=smooth(d.t)
      if(gate)this.light.value[1]=(smooth(d.t)+smooth(d.twin.t))/2
      pose(d)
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
