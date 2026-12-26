import {courtyardBlock} from './courtyard-block'
import {streetFronts,sidewalk} from './villanueva'
import {vehicles} from './vehicles'
import {appendDetail} from './motion-detail.js'
import * as T from 'three'
import {seed} from './artwork'
import fragmentShader from './neighborhood.glsl?raw'

// Static scenery in metres. Split by block for culling, outside the house shadow cameras.
const pi=Math.PI, V=(...p)=>new T.Vector3(...p)
const wall=1,glass=2,rail=3,road=4,paving=5,leaf=6,lamp=7,masonry=8,lightwell=17
const iron=0x353738,limestone=0xded5bd
function canopy(){
  const rand=seed(539),c=document.createElement('canvas')
  c.width=c.height=256
  const g=c.getContext('2d')
  for(let i=0;i<132;i++){
    const a=rand()*pi*2,r=Math.sqrt(rand())*101
    const x=128+r*Math.cos(a),y=128+r*Math.sin(a)
    const v=119+rand()*115-y*.15
    for(let j=0;j<45;j++){
      const light=v+rand()*34
      g.fillStyle='rgb('+light+','+light+','+light+')'
      g.beginPath()
      g.ellipse(x+rand()*36-18,y+rand()*36-18,1.4+rand()*2.9,.87+rand()*1.42,rand()*pi,0,2*pi)
      g.fill()
    }
  }
  return new T.CanvasTexture(c)
}

export function neighborhood(scene,camera,{night,weathering,brick,houseBrick,grass},environment,models){
  const rand=seed(1367),pick=xs=>xs[Math.floor(rand()*xs.length)]
  // Bake parked-car contact into a single-channel road mask. No coplanar decals.
  const width=2048,height=128,mask=new Uint8Array(width*height)
  const parked=new T.DataTexture(mask,width,height,T.RedFormat)
  parked.magFilter=T.LinearFilter
  parked.minFilter=T.LinearMipmapLinearFilter
  parked.generateMipmaps=true
  const carX={value:1000}
  function contact(x,y,l,w,angle){
    const cx=(x+72)*width/144,cy=(y+19.32)*height/10
    for(let j=Math.max(0,Math.floor(cy-24));j<Math.min(height,cy+24);j++)
      for(let i=Math.floor(cx-50);i<cx+50;i++){
        const u=(i+.5-cx)*144/width,v=(j+.5-cy)*10/height
        const d=Math.hypot(((u+angle*v)/l)**2,((v-angle*u)/w)**2)
        const t=T.MathUtils.smoothstep(d,.134,.412)
        const k=j*width+i
        mask[k]=Math.max(mask[k],230*(1-t))
      }
  }
  const material=new T.ShaderMaterial({
    uniforms:{parked:{value:parked},carX,night,weathering,brick,houseBrick,grass,foliage:{value:canopy()}},side:T.DoubleSide,
    vertexShader:`attribute float surface;
    varying vec3 wp,N,albedo;
    varying vec2 st;
    flat varying float kind;
    void main(){
      wp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      mat3 m=mat3(modelMatrix*instanceMatrix);
      N=m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
      kind=surface;albedo=instanceColor;st=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,fragmentShader
  })
  camera.layers.enable(1)
  const cube=new T.BoxGeometry(),panel=new T.PlaneGeometry()
  const post=new T.CylinderGeometry(1,1,1,8)
  const batches=new Map(),up=V(0,1,0)
  function add(shape,p,size,color,type=0,rotation=new T.Quaternion()){
    if(!batches.has(shape))batches.set(shape,[])
    batches.get(shape).push([new T.Matrix4().compose(V(...p),rotation,V(...size)),new T.Color(color),type])
  }
  function flush(name,parent=scene){
    for(const [shape,items] of batches){
      const g=shape.clone()
      // Wires, fronds and branches: connect alternate vertices of the
      // two eight-sided rings. Keep the full cylinder for still views.
      if(shape.type==='CylinderGeometry'&&shape.parameters.radialSegments===8&&shape.parameters.heightSegments===1){
        const sides=[]
        for(let i=0;i<8;i+=2)sides.push(i,i+9,i+2,i+9,i+11,i+2)
        g.userData.fast=appendDetail(g,sides)
        g.clearGroups()
      }
      g.setAttribute('surface',new T.InstancedBufferAttribute(Float32Array.from(items,i=>i[2]),1))
      const mesh=new T.InstancedMesh(g,material,items.length)
      items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
      mesh.name=name
      mesh.layers.set(1)
      mesh.computeBoundingSphere()
      mesh.userData.street=true
      parent.add(mesh)
    }
    batches.clear()
  }
  const box=(x,y,z,w,d,h,c,k=0)=>add(cube,[x,y,z],[w,d,h],c,k)
  function pole(a,b,r,c){
    const delta=V(...b).sub(V(...a))
    add(post,V(...a).lerp(V(...b),.5).toArray(),[r,delta.length(),r],c,0,new T.Quaternion().setFromUnitVectors(up,delta.normalize()))
  }
  function face(p,w,h,angle,c,k,tilt=0){
    add(panel,p,[w,h,1],c,k,new T.Quaternion().setFromEuler(new T.Euler(pi/2+tilt,0,angle,'ZXY')))
  }
  function tree(x,y,h,r,z=0){
    const bark=0x665142,green=pick([0x617532,0x385634,0x526932,0x6a773d])
    pole([x,y,z],[x+.12,y,z+h*.54],h*.012,bark)
    for(let j=0;j<7;j++){
      const a=j*2.4,f=j===6?0:r*(.49+.33*rand())
      const tip=[x+Math.cos(a)*f,y+Math.sin(a)*f,z+h*(j===6?.94:.6+rand()*.29)]
      pole([x+.1,y,z+h*(.33+rand()*.18)],tip,h*.007,bark)
      for(let i=0;i<4;i++){
        const spread=r*(.93+rand()*.46)
        face([tip[0]+(rand()-.5)*r,tip[1]+(rand()-.5)*r,tip[2]+(rand()-.5)*r],
          spread,spread*.91,a+i*1.89,green,leaf,(rand()-.5)*1.36)
      }
    }
  }
  // A local facade axis allows the side towers to turn towards the garden.
  function tower(x,y,w,d,floors,angle,style){
    const c=Math.round(Math.cos(angle)),s=Math.round(Math.sin(angle))
    const xyz=(a,b,z)=>[x+c*a-s*b,y+s*a+c*b,z]
    const block=(a,b,z,u,v,h,col,k)=>box(...xyz(a,b,z),c?u:v,c?v:u,h,col,k)
    const height=floors*2.96
    const [outer,trim]=[[0xcdb79a,0xede6db],[0xd3cfbf,0x7c6d63],[0xb06d50,0xefd8b3],[0xbebcb2,0xe7e5de]][style]
    block(0,0,height/2-.2,w,d,height+.4,outer,style===2?masonry:wall)
    const front=-d/2
    const bay=style===1?w*.64:w*.83,offset=style===1?w*.095:0
    for(let i=0;i<floors;i++){
      const z=i*2.96
      face(xyz(offset,front-.036,z+1.31),bay,2.36,angle,iron,glass)
      if(i===0||style===3&&i%3===2)continue
      block(offset,front-.61,z,bay+.48,1.28,.19,trim,wall)
      block(offset,front-.64,z-.13,bay+.36,1.19,.084,0x716960)
      if(style===2)block(offset,front-1.16,z+.45,bay+.38,.13,.74,outer,wall)
      else face(xyz(offset,front-1.18,z+.56),bay+.36,.95,angle,iron,rail)
      block(offset,front-1.18,z+1.05,bay+.4,.075,.07,iron)
      if(rand()<.38)block(offset+bay*(rand()-.5)*.82,front-.81,z+.34,1.12,.45,.56,0x405631)
    }
    for(const a of [-1,1]){
      block(offset+a*(bay/2+.17),front-.51,height*.5,.28,1.08,height,trim,wall)
      face(xyz(a*(w/2+.025),.3,height/2),d*.38,height-.66,angle+a*pi/2,iron,glass)
    }
    if(style!==1)block(0,front-.42,height*.5,.48,.9,height,outer,wall)
    block(0,-.49,height,w+.24,d+1.51,.29,trim,wall)
    block(-w*.16,.87,height+1.55,w*.35,d*.47,3.1,outer,wall)
    block(-w*.16,.87,height+3.13,w*.35+.3,d*.47+.32,.16,trim)
    const top=height+3.18
    pole(xyz(-1,1,top),xyz(-1,1,top+3.57),.047,iron)
    for(let j=0;j<3;j++)pole(xyz(-1.94,1,top+3-j*.29),xyz(-.06,1,top+3-j*.29),.028,iron)
    flush('Balcones y azoteas')
  }
  for(const [x,y,w,d,n,dir,style] of [
    [-22,3,19,14,11,0,2],[-39,3,14,15,5,0,0],[-54,4,15,16,9,0,1],
    [30,2,12,12,8,0,1],[45,4,17,16,12,0,3],[62,3,16,14,6,0,2],
    [-42,-30,17,12,9,2,1],[-58,-30,14,13,6,2,2],[45,-30,20,13,10,2,0],[64,-31,17,14,5,2,1],
    [-26,-50,16,14,12,2,0],[3,-54,15,12,8,2,3],[26,-55,18,14,13,2,1],
    [-18,31,13,13,7,1,0],[-31,44,16,12,13,1,2],[-14,68,15,13,12,0,1],
    [9,74,15,13,10,0,2],[29,70,16,12,9,0,0],[48,49,13,14,12,-1,3],
    [31,26,12,12,6,-1,2],[47,16,14,13,14,-1,1],[-37,20,14,15,11,1,3]
  ])tower(x,y,w,d,n,dir*pi/2,style)
  for(const side of [-1,1]){
    const x=side===1?16:-6
    for(let j=0;j<4;j++)tree(x+rand()*4-2,21+j*6,4.4+rand()*4.5,1.65+rand()*.86,1.23)
    for(let j=0;j<2;j++)tree(5+side*(j*8+3),44+rand()*6,6+rand()*4,2.42,2.94)
    flush('Pulmón de manzana')
  }


  function palm(x,y,h){
    pole([x,y,.05],[x-.24,y,h],.169,0x786451)
    for(let i=0;i<32;i++){
      const a=i*2.4,len=2.05+rand()*1.42,lift=rand()*2.6+.8
      const leafAt=(t,s=0)=>[x-.24+Math.cos(a)*t*len-Math.sin(a)*s,
        y+Math.sin(a)*t*len+Math.cos(a)*s,h+t*lift-t*t*2.51-Math.abs(s)*.64]
      const color=pick([0x405925,0x2c4528,0x647038])
      for(let j=1;j<=22;j++){
        const t=j/22
        if(j%2===0)pole(leafAt(t-2/22),leafAt(t),.023,color)
        for(const s of [-1,1])pole(leafAt(t-.06),leafAt(t+.13,s*Math.sin(t*pi)*.63),.029,color)
      }
    }
    flush('Palmera')
  }
  palm(-14.12,-26.3,8.14)
  // Close the tiled lightwell at the property line, clear of the glazed door.
  box(10.32,5.065,1.22,.16,2.99,2.54,0xa99b91,lightwell)
  box(10.32,5.065,2.525,.216,2.99,.07,limestone,wall)
  box(10.224,5.065,.052,.034,2.99,.116,0x6c2819)
  flush('Pulmón · medianera del patio')
  courtyardBlock({box,face,flush,wall,glass,rail,masonry})
  sidewalk({add,box,face,flush,pole})
  streetFronts({box,face,pole,add,flush,tree,wall,glass,rail,leaf,masonry,lamp})
  tower(26.85,-30.43,18.22,12,9,pi,2)
  tower(-26.48,-30.38,14.88,12,8,pi,0)
  tower(-72,-12,29,11.4,16,pi/2,0)
  for(let i=-4;i<=4;i++){
    const x=i*21-9.5
    box(x,-14.32,-.182,21,9.41,.21,0x787775,road)
    box(x,-20.89,-.068,21,3.84,.22,0xbcbab3,paving)
    box(x,-7.61,-.085,21,3.98,.21,0xc4beb4,paving)
    for(const y of [-9.53,-19.09])box(x,y,-.065,21,.21,.19,0x9e9891,wall)
    const poleX=x+3.55
    pole([poleX,-20,0],[poleX,-20,6.8],.089,iron)
    pole([poleX,-20,6.77],[poleX,-17.68,7.42],.056,iron)
    box(poleX,-17.4,7.42,.44,.96,.13,iron)
    box(poleX,-17.4,7.33,.37,.83,.065,0xffd79a,lamp)
    if(Math.abs(x)>14)tree(x+7,-20.74,8.5+rand()*3,3.15)
    if(i!==0&&i!==1)tree(x,-8.54,8+rand()*4,3.64)
    flush('Adoquines, veredas y alumbrado')
  }
  for(const x of [-76,-54,-32,-10,21,43,65]){
    pole([x,-7,0],[x,-7,5.21],.104,0x6d6055)
    if(x===-10)continue
    for(let j=0;j<3;j++){
      const p=k=>[x+22*k/10,-7,4.16+.38*j-2.92*(k/10)*(1-k/10)]
      for(let k=0;k<10;k++)pole(p(k),p(k+1),.014,iron)
    }
  }
  tree(30,-8.33,9.42,2.68)
  flush('Vereda')
  tower(88,-11,32,10,7,-pi/2,2)
  for(let j=0;j<4;j++)tree(76,-23+j*6,12,4.85)
  flush('Tendido y arbolado')


  const passing=new T.Group()
  const roll=vehicles(models,scene,environment,night,passing,contact)
  parked.needsUpdate=true
  passing.visible=false
  scene.add(passing)
  const bounds=new T.Sphere(V(0,-14.2,.69),2.55),frustum=new T.Frustum(),projection=new T.Matrix4()
  // Test the moving car before waking a stationary view, including the last frame on exit.
  return function traffic(x){
    const previous=passing.visible
    passing.visible=false
    if(x!=null&&camera.position.y<6.4){
      camera.updateMatrixWorld()
      bounds.center.x=x
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      passing.visible=frustum.intersectsSphere(bounds)
      passing.position.x=x
      if(passing.visible)roll(x)
    }
    carX.value=passing.visible?x:1000
    return previous||passing.visible
  }
}


