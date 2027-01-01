import {Quaternion,Vector3} from 'three'

const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
const radius=.017,deck=.785,height=.877,reach=.076
const grip=.52

// Keep metres and velocities in pitch space, including after the table is
// moved in the room planner. Each row has its own grip and hard travel stops.
export function physicalTable(rows,shafts,ball,pose,inverse,ballStart,lean){
  const rest=ball.position.clone(),local=new Vector3(),impact=new Vector3()
  const rods=rows.map(({y,xs,side},i)=>({
    y,side,mesh:shafts[i],x:0,a:0,targetX:0,targetA:0,hand:null,
    min:Math.max(-.085,-.284-xs[0]),max:Math.min(.085,.284-xs.at(-1)),
    feet:xs.map(x=>({x,y:-reach*lean(x,y)-.003*side}))
  }))
  const b={x:0,y:0,vx:0,vy:0,drop:0}
  let last,started=false,quiet=0
  function draw(){
    for(const r of rods){
      const c=Math.cos(r.a),s=Math.sin(r.a)
      r.mesh.rotation.x=r.a
      r.mesh.position.copy(rest)
      r.mesh.position.x+=r.x
      r.mesh.position.y+=r.y*(1-c)+height*s
      r.mesh.position.z+=height*(1-c)-r.y*s
      r.mesh.updateMatrix()
    }
    ball.position.copy(rest).sub(ballStart)
    ball.position.x+=b.x
    ball.position.y+=b.y
    ball.position.z+=deck+radius-Math.min(.089,4.9*b.drop*b.drop)
    ball.updateMatrix()
  }
  function serve(){
    // The entry chute feeds the ball across midfield.
    Object.assign(b,{x:-.268,y:0,vx:.62,vy:-.106,drop:0})
  }
  function grab(hand){
    local.copy(hand.position).applyMatrix4(inverse)
    let selected,best=.096**2
    for(const r of rods){
      if(r.hand)continue
      const dx=Math.max(0,Math.abs(local.x-r.x-r.side*grip)-.067)
      const d=dx*dx+(local.y-r.y)**2+(local.z-height)**2
      if(d<best){best=d;selected=r}
    }
    if(!selected)return
    if(!started){
      serve()
      started=true
      last=undefined
    }
    const r=selected,input=hand.controllerPosition??hand.position
    const origin=local.copy(input).applyMatrix4(inverse).x-r.x
    const previous=(hand.controllerOrientation??hand.quaternion).clone(),delta=new Quaternion()
    const axis=new Vector3(1,0,0).transformDirection(pose)
    r.hand=hand
    const hold={pointer:hand,gripPose(position,along,outward){
      position.set(r.side*grip+r.x,r.y,height).applyMatrix4(pose)
      along.copy(axis)
      outward.set(0,-Math.sin(r.a),Math.cos(r.a)).transformDirection(pose)
    }}
    hand.fixtureGrip=hold
    r.hold=hold
    return {
      rod:true,
      move(){
        if(r.hand!==hand)return
        const x=local.copy(hand.controllerPosition??hand.position).applyMatrix4(inverse).x-origin
        const stop=clamp(x,r.min,r.max)
        if(stop!==x&&stop!==r.targetX)hand.pulse?.(.16,19)
        r.targetX=stop
        // Project the relative controller quaternion on the rod axis.
        // Using the short arc keeps wrist roll continuous across +/- pi.
        const orientation=hand.controllerOrientation??hand.quaternion
        delta.copy(orientation).multiply(previous.invert())
        previous.copy(orientation)
        const twist=delta.x*axis.x+delta.y*axis.y+delta.z*axis.z
        r.targetA+=2*Math.atan2(delta.w<0?-twist:twist,Math.abs(delta.w))
      },
      release(){
        if(hand.fixtureGrip===hold)delete hand.fixtureGrip
        if(r.hold===hold)r.hold=null
        if(r.hand===hand)r.hand=null
      }
    }
  }
  function soundAt(sound,name,power){
    impact.set(b.x,b.y,deck+radius).applyMatrix4(pose)
    sound.game(name,impact,power)
  }
  function step(dt,sound){
    quiet-=dt
    if(b.drop){
      b.drop+=dt
      if(b.drop>.5){
        serve()
        soundAt(sound,'buffer',.11)
      }
      return
    }
    b.x+=b.vx*dt
    b.y+=b.vy*dt
    const speed=Math.hypot(b.vx,b.vy)
    const drag=speed?Math.max(0,1-(.46+.11/speed)*dt):0
    b.vx*=drag
    b.vy*=drag
    let bounce=0
    for(const r of rods){
      if(Math.abs(b.y-r.y)>.113)continue
      const c=Math.cos(r.a),s=Math.sin(r.a)
      for(const foot of r.feet){
        const dx=b.x-r.x-foot.x
        if(Math.abs(dx)>.035)continue
        const dy=b.y-r.y-foot.y*c-reach*s
        const dz=deck+radius-height-foot.y*s+reach*c
        const d=Math.hypot(dx,dy)
        // A lifted foot clears the ball. The lower it dips, the wider
        // its circular contact patch becomes.
        const span=(radius+.015)**2-dz*dz
        if(d*d>=span)continue
        const nx=d?dx/d:0,ny=d?dy/d:-r.side
        const overlap=Math.sqrt(span)-d
        b.x+=overlap*nx
        b.y+=overlap*ny
        const approach=(r.vx-b.vx)*nx+(r.spin*(reach*c-foot.y*s)-b.vy)*ny
        if(approach<=0)continue
        b.vx+=1.58*approach*nx
        b.vy+=1.58*approach*ny
        const scale=Math.min(1,4.6/Math.hypot(b.vx,b.vy))
        b.vx*=scale;b.vy*=scale
        if(quiet<=0&&approach>.035){
          soundAt(sound,'kick',Math.min(.32,.055+.15*approach))
          r.hand?.pulse?.(Math.min(.58,approach*.3),25)
          quiet=.063
        }
      }
    }
    const sx=Math.sign(b.x),sy=Math.sign(b.y)
    if(Math.abs(b.x)>.294){
      b.x=sx*.294
      b.vx=-sx*Math.abs(b.vx)*.73
      bounce=Math.abs(b.vx)
    }
    if(Math.abs(b.y)>.599){
      if(Math.abs(b.x)<.086){
        if(Math.abs(b.y)>=.634){
          b.drop=dt
          b.vx=b.vy=0
          soundAt(sound,'return',.25)
          return
        }
      }else{
        b.y=sy*.599
        b.vy=-sy*Math.abs(b.vy)*.68
        bounce=Math.max(bounce,Math.abs(b.vy))
      }
    }
    // Deflect off the rolled corners instead of leaving the ball trapped.
    const excess=Math.abs(b.x)+Math.abs(b.y)-.847
    if(excess>0){
      b.x-=sx*excess*.5;b.y-=sy*excess*.5
      const speed=Math.max(0,sx*b.vx+sy*b.vy)
      b.vx-=.84*speed*sx;b.vy-=.84*speed*sy
      bounce=Math.max(bounce,speed)
    }
    if(quiet<=0&&bounce>.03){
      soundAt(sound,'buffer',Math.min(.24,.1*bounce))
      quiet=.058
    }
  }
  return {
    rods,ball:b,grab,
    get active(){return started&&!!(b.vx||b.vy||b.drop||rods.some(r=>r.hand||r.a!==r.targetA||r.x!==r.targetX))},
    reset(){
      if(!started)return
      started=false
      for(const r of rods){
        r.x=r.a=r.targetX=r.targetA=0
        if(r.hand&&r.hand.fixtureGrip===r.hold)delete r.hand.fixtureGrip
        r.hold=null
        r.hand=null
      }
      Object.assign(b,{x:ballStart.x,y:ballStart.y,vx:0,vy:0,drop:0})
      draw()
    },
    update(now,sound){
      const dt=last===undefined?1/90:clamp((now-last)/1000,0,.08)
      last=now
      if(!this.active||dt<=0)return false
      // No substep moves a toe or ball by more than a fraction of its radius.
      let ticks=Math.ceil(dt*300)
      for(const r of rods){
        r.vx=clamp((r.targetX-r.x)/dt,-2.5,2.5)
        r.spin=clamp((r.targetA-r.a)/dt,-42,42)
        ticks=Math.max(ticks,Math.ceil((Math.abs(r.vx)+reach*Math.abs(r.spin))*dt/.006))
      }
      const interval=dt/ticks
      for(let i=0;i<ticks;i++){
        for(const r of rods){
          r.x+=r.vx*interval
          r.a+=r.spin*interval
        }
        step(interval,sound)
      }
      for(const r of rods){
        if(Math.abs(r.x-r.targetX)<1e-8)r.x=r.targetX
        if(Math.abs(r.a-r.targetA)<1e-8)r.a=r.targetA
      }
      draw()
      return true
    }
  }
}
