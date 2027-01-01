import * as T from 'three'

const tau=2*Math.PI
const power=(x,n)=>Math.sign(x)*Math.pow(Math.abs(x),n)
const {sin,cos,min,max,abs}=Math
const knit=[0x263136,0],suede=[0x8d5030,1],hide=[0x633921,1],black=[0x20262c,2]
const guard=[0x363e44,2],copper=[0xd59555,3],steel=[0x75828b,3],tab=[0xf68228,0]

// Cross sections run from wrist to fingertips. Each row specifies distance,
// centre, depth, half width, roundness and baked crease occlusion.
const palm=[
  [-92,6,-7,0,0,1,.12],[-92,6,-7,17,28,.9,.14],[-91,6,-7,23,34,.88,.42],
  [-89,6,-7,25,36,.86,1],[-86,6,-7,26,37,.86,1],[-84,6,-7,25,36,.86,.6],
  [-82,6,-7,25,36,.86,.4],[-50,6,-5,24,36,.83,.4],[-47,6,-5,25,37,.82,.9],
  [-44,6,-5,24,36,.8,1],[-42,6,-5,21,34,.8,.54],[-39,6,-4,21,35,.8,.84],
  [-33,6,-3,21,37,.8,1],[-22,6,-2,21,40,.77,1],[-10,6,-1,20,42,.76,1],
  [2,7,0,18,43,.75,1],[14,9,0,16,43,.72,1],[24,11,1,14,42,.69,.94],
  [31,12,2,12,40,.68,.76],[35,12,3,9,37,.7,.45],[38,12,5,1,32,.75,.25]
]
const strap=[
  [-82,6,-7,24,35,.85,.44],[-81,6,-7,27,38,.85,.8],[-79,6,-7,28,39,.85,1],
  [-77,6,-7,28,39,.85,.95],[-76,6,-7,27,38,.85,.52],[-74,6,-7,27.5,38.5,.85,1],
  [-55,6,-5,27,38.5,.82,1],[-53,6,-5,26.5,38,.82,.55],[-52,6,-5,27.5,39,.82,1],
  [-50,6,-5,27.5,39,.82,1],[-48,6,-5,26,38,.82,.85],[-47,6,-5,23,35,.82,.45]
]
function section(rows,s){
  let j=1
  while(j<rows.length-1&&rows[j][0]<s)j++
  const a=rows[j-1],b=rows[j],f=(s-a[0])/(b[0]-a[0]||1)
  return a.map((v,i)=>v+(b[i]-v)*f)
}

export function gloveGeometry(lengths,sign){
  const vertices=[],colors=[],surfaces=[],bones=[],indices=[]
  const color=new T.Color()
  let digit=-1,first,second
  function vertex(x,y,z,material,ao,u,v,w=0,h=0){
    vertices.push(x,y,z)
    color.setHex(material[0]).multiplyScalar(ao)
    colors.push(color.r,color.g,color.b,material[1])
    surfaces.push(u,v,w,h)
    if(digit<0)bones.push(0,0,0)
    else if(-z<10&&digit!==4){
      bones.push(16+digit,1+3*digit,T.MathUtils.smoothstep(-z,-9,9))
    }else{
      const joint=-z<(first+second)/2?first:second
      const bone=1+3*digit+Number(joint===second)
      bones.push(bone,bone+1,T.MathUtils.smoothstep(-z,joint-8,joint+8))
    }
  }
  function grid(cols,rows,emit,loop=false){
    const start=vertices.length/3,stride=cols+Number(!loop)
    for(let j=0;j<=rows;j++){
      for(let i=0;i<stride;i++){
        emit(i/cols,j/rows,j)
        if(j===rows||i===cols)continue
        const a=start+j*stride+i,b=start+j*stride+(i+1)%stride
        indices.push(a,a+stride,b,b,a+stride,b+stride)
      }
    }
  }
  function surface(row,a,raise,material,ao,...uv){
    const [s,x,y,r,w,n]=row
    let dx=power(cos(a),n),dy=power(sin(a),n)
    // The palm arches across the metacarpals and narrows towards the pinky.
    const arch=digit<0?T.MathUtils.smoothstep(s,-35,27):0
    const inset=arch*max(0,-dy)**2
    vertex(x+(r+raise)*dx-3*arch*dy*dy,y+(w+raise)*dy,-s+11*inset,material,ao,...uv)
  }
  function shell(rows,cols,material){
    grid(cols,rows.length-1,(u,_,j)=>{
      const row=rows[j],a=(u-.5)*tau
      surface(row,a,0,material,row[6],u*(digit<0?200:62),row[0])
    })
  }
  // Bevelled pattern pieces follow the same sections as the glove beneath them.
  function panel(rows,material,a,span,from,to,depth,tilt=0,stitch=true,cols=7,steps=5){
    const mid=section(rows,(from+to)*.5)
    const w=span*Math.hypot(mid[3]*sin(a),mid[4]*cos(a)),h=to-from
    grid(cols,steps,(u,v)=>{
      // A narrow rolled edge keeps the stitching on top, even on wide panels.
      const uu=u===0||u===1?u:.04+.92*(u*cols-1)/(cols-2)
      const vv=v===0||v===1?v:.04+.92*(v*steps-1)/(steps-2)
      const round=max(0,abs(2*vv-1)-.71)**2
      const s=from+vv*h
      const angle=a+(uu-.5)*span*(1-2.65*round)+tilt*(vv-.5)
      const edge=u===0||u===1||v===0||v===1
      const lift=edge?min(-.4,depth-2):depth*(1+.16*sin(uu*Math.PI)*sin(vv*Math.PI))
      surface(section(rows,s),angle,lift,material,edge?.32:1,uu*w,vv*h,stitch?w:-w,h)
    })
  }
  shell(palm,24,knit)
  shell(strap,24,black)
  panel(strap,hide,Math.PI,3.72,-79,-49,2,.18,true,16)
  panel(strap,tab,-.97,.42,-77,-50,3,0,true)
  panel(strap,guard,1.1,.74,-81,-47,3,0,false)
  panel(strap,black,1.1,.45,-76,-52,4,0,false)

  // Reinforced palm, thumb saddle and separate heel pads.
  panel(palm,hide,Math.PI,2.48,-39,32,1.45,-.12,true,16,10)
  panel(palm,suede,2.58,1.12,-35,7,4.8,.24,true,9,7)
  panel(palm,suede,3.76,.95,-35,3,3,.18,true,9,7)
  panel(palm,black,Math.PI,1.98,6,30,3,-.08,true,14)
  for(let j=0;j<3;j++)panel(palm,guard,Math.PI,1.55,9+j*5,14+j*5,3.9,-.02,false,14,4)
  panel(palm,hide,1.61,.89,-31,24,2,.25)
  panel(palm,hide,-1.57,.85,-38,26,1.55,-.14)
  // Split knuckle protectors on a stitched leather yoke.
  panel(palm,suede,0,2.67,-7,34,2,0,true,18,8)
  panel(palm,black,0,2.39,1,32,3.25,0,false,18,7)
  for(const [a,span,start] of [[.83,.61,6],[.16,.44,4],[-.25,.43,6],[-.86,.66,10]]){
    panel(palm,guard,a,span,start,31,5.8,.075,false,8,6)
    panel(palm,black,a,span*.65,start+4,start+9,6.6,0,false,6,4)
  }
  panel(palm,hide,.99,.52,-40,0,1.75,-.68)
  panel(palm,hide,-.99,.52,-40,0,1.75,.68)
  panel(palm,black,0,1.25,-39,-9,1.75,0,true,12)
  for(let j=0;j<4;j++)panel(palm,guard,0,.85-j*.04,-37+j*6,-31+j*6,3.15,0,false,10,4)

  // Turned metal bezel, recessed enamel face and rubber gasket.
  function lathe(rows,mat,y=-6,z=64,cols=36){
    grid(cols,rows.length-1,(u,_,j)=>{
      const [x,r,ao]=rows[j],a=-tau*u
      vertex(x,y+cos(a)*r,z+sin(a)*r,mat,ao,u*104,x)
    })
  }
  panel(strap,guard,0,1.41,-78,-50,1.3,0,false,12,6)
  lathe([[27,19,.2],[33,19,.55],[35,18,1],[35,13,.7]],black)
  lathe([[34,17,.5],[35,17,.9],[37,16,1],[37,14,.8],[36.5,13,.3]],steel)
  lathe([[37,14.7,.7],[37.7,14.4,1],[37.7,13.1,1],[36.5,12.9,.55]],copper)
  grid(36,1,(u,v)=>{
    const a=-tau*u,r=13.2*(1-v)
    vertex(36.8,-6+r*cos(a),64+r*sin(a),[0xffffff,4],1,.5-sign*r*cos(a)/26.4,.5-r*sin(a)/26.4)
  },true)
  for(const y of [-26,14])for(const z of [56,72]){
    lathe([[27,3,.2],[33.2,3,.55],[33.9,2.4,1],[33.9,1.35,.8],[32.7,1,.18],[32.7,0,.18]],steel,y,z,8)
  }

  for(digit=0;digit<5;digit++){
    const [a,b,c]=lengths[digit].map(n=>n*1000)
    first=a
    second=a+b
    const thumb=digit===4,r=[10.65,10.8,10.15,9,12.6][digit],tip=second+c
    const rows=[]
    function ring(s,k,ao=1){
      rows.push([s,0,0,k*r,k*r*.96,.86,ao])
    }
    ring(thumb?-9:-18,.35,.26)
    ring(-6,thumb?1.03:1.08,.57)
    ring(0,thumb?1.37:1.12,.84)
    ring(a*.28,thumb?1.45:1.06)
    ring(a*.62,thumb?1.16:1)
    for(const [s,k] of [[first,1],[second,.9]]){
      ring(s-6,k*.96,.9)
      ring(s-3,k*.93,.65)
      ring(s,k*1.02)
      ring(s+3,k*.94,.7)
      ring(s+6,k*.96)
    }
    ring(tip-6,.86)
    ring(tip-2,.81)
    ring(tip+2,.69)
    ring(tip+5,.45)
    ring(tip+6.35,0,.95)
    shell(rows,12,knit)
    panel(rows,hide,Math.PI,3.38,thumb?7:-2,first-4,1.1,.14,true,7)
    panel(rows,hide,Math.PI,3.25,first+2,second-2,1.25,0,false,8,6)
    panel(rows,hide,Math.PI,3.44,second+2,tip+3,1.1,-.12,false,7,6)
    panel(rows,suede,0,2.23,thumb?9:1,first-4,1.5,.17,true,8,6)
    panel(rows,black,0,1.95,first-6,first+6,1.75,0,false,6,4)
    panel(rows,guard,0,1.54,first-4,first+4,2.6,0,false,5,4)
    panel(rows,hide,0,2.49,first+5,second-2,1.2,0,true,6,5)
    panel(rows,black,0,2.35,second+2,tip+3,1.05,0,false,6,6)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('finish',new T.Float32BufferAttribute(colors,4))
  g.setAttribute('pattern',new T.Float32BufferAttribute(surfaces,4))
  g.setAttribute('joints',new T.Float32BufferAttribute(bones,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  if(sign<0){
    const ids=g.index.array
    for(let i=0;i<ids.length;i+=3){
      const a=ids[i]
      ids[i]=ids[i+1]
      ids[i+1]=a
    }
  }
  return g
}
