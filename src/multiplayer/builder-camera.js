import * as T from 'three'
import {firstHit} from '../interaction-geometry.js'

// Render the same textured meshes as the tour. The near and far planes of
// the overhead camera cut away the roof and any rooms on adjoining floors.
export function builderCamera({renderer,scene,plan,home,smoke,camera:player},canvas){
  const ctx=canvas.getContext('2d',{alpha:false})
  const size=canvas.width
  const top=new T.OrthographicCamera(),eye=new T.PerspectiveCamera(78,1,.045,48)
  top.layers.enable(1)
  eye.layers.enable(1)
  eye.up.set(0,0,1)
  const hdr=new T.WebGLRenderTarget(size,size,{type:T.HalfFloatType,count:2})
  const output=new T.WebGLRenderTarget(size,size,{depthBuffer:false})
  const frame=ctx.createImageData(size,size)
  const bytes=new Uint8Array(frame.data.buffer)
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{picture:{value:hdr.texture}},
    vertexShader:`varying vec2 st;
      void main(){st=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;uniform sampler2D picture;
      void main(){
        vec3 c=max(texture2D(picture,st).rgb,vec3(0.))*1.8;
        c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
        gl_FragColor=vec4(pow(c,vec3(.39)),1.);
      }`
  }))
  quad.frustumCulled=false
  const screen=new T.Camera(),frustum=new T.Frustum(),vp=new T.Matrix4()
  const records=[...home.clusters,...plan.extras]
  const fixed=records.filter(({m})=>!m.userData.furniture)
  const ray=new T.Raycaster()
  ray.layers.enable(1)
  function pickObject(pieces,camera,point){
    ray.setFromCamera(point,camera)
    ray.near=camera.near
    ray.far=point.player?5:camera.far
    const available=new Map(pieces.filter(p=>!p.hidden).map(p=>[p.id,p]))
    const targets=new Map()
    for(const {m} of records){
      const p=available.get(m.userData.furniture)
      if(p)targets.set(m,p)
    }
    for(const p of available.values())if(p.body)targets.set(p.body.group,p)
    for(const m of targets.keys())m.updateWorldMatrix(true,true)
    const hit=ray.intersectObjects([...targets.keys()],true)[0]
    if(!hit)return
    if(camera!==top){
      ray.far=hit.distance-.005
      if(firstHit(ray,fixed,true))return
    }
    let node=hit.object
    while(node&&!targets.has(node))node=node.parent
    return targets.get(node)
  }
  function render(pieces,{x,y,z,span},walk,point){
    if(walk){
      eye.position.set(walk.x,walk.y,walk.z+1.56)
      eye.lookAt(walk.x+Math.sin(walk.yaw),walk.y+Math.cos(walk.yaw),eye.position.z+Math.tan(walk.pitch))
    }else{
      const h=span/2
      Object.assign(top,{left:-h,right:h,bottom:-h,top:h,near:.05,far:2.62})
      top.position.set(x,y,z+2.03)
      top.updateProjectionMatrix()
    }
    const camera=walk?eye:top
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const previous=renderer.getRenderTarget(),restore=[],visible=[]
    try{
      // Synchronous and scoped to this render pass. No walk, physics or
      // network ticks observe draft positions, even if a draw throws.
      for(const p of pieces){
        if(p.pose===p.start)continue
        if(p.body){
          const g=p.body.group,position=g.position.clone(),q=g.quaternion.clone(),shown=g.visible
          restore.push(()=>{g.visible=shown;g.position.copy(position);g.quaternion.copy(q);g.updateMatrixWorld(true)})
          g.visible=!p.hidden
          g.position.set(p.pose[0],p.pose[1],p.floor+p.body.h/2)
          g.rotation.set(0,0,p.pose[2])
        }else{
          const item=plan.items.get(p.id)
          restore.push(()=>item.display(item.pose))
          item.display(p.pose)
        }
      }
      if(point)return pickObject(pieces,camera,point)
      const shown=smoke.fire.visible
      restore.push(()=>{smoke.fire.visible=shown})
      smoke.fire.visible=!!home.party.value&&!smoke.hidden&&smoke.burner?.lit!==false
      for(const {m,bounds,leaf} of records){
        visible.push(m.visible)
        m.visible=!m.userData.stored&&(leaf||m.userData.furniture!==undefined||frustum.intersectsBox(bounds))
      }
      renderer.setRenderTarget(hdr)
      renderer.render(scene,camera)
      renderer.setRenderTarget(output)
      renderer.render(quad,screen)
      renderer.readRenderTargetPixels(output,0,0,size,size,bytes)
      ctx.putImageData(frame,0,0)
    }finally{
      renderer.setRenderTarget(previous)
      for(let i=0;i<visible.length;i++)records[i].m.visible=visible[i]
      for(const undo of restore)undo()
    }
  }
  function dispose(){
    hdr.dispose()
    output.dispose()
    quad.geometry.dispose()
    quad.material.dispose()
  }
  function aimed(pieces){
    player.updateMatrixWorld()
    return pickObject(pieces,player,{x:0,y:0,player:true})
  }
  return {render,dispose,aimed,pick:(pieces,view,walk,x,y)=>render(pieces,view,walk,{x,y})}
}
