import * as T from 'three'

// The seven resin colours in the house export, in material order (117–123).
const spots=[[4.152,5.471],[4.232,5.862],[2.648,5.961],[2.628,5.767],
  [2.764,6.018],[3.565,5.336],[2.996,5.324]]
const radius=.029, bed=3.856, height=bed+radius
export const pockets=[2.352,3.418,4.484].flatMap(x=>[5.087,6.189].map(y=>({x,y})))
const netBottom=3.60+radius, netTop=3.833

// Keep the mouth coordinates and the signed 350 ms pocket marker for replays.
// Old snapshots continued the free fall through the bottom of the net.
function copyBalls(initial){
  return initial.map(b=>({...b,z:b.fall?Math.max(netBottom,b.z):b.z}))
}

export function nearTable(eye){
  return eye.z>3.84&&eye.z<5.65&&eye.x>1.19&&eye.x<5.79&&eye.y>3.91&&eye.y<8.1
}

// Remove the fixed balls, number inlays and cue from both levels of detail.
// Collapse vertices in place to preserve the packed index offsets used on phones.
export function clearCloth(c,a){
  if(c.lo.some((lo,i)=>lo>[4.29,6.19,3.93][i]||lo+c.size[i]<[2.58,4.92,3.85][i]))return
  for(let i=0;i<a.length;i+=10){
    const mat=a[i+3]
    if(mat!==0&&mat!==9&&mat!==45&&mat!==57&&mat!==84&&(mat<117||mat>123))continue
    const z=c.lo[2]+c.size[2]*a[i+2]/65535
    if(z<3.855||z>3.93)continue
    const x=c.lo[0]+c.size[0]*a[i]/65535,y=c.lo[1]+c.size[1]*a[i+1]/65535
    const cue=(mat===57||mat===84||mat===0&&y>6.12&&y<6.17)&&x>3.48&&x<4.2&&Math.abs(y-5.343-(x-3.725)*1.755)<.045
    if(cue||spots.some(([u,v])=>(x-u)**2+(y-v)**2<.044**2))a[i]=a[i+1]=a[i+2]=0
  }
}

export function rack(){
  return spots.map(([x,y])=>({x,y,z:height,vx:0,vy:0,fall:0}))
}

// Indexed by ball number. The eight sits in the centre, with opposite
// groups in the two back corners. Keep the seven-ball practice layout intact.
export function matchRack(){
  const order=[1,9,2,10,8,3,4,11,5,12,13,6,14,15,7]
  const balls=[{x:3.942,y:5.638,z:height,vx:0,vy:0,fall:0}]
  const spacing=radius*2+.00015
  let index=0
  for(let row=0;row<5;row++){
    for(let col=0;col<=row;col++){
      const x=2.894-row*spacing*Math.sqrt(.75)
      const y=5.638+(col-row/2)*spacing
      balls[order[index++]]={x,y,z:height,vx:0,vy:0,fall:0}
    }
  }
  return balls
}

// Every browser runs the same whole steps, regardless of rendering cadence.
// A legal shot (<= 2.55 m/s) stops well inside six seconds under cloth drag.
const hz=240, h=1/hz, maxTicks=6*hz
const silent=()=>{}
function step(balls,hit,record){
  for(const [i,b] of balls.entries()){
    if(b.fall){
      b.fall=Math.min(.35,b.fall+h)
      b.z=Math.max(netBottom,height-4.9*b.fall*b.fall)
      continue
    }
    b.x+=h*b.vx;b.y+=h*b.vy
    const speed=Math.sqrt(b.vx*b.vx+b.vy*b.vy)
    if(speed){
      const drag=Math.max(0,1-h*(.51/speed+.2))
      b.vx*=drag;b.vy*=drag
      const pocket=pockets.find(p=>(p.x-b.x)**2+(p.y-b.y)**2<.081**2)
      if(pocket){
        b.x=pocket.x;b.y=pocket.y;b.fall=h;b.vx=b.vy=0
        record?.turn?.(i,b,'pocket')
        hit('pocket',b,Math.max(.27,speed))
        continue
      }
      if(b.x<2.4||b.x>4.436){
        b.x=T.MathUtils.clamp(b.x,2.4,4.436)
        record?.turn?.(i,b,'rail')
        hit('rail',b,Math.abs(b.vx));b.vx*=-.79
      }
      if(b.y<5.142||b.y>6.134){
        b.y=T.MathUtils.clamp(b.y,5.142,6.134)
        record?.turn?.(i,b,'rail')
        hit('rail',b,Math.abs(b.vy));b.vy*=-.79
      }
    }
    for(let j=0;j<i;j++){
      const a=balls[j]
      if(a.fall)continue
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.sqrt(dx*dx+dy*dy)
      if(d>=2*radius||!d)continue
      const x=dx/d,y=dy/d,push=radius-d/2
      b.x+=push*x;b.y+=push*y;a.x-=push*x;a.y-=push*y
      const impulse=.968*((a.vx-b.vx)*x+(a.vy-b.vy)*y)
      if(impulse<=0)continue
      if(record&&j===0&&!record.first)record.first=i
      if(record?.turn){
        record.turn(j,a,'contact')
        record.turn(i,b,'contact')
      }
      b.vx+=impulse*x;b.vy+=impulse*y;a.vx-=impulse*x;a.vy-=impulse*y
      hit('resin',b,impulse)
    }
  }
  return balls.some(b=>b.vx||b.vy||b.fall&&b.fall<.35)
}

function simulation(initial,shot,record,index=0){
  const balls=shot.rack?rack():copyBalls(initial)
  let tick=0,moving=!shot.rack
  if(moving)Object.assign(balls[index],{vx:shot.vx,vy:shot.vy})
  return {
    balls,
    get moving(){return moving},
    run(ms,hit=silent,roll){
      const until=Math.min(maxTicks,Math.floor(ms*hz/1000))
      while(moving && tick<until){
        if(roll)for(const [i,b] of balls.entries())if(b.vx||b.vy)roll(i,b,h)
        // Skip old sounds when a hidden tab catches up.
        moving=step(balls,until-tick<=hz/10?hit:silent,record)
        tick++
        if(tick===maxTicks)moving=false
        if(!moving)for(const b of balls)b.vx=b.vy=0
      }
      if(record)record.duration=tick*1000/hz
      return balls
    }
  }
}

export function settled(initial,shot,record){
  return simulation(initial,shot,record).run(Infinity)
}

// Use the same range as the signed multiplayer impulses. Programmatic shots
// without an explicit setting retain their original distance-based speed.
export function cueShot(balls,target,power){
  let dx=target.x-balls[0].x,dy=target.y-balls[0].y
  const d=Math.hypot(dx,dy)
  if(d<.06){
    dx=balls.length===16?-1.3:-.59
    dy=balls.length===16?0:-.135
  }
  const speed=power===undefined?Math.min(2.55,1.29+d*.85):1.29+(power-1)*.14
  const k=speed/Math.hypot(dx,dy)
  return {vx:dx*k,vy:dy*k}
}

// Only a direct hit starts a second guide. Each line ends at its first impact.
export function predictShot(balls,shot){
  const white=[balls[0]],object=[]
  const record={
    turn(index,{x,y},kind){
      if(index===0&&white.length===1)white.push({x,y,kind})
      if(white[1]?.kind==='contact'&&index===record.first&&object.length<2){
        object.push({x,y,kind})
      }
    }
  }
  const end=settled(balls,shot,record)
  if(white.length===1)white.push(end[0])
  if(object.length===1)object.push(end[record.first])
  return {white,object}
}

export function poolTable({clock=()=>performance.now(),sync=silent,hit=silent,roll}={}){
  let balls=rack(),play=null,start=0,free=null
  const point=new T.Vector3()
  function flight(now){
    const {ball,index,home,velocity}=free
    const dt=Math.min(2,(now-start)/1000)
    ball.x+=velocity.x*dt
    ball.y+=velocity.y*dt
    ball.z+=velocity.z*dt-4.905*dt*dt
    velocity.z-=9.81*dt
    start=now
    if(ball.z>height)return
    if(ball.x<2.32||ball.x>4.52||ball.y<5.05||ball.y>6.23){
      // A stray ball drops to the floor before returning to its last spot.
      if(ball.z>3.045)return
      Object.assign(ball,home)
    }else{
      ball.z=height
      hit('resin',ball,Math.abs(velocity.z))
      const mouth=pockets.find(p=>Math.hypot(ball.x-p.x,ball.y-p.y)<.081)
      if(mouth){
        Object.assign(ball,mouth,{fall:h})
        velocity.setScalar(0)
        hit('pocket',ball,.4)
      }else{
        ball.x=T.MathUtils.clamp(ball.x,2.4,4.436)
        ball.y=T.MathUtils.clamp(ball.y,5.142,6.134)
      }
      play=simulation(balls,{vx:velocity.x,vy:velocity.y},null,index)
      balls=play.balls
    }
    free=null
  }
  sync(balls)
  return {
    get balls(){return balls},
    get moving(){return !!free||!!play?.moving},
    grabBall(hand){
      if(this.hidden||this.moving||this.match&&this.match.game.phase!=='open')return
      const local=()=>point.set(hand.side==='left'?.052:-.052,0,-.029)
        .applyQuaternion(hand.quaternion).add(hand.position).applyMatrix4(this.inverse)
      local()
      let index=-1,nearest=.107
      for(const [i,b] of balls.entries()){
        if(b.fall)continue
        const d=point.distanceTo(b)
        if(d<nearest){index=i;nearest=d}
      }
      if(index<0)return
      play=null
      const ball=balls[index],grip=free={index,ball,home:{...ball}}
      return {
        heldBody:{handheld:true,r:radius},
        move:()=>{
          if(free!==grip)return
          const {x,y,z}=local()
          Object.assign(ball,{x,y,z:Math.max(z,height)})
          sync(balls)
        },
        release:moving=>{
          if(free!==grip)return
          grip.velocity=new T.Vector3()
          if(moving)grip.velocity.copy(hand.velocity).applyMatrix3(new T.Matrix3().setFromMatrix4(this.inverse)).clampLength(0,2.55)
          start=clock()
        }
      }
    },
    get reset(){return balls[0].fall>0||balls.slice(1).every(b=>b.fall)},
    restore(initial){
      free=play=null
      balls=copyBalls(initial)
      sync(balls)
    },
    play(initial,shot,age=0){
      free=null
      play=simulation(initial,shot)
      start=clock()-age
      balls=play.balls
      if(age<100)hit(shot.rack?'rail':'cue',balls[0],shot.rack?1:Math.hypot(shot.vx,shot.vy))
      play.run(age,hit,roll)
      sync(balls)
    },
    shoot(target,power){
      if(this.moving||this.match?.blocked)return false
      if(power!==undefined&&(!Number.isInteger(power)||power<1||power>10))return false
      const shot=this.reset?{rack:true}:cueShot(balls,target,power)
      if(this.onShot)return this.onShot(shot)
      this.play(balls,shot)
      return true
    },
    update(){
      if(!this.moving)return false
      if(free){
        if(!free.velocity)return false
        flight(clock())
      }else play.run(clock()-start,hit,roll)
      sync(balls)
      if(!this.moving)this.match?.settle()
      return true
    }
  }
}

export function billiards(scene,home,kit,sound){
  for(const {x,y} of pockets){
    const lining=[[.06,0],[.06,.188],[.061,.202],[.058,.204],[.055,.19],[.054,0]]
    kit.add(new T.LatheGeometry(lining.map(([r,h])=>new T.Vector2(r,h)),32).rotateX(Math.PI/2),[x,y,3.70],0x291912)
    kit.add(new T.TorusGeometry(.059,.002,6,32),[x,y,3.904],0xb17544)
  }
  // Rest the cue on the far rail, clear of the ball paths.
  kit.rod([2.72,4.98,3.913],[3.11,4.98,3.913],.014,0x45241a)
  kit.rod([3.11,4.98,3.913],[4.12,4.98,3.913],.009,0xc99d65)
  kit.rod([4.12,4.98,3.913],[4.134,4.98,3.913],.009,0x375766)
  const sphere=new T.SphereGeometry(radius,28,18)
  const material=new T.ShaderMaterial({
    uniforms:{night:home.night},
    vertexShader:`varying vec3 N,P,local,tint,light;varying float striped;
      void main(){
        striped=gl_InstanceID>8?1.:0.;
        local=normal; tint=instanceColor;
        N=mat3(modelMatrix)*mat3(instanceMatrix)*normal;
        light=(modelMatrix*vec4(3.42,5.64,5.37,1.)).xyz;
        P=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:`varying vec3 N,P,local,tint,light;varying float striped;
      uniform float night;
      layout(location=1) out vec4 props;
      void main(){
        vec3 n=normalize(N),v=normalize(cameraPosition-P);
        vec3 l=normalize(light-P);
        float shine=pow(max(0.,dot(n,normalize(l+v))),160.);
        float disc=smoothstep(.94,.96,abs(dot(normalize(local),vec3(.48,.48,.735))));
        vec3 c=mix(tint,vec3(.92,.85,.73),disc*step(tint.g,.71));
        if(striped>.5){
          float band=smoothstep(.48,.53,abs(dot(normalize(local),vec3(.707,-.707,0.))));
          c=mix(c,vec3(.95,.9,.79),band);
        }
        c*=.21+.54*max(0.,dot(n,l))+.14*n.z;
        c+=vec3(1.,.84,.63)*shine*2.1+.13*pow(1.-max(0.,dot(n,v)),3.);
        gl_FragColor=vec4(c*mix(vec3(1.),vec3(.61,.48,.37),night),1.);
        props=vec4(0.);
      }`
  })
  const mesh=new T.InstancedMesh(sphere,material,16)
  const shade=new T.InstancedMesh(new T.PlaneGeometry(.119,.119),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 st; void main(){
      st=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 st; layout(location=1) out vec4 props;
      void main(){gl_FragColor=vec4(0.,0.,0.,.72*exp(-23.*dot(st,st)));props=vec4(0.);}`
  }),16)
  for(const m of [mesh,shade]){
    m.boundingSphere=new T.Sphere(new T.Vector3(3.42,5.64,height),1.38)
    m.layers.set(1)
    scene.add(m)
  }
  const matrix=new T.Matrix4(),axis=new T.Vector3(),turn=new T.Quaternion()
  const rolls=Array.from({length:16},()=>new T.Quaternion())
  const stacks=new Uint8Array(pockets.length)
  const caught=[]
  const colors=[0xfff5dc,0xffc122,0x2460d1,0xee3325,0x6934b2,0xff7323,0x00875e,0x932742,0x10121a]
  let count=0
  const transform=new T.Matrix4(),inverse=home.poolInverse
  function world(b){
    const {x,y,z}=new T.Vector3(b.x,b.y,b.z).applyMatrix4(transform)
    return {...b,x,y,z}
  }
  function sync(balls,quiet=false){
    if(count!==balls.length){
      count=mesh.count=shade.count=balls.length
      for(let i=0;i<count;i++){
        const color=count===16?new T.Color(colors[i>8?i-8:i]):new T.Color().fromArray(home.materials[117+i].base)
        mesh.setColorAt(i,color)
        rolls[i].identity()
      }
      mesh.instanceColor.needsUpdate=true
    }
    mesh.frustumCulled=!balls.some(b=>!b.fall&&b.z!==height)
    if(!quiet)sound.roll(balls.map(world))
    // Keep the order of entry even when the next ball has a lower number.
    for(let i=caught.length-1;i>=0;i--)if(!balls[caught[i]]?.fall)caught.splice(i,1)
    for(let i=0;i<count;i++)if(balls[i].fall&&!caught.includes(i))caught.push(i)
    stacks.fill(0)
    for(const [i,b] of balls.entries()){
      if(!b.fall)mesh.setMatrixAt(i,matrix.makeRotationFromQuaternion(rolls[i]).setPosition(b.x,b.y,b.z))
      shade.setMatrixAt(i,b.fall||b.z>height+.01||b.z<bed?matrix.makeScale(0,0,0):matrix.makeTranslation(b.x,b.y,bed+.001))
    }
    // The six linen bags curve away from the felt under the wooden rail.
    // Stack inside the bag and retire excess balls once it is full.
    for(const i of caught){
      const b=balls[i],index=pockets.findIndex(p=>p.x===b.x&&p.y===b.y)
      const slot=index<0?0:stacks[index]++
      const z=Math.max(b.z,netBottom+2*radius*slot)
      const depth=T.MathUtils.clamp((netTop-z)/(netTop-3.60),0,1)
      const offset=(.103+.051*Math.sin(Math.PI*depth))*T.MathUtils.smoothstep(3.742-z,0,.084)
      const y=b.y+(b.y>5.638?offset:-offset)
      mesh.setMatrixAt(i,slot>=4?matrix.makeScale(0,0,0):matrix.makeRotationFromQuaternion(rolls[i]).setPosition(b.x,y,z))
    }
    mesh.instanceMatrix.needsUpdate=shade.instanceMatrix.needsUpdate=true
  }
  function hit(kind,b,speed){
    if(speed>.11)sound.contact(kind,world(b),Math.min(1,.12+speed*.43))
  }
  function roll(i,b,dt){
    const speed=Math.hypot(b.vx,b.vy)
    rolls[i].premultiply(turn.setFromAxisAngle(axis.set(-b.vy,b.vx,0).normalize(),speed*dt/radius))
  }
  const table=poolTable({sync,hit,roll})
  if(import.meta.env?.MODE==='director'){
    mesh.name='Billar · Bola'
    shade.name='Billar · Sombra'
    table.preview=balls=>sync(balls,true)
  }
  table.inverse=inverse
  table.move=(matrix,angle,hidden=false)=>{
    table.hidden=hidden
    home.poolVisible.value=!hidden
    transform.copy(matrix)
    inverse.copy(matrix).invert()
    for(const m of [mesh,shade]){
      m.visible=!hidden
      m.matrixAutoUpdate=false
      m.matrix.copy(matrix)
      m.matrixWorldNeedsUpdate=true
    }
  }
  return table
}
