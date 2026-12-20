import * as T from 'three'

// Civil date in Buenos Aires (UTC−3), apparent solar time and horizon.
export function naturalNight(ms) {
  const local=new Date(ms-3*3600000)
  const day=(Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate())-
    Date.UTC(local.getUTCFullYear(),0,0))/86400000
  const rad=Math.PI/180
  const latitude=-34.6*rad
  const anomaly=(day-81)*2*Math.PI/365
  const declination=23.44*rad*Math.sin(anomaly)
  const correction=9.87*Math.sin(2*anomaly)-7.53*Math.cos(anomaly)-1.5*Math.sin(anomaly)
  const minutes=local.getUTCHours()*60+local.getUTCMinutes()+4*(-58.38+45)+correction
  const angle=(minutes/4-180)*rad
  const elevation=Math.sin(latitude)*Math.sin(declination)+Math.cos(latitude)*Math.cos(declination)*Math.cos(angle)
  return elevation<Math.sin(-.833*rad)
}
export const skyAt=(override,ms)=>override && ms<override.until?override.night:naturalNight(ms)

export function selector(game,change) {
  const {camera,scene,home}=game
  const ray=new T.Raycaster()
  const material=new T.ShaderMaterial({
    uniforms:{night:home.night},
    vertexShader:`varying vec2 v;varying vec3 n;
      void main(){v=2.*uv-1.;n=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float night;varying vec2 v;varying vec3 n;
      layout(location=1) out vec4 properties;
      void main(){
        float r=length(v);
        vec2 p=v+vec2(.42,0.);
        float sun=1.-smoothstep(.147,.173,length(p));
        float spokes=cos(8.*atan(p.y,p.x));
        sun+=smoothstep(.76,.96,spokes)*smoothstep(.18,.22,length(p))*(1.-smoothstep(.26,.3,length(p)));
        p=v-vec2(.43,0.);
        float moon=(1.-smoothstep(.24,.27,length(p)))*smoothstep(.18,.21,length(p-vec2(.1,.08)));
        vec3 base=mix(vec3(.045,.04,.033),vec3(.33,.21,.085),smoothstep(.84,.9,r));
        base+=vec3(1.,.62,.25)*sun*(1.-.66*night)+vec3(.63,.78,1.)*moon*(.3+.7*night);
        gl_FragColor=vec4(base,1.);properties=vec4(normalize(n),.65);
      }`
  })
  const plate=new T.Mesh(new T.CircleGeometry(.135,40),material)
  plate.name='Selector de sol y luna'
  plate.position.set(9.76,27.51,2.96)
  plate.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(
    new T.Vector3(0,-1,0),new T.Vector3(0,0,1),new T.Vector3(-1,0,0)))
  const mount=new T.Mesh(new T.CylinderGeometry(.131,.10,.54,32),material)
  mount.rotation.x=Math.PI/2
  mount.position.z=-.273
  mount.geometry.attributes.uv.array.fill(1)
  plate.add(mount)
  scene.add(plate)
  return {
    plate,
    target(event){
      if(camera.position.distanceTo(plate.position)>2.5)return
      camera.updateMatrixWorld()
      ray.setFromCamera(event?{x:event.clientX/innerWidth*2-1,y:1-event.clientY/innerHeight*2}:{x:0,y:0},camera)
      if(ray.ray.distanceToPoint(plate.position)<.225)return this
    },
    get label(){return home.night.value?'Hacer de día · 15 min':'Hacer de noche · 15 min'},
    use:change,
    remove(){plate.removeFromParent();material.dispose();plate.geometry.dispose();mount.geometry.dispose()}
  }
}
