import {courtyardBlock} from './courtyard-block'
import {binX,binY,pickupFootprint} from './street-layout.js'
import {streetLight} from './villa-light.js'
import {winterSprays} from './villa-winter'
import {streetFronts} from './villanueva'
import {canopy,createTrees} from './street-trees'
import {streetHardware} from './street-hardware'
import {streetShade,treeProjection} from './street-shade'
import {streetFloor,streetSigns} from './street-floor'
import treeShader from './street-trees.glsl?raw'
import pavement from './street-floor.glsl?raw'
import {vehicles} from './vehicles'
import {appendDetail,cableDetail} from './motion-detail.js'
import * as T from 'three'
import {seed} from './artwork'
import fragmentShader from './neighborhood.glsl?raw'
import {surfaceFilter} from './lawn.js'

// A distant row of square bars beats against the headset pixel grid.
// Integrate the repeating interval analytically, including oblique views.
function filteredPickets({w,n,angle,center,height},night){
  const geometry=new T.PlaneGeometry(w,height)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{night,count:{value:n},fraction:{value:.021*n/w}},
    vertexShader:`
      varying float cell;
      varying vec2 sight;
      uniform float count;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        cell=uv.x*count;
        sight=((cameraPosition-p.xyz)*mat3(modelMatrix)).xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying float cell;
      varying vec2 sight;
      uniform float fraction,night;
      layout(location=1) out vec4 props;
      float integral(float x,float width){
        return floor(x)*width+min(fract(x),width);
      }
      void main(){
        float width=min(1.,fraction*(1.+abs(sight.x)/max(.001,abs(sight.y))));
        float footprint=max(.001,fwidth(cell));
        float start=cell+.5*(width-footprint);
        float coverage=(integral(start+footprint,width)-integral(start,width))/footprint;
        props=vec4(0.);
        gl_FragColor=vec4(mix(vec3(.019,.023,.027),vec3(.005,.008,.014),night),clamp(coverage,0.,1.));
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.rotation.set(Math.PI/2,0,angle,'ZXY')
  mesh.position.fromArray(center)
  mesh.layers.set(1)
  mesh.visible=false
  mesh.raycast=()=>{}
  return mesh
}

// Static scenery in metres. Split by block for culling, outside the house shadow cameras.
const pi=Math.PI, V=(...p)=>new T.Vector3(...p)
const wall=1,glass=2,rail=3,leaf=6,lamp=7,masonry=8,lightwell=17
const iron=0x353738,limestone=0xded5bd
export function neighborhood(scene,camera,{night,weathering,brick,houseBrick,grass,sun,daylight,surfaceView},environment,models,street,renderer,quality){
  const rand=seed(1367),{shade,mask:shadows}=streetShade()
  // Bake parked-car contact into a single-channel road mask. No coplanar decals.
  const width=2048,height=128,mask=new Uint8Array(width*height)
  const parked=new T.DataTexture(mask,width,height,T.RedFormat)
  parked.magFilter=T.LinearFilter
  parked.minFilter=T.LinearMipmapLinearFilter
  parked.generateMipmaps=true
  const carX={value:1000}
  function contact(x,y,l,w,angle){
    const cx=(x+80)*width/248,cy=(y+20)*height/11
    for(let j=Math.max(0,Math.floor(cy-24));j<Math.min(height,cy+24);j++)
      for(let i=Math.floor(cx-50);i<cx+50;i++){
        const u=(i+.5-cx)*248/width,v=(j+.5-cy)*11/height
        const d=Math.hypot(((u+angle*v)/l)**2,((v-angle*u)/w)**2)
        const t=T.MathUtils.smoothstep(d,.134,.412)
        const k=j*width+i
        mask[k]=Math.max(mask[k],230*(1-t))
      }
  }
  const material=new T.ShaderMaterial({
    defines:treeProjection,
    uniforms:{...daylight.street,sun:{value:sun},streetReflection:{value:null},sprigs:{value:winterSprays()},treeShadows:{value:shadows},streetPrint:{value:streetSigns()},
      parked:{value:parked},carX,night,weathering,brick,houseBrick,grass,surfaceView,foliage:{value:canopy()}},side:T.DoubleSide,
    vertexShader:`attribute float surface;
    varying vec3 wp,N,albedo;
    varying vec2 st;
    flat varying vec2 span;
    flat varying vec3 centre;
    flat varying float kind;
    void main(){
      wp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      mat3 m=mat3(modelMatrix*instanceMatrix);
      N=m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
      kind=surface;albedo=instanceColor;st=uv;
      span=vec2(length(m[0]),length(m[1]));
      centre=instanceMatrix[3].xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,fragmentShader:surfaceFilter+fragmentShader.replace('// STREET_MATERIALS',treeShader+'\n'+pavement)
  })
  // Separate glazing from opaque instances. Share the probe and night
  // uniform, but leave both depth and the opaque normal buffer intact.
  const glazingMaterial=new T.ShaderMaterial({
    uniforms:{night,streetReflection:material.uniforms.streetReflection},
    transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
    vertexShader:material.vertexShader,
    fragmentShader:`
      uniform samplerCube streetReflection;
      uniform float night;
      varying vec3 wp,N,albedo;
      varying vec2 st;
      flat varying float kind;
      layout(location=1) out vec4 props;
      void main(){
        vec3 n=normalize(N),eye=normalize(cameraPosition-wp);
        float incidence=abs(dot(n,eye));
        float fresnel=pow(1.-min(incidence,1.),4.);
        vec3 ray=reflect(-eye,n);
        vec3 sky=min(textureLod(streetReflection,ray,1.24).rgb,vec3(1.52));
        float edge=1.-smoothstep(0.,.012,min(st.x,1.-st.x));
        float transmission=kind==23.?.21:.183;
        vec3 pane=mix(albedo,sky,.69+fresnel*.25);
        pane*=kind==23.?vec3(.87,1.04,.97):vec3(.72,.88,.83);
        pane*=mix(vec3(1.),vec3(.14,.21,.31),night);
        float mesh=0.;
        if(kind==23.&&wp.z<4.55&&wp.x<21.5&&wp.y< -3.2){
          vec2 cell=wp.xz*17.;
          vec2 line=abs(fract(cell)-.5);
          float fade=1.-smoothstep(.21,.61,max(fwidth(cell.x),fwidth(cell.y)));
          mesh=(1.-smoothstep(.018,.098,min(line.x,line.y)))*fade;
          pane=mix(pane,vec3(.058,.062,.052),mesh*.78);
        }
        float alpha=clamp(transmission+.43*fresnel+.097*edge+mesh*.13,.12,.8);
        gl_FragColor=vec4(pane,alpha);
        props=vec4(0.);
      }`
  })
  camera.layers.enable(1)
  const cube=new T.BoxGeometry(),panel=new T.PlaneGeometry()
  const post=new T.CylinderGeometry(1,1,1,8)
  const batches=new Map(),glazing=new Map(),up=V(0,1,0)
  function add(shape,p,size,color,type=0,rotation=new T.Quaternion()){
    const queue=type===23||type===24?glazing:batches
    if(!queue.has(shape))queue.set(shape,[])
    queue.get(shape).push([new T.Matrix4().compose(V(...p),rotation,V(...size)),new T.Color(color),type])
  }
  function flush(name,parent=scene,range=0){
    emit(batches,material,name,parent,range)
    emit(glazing,glazingMaterial,name,parent,range)
  }
  function emit(queue,finish,name,parent,range){
    for(const [shape,items] of queue){
      const g=shape.clone()
      // Wires, fronds and branches: connect alternate vertices of the
      // two eight-sided rings. Keep the full cylinder for still views.
      if(shape.type==='TubeGeometry'&&shape.parameters.radius<=.012){
        g.userData.fast=cableDetail(g)
      }else if(shape.type==='CylinderGeometry'&&shape.parameters.radialSegments===8&&shape.parameters.heightSegments===1){
        const sides=[]
        for(let i=0;i<8;i+=2)sides.push(i,i+9,i+2,i+9,i+11,i+2)
        g.userData.fast=appendDetail(g,sides)
        g.clearGroups()
      }
      g.setAttribute('surface',new T.InstancedBufferAttribute(Float32Array.from(items,i=>i[2]),1))
      const mesh=new T.InstancedMesh(g,finish,items.length)
      items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
      mesh.name=name
      mesh.layers.set(1)
      mesh.computeBoundingSphere()
      mesh.userData.street=true
      if(shape.userData.pickets){
        const filtered=filteredPickets(shape.userData.pickets,night)
        filtered.name=name
        mesh.xrProxy=filtered
        parent.add(filtered)
      }
      if(range)mesh.userData.streetRange=range
      parent.add(mesh)
    }
    queue.clear()
  }
  const box=(x,y,z,w,d,h,c,k=0,rotation)=>add(cube,[x,y,z],[w,d,h],c,k,rotation)
  function pole(a,b,r,c){
    const delta=V(...b).sub(V(...a))
    add(post,V(...a).lerp(V(...b),.5).toArray(),[r,delta.length(),r],c,0,new T.Quaternion().setFromUnitVectors(up,delta.normalize()))
  }
  function face(p,w,h,angle,c,k,tilt=0){
    add(panel,p,[w,h,1],c,k,new T.Quaternion().setFromEuler(new T.Euler(pi/2+tilt,0,angle,'ZXY')))
  }
  const {tree,palm,sidewalkTrees}=createTrees({add,box,flush,shade})
  // A local facade axis allows the side towers to turn towards the garden.
  function tower(x,y,w,d,floors,angle,style){
    const random=seed(Math.round(x*527+y*1051))
    const c=Math.round(Math.cos(angle)),s=Math.round(Math.sin(angle))
    const xyz=(a,b,z)=>[x+c*a-s*b,y+s*a+c*b,z]
    const block=(a,b,z,u,v,h,col,k)=>box(...xyz(a,b,z),c?u:v,c?v:u,h,col,k)
    const height=floors*2.96
    const [outer,trim]=[[0xcdb79a,0xede6db],[0xd3cfbf,0x7c6d63],[0xb06d50,0xefd8b3],[0xbebcb2,0xe7e5de]][style]
    block(0,0,height/2-.2,w,d,height+.4,outer,style===2?masonry:wall)
    const front=-d/2
    const bay=style===1?w*.64:w*.83,offset=style===1?w*.095:0
    const bays=Math.max(2,Math.round(bay/3.05)),step=bay/bays
    const mullion=style%2?0x544c43:0xe1d8c9
    const first=offset-bay/2
    // Recessed entrances with masonry plinths and a lit canopy.
    block(offset,front-.115,.21,bay+.16,.24,.38,0x776c62,wall)
    for(let j=0;j<=bays;j++)block(first+j*step,front-.22,1.43,.19,.51,2.86,trim,wall)
    block(offset,front-.215,2.24,bay,.197,.11,mullion)
    block(first+step*.5,front-.92,2.67,step+.46,1.92,.157,iron)
    block(first+step*.5,front-1.63,2.58,step*.76,.211,.05,0xffd19e,lamp)
    // A narrow return of the balcony and a separate window stack on
    // each side break up the skyline seen at an angle from the garden.
    for(const a of [-1,1]){
      const side=a*(w/2+.03)
      for(const b of [-.192,.091]){
        const width=d*(style===3?.211:.166),u=b*d
        face(xyz(side,u,height/2),width,height-.24,angle+a*pi/2,iron,glass)
        for(const sign of [-1,1])block(side,u+sign*width/2,height/2,.185,.117,height,mullion)
        for(let j=1;j<floors;j++){
          block(side,u,j*2.96+.02,.124,width+.072,.81,outer,style===2?masonry:wall)
          block(side+.074*a,u,j*2.96+.423,.21,width+.218,.079,trim,wall)
        }
      }
    }
    for(let i=0;i<floors;i++){
      const z=i*2.96
      face(xyz(offset,front-.036,z+1.31),bay,2.36,angle,iron,glass)
      if(i===0)continue
      for(let j=0;j<bays;j++){
        const a=first+(j+.5)*step
        const drop=random()**3*1.94
        if(drop>.24){
          block(a,front-.095,z+2.49-drop*.5,step-.1,.077,drop,style===2?0xbb9a80:0xccc6b6,12)
          block(a,front-.117,z+2.49-drop,step-.091,.088,.048,iron)
        }
      }
      if(style===3&&i%3===2){
        block(offset,front-.112,z+.314,bay+.27,.26,.63,trim,wall)
        continue
      }
      block(offset,front-.61,z,bay+.48,1.28,.19,trim,wall)
      block(offset,front-.64,z-.13,bay+.36,1.19,.084,0x716960)
      if(style===2){
        block(offset,front-1.16,z+.36,bay+.38,.13,.56,outer,masonry)
        block(offset,front-1.16,z+.66,bay+.4,.19,.065,trim,wall)
        face(xyz(offset,front-1.18,z+.855),bay+.36,.38,angle,iron,rail)
      }else face(xyz(offset,front-1.18,z+.56),bay+.36,.95,angle,iron,rail)
      block(offset,front-1.18,z+1.05,bay+.4,.075,.07,iron)
      for(let j=1;j<bays;j++){
        const a=first+j*step
        block(a,front-1.18,z+.565,.053,.086,.953,iron)
        if(j%2===0)block(a,front-.534,z+1.47,.105,1.08,2.79,trim,wall)
      }
      if(random()<.65){
        const a=first+(.5+Math.floor(random()*bays))*step
        block(a,front-.836,z+.369,1.38,.43,.552,style%2?0x996044:0x6c716c,wall)
        for(let j=-1;j<=1;j++){
          const h=.39+.57*random()
          block(a+j*.42,front-.801,z+.619+h*.46,.429,.435,h,0x506530,15)
          face(xyz(a+j*.42,front-.992,z+.62+h*.71),.87,h*1.23,angle,0x657b41,leaf)
        }
      }
    }
    for(const a of [-1,1]){
      block(offset+a*(bay/2+.17),front-.51,height*.5,.28,1.08,height,trim,wall)
    }
    if(style===1){
      const stair=-.352*w
      for(let j=1;j<floors;j++){
        face(xyz(stair,front-.043,j*2.96+1.54),w*.135,1.53,angle,iron,glass)
        block(stair,front-.106,j*2.96+.737,w*.15,.31,.094,trim)
      }
    }else block(0,front-.42,height*.5,.37,.9,height,outer,style===2?masonry:wall)
    if(style===3)block(0,0,height+.396,w,.35,.724,trim,wall)
    block(0,-.49,height,w+.24,d+1.51,.29,trim,wall)
    block(-w*.16,.87,height+1.55,w*.35,d*.47,3.1,outer,wall)
    block(-w*.16,.87,height+3.13,w*.35+.3,d*.47+.32,.16,trim)
    const top=height+3.18
    if(style%2){
      face(xyz(w*.175,front+.82,height+.73),w*.47,1.21,angle,iron,rail)
      block(w*.175,front+.82,height+1.34,w*.48,.15,.086,iron)
      for(let j=0;j<3;j++)block(.158*w+j*1.31,front+2.13,height+.71,1.14,1.02,1.19,trim,12)
    }else{
      pole(xyz(-1,1,top),xyz(-1,1,top+3.57),.047,iron)
      for(let j=0;j<3;j++)pole(xyz(-1.94,1,top+3-j*.29),xyz(-.06,1,top+3-j*.29),.028,iron)
    }
    flush('Balcones y azoteas')
  }
  for(const [x,y,w,d,n,dir,style] of [
    [-18,31,13,13,7,1,0],[-31,44,16,12,13,1,2],[-14,68,15,13,12,0,1],
    [9,74,15,13,10,0,2],[29,70,16,12,9,0,0],[48,49,13,14,12,-1,3],
    [31,26,12,12,6,-1,2],[44,32,14,13,14,-1,1],[-37,30,14,15,11,1,3]
  ])tower(x,y,w,d,n,dir*pi/2,style)
  for(const side of [-1,1]){
    const x=side===1?16:-6
    for(let j=0;j<4;j++)tree(x+rand()*4-2,21+j*6,4.4+rand()*4.5,1.65+rand()*.86,1.23)
    for(let j=0;j<2;j++)tree(5+side*(j*8+3),44+rand()*6,6+rand()*4,2.42,2.94)
    flush('Pulmón de manzana')
  }


  palm(36.9,-25.8,8.14)
  // Close the tiled lightwell at the property line, clear of the glazed door.
  box(10.32,5.065,1.22,.16,2.99,2.54,0xa99b91,lightwell)
  box(10.32,5.065,2.525,.216,2.99,.07,limestone,wall)
  box(10.224,5.065,.052,.034,2.99,.116,0x6c2819)
  flush('Pulmón · medianera del patio')
  courtyardBlock({box,face,flush,wall,glass,rail,masonry,leaf})
  sidewalkTrees()
  streetHardware({add,box,pole,flush,scene,actions:street.actions})
  streetFloor({add,box,flush})
  streetFronts({box,face,pole,add,flush,tree,wall,glass,rail,leaf,masonry,lamp})
  // Beyond the two crossings, keep a simplified continuation of the skyline.
  for(const [x,y,w,d,n,dir,style] of [
    [-96,24,19,18,17,1,0],[-96,-46,23,18,14,1,3],
    [-40,-78,20,16,11,2,2],[10,-85,25,15,12,2,0],[67,-81,16,14,14,2,2],
    [59,66,16,12,7,0,1],[91,42,19,14,11,0,0],[116,49,17,12,15,0,0],
    [192,14,17,17,18,0,2],[219,19,20,15,8,0,1],
    [201,-27,21,15,9,2,2],[228,-17,20,14,7,2,0]
  ])tower(x,y,w,d,n,dir*pi/2,style)
  // Trees visible between the flanks of 1357 and 1347.
  for(const [x,y,h] of [[77,1.78,5.17],[78,6.85,6.74],[76,12.83,8.83],[74,17.77,8.24]])tree(x,y,h,2.19)
  flush('1347 · arbolado interior')
  // Secondary masses set back beyond the walkable block, out of focus.
  // Close the oblique views past the cross-streets without extending navigation.
  for(const [x,y,w,d,h] of [[257,-12,29,15,26],[260,32,32,13,29],
    [194,-51,36,11,27],[209,-45,19,14,18],[274,14,24,15,20],[172,-60,22,14,25],[127,-65,15,16,24],
    [-81,-84,14,20,29],[-39,-101,15,15,35],[-70,62,24,20,24],
    [148,61,21,14,31],[106,75,15,21,32],[185,38,21,14,35]]){
    box(x,y,h/2,w,d,h,0x968e84,wall)
    for(let z=2;z<h;z+=3){
      box(x,y,z,w+.35,d+.38,1.23,0x55575a)
      box(x,y,z-.68,w+.63,d+.61,.16,0xb7b1a7,wall)
    }
  }
  flush('Contexto lejano')
  Object.assign(material.uniforms,streetLight(renderer,scene,quality==='performance'))
  const passing=new T.Group()
  contact(...pickupFootprint,0)
  contact(binX,binY,2.37,1.52,0)
  const roll=vehicles(models,scene,environment,night,passing,contact,shadows,daylight.vehicleDir,street.actions)
  parked.needsUpdate=true
  passing.visible=false
  scene.add(passing)
  const bounds=new T.Sphere(V(0,-14.2,.69),2.55),frustum=new T.Frustum(),projection=new T.Matrix4()
  // Test the moving car before waking a stationary view, including the last frame on exit.
  let timestamp=performance.now()
  function traffic(x){
    const now=performance.now()
    x=street.traffic(x,camera.position,(now-timestamp)*.001)
    timestamp=now
    const previous=passing.visible
    passing.visible=false
    if(x!=null&&camera.position.y<6.4){
      camera.updateMatrixWorld()
      bounds.center.x=x
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      passing.visible=frustum.intersectsSphere(bounds)
      passing.position.x=x
      if(passing.visible)roll(x,street.model)
    }
    carX.value=passing.visible?x:1000
    return previous||passing.visible
  }
  // Attach the completed probe only after rendering all six faces.
  traffic.setReflection=value=>{
    material.uniforms.streetReflection.value=value
    if(quality!=='performance')roll.capture(renderer)
  }
  return traffic
}
