import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Small fittings and printed matter. Keep these in a separate batch from the lightmapped shell.
export function reception(scene){
  const group=new T.Group()
  scene.add(group)
  const batches=new Map()
  function add(key,geo,x=0,y=0,z=0){
    geo.translate(x,y,z)
    if(!batches.has(key))batches.set(key,[])
    batches.get(key).push(geo)
  }
  function box(key,x,y,z,a,b,c){
    add(key,new T.BoxGeometry(a,b,c),x,y,z)
  }
  function cord(key,r,points,n=32){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    add(key,new T.TubeGeometry(curve,n,r,8,false))
  }
  const iron=0x383536, brass=0xd69c62,oak=0x724c34,flax=0xf5cb90
  function print(w,h,draw,x,y,z,a,b,side=false){
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    draw(canvas.getContext('2d'),w,h)
    const tex=new T.CanvasTexture(canvas)
    tex.colorSpace=T.SRGBColorSpace
    tex.anisotropy=8
    const plane=new T.PlaneGeometry(a,b).rotateX(Math.PI/2)
    if(side)plane.rotateZ(Math.PI/2)
    add(tex,plane,x,y,z)
  }
  // Four panes of hammered glass in a deep wood frame, with two protective rods.
  for(let x of [1.956,2.38])for(let z of [1.91,2.262])
    box('glass',x,12.799,z,.42,.021,.35)
  for(let x of [1.744,2.168,2.592]){
    box(oak,x,12.753,2.086,.042,.082,.75)
    box(brass,x-.014,12.707,2.086,.006,.01,.74)
  }
  for(let z of [1.734,2.086,2.438]){
    box(oak,2.168,12.744,z,.89,.088,.043)
    box(brass,2.168,12.695,z+.017,.89,.008,.005)
  }
  for(let z of [1.89,2.24])
    cord(0xf2d6ba,.009,[[1.6,12.809,z],[1.6,12.62,z],[1.62,12.609,z],[2.69,12.609,z],[2.71,12.62,z],[2.71,12.809,z]])
  for(let x of [.44,.471]){
    cord(iron,.014,[[x,12.69,.05],[x,12.69,1.43],[x,12.69,2.6]])
    cord(iron,.009,[[x,12.68,1.77],[x,12.68,1.391],[x+.05,12.68,1.34],[x+.49,12.68,1.34],[x+.58,12.68,1.23],[x+.58,12.68,.13]])
    for(let z of [.35,1.23,1.84,2.31])box(iron,x,12.70,z,.041,.08,.023)
  }
  box(iron,.456,12.712,1.78,.124,.135,.15)
  cord(iron,.012,[[.371,9.45,1.38],[.37,10.54,1.32],[.37,11.57,1.285],[.37,12.42,1.37],[.45,12.696,1.48]])
  box(0xb0a28b,.385,12.39,1.367,.075,.056,.10)
  cord(flax,.004,[[.418,12.39,1.35],[.55,12.3,1.14],[.81,12.08,.51]])
  // Thin plaited line and a clipped monochrome print.
  for(let i=0;i<3;i++){
    const pts=[]
    for(let j=0;j<=540;j++){
      const a=2.094*i+j*.73
      pts.push([.427+.004*Math.cos(a),9.94+j*.0045,2.15+.004*Math.sin(a)+.028*((j-330)/270)**2])
    }
    cord(flax,.0045,pts,720)
  }
  for(let y of [10.81,11.31]){
    cord(flax,.0045,[[.435,y,2.22],[.434,y-.012,2.138],[.443,y,1.56],[.451,y+.01,.84]])
    for(let z of [2.15,.846])add(flax,new T.TorusGeometry(.012,.006,6,14).rotateY(1.57),.434,y,z)
    box(iron,.463,y,1.57,.016,.035,.028)
    box(brass,.471,y,1.57,.003,.028,.003)
  }
  for(const y of [9.94,12.37]){
    cord(iron,.007,[[.326,y,2.16],[.405,y,2.17],[.437,y,2.168],[.431,y,2.13],[.411,y,2.14]])
    cord(flax,.006,[[.427,y,2.154],[.464,y,2.13],[.436,y+.02,2.06],[.445,y-.03,1.93]])
    for(let j=0;j<4;j++)add(flax,new T.TorusGeometry(.012,.004,6,12).rotateX(1.57),.427,y-.014+j*.008,2.151)
  }
  print(450,620,(g,w,h)=>{
    g.fillStyle='#ead9be';g.fillRect(0,0,w,h)
    g.fillStyle='#201e1d';g.fillRect(30,30,w-60,h-60)
    g.clip(new Path2D('M30 30h390v560H30Z'))
    for(let i=0;i<115;i++){
      g.beginPath()
      for(let j=0;j<=400;j++){
        const a=j*Math.PI/200
        const r=4+i*3.05+12*Math.cos(5*a+i*.08)+19*Math.sin(a*3+i*.034)+5*Math.sin(13*a+i*.21)
        g.lineTo(228+r*Math.cos(a),315+r*1.42*Math.sin(a))
      }
      g.strokeStyle=i%20===1?'#d96834':i%4?'#827361':'#d7c9aa'
      g.lineWidth=i%20===1?3:.87;g.stroke()
    }
  },.449,11.06,1.568,.51,.694,true)
  box(iron,2.18,11.496,1.123,.439,.023,.117)
  box(iron,2.18,11.525,1.07,.466,.104,.014)
  print(640,156,(g,w,h)=>{
    g.fillStyle='#141313';g.fillRect(0,0,w,h)
    g.fillStyle='#ff6033';g.font='bold 98px Arial';g.fillText('la crypta',167,109)
    g.beginPath();g.arc(87,78,47,Math.PI,2*Math.PI);g.fill()
    g.fillRect(40,77,94,46)
    for(let i=0;i<3;i++){g.fillStyle='#141313';g.fillRect(81-9*i,72+16*i,70,7)}
  },2.18,11.483,1.124,.439,.117)
  for(let i=0;i<3;i++){
    const x=1.043+i*.114,y=11.565-i%2*.079,z=1.153+i%2*.027
    add(iron,new T.CylinderGeometry(.075,.075,.012,40),x,y,z)
    box(iron,x,y,1.077,.115,.058,.024)
    box(iron,x,y,(z+1.075)/2,.03,.024,z-1.075)
    print(200,200,(g,w,h)=>{
      g.fillStyle='#262124';g.fillRect(0,0,w,h)
      g.strokeStyle='#edac78';g.lineWidth=5
      for(let j=0;j<6;j++)g.strokeRect(15+j*11,15+j*11,170-j*22,170-j*22)
    },x,y-.0065,z,.075,.075)
  }
  cord(iron,.003,[[1.754,11.77,1.076],[1.46,11.73,1.07],[1.29,11.8,1.07],[1.31,11.996,1.069],[1.29,12.041,.67]])
  for(const [key,geos] of batches){
    const mat=new T.ShaderMaterial({
      uniforms:{ink:{value:key.isTexture?key:null},tone:{value:new T.Color(typeof key==='number'?key:0xffffff)}},
      vertexShader:`varying vec3 wp,n; varying vec2 st;
        void main(){
          wp=(modelMatrix*vec4(position,1.)).xyz;n=mat3(modelMatrix)*normal;st=uv;
          gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
        }`,
      fragmentShader:`varying vec3 wp,n; varying vec2 st;
        uniform vec3 tone;uniform sampler2D ink;
        layout(location=1) out vec4 properties;
        void main(){
          vec3 N=normalize(n),L=vec3(1.42,11.33,1.88)-wp;
          float f=(.17+.83*max(0.,dot(N,normalize(L))))/(.6+dot(L,L));
          float grain=fract(sin(dot(floor(wp*705.),vec3(53.65,38.43,3.758)))*974.7);
          vec3 color=tone*(.83+.27*grain);
          ${key.isTexture?'color*=texture(ink,st).rgb;':''}
          color*=vec3(.91,.52,.29)*(.087+f);
          color+=vec3(.2,.126,.07)*pow(max(0.,dot(N,normalize(normalize(L)+normalize(cameraPosition-wp)))),27.);
          ${key==='glass'?'color=vec3(.022,.039,.029)*(.32+.9*grain+.52*st.y)*(.38+.62*smoothstep(0.,.09,min(st.x,st.y)));':''}
          gl_FragColor=vec4(color,1.);properties=vec4(mat3(viewMatrix)*N,.51);
        }`
    })
    group.add(new T.Mesh(mergeGeometries(geos),mat))
  }
  return group
}
