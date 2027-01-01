import * as T from 'three'
import {firstHit} from './interaction-geometry.js'
import {control} from './plumbing.js'

// Keep the reference to the source position so the jet follows moved furniture.
export function fireSource(home,id,point,min,max,changed,accessible=()=>true){
  const bounds=new T.Box3(new T.Vector3(...min),new T.Vector3(...max))
  let lit=true
  const switchFire=control(home,'fire-'+id,true,v=>typeof v==='boolean',value=>{
    if(value===lit)return
    lit=value
    changed(value)
  })
  const source={point,bounds,accessible,get lit(){return lit},
    set(value){return lit!==value&&switchFire.set(value)}}
  ;(home.fires??=[]).push(source)
  return source
}

export function extinguisher(scene,home,camera,solids){
  const max=260,cloud=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
  const positions=new T.InstancedBufferAttribute(new Float32Array(max*4),4).setUsage(T.DynamicDrawUsage)
  cloud.setAttribute('puff',positions)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`attribute vec4 puff;
      varying vec2 st;
      varying float fade;
      void main(){
        vec4 p=viewMatrix*vec4(puff.xyz,1.);
        st=position.xy;
        p.xy+=st*puff.w;
        fade=(1.-smoothstep(.08,.49,puff.w))*smoothstep(.07,.28,-p.z);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 st;
      varying float fade;
      uniform bool simple;
      layout(location=1) out vec4 props;
      void main(){
        float r=dot(st,st);
        if(r>=1.)discard;
        float a=1.-r;
        float dust=simple?1.:.8+.4*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        gl_FragColor=vec4(vec3(.78,.754,.678)*dust,a*a*fade*(simple?.52:.26));
        props=vec4(0.);
      }`,
    uniforms:{simple:{value:true}}
  })
  const mesh=new T.Mesh(cloud,material)
  mesh.name='Matafuego · polvo'
  mesh.visible=mesh.frustumCulled=false
  mesh.layers.set(1)
  mesh.renderOrder=2
  scene.add(mesh)
  const particles=Array.from({length:max},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0}))
  const aim=new T.Raycaster(),box=new T.Box3(),impact=new T.Vector3()
  const start=new T.Vector3(),axis=new T.Vector3(),sight=new T.Ray()
  const tank=home.bottles.find(b=>b.hanger)
  let next=0,count=0,emission=0,slow=0,dose=0,previous
  function nearest(ray,limit){
    let closest
    for(const fire of home.fires??[]){
      if(!fire.lit||!fire.accessible())continue
      box.copy(fire.bounds).translate(fire.point)
      const inside=box.containsPoint(ray.origin)
      if(!inside&&!ray.intersectBox(box,impact))continue
      const distance=inside?0:ray.origin.distanceTo(impact)
      if(distance>limit)continue
      closest=fire
      limit=distance
    }
    return closest
  }
  function spray(dt,reach){
    const closest=nearest(aim.ray,reach)
    if(closest!==previous)dose=0
    previous=closest
    if(closest&&(dose+=dt)>=.23){
      closest.set(false)
      dose=0
    }
  }
  function update(dt,quality,ray){
    if(!ray){previous=undefined;dose=emission=0}
    if(!tank||(!ray&&!count))return false
    slow=T.MathUtils.clamp(slow+(dt>.035?dt:-dt*.25),0,1.2)
    const simple=quality==='performance'||slow>.8
    material.uniforms.simple.value=simple
    if(ray){
      start.set(0,.07,.22).applyQuaternion(tank.group.quaternion).add(tank.group.position)
      if(ray===true)sight.set(camera.position,camera.getWorldDirection(axis))
      else sight.copy(ray)
      // Converge at the fire under the pointer, even at arm's length.
      // Only the actual jet from the nozzle can put it out.
      const target=nearest(sight,3.6)
      if(target)sight.closestPointToPoint(target.point,axis)
      else sight.at(2.4,axis)
      aim.set(start,axis.sub(start).normalize())
      aim.far=3.6
      const hit=firstHit(aim,solids)
      const reach=hit?.distance??aim.far
      spray(dt,reach)
      emission+=dt*(simple?44:208)
      while(emission>=1){
        emission--
        const b=particles[next++%(simple?46:max)]
        b.p.copy(start)
        b.v.randomDirection().multiplyScalar(.53+Math.random()*.95).addScaledVector(axis,8+Math.random()*2)
        b.range=reach
        b.life=1
        b.radius=simple?.076:.035
      }
    }
    count=0
    for(const b of particles){
      if(b.life<=0)continue
      b.life-=dt*(simple?1.32:1.05)
      b.v.z-=dt*2.6
      b.v.multiplyScalar(Math.exp(-dt*2.55))
      const delta=Math.min(dt,b.range/Math.max(.001,b.v.length()))
      b.p.addScaledVector(b.v,delta)
      b.range=Math.max(0,b.range-dt*b.v.length())
      b.radius+=dt*(simple?.54:.46)
      positions.setXYZW(count++,b.p.x,b.p.y,b.p.z,b.radius)
    }
    positions.needsUpdate=true
    cloud.instanceCount=count
    mesh.visible=count>0
    return true
  }
  return {update,mesh}
}
