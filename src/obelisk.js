import * as T from 'three'
import {fixture,alloy} from './pieces'
import {canvas} from './fittings'

// One metre-scale monument, shared by the table souvenir and the distant skyline.
function shaft(){
  const vertices=[]
  const corners=(z,r)=>[[-r,-r,z],[r,-r,z],[r,r,z],[-r,r,z]]
  const base=corners(0,3.4),head=corners(63.96,1.84)
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    vertices.push(...base[i],...base[j],...head[j],...head[j],...head[i],...base[i],
      ...head[i],...head[j],0,0,67.5)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.computeVertexNormals()
  return g
}

export function obelisk(scene,home,camera){
  const origin=new T.Vector3(.664,8.784,4.483)
  const plinth=fixture(scene,home,'Recuerdo de Buenos Aires',origin.toArray(),Math.PI,3,
    [.95,.79,.59],[.65,.52,.37])
  plinth.box([0,0,.006],[.092,.092,.012],0x1e2227,.004)
  plinth.box([0,0,.013],[.088,.088,.004],0xeabc65,.001,alloy)
  plinth.box([0,0,.02],[.079,.079,.012],0x213133,.002)
  const plaque=canvas(512,80,g=>{
    g.fillStyle='#203235';g.fillRect(0,0,512,80)
    g.fillStyle='#f4cf83';g.font='bold 49px Georgia';g.textAlign='center'
    g.fillText('BUENOS AIRES',256,58)
  })
  plinth.add(new T.PlaneGeometry(.069,.0106).rotateX(Math.PI/2),[0,-.0396,.0201],0xffffff,0,plaque)
  plinth.build(null,null,'obelisk')
  const geometry=shaft(),light={value:0}
  function model(small){
    const material=new T.ShaderMaterial({
      defines:{MINI:small},uniforms:{powered:light,night:home.night,stone:home.weathering},
      vertexShader:`varying vec3 p,N;
        void main(){
          p=position;N=normalize(mat3(modelMatrix)*normal);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying vec3 p,N;
        uniform float night,powered;
        uniform sampler2D stone;
        layout(location=1) out vec4 props;
        void main(){
          float x=abs(p.x)>abs(p.y)?p.y:p.x;
          float z=p.z;
          vec2 st=vec2(x,z);
          float grain=texture(stone,st*.186).r;
          float edge=min(abs(p.x),abs(p.y))/(3.4-.02439*z);
          float line=abs(fract(z/1.24)-.5);
          float seam=smoothstep(.472,.5,line)*(1.-smoothstep(.019,.21,fwidth(z)));
          float lit=.57+.4*dot(N,normalize(vec3(.28,-.79,.52)));
          vec3 ivory=vec3(.93,.9,.78)*(.78+.34*grain-.11*seam);
          float beam=(.92-.46*edge*edge)*smoothstep(0.,11.,z)*(1.-.72*smoothstep(49.,65.,z));
          vec3 green=vec3(.16,1.38,.215)*beam+vec3(.027,.065,.035);
          #ifdef MINI
            vec3 col=mix(ivory,green*1.6,powered)*lit;
            if(z>63.94)col=vec3(.95,.61,.17)*lit;
          #else
            vec3 col=mix(ivory*.56+green*.8,green*1.06,night)*lit;
            col*=.88+.24*grain-.09*seam;
            if(z>63.94)col=mix(ivory*.64,vec3(.054,.075,.046),night)*lit;
            col+=mix(vec3(.084,.112,.138),vec3(.005,.008,.02),night);
          #endif
          if(abs(x)<.43&&z>61.8&&z<63.28){
            col=vec3(.027,.032,.021);
            if(abs(x)<.31&&z>62.1&&z<63.17)col+=vec3(1.,.65,.22)*(.22+night*1.6);
          }
          if(abs(x)<.65&&z<2.47&&p.y<0.)col*=.15;
          gl_FragColor=vec4(col,1.);
          props=vec4(mat3(viewMatrix)*N,.46);
        }`
    })
    const mesh=new T.Mesh(geometry,material)
    mesh.rotation.z=small?Math.PI+.24:.23
    scene.add(mesh)
    return mesh
  }
  const mini=model(true),tower=model(false)
  mini.name='Obelisco de mesa'
  mini.position.copy(origin);mini.position.z+=.026
  mini.scale.setScalar(1/250)
  tower.name='Obelisco de Buenos Aires'
  tower.position.set(-3.25,78,0)
  tower.layers.set(1)
  tower.visible=false
  const ray=new T.Raycaster(),direction=new T.Vector3(),target=origin.clone()
  target.z+=.135
  const bounds=new T.Box3(origin.clone().addScalar(-.067),origin.clone().add(new T.Vector3(.067,.067,.31)))
  const reachable=()=>mini.visible&&camera.position.distanceToSquared(target)<2.55**2
  function nearby(){
    if(!reachable())return false
    ray.setFromCamera({x:0,y:0},camera)
    return ray.ray.intersectsBox(bounds)||ray.ray.direction.dot(direction.subVectors(target,camera.position).normalize())>.987
  }
  function toggle(){
    tower.visible=!tower.visible
    light.value=Number(tower.visible)
    return tower.visible
  }
  function hit(event){
    if(!reachable())return false
    ray.setFromCamera({x:event.clientX/innerWidth*2-1,y:1-event.clientY/innerHeight*2},camera)
    return ray.ray.intersectsBox(bounds)
  }
  const box=bounds.clone()
  function move(matrix,angle,hidden=false){
    mini.visible=!hidden
    mini.position.copy(origin).applyMatrix4(matrix)
    mini.position.z+=.026
    mini.rotation.z=Math.PI+.24+angle
    target.copy(origin).applyMatrix4(matrix)
    target.z+=.135
    bounds.copy(box).applyMatrix4(matrix)
  }
  return {move,nearby,toggle,hit,get active(){return tower.visible}}
}
