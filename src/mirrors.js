import * as T from 'three'
import {depotMirror} from './depot-layout.js'
import {reducedDetail,mirrorScale} from './xr/performance.js'

// The front faces of the bevelled mirrors are parallel to the YZ plane.
// The rear bathroom faces the opposite wall, reversing the horizontal axis.
const panes=[
  ['Cortesía',9.9635,7.35,4.832,.686,.398,3.4],
  ['Frente',6.2365,1.42,7.662,.756,.874,6.08],
  ['Fondo',4.164,11.279,7.576,.526,.752,6.08,-1],
  ['Servicio',9.9835,16.374,1.452,.724,.747,0],
  ['Depósito',depotMirror.x,depotMirror.y,depotMirror.z,depotMirror.w,depotMirror.h,0,0]
]
const limits={performance:384,balanced:576,high:896}

export function createMirrors(scene,camera,doors,night) {
  // Layer 3 is visible only to the main camera, never to a reflection or shadow.
  camera.layers.enable(3)
  const view=new T.PerspectiveCamera()
  view.layers.enable(1)
  view.up.set(0,0,1)
  view.lookAt(-1,0,0)
  const matrix=new T.Matrix4(),main=new T.Frustum(),reflected=new T.Frustum()
  const target=new T.WebGLRenderTarget(1,1,{count:2,type:T.HalfFloatType})
  const right=target.clone()
  const glass=new T.ShaderMaterial({
    side:T.BackSide,
    uniforms:{image:{value:target.texture},second:{value:right.texture},rightEye:{value:new T.Vector3()},
      activeScale:{value:new T.Vector2(1,1)},night},
    vertexShader:`
      varying vec2 st;
      varying vec3 facing;
      void main(){
        st=uv;
        facing=-normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D image,second;
      uniform vec2 activeScale;
      uniform vec3 rightEye;
      uniform float night;
      varying vec2 st;
      varying vec3 facing;
      layout(location=1) out vec4 properties;
      void main(){
        vec2 border=min(st,1.-st);
        float rim=smoothstep(0.,.009,min(border.x,border.y));
        vec2 pad=.5/vec2(textureSize(image,0));
        vec2 uv=clamp(st*activeScale,pad,activeScale-pad);
        vec3 light=distance(cameraPosition,rightEye)<.001?texture2D(second,uv).rgb:texture2D(image,uv).rgb;
        vec3 color=light*vec3(.88,.936,.92)+vec3(.006,.008,.009)*(1.-.75*night);
        gl_FragColor=vec4(color*mix(.68,1.,rim),1.);
        properties=vec4(normalize(facing),.65);
      }`
  })
  const panels=panes.map(([name,x,y,z,w,h,floor,side=1])=>{
    const geometry=side?new T.PlaneGeometry(w,h):new T.CircleGeometry(.5,72).scale(w,h,1)
    if(side)geometry.rotateY(Math.PI/2).rotateX(Math.PI/2)
    else geometry.rotateY(Math.PI)
    if(side<0)geometry.rotateZ(Math.PI)
    const mesh=new T.Mesh(geometry,glass)
    mesh.position.set(x,y,z)
    mesh.name='Espejo · '+name
    mesh.layers.set(3)
    mesh.visible=false
    scene.add(mesh)
    const bounds=new T.Box3().setFromObject(mesh)
    return {mesh,bounds,x,y,z,w,h,floor,side}
  })
  let active,player,loading=false
  function visible(panel) {
    const {x,y,z,w,bounds}=panel,eye=camera.position
    if(!panel.side){
      if(eye.z<z+.035||eye.z>2.91||eye.x<4.17||eye.x>6.34||eye.y<5.66||eye.y>8.59)return false
      return main.intersectsBox(bounds)&&doors.visible(panel,eye.x,eye.y,x-eye.x,y-eye.y)
    }
    const distance=(x-eye.x)*panel.side
    if (distance<.035 || distance>6 || Math.abs(z-eye.z)>1.48 ||
        Math.abs(y-eye.y)>4.5 || !main.intersectsBox(bounds)) return false
    // Stop short of the backing wall. Check both edges through open doorways.
    const dx=Math.max(0,distance-.16)
    for (const f of [0,-.45,.45])
      if (doors.visible(panel,eye.x,eye.y,dx*panel.side,(y+f*w-eye.y)*dx/distance)) return true
    return false
  }
  function update(game,lab,now) {
    camera.updateMatrixWorld()
    main.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const next=panels.find(visible)
    const changed=next!==active
    if (changed) {
      if (active) active.mesh.visible=false
      active=next
      if (active) active.mesh.visible=true
    }
    if (!active) {
      player?.hide()
      return changed
    }
    project(camera.position)
    if (!game.state.active) return player?.hide() || changed
    if (!loading) {
      const request=loading=import('./multiplayer/mirror-player.js')
      request.then(({mirrorPlayer})=>{
        if (request!==loading) return
        player=mirrorPlayer(game,view,scene)
        game.viewer.resetView()
        game.wake()
      }).catch(error=>console.warn('No se pudo cargar el avatar del espejo.',error))
    }
    return player?.update(lab,now,reflected,game.walker.xrLocal) || changed
  }
  function project(eye){
    const {x,y,z,w,h,side}=active
    let d,u,v
    if(side){
      d=Math.max(.012,(x-eye.x)*side);u=(y-eye.y)*side;v=z-eye.z
      view.up.set(0,0,1)
      view.position.set(x+d*side,eye.y,eye.z)
      view.lookAt(x,eye.y,eye.z)
    }else{
      // The virtual eye below the oval looks up. Its screen axes are -X, +Y.
      d=Math.max(.012,eye.z-z);u=eye.x-x;v=y-eye.y
      view.up.set(0,1,0)
      view.position.set(eye.x,eye.y,z-d)
      view.lookAt(eye.x,eye.y,z)
    }
    // Off-axis frustum through the actual glass edges. Its near plane clips
    // the wall behind the silvering, even when looking sideways at the pane.
    view.near=d+.002
    view.far=d+32
    const k=view.near/d
    view.projectionMatrix.makePerspective((u-w/2)*k,(u+w/2)*k,(v+h/2)*k,(v-h/2)*k,view.near,view.far)
    view.projectionMatrixInverse.copy(view.projectionMatrix).invert()
    view.updateMatrixWorld()
    reflected.setFromProjectionMatrix(matrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse))
  }
  function render(renderer,quality,clusters,fixed,eyes,metrics){
    if(!active)return
    glass.uniforms.rightEye.value.setScalar(1e6)
    if(eyes?.length===2){
      glass.uniforms.rightEye.value.copy(eyes[1].position)
      const distance=Math.min(active.bounds.distanceToPoint(eyes[0].position),active.bounds.distanceToPoint(eyes[1].position))
      const pixels=metrics.focal*Math.max(active.w,active.h)/Math.max(.01,distance)
      active.scale=mirrorScale(pixels,limits[quality],active.scale)
      for(let i=0;i<2;i++){
        project(eyes[i].position)
        draw(renderer,quality,clusters,fixed,i?right:target,metrics.reflections[i],active.scale)
      }
      project(camera.position)
    }else draw(renderer,quality,clusters,fixed,target)
  }
  // Only the static world has alternate ranges. The avatar and carried
  // objects are always submitted at their original resolution.
  const changed=[]
  function select(items,focal){
    for(const item of items){
      const {m,bounds,doorBox}=item
      m.visible=!m.userData.stored&&reflected.intersectsBox(doorBox||bounds)
      if(!m.visible||!focal||!reducedDetail(item,view.position,focal,0,true))continue
      const g=m.geometry
      if(g.drawRange.start===item.fast.start)continue
      item.mirrorStart=g.drawRange.start
      item.mirrorCount=g.drawRange.count
      changed.push(item)
      g.setDrawRange(item.fast.start,item.fast.count)
    }
  }
  function draw(renderer,quality,clusters,fixed,target,stats,fraction=1) {
    if (!active) return
    const {w,h}=active
    const scale=limits[quality]/Math.max(w,h)
    target.setSize(Math.round(w*scale),Math.round(h*scale))
    const width=Math.round(target.width*fraction),height=Math.round(target.height*fraction)
    target.viewport.set(0,0,width,height)
    target.scissor.copy(target.viewport)
    target.scissorTest=fraction<1
    glass.uniforms.activeScale.value.set(width/target.width,height/target.height)
    // Re-evaluate visibility from the virtual eye. The primary camera will
    // calculate its own draw ranges after this pass.
    const focal=stats?.5*height*view.projectionMatrix.elements[5]:0
    try {
      select(clusters,focal)
      select(fixed,focal)
      if (player) player.group.visible=player.visible
      renderer.setRenderTarget(target)
      renderer.render(scene,view)
      if(stats){
        stats.pixels=width*height
        stats.calls=renderer.info.render.calls
        stats.triangles=renderer.info.render.triangles
      }
    } finally {
      for(const item of changed)item.m.geometry.setDrawRange(item.mirrorStart,item.mirrorCount)
      changed.length=0
      if (player) player.group.visible=false
    }
  }
  return {update,render,intersects:sphere=>!!active && reflected.intersectsSphere(sphere),
    releasePlayer(){
      player?.dispose()
      player=null
      loading=false
    },
    get active(){return active?.mesh.name}}
}
