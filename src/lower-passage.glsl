uniform sampler2D art,grain,atlas;
uniform float night;
uniform bool hasDecal;
varying vec4 tint;
varying vec3 wp,N,local;
varying vec2 st;
layout(location=1) out vec4 props;
float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float grout(vec2 t,vec2 width){
  vec2 filterWidth=max(fwidth(t),vec2(.0001));
  vec2 l=clamp(.5+(width-abs(fract(t+.5)-.5))/filterWidth,0.,1.)*min(vec2(1.),2.*width/filterWidth);
  return max(l.x,l.y);
}
// Continue the diamonds from the transverse passage, including their phase.
vec2 diamonds(vec2 p){
  return (p-vec2(3.073272,7.634095))*mat2(1.,1.,-1.,1.)/.306884;
}
vec3 checker(vec2 p){
  vec2 cell=floor(diamonds(p));
  return mix(vec3(.029,.024,.029),vec3(.826,.793,.722),mod(cell.x+cell.y,2.))*(.87+.18*hash(cell));
}
vec3 env(vec3 r,float lod){
  vec2 uv=vec2(.5+atan(r.x,r.y)/6.283185,.5-asin(clamp(r.z,-1.,1.))/3.14159);
  vec3 a=textureLod(atlas,(vec2(0.,3.)+clamp(uv,.018,.982))/vec2(4.,5.),lod).rgb;
  return min(vec3(3.),a*a*a*a*30.);
}
void main(){
  int k=int(tint.a+.5);
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.),e=normalize(cameraPosition-wp);
  vec3 base=tint.rgb;
  if(hasDecal){
    vec4 t=texture(art,st);
    if(t.a<.4)discard;
    base*=t.rgb;
  }
  vec2 q=abs(n.z)>.65?wp.xy:vec2(abs(n.x)>.7?wp.y:wp.x,wp.z);
  float a=texture(grain,.78*q).g,b=texture(grain,4.9*q).r;
  vec2 grainXY=texture(grain,7.2*q).rg-.45;
  float rough=.46;
  if(k==11){
    base*=.82+.22*a+.138*b;
    rough=.83;
  }
  if(k==12){
    vec2 t=(q-vec2(.068,.122))/vec2(.171,.154);
    t.x+=.5*mod(floor(t.y),2.);
    float j=grout(t+.013*grainXY,vec2(.0054));
    vec2 f=fract(t)-.5;
    float variation=hash(floor(t));
    base*=mix(.886+.092*variation+.13*a,.19+.36*b,j);
    vec2 slope=f*pow(abs(f)*2.,vec2(14.))*(1.-j);
    n=normalize(n+.17*vec3(slope.x*abs(n.y),slope.x*abs(n.x),slope.y)+.013*vec3(a,variation,b));
    rough=.246+.09*variation+.31*j;
  }
  if(k==13){
    vec2 t=diamonds(wp.xy);
    float j=grout(t,vec2(.006));
    float dust=pow(hash(floor(q*324.)),34.);
    float worn=smoothstep(.42,.65,a+.22*b)*smoothstep(4.72,6.42,wp.x);
    base=mix(checker(wp.xy)*(.87+.17*a+.121*b),vec3(.133,.12,.13),j);
    base+=vec3(.083+.22*worn)*dust+vec3(.1*worn*b);
    rough=.27+.12*b+.16*j;
  }
  if(k==14){
    // Textured, light-scattering panes in the two inner doors.
    float grainy=hash(floor(q*430.));
    base*=.36+1.02*a+.85*grainy;
    n=normalize(n+vec3(grainXY,grainy-.5)*.72);
    rough=.27;
  }
  if(k==15){
    float stain=smoothstep(.485,.696,a+.25*b+.093*grainXY.x);
    base*=.88+.22*b-.41*stain;
    rough=.83;
  }
  if(k==9){
    float vein=texture(grain,q*vec2(7.,.847)).g;
    base*=.71+.56*vein+.18*b;
  }
  vec3 r=reflect(-e,n);
  float nv=clamp(dot(n,e),0.,1.),fresnel=pow(1.-nv,4.);
  vec3 spill=vec3(3.13,2.14,1.49)-wp;
  vec3 ceiling=vec3(3.59,5.72,2.85)-wp;
  float side=(.33+.67*max(0.,dot(n,normalize(spill))))/(.54+.58*dot(spill,spill));
  float fill=(.28+.72*max(0.,dot(n,normalize(ceiling))))/(1.+dot(ceiling,ceiling));
  float bend=smoothstep(4.,5.44,wp.x)*(1.-smoothstep(3.25,3.53,wp.y));
  float nearHall=smoothstep(6.35,7.8,wp.y);
  vec3 light=mix(vec3(.678,.69,.756),vec3(.31,.249,.222),night)*(.89+.14*n.z)
    +vec3(.48,.58,.81)*side*(1.-night)+vec3(.89,.774,.716)*fill*(.67+.65*night);
  light=mix(light,vec3(1.04,.729,.46)*(.97-.45*night),nearHall*.8);
  vec2 spillUV=(wp.xz-vec2(3.28,1.29))*vec2(2.8,1.84);
  light+=vec3(.48,.69,.91)*exp(-dot(spillUV,spillUV))*(1.-smoothstep(.45,2.15,wp.y))*(1.-night);
  light*=1.-.24*bend;
  float ao=.7+.3*smoothstep(.01,.24,wp.z);
  float stack=length(max(abs(wp.xy-vec2(3.144,4.69))-vec2(.102,1.092),0.));
  float crates=length(max(abs(wp.xy-vec2(4.638,3.286))-vec2(.409,.153),0.));
  if(k==13){
    float edge=wp.x<4.03?min(wp.x-(wp.y<3.42?3.1:3.012),4.02-wp.x):min(3.45-wp.y,wp.y-2.41);
    if(wp.y>6.8){
      float corner=length(max(vec2(4.02-wp.x,wp.y-7.55),0.));
      edge=min(min(wp.x-3.012,8.59-wp.y),corner);
    }
    if(wp.y>2.45&&wp.y<3.36&&wp.x>3.76)edge=min(3.45-wp.y,wp.y-2.41);
    ao=(.5+.5*smoothstep(.0,.21,edge))*(.27+.73*smoothstep(.0,.26,min(stack,crates)));
  }else if(k==11||k==12){
    float top=wp.y>5.13||wp.y<3.85?.68:1.023;
    ao*=.56+.44*smoothstep(.0,.169,min(stack+max(0.,wp.z-top),crates+max(0.,wp.z-.71)));
    ao*=.78+.22*smoothstep(.0,.41,2.9-wp.z);
  }
  vec3 reflection=env(r,rough*5.);
  vec3 col=base*light*ao;
  if(k==12){
    // The glaze picks up the opposite wall's red parcels and the floor.
    vec2 hit=wp.xy-wp.z*r.xy/min(-.001,r.z);
    float reflectedFloor=smoothstep(.03,.32,-r.z)*(1.-smoothstep(.39,.57,abs(hit.x-3.53)));
    col=mix(col,checker(hit)*light,reflectedFloor*(.043+.22*fresnel));
    vec3 boxes=wp+r*(wp.x-3.236)/max(.02,-r.x);
    float red=(1.-smoothstep(1.04,1.14,abs(boxes.y-4.69)))*smoothstep(.03,.1,boxes.z)*(1.-smoothstep(.87,1.24,boxes.z));
    col=mix(col,vec3(.43,.044,.065),red*step(.15,-r.x)*.135);
  }
  if(k==1||k==5){
    col=base*(.17+.58*reflection+1.18*pow(max(0.,1.-abs(r.z-.16)),9.)+.41*max(r.z,0.))*(1.-.39*night);
    rough=.2;
  }else if(k==6)col=base*1.75;
  else if(k==8){
    float shine=.26+.7*fresnel+.38*pow(max(0.,1.-abs(r.y-.126)),36.);
    gl_FragColor=vec4(base*(reflection*.34+.26)+shine*.68,min(.9,shine));
    props=vec4(0.);return;
  }else{
    col+=light*(.017+.099*fresnel)*(1.-rough)*reflection;
    if(k==14)col+=.06*reflection+.09*fresnel;
    if(k==13||k==12)col+=vec3(.132,.153,.193)*pow(max(0.,dot(r,normalize(spill))),19.)*(1.-night);
  }
  gl_FragColor=vec4(col,1.);
  props=vec4(mat3(viewMatrix)*n,rough);
}
