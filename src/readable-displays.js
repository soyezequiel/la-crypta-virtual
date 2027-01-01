import * as T from 'three'

// Opaque pixels carry a display ID (>1, outside the roughness range) in the
// existing normal buffer. The second pass only covers the visible part of the
// LCD, so hands, furniture and walls can still hide the text.
export function readableDisplays(renderer,scene,camera,attrs){
  const size=new T.Vector2(),forward=new T.Vector3(),delta=new T.Vector3()
  const panels=[]
  for(const mesh of scene.children){
    const u=mesh.material?.uniforms
    if(!u?.screenId)continue
    const panel=new T.Mesh(mesh.geometry,new T.ShaderMaterial({
      depthTest:false,depthWrite:false,
      uniforms:{attrs,size:{value:size},screenId:u.screenId,art:u.art||u.picture,isMovie:u.isMovie||{value:false}},
      vertexShader:`varying vec2 st;
        void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;
        uniform vec2 size;
        uniform float screenId;
        uniform bool isMovie;
        uniform sampler2D art,attrs;
        void main(){
          ivec2 px=ivec2(gl_FragCoord.xy*vec2(textureSize(attrs,0))/size);
          vec3 rgb=texture2D(art,st).rgb;
          if(texelFetch(attrs,px,0).w!=screenId)discard;
          gl_FragColor=isMovie?vec4(rgb,1.):linearToOutputTexel(vec4(rgb,1.));
        }`
    }))
    panel.matrixAutoUpdate=false
    panels.push({mesh,panel})
  }
  let regular,reading,active=false
  function resize(ratio,high){
    regular=ratio
    reading=Math.max(ratio,high)
    active=false
  }
  function select(still){
    camera.getWorldDirection(forward)
    let visible=false
    for(const {mesh,panel} of panels){
      delta.subVectors(mesh.position,camera.position)
      const d=delta.lengthSq()
      panel.visible=mesh.visible&&d<(active?12:9)&&delta.dot(forward)>.45*Math.sqrt(d)
      visible||=panel.visible
    }
    // Only change the presentation buffer at rest. All lighting, geometry
    // and temporal targets keep the user's selected resolution.
    if(still&&active!==visible){
      active=visible
      if(reading!==regular)renderer.setDrawingBufferSize(innerWidth,innerHeight,active?reading:regular)
    }
    return visible
  }
  function draw(){
    renderer.getDrawingBufferSize(size)
    const clear=renderer.autoClear
    renderer.autoClear=false
    try{
      for(const {mesh,panel} of panels)if(panel.visible){
        panel.matrix.copy(mesh.matrixWorld)
        panel.matrixWorldNeedsUpdate=true
        renderer.render(panel,camera)
      }
    }finally{renderer.autoClear=clear}
  }
  return {resize,select,draw}
}
