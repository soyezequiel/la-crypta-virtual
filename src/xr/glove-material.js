import * as T from 'three'

// Tileable weave, leather grain and wear in one mipmapped sample.
function swatch(){
  const n=128,data=new Uint8Array(n*n*4)
  let seed=37
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const field=Float32Array.from({length:n*n},noise)
  const at=(x,y)=>field[(y&127)*n+(x&127)]
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
    const a=x*Math.PI/4,b=y*Math.PI/4
    data[i]=128+54*Math.cos(a*2)+46*Math.sin(a+b*2)+26*(noise()-.5)
    data[i+1]=noise()*255
    let mottling=0
    for(const size of [4,8,16]){
      const u=x/size,v=y/size,X=Math.floor(u),Y=Math.floor(v)
      const sample=row=>T.MathUtils.lerp(at(X,row),at(X+1,row),u-X)
      mottling+=T.MathUtils.lerp(sample(Y),sample(Y+1),v-Y)-.5
    }
    data[i+2]=T.MathUtils.clamp(128+100*mottling,0,255)
    data[i+3]=255
  }
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipMapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

function dial(watch){
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const c=canvas.getContext('2d')
  c.translate(128,128)
  c.fillStyle='#12191e'
  c.fillRect(-128,-128,256,256)
  for(let i=0;i<60;i++){
    c.fillStyle=i%5?'#82918e':watch?'#ffeed1':'#ffc17d'
    if(i%5||!watch)c.fillRect(-2,-120,4,i%5?6:12)
    else c.fillRect(-5,-121,10,21)
    c.rotate(Math.PI/30)
  }
  c.strokeStyle='#415259'
  c.lineWidth=3
  c.beginPath()
  c.arc(0,0,98,0,Math.PI*2)
  c.stroke()
  c.textAlign='center'
  if(watch){
    c.fillStyle='#e9e3cf'
    c.font='bold 32px sans-serif'
    c.fillText('12',0,-62)
    c.fillText('3',75,11)
    c.fillText('6',0,85)
    c.fillText('9',-75,11)
  }else{
    c.save()
    c.translate(0,-16)
    c.rotate(.20)
    c.fillStyle='#ffa444'
    c.fillRect(-17,-62,8,124)
    c.fillRect(3,-62,8,124)
    c.fill(new Path2D('M-46 -48 H5 Q42 -48 42 -23 Q42 -7 26 -3 Q48 0 48 21 Q48 48 6 48 H-46 V34 H-34 V-34 H-46 Z M-10 -31 V-9 H4 Q19 -9 19 -20 Q19 -31 4 -31 Z M-10 7 V31 H5 Q24 31 24 19 Q24 7 5 7 Z'),'evenodd')
    c.restore()
    c.fillStyle='#e6dbc1'
    c.font='bold 19px sans-serif'
    c.fillText('LA CRYPTA',0,69)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}

export function gloveMaterial(frames,shift,night,watch){
  const fabric=swatch(),face=dial(watch)
  const clock=new T.Vector4()
  const material=new T.ShaderMaterial({
    uniforms:{clock:{value:clock},frames:{value:frames},reflectionShift:{value:shift},night:night??{value:0},
      fabric:{value:fabric},face:{value:face}},
    vertexShader:`
      attribute vec3 joints;
      attribute vec4 finish,pattern;
      uniform mat4 frames[20];
      uniform vec3 reflectionShift;
      varying vec4 cloth,uvMM;
      varying vec3 N,V;
      void main(){
        mat4 a=frames[int(joints.x)],b=frames[int(joints.y)];
        mat4 skin=a+(b-a)*joints.z;
        vec4 p=skin*vec4(position,1.);
        vec4 world=modelMatrix*(p+vec4(reflectionShift,0.));
        N=normalize(mat3(skin)*normal);
        V=cameraPosition-world.xyz;
        cloth=finish;
        // Light trapped between the palm and curled fingers.
        vec3 toPalm=(frames[0]*vec4(3.,0.,-9.,1.)).xyz-p.xyz;
        float proximity=1.-smoothstep(.027,.088,length(toPalm));
        float occlusion=max(0.,dot(N,normalize(toPalm)))*proximity;
        cloth.rgb*=1.-.66*occlusion;
        uvMM=pattern;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec4 cloth,uvMM;
      varying vec3 N,V;
      uniform sampler2D fabric,face;
      uniform float night;
      uniform vec4 clock;
      float needle(vec2 p,vec2 dir,float reach,float radius,float aa){
        vec2 delta=p-dir*clamp(dot(p,dir),-.08,reach);
        return 1.-smoothstep(radius-aa,radius+aa,length(delta));
      }
      #ifndef XR_WORLD_COLOR_ONLY
        layout(location=1) out vec4 properties;
      #endif
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        vec3 tex=texture(fabric,uvMM.xy/19.).rgb-.5;
        float knit=1.-step(.5,cloth.a);
        float metal=step(2.5,cloth.a)*(1.-step(3.5,cloth.a));
        float enamel=step(3.5,cloth.a);
        float grain=mix(.55*tex.g+.18*tex.b,.71*tex.r+.22*tex.g,knit);
        vec3 base=cloth.rgb*(1.+grain);
        float leather=1.-step(.5,abs(cloth.a-1.));
        vec2 xy=uvMM.xy;
        vec2 edge=min(xy,vec2(abs(uvMM.z),uvMM.w)-xy);
        float d=min(edge.x,edge.y);
        float wear=1.-smoothstep(.35,1.6,d);
        float wrinkle=sin(2.*d+sin(.66*xy.x+.48*xy.y)+tex.b)*.5+.5;
        float pleat=leather*(1.-smoothstep(1.,6.,d));
        base*=1.+pleat*(.38*wrinkle-.20)+leather*.42*tex.b;
        base+=wear*leather*vec3(.044,.026,.014)*(.5+tex.g);
        if(uvMM.z<0.&&leather>.5){
          vec2 hole=fract(xy/3.2)-.5;
          float under=1.-smoothstep(.08,.21,length(hole));
          base*=1.-.65*under*smoothstep(1.,3.,d)*(1.-smoothstep(.5,1.5,fwidth(xy.y)));
        }
        if(uvMM.z>0.){
          float thread=mix(uvMM.x,uvMM.y,step(edge.x,edge.y));
          float aa=clamp(fwidth(d),.1,2.);
          float line=1.-smoothstep(.065,.22+aa,abs(d-2.15));
          float dash=smoothstep(-.78,-.24,cos(thread*1.88));
          base*=1.-.52*(1.-smoothstep(.2,1.28,abs(d-2.15)));
          base+=vec3(.42,.26,.13)*line*dash*.44/(.44+aa);
        }
        if(enamel>.5){
          base=texture(face,uvMM.xy).rgb;
          if(dot(clock.xy,clock.xy)>.5){
            vec2 p=uvMM.xy-.5;
            float aa=max(.002,fwidth(p.x)*.6);
            base=mix(base,vec3(.98,.91,.68),needle(p,clock.xy,.215,.032,aa));
            base=mix(base,vec3(1.,.32,.026),needle(p,clock.zw,.35,.022,aa));
            base=mix(base,vec3(.04),1.-smoothstep(.025,.04+aa,length(p)));
          }
        }
        vec3 l=normalize(vec3(-.48,-.36,.81));
        n=normalize(n+(vec3(tex.gbg)*.14+vec3(.07,-.06,.02)*wrinkle*pleat)*(1.-enamel));
        float nl=dot(n,l),nv=max(0.,dot(n,v));
        float nh=max(0.,dot(n,normalize(l+v)));
        float rim=pow(1.-min(nv,1.),3.);
        vec3 refl=reflect(-v,n);
        float sky=smoothstep(-.15,.32,refl.z);
        vec3 ambient=mix(vec3(.29,.23,.18),vec3(.51,.69,.94),n.z*.5+.5);
        vec3 light=ambient+vec3(1.35,1.18,1.03)*max(0.,nl);
        float fill=clamp(dot(n,normalize(vec3(.74,.44,.51))),0.,1.);
        vec3 rgb=base*(light+vec3(.62,.81,1.05)*fill);
        float gloss=pow(max(0.,dot(n,normalize(v+vec3(.74,.44,.51)))),21.);
        rgb+=gloss*vec3(.041,.045,.049)*(.8+grain);
        rgb+=vec3(.028,.033,.04)*pow(sky,3.)*(.4+leather*.3+grain*.6);
        rgb+=(.082+.095*grain)*pow(nh,18.+32.*(1.-knit));
        rgb+=vec3(.049,.059,.071)*rim*(.58+.42*n.z);
        if(metal>.5){
          float strip=1.-smoothstep(.025,.14,abs(refl.z-.4));
          rgb=base*(.24+1.45*sky+strip*2.6+3.*pow(nh,68.))+.12*rim;
        }
        rgb*=mix(vec3(1.),vec3(.21,.26,.38),night);
        if(enamel>.5)rgb=base*1.35+vec3(.04,.063,.08)*sky+.22*rim;
        gl_FragColor=vec4(rgb,1.);
        #ifndef XR_WORLD_COLOR_ONLY
          properties=vec4(mat3(viewMatrix)*n,1.);
        #endif
      }`
  })
  if(watch){
    // Move the hands once a minute without repainting or uploading the dial.
    let last
    material.onBeforeRender=()=>{
      const minute=Math.floor(Date.now()/60000)
      if(last===minute)return
      last=minute
      const now=new Date(),m=now.getMinutes()*Math.PI/30,h=now.getHours()*Math.PI/6+m/12
      clock.set(Math.sin(h),Math.cos(h),Math.sin(m),Math.cos(m))
    }
  }
  material.addEventListener('dispose',()=>{fabric.dispose();face?.dispose()})
  return material
}
