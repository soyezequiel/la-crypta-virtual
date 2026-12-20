uniform int meteorCount;
uniform vec4 meteorHead[4],meteorPath[4];
float hashSky(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float vapor(vec2 p){
 vec2 f=fract(p),i=floor(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hashSky(i),hashSky(i+vec2(1,0)),f.x),
            mix(hashSky(i+vec2(0,1)),hashSky(i+1.),f.x),f.y);
}
vec3 stars(vec3 d){
 vec2 p=vec2(atan(d.y,d.x),asin(clamp(d.z,-1.,1.)))*95.;
 vec2 cell=floor(p);
 float id=hashSky(cell);
 vec2 xy=fract(p)-.15-.7*vec2(hashSky(cell+73.),hashSky(cell+101.));
 float spark=exp(-dot(xy,xy)*128.)*smoothstep(.937,1.,id);
 return vec3(.009,.017,.043)+vec3(.026,.028,.045)*pow(1.-clamp(d.z,0.,1.),4.)
   +smoothstep(.1,.35,d.z)*spark*mix(vec3(.35,.55,1.),vec3(1.,.78,.52),hashSky(cell+7.));
}
float blaze(float t){
 return smoothstep(0.,.14,t)*(1.-smoothstep(.76,1.,t))*(.77+.54*exp(-180.*(t-.6)*(t-.6)));
}
// Project celestial directions onto the moving tangent plane. Positive x trails the nose.
vec3 bolide(vec3 ray,vec4 head,vec4 path){
 float c=dot(ray,head.xyz);
 if(c<.51)return vec3(0.);
 vec2 uv=vec2(-dot(ray,path.xyz),dot(ray,cross(head.xyz,path.xyz)))/c;
 float r=head.w,t=path.w,x=uv.x,y=uv.y;
 float power=blaze(t);
 float d=length(uv)/r;
 float len=(.32+18.*r)*smoothstep(0.,.39,t);
 vec3 ice=vec3(.17,.61,1.),hot=vec3(1.,.33,.056),white=vec3(1.,.91,.72);
 vec3 col=ice*(.39*exp(-.11*d)+2.8*exp(-.55*d));
 if(d<18.){
  // Rotating crust, incandescent veins and a compressed, blue-white bow shock.
  vec2 rock=uv/r;
  float grain=vapor(rock*3.5+t*22.)+.45*vapor(rock*12.-t*16.);
  float edge=d+.38*(grain-.72);
  float veins=smoothstep(.54,1.04,grain);
  float core=1.-smoothstep(.72,1.1,edge);
  col+=core*(mix(vec3(.65,.08,.025),hot*19.,veins)+white*5.*pow(clamp(d,0.,1.),3.));
  float bow=abs(rock.x+1.12-.36*rock.y*rock.y);
  col+=vec3(.50,.82,1.)*16.*exp(-bow*4.-abs(rock.y)*1.24);
  col+=white*1.1*exp(-abs(rock.x)*.84-abs(rock.y)*6.);
 }
 if(x<0.||x>len||abs(y)>.16)return power*col;
 float f=x/max(len,.0001);
 float w=r*(.64+f*2.7);
 float a=vapor(vec2(x*37.+20.*t,y*109.));
 float b=vapor(vec2(x*94.+39.*t,y*217.));
 float crosswind=(a-.5)*1.0+(b-.5)*.48;
 float v=y/w+crosswind*f*2.;
 float trail=pow(1.-f,1.75)*(.58+a*.64);
 float streak=exp(-abs(v)*5.);
 col+=trail*(ice*exp(-v*v*.33)*(.3+1.3*b)+white*streak*7.);
 col+=trail*hot*(1.7+4.*b)*exp(-abs(abs(v)-.62)*6.)*(1.-f);
 // Ablation fragments lag behind and drift away under drag.
 for(int j=0;j<12;j++){
  float k=float(j);
  float phase=fract(t*(1.9+fract(k*.26))+k*.618);
  float offset=(fract(k*.738)-.5)*6.;
  vec2 q=vec2((x-phase*phase*len*.81)*.23,y-r*phase*offset)/r;
  col+=mix(hot,ice,fract(k*.37))*9.*exp(-length(q)*6.)*(1.-phase);
 }
 return power*col;
}
vec3 meteorLighting(vec3 rgb,vec3 ray,vec3 wp,vec3 n,bool skyPixel){
 if(skyPixel)rgb=stars(ray);
 if(meteorCount==0)return rgb;
 float openAir=max(1.-smoothstep(.2,1.,wp.y),max(smoothstep(16.9,18.,wp.y),
   smoothstep(12.9,14.,wp.y)*(1.-smoothstep(6.1,6.6,wp.x))));
 for(int i=0;i<4;i++){
  if(i>=meteorCount)break;
  vec4 h=meteorHead[i],p=meteorPath[i];
  if(skyPixel)rgb+=bolide(ray,h,p);
  else if(openAir>0.){
   float pulse=blaze(p.w)*(.14+33.*h.w)*openAir;
   float spec=pow(max(0.,dot(reflect(ray,n),h.xyz)),28.);
   rgb+=vec3(.44,.72,1.)*pulse*((rgb+.009)*(.5+max(dot(n,h.xyz),0.)*2.6)+.14*spec);
  }
 }
 return rgb;
}
