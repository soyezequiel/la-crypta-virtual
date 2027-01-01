import * as T from 'three'
import {seed} from './artwork.js'
import {fixture} from './pieces.js'
import {logGeometry} from './woodpile.js'

function lighting(home){
  return home.hearth??={lit:{value:1},time:{value:0},detail:{value:false}}
}

// Share the garden's firewood atlas. The split faces, charred bark, saw cuts,
// coals and refractory lining are one opaque draw with local firelight.
export function firewood(scene,home,origin,{wood,brazier}={}){
  const rand=seed(92)
  const {add,box,build}=fixture(scene,home,'Hogar tallado · leña y brasas',origin,Math.PI/2,
    2,[.85,.7,.56],[.38,.24,.17],lining)
  // Leave the mortar as a physical gap. Square edges save 8,160 triangles
  // on the 85 small bricks compared with rounded boxes.
  for(let j=0;j<9;j++){
    const n=j%2?6:5
    const tint=j<3?0x918980:j<6?0x564f49:0x383230
    for(const s of [-1,1])for(let k=0;k<2;k++)
      box([s*.576,.075+.178*k,-.921+j*.078],[.012,.173,.073],tint,0,2)
    for(let i=0;i<n;i++){
      const x=(i-(n-1)/2)*.2,edge=Math.abs(x)>.49
      box([edge?x*1.026:x*1.13,.347,-.921+j*.078],[edge?.122:.222,.012,.074],tint,0,2)
    }
  }
  // Z is the lowest point, not the centre of the trunk. The two lower
  // billets rest on the grate. Turn the split pieces across them.
  function split(p,axis,r,arc,roll,burnt){
    const {body}=logGeometry(rand,axis,r,arc,roll,burnt)
    add(body,p,burnt?0xcab5a5:0xecd2ae)
  }
  split([-.366,.089,-.867],[.71,.038,.012],.064,5.3,.38,true)
  split([-.322,.249,-.867],[.672,-.009,-.016],.074,5.7,1.2,false)
  split([-.344,.226,-.758],[.314,-.153,.011],.073,4.2,1.42,false)
  split([.052,.069,-.761],[.278,.184,-.014],.067,4.3,.37,true)
  for(let i=0;i<38;i++){
    const g=new T.DodecahedronGeometry(1,0)
    const r=.018+.021*rand()
    g.scale(1.42*r,r,.68*r).rotateZ(rand()*Math.PI)
    add(g,[(i%13-6)*.049,.058+Math.floor(i/13)*.089+rand()*.035,-.958+.59*r],0x46362c,1)
  }
  build()
  Object.assign(home.clusters.at(-1).m.material.uniforms,lighting(home),{wood:{value:wood},brazier:{value:brazier}})
}

const lining=`
  uniform sampler2D wood,grain,brazier;
  uniform float night,lit,time;
  uniform bool detail;
  uniform vec3 day,evening;
  varying vec3 N,local;
  varying vec4 tint;
  varying vec2 st;
  layout(location=1) out vec4 props;
  void main(){
    vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
    vec3 base=tint.rgb,light=mix(day,evening,night);
    vec3 p=local-vec3(0.,.16,-.699);
    vec3 d=p*vec3(3.9,6.7,8.);
    float heat=lit/(1.+dot(d,d));
    float grainy=texture(grain,local.xz*3.4+local.y*vec2(.8,2.7)).r;
    float bright=0.;
    if(tint.a>1.5){
      base*=.29+1.04*grainy;
    }else if(tint.a>.5){
      vec2 q=vec2(.755,.755)+(local.xy+vec2(0.,local.z+.795))*.66;
      vec3 ash=texture(brazier,q).rgb;
      base=mix(vec3(ash.g),ash,lit)*.67;
      bright=lit*(smoothstep(.008,.22,ash.r-1.4*ash.g)+
        (.21+.62*smoothstep(.14,.38,grainy))*(1.-smoothstep(.04,.18,ash.g))*(1.-.73*max(n.z,0.)));
    }else{
      base*=texture(wood,st).rgb;
      float charred=(1.-smoothstep(-.151,.069,p.z+.06*grainy))*(1.-smoothstep(.23,.38,abs(p.x)));
      float cracks=1.-smoothstep(.005,.029,base.g);
      base=mix(base,vec3(.021,.016,.014),charred*.48);
      bright=lit*charred*cracks*(.2+.69*smoothstep(.09,.39,grainy));
    }
    if(detail){
      float pulse=.93+.16*sin(time*7.1+p.x*18.)+.08*sin(time*11.3+p.z*12.);
      heat*=pulse;
      bright*=pulse;
    }
    vec3 col=base*(light*(.59+.25*n.z)+vec3(3.9,1.37,.28)*heat);
    col+=vec3(.053,.012,.001)*heat+vec3(3.2,.19,.012)*bright*bright;
    gl_FragColor=vec4(col,1.);
    props=vec4(mat3(viewMatrix)*n,.88);
  }`

// Each instance starts at a different depth between the logs. World-space
// vertical, eye-facing width. Even the tallest tongue ends below the lintel.
const vertexShader=`
  attribute vec4 tongue;
  uniform float time;
  uniform bool detail;
  varying vec2 st;
  varying float phase,lean;
  void main(){
    st=uv;
    phase=tongue.w;
    float beat=.84+.1*sin(time*5.8+phase)+.06*sin(time*10.1+phase*2.3);
    lean=.14*sin(time*4.7+phase);
    vec3 p=vec3(tongue.xy,uv.y*tongue.z*beat);
    vec4 v=modelViewMatrix*vec4(p,1.);
    v.x+=position.x*(detail?.19:.235);
    gl_Position=projectionMatrix*v;
  }`

const fragmentShader=`
  uniform float time;
  uniform bool detail;
  uniform sampler2D grain;
  varying vec2 st;
  varying float phase,lean;
  layout(location=1) out vec4 props;
  void main(){
    float y=st.y;
    float x=st.x-.5-lean*y*(2.5*y-1.55);
    float swirl=.5;
    if(detail){
      vec2 q=vec2(st.x*.12+phase,y*.23-time*.21);
      swirl=1.31*textureLod(grain,q,3.8).r+.51*textureLod(grain,q*2.71,3.4).g;
      x+=y*(.126*sin(8.*y-5.*time+phase)+.49*(swirl-.41));
    }
    float edge=(.37+.19*y)*(1.-y)-abs(x)+.175*(swirl-.48);
    float density=smoothstep(-.053,.082,edge)*smoothstep(.0,.13,y)*(1.-smoothstep(.76,1.,y));
    float hot=smoothstep(.0,.32,edge)*(1.-y);
    vec3 color=mix(vec3(3.6,.32,.024),vec3(6.2,2.7,.44),hot);
    color=mix(color,vec3(7.5,5.3,2.76),smoothstep(.42,.8,hot));
    gl_FragColor=vec4(color,density*(.64+.25*hot));
    props=vec4(0.);
  }`

export function hearthFire(scene,camera,home){
  const uniforms={...lighting(home),grain:home.weathering}
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  const tongues=new Float32Array([
    -.085,-.232,.321,1, -.043,-.084,.405,5, -.058,.062,.434,2, -.085,.219,.312,3,
    .022,-.155,.348,8, .044,.014,.362,4, .045,.142,.347,9, .097,-.246,.186,6,
    .116,-.089,.246,7, .103,.093,.192,10, .118,.226,.155,11
  ])
  geometry.setAttribute('tongue',new T.InstancedBufferAttribute(tongues,4))
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms,transparent:true,depthWrite:false
  }))
  mesh.name='Llamas del hogar'
  mesh.position.set(.681,5.628,3.636)
  mesh.visible=mesh.frustumCulled=false
  mesh.layers.set(1)
  camera.layers.enable(1)
  scene.add(mesh)
  const target=new T.Vector3(.681,5.628,3.684)
  const bounds=new T.Box3(new T.Vector3(.47,5.235,3.57),new T.Vector3(.92,6.02,4.13))
  const frustum=new T.Frustum(),projection=new T.Matrix4()
  const calm=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  let last=0,previous=0,slow=0
  return {target,update(now,burning,quality='performance'){
    const wasVisible=mesh.visible
    uniforms.lit.value=Number(burning)
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    mesh.visible=burning&&frustum.intersectsBox(bounds)
    if(!mesh.visible){slow=previous=0;return wasVisible}
    const distance=camera.position.distanceToSquared(target),dt=now-previous
    previous=now
    // Sustained low frame rates while looking at the fire also trigger the
    // cheaper path on manually selected desktop profiles. Ignore isolated stalls.
    if(dt>0&&dt<180)slow=T.MathUtils.clamp(slow+(dt>35?dt:-dt*.24),0,1300)
    const detail=quality!=='performance'&&distance<25&&slow<1000&&!calm
    const changed=detail!==uniforms.detail.value
    uniforms.detail.value=detail
    geometry.instanceCount=detail?tongues.length/4:4
    if(wasVisible&&!changed&&now-last<(detail?28:50))return false
    last=now
    uniforms.time.value=calm?0:now*.001
    return !wasVisible||changed||(!calm&&distance<64)
  }}
}
