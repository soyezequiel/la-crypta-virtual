import * as T from 'three'
import {cueShot,predictShot} from './billiards.js'
import {canvas} from './fittings.js'

const centerX=3.418,centerY=5.638
const ivory=0xfff6dc,mint=0x53ffde

// Each of the two segments uses a strip, two arrow strokes and an end ring.
function projector(){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec3 tint;
      varying vec2 point;
      varying float lengthOnBed;
      void main(){
        tint=instanceColor;
        lengthOnBed=length(instanceMatrix[1].xyz)>.045?0.:length(instanceMatrix[0].xyz);
        point=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 tint;
      varying vec2 point;
      varying float lengthOnBed;
      layout(location=1) out vec4 props;
      void main(){
        float d=abs(point.y);
        if(lengthOnBed==0.){
          d=abs(length(point)-.35)*2.;
        }else if(tint.r<.5){
          float t=(point.x+.5)*lengthOnBed;
          if(mod(t,.056)>.037)discard;
        }
        float w=clamp(fwidth(d),.02,.32);
        float alpha=1.-smoothstep(.13-w,.13+w,d);
        gl_FragColor=vec4(tint*1.6,alpha*.86+.13*(1.-smoothstep(.12,.48,d)));
        props=vec4(0.);
      }`
  })
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),material,8)
  mesh.setColorAt(0,new T.Color(ivory))
  mesh.frustumCulled=false
  const matrix=new T.Matrix4(),scale=new T.Vector3(),color=new T.Color()
  function mark(x,y,width,height,angle,tint,z=3.858){
    if(mesh.count>=mesh.instanceMatrix.count)return
    matrix.makeRotationZ(angle).scale(scale.set(width,height,1)).setPosition(x,y,z)
    mesh.setMatrixAt(mesh.count,matrix)
    mesh.setColorAt(mesh.count++,color.set(tint))
  }
  function draw(points,tint){
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i]
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
      if(d<.014)continue
      const angle=Math.atan2(dy,dx)
      mark(a.x+dx/2,a.y+dy/2,d,.032,angle,tint)
      if(d>.21){
        const x=a.x+dx*.55,y=a.y+dy*.55
        for(const side of [-.62,.62]){
          const arrow=angle+side
          mark(x-.021*Math.cos(arrow),y-.021*Math.sin(arrow),.045,.031,arrow,tint)
        }
      }
      if(b.kind==='pocket')mark(b.x,b.y,.197,.197,0,0xffc34d,3.919)
      else{
        const size=b.kind==='contact'?.084:b.kind==='rail'?.052:.068
        mark(b.x,b.y,size,size,0,tint)
      }
    }
  }
  function update({white,object}){
    mesh.count=0
    draw(white,ivory)
    draw(object,mint)
    mesh.instanceMatrix.needsUpdate=true
    mesh.instanceColor.needsUpdate=true
  }
  return {mesh,update}
}

function cueStick(night){
  // Chalk, ferrule, maple shaft, brass joint and dark stained butt.
  const shape=[[.005,0],[.006,.003],[.006,.032],[.010,.91],[.014,1.32],[.015,1.43],[0,1.43]]
  const geometry=new T.LatheGeometry(shape.map(([r,y])=>new T.Vector2(r,y)),20)
  const material=new T.ShaderMaterial({
    uniforms:{night},
    vertexShader:`varying vec3 n,p;
      void main(){
        p=position;
        n=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 n,p;
      uniform float night;
      layout(location=1) out vec4 props;
      void main(){
        float y=p.y;
        vec3 c=y<.008?vec3(.04,.45,.73):y<.032?vec3(1.,.96,.84):
          y<.85?vec3(.89,.58,.28):vec3(.12,.042,.019);
        if(abs(y-.85)<.009||abs(y-.9)<.004||abs(y-1.37)<.007)c=vec3(1.,.68,.19);
        if(y>1.39)c=vec3(.023);
        float grain=sin(p.x*2300.+sin(22.*y)+sin(7.*y));
        float light=max(0.,normalize(n).z);
        gl_FragColor=vec4((c*(.35+.64*light+.04*grain)+.21*pow(light,42.))*(1.-.44*night),1.);
        props=vec4(0.);
      }`
  })
  return new T.Mesh(geometry,material)
}

function dial(ctx,level){
  ctx.clearRect(0,0,1100,160)
  ctx.beginPath()
  ctx.roundRect(6,6,1088,148,34)
  ctx.fillStyle='#102123'
  ctx.fill()
  ctx.lineWidth=9
  ctx.strokeStyle='#c8a167'
  ctx.stroke()
  ctx.textAlign='center'
  ctx.fillStyle='#fff3d5'
  ctx.font='bold 54px Arial'
  ctx.fillText('FUERZA',153,99)
  ctx.font='bold 82px Arial'
  ctx.fillText(level,1009,109)
  for(let i=0;i<10;i++){
    const h=42+i*6
    ctx.fillStyle=i>=level?'#3a4948':i<7?'#6bf3cf':'#ffbf61'
    ctx.fillRect(300+i*64,126-h,51,h)
  }
}

function meter(){
  const display=canvas(1100,160,ctx=>dial(ctx,6))
  const material=new T.ShaderMaterial({
    uniforms:{display:{value:display}},
    vertexShader:`varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform sampler2D display;
      varying vec2 st;
      layout(location=1) out vec4 props;
      void main(){
        vec4 pixel=texture(display,st);
        if(pixel.a<.5)discard;
        gl_FragColor=vec4(pixel.rgb*1.25,1.);
        props=vec4(0.);
      }`
  })
  const width=.62
  const mesh=new T.Mesh(new T.PlaneGeometry(width,.093),material)
  const inverse=new T.Matrix4(),ray=new T.Ray(),hit=new T.Vector3()
  const face=new T.Plane(new T.Vector3(0,0,1))
  function place(eye){
    const dx=eye.x-centerX,dy=eye.y-centerY
    const end=Math.abs(dx)-1.06>Math.abs(dy)-.53
    const angle=end?Math.sign(dx)*Math.PI/2:dy>0?Math.PI:0
    const offset=end?1.194:.665
    mesh.position.set(centerX+Math.sin(angle)*offset,centerY-Math.cos(angle)*offset,3.928)
    mesh.rotation.set(.3,0,angle,'ZXY')
    mesh.updateMatrix()
    inverse.copy(mesh.matrix).invert()
  }
  function pick(local){
    ray.copy(local).applyMatrix4(inverse)
    if(!ray.intersectPlane(face,hit)||Math.abs(hit.x)>width/2||Math.abs(hit.y)>.072)return
    return T.MathUtils.clamp(1+Math.floor(((hit.x/width+.5)*1100-300)/64),1,10)
  }
  function set(level){
    dial(display.image.getContext('2d'),level)
    display.needsUpdate=true
  }
  return {mesh,place,pick,set}
}

function shotGuide(scene,home,table,name){
  const root=new T.Group()
  root.name=name
  root.matrixAutoUpdate=false
  root.visible=false
  const guide=projector(),cue=cueStick(home.night)
  root.add(guide.mesh,cue)
  root.traverse(part=>part.layers.set(1))
  scene.add(root)
  const axis=new T.Vector3(0,1,0),back=new T.Vector3(),towardEye=new T.Vector3()
  let lastBalls,lastShot,stroke,pullback
  function strike(age=0){
    if(root.visible&&cue.visible&&lastBalls){
      stroke={start:performance.now()-age,white:lastBalls[0]}
    }
  }
  function update(shot,eye){
    if(!shot){
      const elapsed=stroke?performance.now()-stroke.start:Infinity
      root.visible=table.moving&&!table.hidden&&elapsed<190
      if(root.visible){
        guide.mesh.visible=false
        const follow=Math.min(1,elapsed/55)
        const distance=pullback*(1-follow)**2+.35*(elapsed/190)**2
        cue.position.copy(stroke.white).addScaledVector(back,distance)
      }else stroke=null
      lastBalls=lastShot=null
      return
    }
    stroke=null
    root.visible=guide.mesh.visible=true
    root.matrix.copy(table.inverse).invert()
    root.matrixWorldNeedsUpdate=true
    const balls=table.balls
    const white=balls[0]
    const changed=balls!==lastBalls||lastShot.vx!==shot.vx||lastShot.vy!==shot.vy
    if(changed){
      lastBalls=balls
      lastShot=shot
      guide.update(predictShot(balls,shot))
      back.set(-shot.vx,-shot.vy,0).normalize()
      back.z=.19
      back.normalize()
      pullback=.037+.013*shot.power
      cue.position.copy(white).addScaledVector(back,pullback)
      cue.quaternion.setFromUnitVectors(axis,back)
    }
    // Spectators see the cue from the side and from across the table.
    cue.visible=!eye||back.dot(towardEye.subVectors(eye,white).setZ(0).normalize())>.6
  }
  return {root,update,strike,get shot(){return lastBalls===table.balls?lastShot:null}}
}

export function poolAim(scene,home,table){
  const local=shotGuide(scene,home,table,'Puntería local')
  const remote=shotGuide(scene,home,table,'Puntería compartida')
  const gauge=meter()
  gauge.mesh.layers.set(1)
  local.root.add(gauge.mesh)
  let level=6
  function update(target,eye){
    gauge.mesh.visible=!!target
    if(target)gauge.place(eye)
    const shot=target?{...cueShot(table.balls,target,level),power:level}:null
    local.update(shot,eye)
    const shared=table.match?.preview
    remote.update(!table.hidden&&!table.moving&&shared?shared:null)
  }
  return {
    update,strike:local.strike,remoteStrike:remote.strike,
    get shot(){return local.shot},
    pick:ray=>gauge.mesh.visible?gauge.pick(ray):undefined,
    get power(){return level},
    set power(value){
      const next=T.MathUtils.clamp(value,1,10)
      if(level===next)return
      level=next
      gauge.set(level)
    }
  }
}
