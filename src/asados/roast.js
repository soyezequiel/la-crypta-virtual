import {Vector3,Vector2,BufferAttribute,BufferGeometry,Points,ShaderMaterial} from 'three'

// One local coordinate system for the bars, support probes and the steam.
export const bars={first:-.55,pitch:.0234,count:36,half:.237,z:.974,r:.005}
const probe=new Vector3(),up=new Vector3()
const duration=23000
export function onGrate(b,origin,point){
  if(b.mode!=='home'&&b.mode!=='rest')return -1
  const {position,quaternion}=b.group
  if(Math.abs(position.x-origin[0])>.38||Math.abs(position.y-origin[1])>.74||
      Math.abs(position.z-origin[2]-bars.z)>.14)return -1
  let count=0
  point.setScalar(0)
  for(const [z,r,y=0,x=0] of b.shape){
    probe.set(x,y,z).applyQuaternion(quaternion).add(position)
    const dx=Math.max(0,Math.abs(probe.x-origin[0])-bars.half)
    const along=origin[1]-probe.y-bars.first
    const i=Math.max(0,Math.min(bars.count-1,Math.round(along/bars.pitch)))
    const dz=probe.z-origin[2]-bars.z
    if(dz>0&&Math.abs(Math.hypot(dx,along-i*bars.pitch,dz)-r-bars.r)<.0035){
      point.add(probe)
      count++
    }
  }
  if(!count)return -1
  point.divideScalar(count)
  return up.set(0,0,1).applyQuaternion(quaternion).z>=0?0:1
}

// The signed pose carries the temperature of both faces and a timestamp.
// Peers reconstruct elapsed cooking locally without streaming particles.
export function roast(b,origin,burner){
  const heat=new Vector2(),point=new Vector3(),last=new Vector3(Infinity,0,0)
  const uniforms={grillHeat:{value:heat},droop:{value:0},down:{value:new Vector3()}}
  for(const m of b.group.children){
    m.material.defines={...m.material.defines,ROAST:1}
    Object.assign(m.material.uniforms,uniforms,{cutOrigin:{value:m.position}})
  }
  let side=-1,started=false,stamp=0,previous,pose,wasHot
  function sync(now){
    const hot=burner?.lit!==false
    if(hot&&side>=0&&now>stamp)heat.setComponent(side,Math.min(1,heat.getComponent(side)+(now-stamp)/duration))
    stamp=now
    if(hot!==wasHot||previous!==b.mode||!last.equals(b.group.position)||!pose?.equals(b.group.quaternion)){
      wasHot=hot
      previous=b.mode
      last.copy(b.group.position)
      if(!pose)pose=b.group.quaternion.clone()
      else pose.copy(b.group.quaternion)
      side=started&&hot?onGrate(b,origin,point):-1
    }
  }
  function reset(){
    heat.setScalar(0)
    side=-1;started=false;stamp=0;previous=null
    uniforms.droop.value=0
  }
  function valid(v){
    return v==null||v&&Array.isArray(v.heat)&&v.heat.length===2&&
      v.heat.every(t=>Number.isFinite(t)&&t>=0&&t<=1)&&
      Number.isSafeInteger(v.at)&&v.at>=0&&[-1,0,1].includes(v.side)
  }
  function read(now=Date.now()){
    if(!started)return null
    sync(now)
    return {heat:heat.toArray(),at:now,side}
  }
  function write(v,peerNow=Date.now(),now=Date.now()){
    if(!v||!valid(v)){reset();return}
    started=true
    heat.fromArray(v.heat)
    previous=null;side=-1
    sync(now)
    if(side>=0&&v.side===side)heat.setComponent(side,
      Math.min(1,heat.getComponent(side)+Math.max(0,peerNow-v.at)/duration))
  }
  function tick(dt,open,now=Date.now()){
    if(open&&burner?.lit!==false&&!started&&(b.mode==='rest'||b.mode==='home')&&onGrate(b,origin,point)>=0){
      started=true;previous=null
      sync(now)
      b.roast?.commit?.()
    }
    if(started)sync(now)
    const bend=uniforms.droop
    bend.value+=((b.mode==='held'||b.mode==='remote'?1:0)-bend.value)*Math.min(1,dt*17)
    if(bend.value>.001){
      // Transpose the rotation for gravity in the local cut frame.
      uniforms.down.value.set(0,0,-1).applyQuaternion(inverse.copy(b.group.quaternion).invert())
    }else bend.value=0
    if(side<0)return 0
    const level=heat.getComponent(side)
    return Math.min(1,level*15)*(.35+.65*(1-level))
  }
  const inverse=b.group.quaternion.clone()
  return {tick,reset,read,write,valid,heat,point}
}

export function steam(scene,food){
  const wisps=5,n=food.length*wisps,g=new BufferGeometry()
  const position=new BufferAttribute(new Float32Array(n*3),3)
  const opacity=new BufferAttribute(new Float32Array(n),1)
  g.setAttribute('position',position);g.setAttribute('opacity',opacity)
  const points=new Points(g,new ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float opacity;
      varying float fade;
      void main(){
        fade=opacity;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(57.*projectionMatrix[1][1]/max(.1,-eye.z),1.,89.);
      }`,
    fragmentShader:`
      varying float fade;
      layout(location=1) out vec4 props;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        p.x+=.18*sin(p.y*4.+p.x*2.);
        p.x*=1.35;
        float mist=1.-smoothstep(.015,.99,dot(p,p));
        gl_FragColor=vec4(1.,.94,.82,fade*mist*mist);
        props=vec4(0.);
      }`
  }))
  points.name='Vapor de la parrilla'
  points.frustumCulled=false
  points.visible=false
  scene.add(points)
  let t=0,sizzle=0
  const clouds=food.map(()=>({strength:0,start:new Vector3()}))
  return (dt,open,eye)=>{
    let visible=false
    t+=dt;sizzle-=dt
    const now=Date.now()
    for(let i=0;i<food.length;i++){
      const b=food[i],state=b.roast,cloud=clouds[i]
      const strength=state.tick(dt,open,now)
      if(strength)cloud.start.copy(state.point)
      const close=eye.distanceToSquared(cloud.start)<36
      cloud.strength+=(strength-cloud.strength)*Math.min(1,dt*5)
      const alpha=close&&open?cloud.strength:0
      if(alpha>.01)visible=true
      if(alpha>.28&&strength&&sizzle<=0){
        b.sound?.contact('sizzle',cloud.start,alpha*.43)
        sizzle=.43+Math.random()*.21
      }
      const {x,y,z}=cloud.start
      for(let j=0;j<wisps;j++){
        const index=i*wisps+j
        if(alpha<.01){opacity.setX(index,0);continue}
        const a=(t*(.86+.06*i)+j/wisps+i*.14)%1
        position.setXYZ(index,x+.045*Math.sin(index*3.7+t*2.3)+a*.04,
          y+.047*Math.sin(index*2.8+t*1.4)+a*.016,z+.022+a*.24)
        opacity.setX(index,.047*alpha*Math.sin(Math.PI*a))
      }
    }
    const changing=visible||points.visible
    points.visible=visible
    if(visible)position.needsUpdate=opacity.needsUpdate=true
    return changing
  }
}
