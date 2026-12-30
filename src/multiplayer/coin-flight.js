import * as T from 'three'

// The same brass token spins in world space for the two players and spectators.
// The house renderer expects both radiance and a view-space surface normal.
function token(){
  const geometry=new T.CylinderGeometry(.059,.059,.011,64).rotateX(Math.PI/2)
  const face=document.createElement('canvas')
  face.width=face.height=256
  const pen=face.getContext('2d')
  pen.fillStyle='#f3ad29'
  pen.fillRect(0,0,256,256)
  pen.translate(128,128)
  pen.lineWidth=6
  for(const radius of [100,122]){
    pen.strokeStyle=radius===122?'#fff6b7':'#b25b0c'
    pen.beginPath()
    pen.arc(0,0,radius,0,Math.PI*2)
    pen.stroke()
  }
  pen.font='bold 156px Arial'
  pen.textAlign='center'
  pen.rotate(.18)
  pen.fillStyle='#8d4704'
  pen.fillText('₿',2,56)
  pen.fillStyle='#fff6be'
  pen.fillText('₿',0,51)
  const texture=new T.CanvasTexture(face)
  texture.colorSpace=T.SRGBColorSpace
  const material=new T.ShaderMaterial({
    uniforms:{face:{value:texture},silver:{value:false}},
    vertexShader:`varying vec2 st; varying vec3 n;
      void main(){
        st=uv;
        n=normalMatrix*normal;
        vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:`uniform sampler2D face; uniform bool silver; varying vec2 st; varying vec3 n;
      layout(location=1) out vec4 properties;
      void main(){
        vec3 v=normalize(n);
        float glint=pow(max(0.,dot(v,normalize(vec3(.45,.45,1.)))),24.);
        vec3 tint=texture(face,st).rgb;
        if(silver)tint=vec3(dot(tint,vec3(.22,.57,.21)));
        gl_FragColor=vec4(tint*(1.35+glint*3.),1.);
        properties=vec4(v,.3);
      }`
  })
  return {geometry,material,dispose(){geometry.dispose();material.dispose();texture.dispose()}}
}

export function coinFlights(lab){
  const {game,identity,mesh}=lab
  const self=identity.session
  const flights=new Set(),poses=new Map(),held=new Map()
  let model,spark,silver
  function palm(key,out){
    const local=key===self
    const pose=local?game.camera.position:mesh.peers.get(key)?.pose
    if(!pose)return false
    const yaw=local?game.walker.yaw:pose.yaw
    const reach=local ? .36 : .39
    const side=local ? .065 : .10
    out.set(pose.x+Math.sin(yaw)*reach+Math.cos(yaw)*side,
      pose.y+Math.cos(yaw)*reach-Math.sin(yaw)*side,pose.z-.135)
    return true
  }
  function hold(key,visible){
    const previous=held.get(key)
    if(visible&&!previous){
      model??=token()
      if(!silver){
        silver=model.material.clone()
        silver.uniforms.face.value=model.material.uniforms.face.value
        silver.uniforms.silver.value=true
      }
      const coin=new T.Mesh(model.geometry,silver)
      coin.name='Moneda en mano'
      game.scene.add(coin)
      held.set(key,{coin,gesture:{kind:'coin',start:performance.now()}})
    }else if(!visible&&previous){
      previous.coin.removeFromParent()
      held.delete(key)
    }else return
    game.viewer.resetView()
    game.wake()
  }
  function start(from,to){
    hold(from,false)
    const a=new T.Vector3(),b=new T.Vector3()
    if(!palm(from,a))return
    const away=!palm(to,b)||a.distanceToSquared(b)>36
    if(away)b.copy(a).add(new T.Vector3(0,0,2.5))
    model??=token()
    spark??=new T.OctahedronGeometry(.007)
    const coin=new T.Mesh(model.geometry,model.material)
    coin.name='Moneda de zap'
    const sparks=new T.InstancedMesh(spark,model.material,24)
    sparks.frustumCulled=false
    game.scene.add(coin,sparks)
    const start=performance.now()
    const send={kind:'coin',start,throwing:true}
    const receive={kind:'coin',start,catching:true}
    poses.set(from,send)
    if(!away)poses.set(to,receive)
    flights.add({from,to,send,receive,away,coin,sparks,a,b,start})
    game.viewer.resetView()
    game.wake()
  }
  function remove(f){
    if(poses.get(f.from)===f.send)poses.delete(f.from)
    if(poses.get(f.to)===f.receive)poses.delete(f.to)
    f.coin.removeFromParent()
    f.sparks.removeFromParent()
    f.sparks.dispose()
    flights.delete(f)
  }
  const point=new T.Vector3(),matrix=new T.Matrix4()
  function arc(f,t,out){
    out.lerpVectors(f.a,f.b,t)
    out.z+=1.62*t*(1-t)
  }
  function frame(now){
    const active=flights.size>0||held.size>0
    for(const [key,{coin,gesture}] of held){
      if(now-gesture.start>120000||!palm(key,coin.position)){
        hold(key,false)
        continue
      }
      coin.scale.setScalar(T.MathUtils.clamp((now-gesture.start)/260,0,1))
      coin.quaternion.copy(game.camera.quaternion)
      coin.rotateY(.42*Math.sin(now*.002))
    }
    for(const f of flights){
      const time=(now-f.start)/1000
      if(time>1.25){remove(f);continue}
      const t=T.MathUtils.clamp((time-.19)/.58,0,1)
      if(!f.away&&t<1)palm(f.to,f.b)
      arc(f,t,f.coin.position)
      f.coin.quaternion.copy(game.camera.quaternion)
      f.coin.rotateX(t*Math.PI*4)
      f.coin.rotateY(.23*Math.sin(t*9))
      const fade=Math.max(0,1-(time-.77)/.38)
      f.coin.scale.setScalar((1+Math.max(0,1-time*5)*.9)*Math.min(1,fade))
      for(let i=0;i<24;i++){
        const phase=i/24
        const trail=Math.max(0,t-.32*phase)
        arc(f,trail,point)
        const r=(.014+.16*Math.max(0,1-fade))*Math.sin(i*51)
        point.x+=r*Math.cos(i*2.4)
        point.y+=r*Math.sin(i*2.4)
        point.z+=r*Math.sin(i*38)
        const scale=t===0?0:(1-phase*.72)*Math.min(1,fade)
        matrix.makeScale(scale,scale,scale).setPosition(point)
        f.sparks.setMatrixAt(i,matrix)
      }
      f.sparks.instanceMatrix.needsUpdate=true
    }
    return active
  }
  lab.lifecycle.add(()=>{
    for(const f of flights)remove(f)
    for(const {coin} of held.values())coin.removeFromParent()
    silver?.dispose()
    model?.dispose()
    spark?.dispose()
  })
  return {start,hold,frame,sample:key=>poses.get(key)??held.get(key)?.gesture}
}
