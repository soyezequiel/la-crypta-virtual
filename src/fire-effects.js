import * as T from 'three'

const noise=`
  float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
               mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  float wisps(vec2 p){return .57*noise(p)+.29*noise(2.14*p+7.)+.14*noise(4.63*p-11.);}
`

// Expand instanced quads in metres so the plume keeps its size at every render resolution.
function billboards(seeds,uniforms,vertex,fragment){
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  g.setAttribute('particle',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
  g.instanceCount=seeds.length/4
  const mesh=new T.Mesh(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`attribute vec4 particle; uniform float time,heat,startAt; varying vec2 st; varying float phase,age;
      void main(){st=uv;phase=particle.w;${vertex}}`,
    fragmentShader:`uniform float time,night,heat; varying vec2 st; varying float phase,age;
      layout(location=1) out vec4 props;
      ${noise}
      void main(){${fragment}
        props=vec4(0.);
      }`
  }))
  mesh.layers.set(1)
  mesh.frustumCulled=false
  return mesh
}

export function fireEffects(scene,camera,night,rand){
  const uniforms={time:{value:0},heat:{value:0},startAt:{value:0},night}
  const tongues=[]
  for(const [x,y,h] of [[-.25,.10,.20],[-.15,.16,.29],[-.05,.18,.22],[.10,.16,.25],
    [.23,.09,.19],[-.22,-.08,.20],[-.09,-.115,.18],[.035,-.12,.22],[.21,-.075,.15]]){
    tongues.push(x,y,h,rand()*18)
  }
  const flame=billboards(tongues,uniforms,`
    float beat=.83+.16*sin(5.2*time+phase)+.115*sin(9.1*time+2.*phase);
    float h=(particle.z+.073)*beat*(1.+.88*heat);
    age=beat;
    vec3 p=vec3(particle.xy,.672)+vec3(.024,-.009,1.)*uv.y*h;
    vec4 v=modelViewMatrix*vec4(p,1.);
    v.x+=position.x*h*.48;
    gl_Position=projectionMatrix*v;
  `,`
    float y=st.y;
    vec2 flow=vec2(st.x*3.+phase,3.8*y-2.55*time);
    float roll=wisps(flow);
    float lean=.19*y*sin(6.6*y-3.*time+phase)+.39*y*(roll-.5);
    float width=(.27+.13*sin(y*4.))*pow(1.-y,.72)*age;
    float edge=width-abs(st.x-.5-lean)+.13*(roll-.5);
    float a=smoothstep(-.014,.070,edge)*smoothstep(.0,.10,y)*(1.-smoothstep(.78,1.,y));
    if(a<.012)discard;
    float core=smoothstep(.035,.24,edge)*(1.-y)*(.65+.5*roll);
    gl_FragColor=vec4(mix(vec3(2.9,.29,.025),vec3(6.3,2.4,.28),core)*(1.+.65*heat),a*(.61+.19*core));
  `)
  const motes=[]
  for(let i=0;i<34;i++)motes.push(rand()-.5,rand()-.5,i/34,rand()*20)
  const smoke=billboards(motes,uniforms,`
    age=fract(particle.z+time*.185);
    float t=age;
    vec3 p=vec3(particle.xy*(.26+.45*t),.91+1.45*t+.22*heat);
    p.x+=t*(.37+.086*sin(5.*t+time*.73+phase*.1));
    p.y+=.104*t*sin(4.*t+time*.41);
    vec4 v=modelViewMatrix*vec4(p,1.);
    v.xy+=position.xy*(.14+.68*t);
    gl_Position=projectionMatrix*v;
  `,`
    vec2 q=2.*st-1.;
    vec2 flow=q*2.+vec2(phase,age*2.-time*.18);
    float billow=wisps(flow+vec2(.43*noise(flow*1.4),.28*noise(flow+6.)));
    float fringe=1.-smoothstep(.35,.95,length(q)+.50*(.5-billow));
    float density=fringe*smoothstep(.22,.78,billow)*sin(age*3.14159)*(1.-age*.72);
    if(density<.01)discard;
    gl_FragColor=vec4(mix(vec3(.58,.62,.68),vec3(.21,.23,.285),night),density*.235);
  `)
  flame.renderOrder=1
  smoke.renderOrder=2
  const flecks=[]
  for(let i=0;i<23;i++)flecks.push(rand()-.5,rand()-.5,rand(),rand())
  const sparks=billboards(flecks,uniforms,`
    float t=max(0.,time-startAt-.18*phase);
    age=t/(.42+.49*particle.z);
    vec3 p=vec3(particle.xy*.35,.79);
    p.xy+=(particle.xy*.56+vec2(.23,-.08))*t;
    p.z+=t*(1.65+particle.z*1.38-1.95*t);
    vec4 v=modelViewMatrix*vec4(p,1.);
    v.xy+=position.xy*vec2(.009,.024);
    gl_Position=projectionMatrix*v;
  `,`
    float alpha=(1.-smoothstep(.22,.5,length(st-.5)))*smoothstep(0.,.09,age)*(1.-smoothstep(.42,1.,age));
    gl_FragColor=vec4(6.,1.5,.083,alpha);
  `)
  sparks.renderOrder=3
  sparks.visible=false
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
  const fire=new T.Group()
  fire.position.set(2.56,26.57,1.35)
  fire.add(flame,smoke,sparks)
  scene.add(fire)
  camera.layers.enable(1)
  // Include wind drift, the camera-facing quad corners and the stoked plume.
  const bounds=new T.Box3(new T.Vector3(1.6,25.5,1.9),new T.Vector3(3.98,27.64,4.52))
  const original=bounds.clone(),base=fire.position.clone(),target=new T.Vector3(2.56,26.57,2.06)
  const frustum=new T.Frustum(),projection=new T.Matrix4()
  let last=0,stoked=-Infinity
  return {
    fire,target,hidden:false,
    move(matrix,angle,hidden){
      this.hidden=hidden
      fire.position.copy(base).applyMatrix4(matrix)
      fire.rotation.z=angle
      target.copy(fire.position)
      target.z+=.71
      bounds.copy(original).applyMatrix4(matrix)
    },
    extinguish(){
      stoked=-Infinity
      uniforms.heat.value=0
      sparks.visible=fire.visible=false
    },
    stoke(age=0){
      if(this.burner?.lit===false)return
      stoked=performance.now()-age
      uniforms.startAt.value=stoked*.001
      last=0
    },
    update(now,enabled=true){
      if(!enabled||this.hidden||this.burner?.lit===false){fire.visible=false;return false}
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      const entering=!fire.visible
      fire.visible=frustum.intersectsBox(bounds)
      if(!fire.visible||!entering&&now-last<42)return false
      uniforms.time.value=now*.001
      const age=Math.max(0,(now-stoked)*.001)
      sparks.visible=!calm&&age<1.1
      uniforms.heat.value=(1-Math.exp(-age*16))*Math.exp(-age*.79)
      last=now
      // Keep the fire in distant views without forcing continuous redraws
      // in rooms behind it. Camera movement still advances the particles.
      return this.animating
    },
    get heat(){return fire.visible?uniforms.heat.value:0},
    get visible(){return fire.visible},
    get animating(){return fire.visible&&camera.position.distanceToSquared(fire.position)<95}
  }
}
