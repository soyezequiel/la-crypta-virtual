uniform sampler2D grain,atlas;
uniform vec2 probe;
uniform float night;
varying vec4 tint;
varying vec3 wp,N,local;
varying vec2 st;
layout(location=1) out vec4 props;

float hash(vec2 q){
  vec3 p=fract(vec3(q.xyx)*vec3(.1031,.103,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float joint(vec2 t,vec2 w){
  vec2 a=max(fwidth(t),vec2(.0001));
  vec2 f=clamp(.5+(w-abs(fract(t+.5)-.5))/a,0.,1.)*min(vec2(1.),2.*w/a);
  return max(f.x,f.y);
}
vec3 environment(vec3 r,float lod){
  vec2 uv=vec2(.5+atan(r.x,r.y)/6.283185,.5-asin(clamp(r.z,-1.,1.))/3.14159);
  vec3 a=textureLod(atlas,(probe+clamp(uv,.015,.985))/vec2(4.,5.),lod).rgb;
  return min(vec3(2.),a*a*a*a*27.);
}
void main(){
  int k=int(tint.a+.5);
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.),eye=normalize(cameraPosition-wp);
  float z=wp.z-6.096,rough=.32;
  vec3 base=tint.rgb;
  vec2 q=abs(n.z)>.7?wp.xy:vec2(abs(n.x)>.7?wp.y:wp.x,z);
  float a=texture(grain,q*.78).g,b=texture(grain,q*5.1).r;
  vec2 ripple=texture(grain,q*9.1).rg-vec2(.42);
  bool front=wp.y<5.;
  if(k==17){
    // Mottled privacy glass, with a green cast from the street trees.
    float spot=hash(floor(q*613.));
    float leafy=1.-smoothstep(1.64,2.16,z+.21*ripple.x);
    vec3 daylight=mix(vec3(3.64,3.81,4.02),vec3(1.38,2.11,1.22),leafy*(.44+.73*a));
    if(abs(n.x)>.75)daylight=vec3(3.15,2.99,2.85);
    else daylight*=1.-.89*smoothstep(2.346,2.367,z+.019*ripple.y);
    daylight*=.64+.4*b+.34*spot+.57*ripple.x;
    gl_FragColor=vec4(mix(daylight,vec3(.04,.061,.089)*(.76+.57*spot),night),1.);
    props=vec4(mat3(viewMatrix)*n,.45);
    return;
  }
  if(k==18){
    float worn=smoothstep(.57,.76,b+.42*a+.18*hash(floor(q*240.)));
    base=mix(base,vec3(.112,.081,.066),worn);
    rough=.48;
  }
  if(k==19){
    base*=.914+.14*a+.05*b;
    rough=.86;
  }
  if(k==12){
    // Running bond with a narrow grout line and slight variations in glaze.
    vec2 t=(q-vec2(.03,.108))/vec2(.162,.081);
    t.x+=.5*mod(floor(t.y),2.);
    float h=hash(floor(t)),j=joint(t+.014*ripple,vec2(.005,.01));
    vec2 f=fract(t)-.5;
    vec2 slope=f*pow(abs(f)*2.,vec2(11.))*(1.-j);
    n=normalize(n+.22*vec3(slope.x*abs(n.y),slope.x*abs(n.x),slope.y)+.015*vec3(b,h,a));
    base*=mix(.84+.145*h+.105*a,.105+.27*b,j);
    rough=.37+.05*h+.36*j;
  }
  if(k==13){
    // Diagonal terrazzo. Preserve the aggregate at a grazing angle.
    vec2 t=(q-vec2(5.16,11.4))*mat2(.707,-.707,.707,.707);
    float j=joint(t/.228,vec2(.006));
    float chip=pow(hash(floor(t*376.+b)),14.)+.7*pow(hash(floor(t*234.+a)),21.);
    chip=mix(chip,.09,smoothstep(.003,.015,length(fwidth(t))));
    base=base*(1.29+1.15*a+.7*b)+vec3(.41,.42,.45)*chip*(.32+.81*b)+.103*j;
    rough=.42+.06*b;
  }
  if(k==14){
    vec2 t=vec2(wp.x,z);
    // Pebbled privacy glass diffuses the garden and the lowered exterior shutter.
    float h=t.y+.019*ripple.y;
    float slat=smoothstep(.21,.37,fract(14.6*h))*(1.-smoothstep(.83,.98,fract(14.6*h)));
    float dark=smoothstep(1.397,1.42,h)*slat*(1.-step(5.49,t.x));
    float brace=1.-smoothstep(.027,.049,abs(h-1.245+.40*(t.x-4.87)));
    float foliage=1.-smoothstep(.82,1.3,h+.057*a);
    vec3 sky=mix(vec3(3.83,3.91,4.06),vec3(1.41,2.37,.82),foliage*(.39+.83*a));
    sky*=1.-.8*smoothstep(1.38,1.46,h)*(1.-step(5.49,t.x));
    sky*=1.-.94*max(dark,brace*(1.-step(5.49,t.x)));
    float edge=min(abs(h-.737),abs(1.957-h));
    sky*=(.69+.31*smoothstep(0.,.055,edge))*(.82+.35*b+.64*ripple.x);
    vec3 dusk=(vec3(.037,.049,.072)+.03*ripple.x)*(1.-.79*max(dark,brace*(1.-step(5.49,t.x))));
    gl_FragColor=vec4(mix(sky,dusk,night),1.);
    props=vec4(mat3(viewMatrix)*n,.42);
    return;
  }
  if(k==15){
    float join=joint(q/vec2(.162,.081),vec2(.006));
    base*=.6+.55*a+.25*b-.28*join;
    rough=.82;
  }
  if(k==16){
    vec2 f=fract(q*97.)-.5;
    float fade=1.-smoothstep(.28,.92,length(fwidth(q*97.)));
    float dotPattern=1.-smoothstep(.064,.15,length(f));
    base*=.94+.12*b+.28*dotPattern*fade;
    rough=.63;
  }
  if(k==4){
    float hem=abs(fract(.5+st.y)-.5);
    float band=smoothstep(.034,.04,hem)*(1.-smoothstep(.064,.07,hem));
    float pile=hash(floor(q*462.));
    base*=.57+.44*b+.22*a+.21*band+.26*pile;
    rough=.94;
  }
  if(k==9){
    float wear=smoothstep(.66,.85,a+.37*b+.16*ripple.x);
    base*=1.-.42*wear;
    rough=.49;
  }
  vec3 windowDir=(front?vec3(5.11,.552,7.81):vec3(4.98,12.67,7.53))-wp;
  vec3 lampDir=(front?vec3(5.997,1.993,8.498):vec3(4.443,10.866,8.059))-wp;
  float bulb=(.26+max(0.,dot(n,normalize(lampDir))))/(.27+dot(lampDir,lampDir));
  float window=(.32+max(0.,dot(n,normalize(windowDir))))/(.8+dot(windowDir,windowDir));
  vec3 light=mix(vec3(.80,.798,.735),vec3(.282,.201,.136),night)*(.86+.2*n.z)
    +vec3(1.07,1.19,1.32)*window*(1.-night)+vec3(.68,.448,.24)*bulb*(.13+night);
  if(front){
    vec3 side=vec3(3.193,1.862,7.78)-wp;
    light+=vec3(.92,.99,1.01)*(.32+max(0.,dot(n,normalize(side))))/(.84+dot(side,side))*(1.-night);
    float hall=smoothstep(3.32,3.64,wp.y);
    float spill=exp(-1.84*dot(wp.xy-vec2(5.65,3.49),wp.xy-vec2(5.65,3.49)));
    vec3 ambient=mix(vec3(.452,.416,.408)+vec3(.69,.81,.91)*spill,vec3(.272,.191,.117),night);
    light=mix(light,ambient*(.92+.18*n.z),hall);
    light*=1.-hall*.21*(1.-smoothstep(.0,.27,wp.x-2.93));
    light*=.73+.27*smoothstep(.0,.45,3.16-z);
  }
  vec3 r=reflect(-eye,n);
  float fresnel=pow(1.-abs(dot(n,eye)),4.);
  float variance=smoothstep(.025,.49,length(fwidth(r)));
  vec3 env=environment(r,k==1?1.3+2.4*variance:4.);
  vec2 hit=wp.xz+r.xz*(12.61-wp.y)/max(.01,r.y);
  vec2 d=abs(hit-vec2(4.89,7.42));
  float glint=(1.-smoothstep(.49,.61,d.x))*(1.-smoothstep(.51,.68,d.y))*smoothstep(.015,.073,d.x)
    *smoothstep(.05,.4,r.y)*(1.-night);
  if(front){
    vec2 street=wp.xz+r.xz*(wp.y-.586)/max(.01,-r.y);
    vec2 transom=abs(street-vec2(4.994,7.76));
    float mullion=abs(fract((street.x-4.994)/.553+.5)-.5);
    glint=(1.-smoothstep(.71,.94,transom.x))*(1.-smoothstep(.74,.98,transom.y))
      *(1.-smoothstep(.3,.5,mullion))*smoothstep(.04,.3,-r.y)*(1.-night);
  }
  float ao=.55+.45*smoothstep(.0,.255,z);
  if(k==13&&front){
    float edge=min(min(wp.x-3.21,6.286-wp.x),wp.y-.552);
    float tub=length(max(abs(wp.xy-vec2(4.12,2.684))-vec2(.875,.572),0.));
    float wc=length((wp.xy-vec2(3.663,.884))*vec2(.79,1.));
    float bidet=length((wp.xy-vec2(3.564,1.58))*vec2(.78,1.));
    ao=(.49+.51*smoothstep(.0,.39,min(edge,tub)))*(.35+.65*smoothstep(.064,.325,
      min(min(wc,bidet),distance(wp.xy,vec2(6.012,1.42)))));
  }else if(k==13){
    float edge=min(min(wp.x-4.14,6.28-wp.x),12.45-wp.y);
    ao=.43+.57*smoothstep(0.,.46,edge);
    float wc=length((wp.xy-vec2(5.984,12.354))*vec2(.81,1.));
    float bidet=length((wp.xy-vec2(6.01,11.671))*vec2(.81,1.));
    float stand=distance(wp.xy,vec2(4.388,11.279));
    ao*=.29+.71*smoothstep(.074,.351,min(min(wc,bidet),stand));
  }
  if(k==12&&front){
    float edge=min(min(wp.x-3.138,6.332-wp.x),min(wp.y-.471,3.44-wp.y));
    ao*=.69+.31*smoothstep(.04,.27,edge);
    float basin=length((vec2(wp.y,z)-vec2(1.42,.739))*vec2(1.,1.6));
    ao*=.46+.54*smoothstep(.11,.41,basin+abs(wp.x-6.28));
  }else if(k==12){
    float edge=min(12.72-wp.y,min(6.34-wp.x,wp.x-4.06));
    ao*=.66+.34*smoothstep(.04,.35,edge);
    float basin=length((vec2(wp.y,z)-vec2(11.279,.731))*vec2(1.,1.6));
    ao*=.54+.46*smoothstep(.11,.46,basin+abs(wp.x-4.14));
    float towel=length(max(abs(vec2(wp.y,z)-vec2(12.055,.84))-vec2(.16,.193),0.));
    ao*=.62+.38*smoothstep(.0,.123,towel+abs(wp.x-4.14));
  }
  if(!front&&wp.x>5.68&&wp.y<11.33)ao*=.71;
  float spec=pow(max(dot(r,normalize(lampDir)),0.),mix(86.,18.,variance))*bulb*(1.-.76*variance);
  glint*=1.-.67*variance;
  vec3 col=base*light*ao+(.021+.08*fresnel)*(1.-rough)*env+.18*spec;
  col+=vec3(.95,1.,1.06)*glint*(.081+.21*fresnel)*(k==13?.68:1.);
  if(k==13){
    vec2 spot=(wp.xy-(front?vec2(5.12,1.56):vec2(4.84,11.62)))/vec2(.54,.78);
    col+=vec3(.079,.097,.125)*exp(-dot(spot,spot))*(1.-night)*ao*(.59+.74*b);
  }
  if(front&&k==0&&wp.y>3.53)rough=.49;
  if(k==0){
    float gloss=pow(max(0.,dot(r,normalize(windowDir))),32.);
    col+=vec3(.56,.63,.69)*gloss*(1.-night);
  }
  if(k==1||k==5){
    col=base*(env*.56+.13+1.3*spec+glint+1.62*(1.-.63*variance)*pow(max(0.,1.-abs(r.z-.15)),10.)+.48*max(0.,r.z))*(1.-.35*night);
    rough=.16;
  }
  if(k==6)col=base*(.88+night*3.);
  gl_FragColor=vec4(col,1.);
  props=vec4(mat3(viewMatrix)*n,rough);
}
