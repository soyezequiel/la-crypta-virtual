import {MathUtils,Vector3} from 'three'

const {clamp}=MathUtils
const backAngle={rattan1:Math.PI/2,rattan2:-Math.PI/2,rattan3:-.28}
function onBack(sofa,hand){
  if(!hand.visible||sofa.hidden||sofa.stored)return false
  const [x,y,a,z]=sofa.pose,angle=a+backAngle[sofa.id],c=Math.cos(angle),s=Math.sin(angle)
  const width=sofa.id==='rattan3'?.894:sofa.h
  function near(p){
    const u=p.x-x,v=p.y-y
    return p.z-z>.29&&p.z-z<.83&&Math.abs(u*c+v*s)<width/2+.053&&Math.abs(v*c-u*s-.339)<.18
  }
  return near(hand.position)||!!hand.indexTip&&near(hand.indexTip)
}

// Separating axes of both oriented footprints. A pre-existing overlap in a
// saved layout must not prevent moving the sofa away from the obstruction.
function penetration(sofa,[x,y,a],other){
  const [u,v,b]=other.pose,dx=x-u,dy=y-v
  if(Math.hypot(dx,dy)>sofa.radius+other.radius+.01)return -1
  const c=Math.abs(Math.cos(a-b)),s=Math.abs(Math.sin(a-b))
  const ac=Math.cos(a),as=Math.sin(a),bc=Math.cos(b),bs=Math.sin(b)
  return Math.min(
    (sofa.w+other.w*c+other.h*s)/2-Math.abs(ac*dx+as*dy),
    (sofa.h+other.w*s+other.h*c)/2-Math.abs(ac*dy-as*dx),
    (other.w+sofa.w*c+sofa.h*s)/2-Math.abs(bc*dx+bs*dy),
    (other.h+sofa.w*s+sofa.h*c)/2-Math.abs(bc*dy-bs*dx))
}
function clear(sofa,next,items){
  const [x,y,a,z]=next,c=Math.cos(a),s=Math.sin(a)
  for(const u of [-sofa.w/2,sofa.w/2])for(const v of [-sofa.h/2,sofa.h/2]){
    const px=x+c*u-s*v,py=y+s*u+c*v
    if(px<.37||px>9.51||py<18.53||py>38.05-.364*px)return false
  }
  for(const other of items.values()){
    if(other===sofa||other.stored||other.hidden||other.groundCover||Math.abs(other.floor-z)>.36)continue
    const depth=penetration(sofa,next,other)
    if(depth>0&&depth>penetration(sofa,sofa.pose,other)+1e-6)return false
  }
  return true
}
function gripBack({walker,items,seats,doors},sofa,hand,other,pressed){
  let grip,last
  return {
    move(now){
      if(!hand.visible||!other.visible||!pressed().has(hand.source)||!pressed().has(other.source)||
         walker.seated||sofa.hidden||sofa.stored){
        grip=null
        return
      }
      const p=hand.controllerPosition??hand.position,q=other.controllerPosition??other.position
      const x=(p.x+q.x)/2,y=(p.y+q.y)/2,a=Math.atan2(p.y-q.y,p.x-q.x)
      if(Math.hypot(p.x-q.x,p.y-q.y)<.12){grip=null;return}
      if(!grip){
        if(onBack(sofa,hand)&&onBack(sofa,other)){
          grip={x,y,a,pose:sofa.pose}
          other.pulse?.(.27,26)
          last=now
        }
        return
      }
      const dt=clamp((now-last)*.001,0,.05),ease=1-Math.exp(-5.5*dt)
      last=now
      const [sx,sy,sa]=grip.pose,[cx,cy,ca,z]=sofa.pose
      const turn=Math.atan2(Math.sin(a-grip.a),Math.cos(a-grip.a))
      const c=Math.cos(turn),s=Math.sin(turn)
      const dx=x+c*(sx-grip.x)-s*(sy-grip.y)-cx,dy=y+s*(sx-grip.x)+c*(sy-grip.y)-cy
      const scale=Math.min(ease,.57*dt/Math.max(.0001,Math.hypot(dx,dy)))
      const da=clamp((sa+turn-ca)*ease,-dt*.88,dt*.88)
      if((Math.abs(dx)+Math.abs(dy))*scale+Math.abs(da)<.00001)return
      const next=[cx+dx*scale,cy+dy*scale,ca+da,z,false]
      if(!clear(sofa,next,items)||!sofa.set(next))return
      seats.update()
      doors.revision++
      walker.onInput?.()
    },
    release(){grip=null}
  }
}

function foliage(home){
  // The two uniform slots are shared by all nearby leaves. No per-leaf
  // raycasts or CPU geometry updates, even when both hands are in the hedge.
  const previous=[new Vector3(),new Vector3()],push=new Vector3()
  let active=0,last=0
  function touch(i,hand,dt){
    if(!hand.visible)return
    const p=hand.indexTip??hand.position
    if(p.x<8.69||p.x>10.4||p.y<25.9||p.y>35.3||p.z<1.13||p.z>4.5)return
    const center=home.leafTouch.touchCenter.value[i],bend=home.leafTouch.touchBend.value[i]
    if(!center.w||previous[i].distanceToSquared(p)>.36){
      center.set(p.x,p.y,p.z,0)
      bend.set(0,0,0)
      previous[i].copy(p)
    }
    const ease=1-Math.exp(-20*dt)
    push.subVectors(p,previous[i]).multiplyScalar(.078/dt).clampLength(0,.091)
    push.x=Math.max(0,push.x)+.069
    bend.lerp(push,ease)
    previous[i].copy(p)
    center.x+=(p.x-center.x)*ease
    center.y+=(p.y-center.y)*ease
    center.z+=(p.z-center.z)*ease
    center.w+=(1-center.w)*ease
    active|=1<<i
  }
  return {
    enabled:true,
    track(left,right,now){
      if(!home.leafTouch||!this.enabled)return
      const dt=clamp((now-last)*.001,.004,.05)
      last=now
      touch(0,left,dt)
      touch(1,right,dt)
    },
    update(dt){
      if(!home.leafTouch)return false
      let changing=false
      for(let i=0;i<2;i++){
        const center=home.leafTouch.touchCenter.value[i]
        if(!center.w||active&(1<<i))continue
        center.w*=Math.exp(-12*dt)
        if(center.w<.002)center.w=0
        changing=true
      }
      active=0
      return changing
    }
  }
}

const burnSeconds={paper:4,wood:18,wax:7,fabric:8,plastic:12,food:14}
function emberContact(home,smoke){
  const bodies=[...home.bottles,...home.chairs]
  const hot=new Map(),probe=new Vector3()
  function touching(b){
    const {position,quaternion}=b.group,fire=smoke.target,r=b.contactRadius??b.r+b.h/2
    if(!b.group.visible||b.mode==='home'||b.mode==='stored'||b.mode==='broken'||
      Math.abs(position.x-fire.x)>r+.4||Math.abs(position.y-fire.y)>r+.4||Math.abs(position.z-fire.z)>r+.19)return false
    for(const [z,r,y=0,x=0] of b.shape){
      probe.set(x,y,z).applyQuaternion(quaternion).add(position)
      const radius=Math.hypot(probe.x-fire.x,probe.y-fire.y)
      const height=probe.z-fire.z
      if(radius<.368+Math.min(.024,r)&&height>-r-.137&&height<r+.155-.59*radius*radius)return true
    }
    return false
  }
  return (dt,sound)=>{
    const lit=home.party.value&&!smoke.hidden&&smoke.burner?.lit!==false
    if(!lit&&!hot.size)return false
    let changing=false
    for(const b of bodies){
      const state=b.group.userData.thermal
      if(!state)continue
      if(!lit||!touching(b)){
        if(!hot.has(b))continue
        hot.set(b,0)
        state.z=0
        if(b.mode==='home'||b.mode==='broken'||b.mode==='stored')state.setScalar(0)
        else{
          state.x=Math.max(0,state.x-dt*.34)
        }
        if(state.x+state.y===0)hot.delete(b)
        changing||=state.x>0
        continue
      }
      const duration=burnSeconds[b.surface],age=(hot.get(b)??0)+dt
      hot.set(b,age)
      // Loose ash damps the tiny alternating impulses from adjacent pieces
      // of charcoal without stopping throws or pushing a held prop around.
      if(b.mode==='free'&&b.velocity.lengthSq()<.04&&b.spin.lengthSq()*b.contactRadius**2<.04){
        const drag=Math.exp(-dt*36)
        b.velocity.multiplyScalar(drag)
        b.spin.multiplyScalar(drag)
      }
      const peak=duration?1:b.surface==='metal'?.85:.36
      changing||=state.x<peak||!!duration
      state.x=Math.min(peak,state.x+dt*(duration?.85:.42))
      if(age<=dt)sound.contact('sizzle',b.group.position,duration?.39:.19)
      if(duration&&state.x>.43){
        if(age-dt<.65&&age>=.65||Math.floor(age/2)>Math.floor((age-dt)/2)){
          smoke.stoke()
          sound.stoke()
        }
        state.y=Math.min(1,state.y+dt/duration)
        state.z=0
        // A small prop can keep rocking on two logs longer than it takes
        // to burn through. Only consume it once it has left the hand.
        if((b.mode==='rest'||b.mode==='free')&&home.resetBurnt){
          state.z=Math.max(0,(state.y-.83)/.17)
          if(state.y>=1){
            home.resetBurnt(b)
            hot.delete(b)
            state.setScalar(0)
          }
        }
      }
    }
    return changing
  }
}

export function yardInteractions(context){
  const {home,walker,items,doors,smoke}=context
  const leaves=foliage(home),fire=emberContact(home,smoke)
  home.updateYard=(dt,sound)=>{
    const machine=home.laundry?.update(dt,sound,doors),moving=leaves.update(dt)
    return fire(dt,sound)||moving||machine
  }
  return {
    leaves,
    touchGarden:(left,right,now)=>leaves.track(left,right,now),
    grabSofa(hand,other,pressed){
      if(walker.seated)return
      for(const id in backAngle){
        const sofa=items.get(id)
        if(sofa&&onBack(sofa,hand))return gripBack(context,sofa,hand,other,pressed)
      }
    }
  }
}
