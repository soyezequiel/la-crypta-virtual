uniform sampler2D grain,art,atlas;
uniform bool hasDecal;
uniform float night;
varying vec4 tint;
varying vec3 wp,N,local;
varying vec2 st;
layout(location=1) out vec4 props;

float hash(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
vec3 environment(vec3 r,float lod){
  vec2 uv=vec2(.5+atan(r.x,r.y)/6.283185,.5-asin(clamp(r.z,-1.,1.))/3.14159);
  vec3 a=textureLod(atlas,(vec2(0.,3.)+clamp(uv,.016,.984))/vec2(4.,5.),lod).rgb;
  return min(a*a*a*a*28.,vec3(3.));
}
void main(){
  int kind=int(tint.a+.5);
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.),e=normalize(cameraPosition-wp);
  vec2 q=abs(n.z)>.64?wp.xy:vec2(abs(n.x)>.7?wp.y:wp.x,wp.z);
  float a=texture(grain,q*.83).g,b=texture(grain,q*5.41).r;
  float rough=.46;
  vec3 base=tint.rgb;
  if(hasDecal){
    vec3 ink=texture(art,st).rgb;
    base*=mix(vec3(1.),ink,.94)*(.9+.12*a+.115*b);
    rough=.86;
  }
  if(kind==12){
    vec2 t=(wp.xy-vec2(5.253,6.523))*mat2(.707107,.707107,-.707107,.707107)/.235;
    vec2 tile=floor(t);
    float seam=min(min(wp.x-4.186,6.312-wp.x),min(wp.y-5.682,7.388-wp.y));
    float white=mod(tile.x+tile.y,2.)*smoothstep(.066,.069,seam);
    vec2 edge=.5-abs(fract(t)-.5);
    vec2 px=max(fwidth(t),vec2(.0001));
    vec2 grout=clamp(.5+(.005-edge)/px,0.,1.)*min(vec2(1.),.01/px);
    float joint=max(grout.x,grout.y);
    float wear=smoothstep(.57,.82,b+.32*a);
    base=mix(vec3(.145,.052,.024),vec3(.778,.656,.458),white);
    base=mix(base,vec3(.292,.212,.14),joint)*(.675+.145*hash(tile)+.38*a+.18*b-.24*wear);
    rough=.32+.29*joint+.17*wear;
  }
  if(kind==9){
    vec2 wood=abs(n.z)>.68?local.xy:vec2(local.z,local.x+local.y);
    base*=.55+.64*texture(grain,wood*vec2(.84,9.6)).g+.31*b;
    rough=.27;
  }
  if(kind==4||kind==13||kind==14){
    vec2 weave=q*vec2(371.,434.);
    float fade=1.-smoothstep(.24,.92,length(fwidth(weave)));
    float thread=sin(weave.x*6.28)*cos(weave.y*6.28);
    base*=.728+.24*a+.33*b+.146*fade*thread;
    rough=kind==14?.44:.82;
    if(kind==13){
      float shade=smoothstep(.107,.203,local.y-.155*(local.z-.42)+.57*local.x*local.x);
      base*=1.-.46*shade;
    }
  }
  if(kind==15){
    float speck=hash(floor(q*650.));
    vec2 ripple=texture(grain,9.*q).rg-.44;
    base*=.44+.64*speck+.61*a;
    n=normalize(n+vec3(ripple,speck-.5)*.61);
    rough=.225;
  }
  vec3 toBulb=vec3(5.163,6.476,2.66)-wp;
  vec3 windowDir=vec3(6.267,6.319,1.59)-wp;
  float window=(.19+.81*max(0.,dot(n,normalize(windowDir))))/(.83+dot(windowDir,windowDir));
  float bulb=(.27+.73*max(0.,dot(n,normalize(toBulb))))/(.66+.46*dot(toBulb,toBulb));
  vec3 light=mix(vec3(.64,.496,.415),vec3(.417,.284,.207),night)*(.78+.18*n.z)
    +vec3(.86,.64,.49)*bulb+vec3(.28,.31,.367)*window*(1.-night);
  float edge=min(min(wp.x-4.17,6.34-wp.x),min(wp.y-5.66,7.42-wp.y));
  float ao=.61+.39*smoothstep(.0,.25,wp.z);
  if(kind==12){
    vec2 here=wp.xy;
    float table=distance(here,vec2(5.364,6.329))-.166;
    float rack=length(max(abs(here-vec2(5.49,5.86))-vec2(.161,.129),0.));
    ao=(.61+.39*smoothstep(.0,.181,edge))*(.29+.71*smoothstep(.0,.22,min(rack,table)));
    float chair=min(distance(here,vec2(4.605,6.096)),distance(here,vec2(5.95,6.984)));
    ao*=.53+.47*smoothstep(.19,.52,chair);
  }
  if(kind==11){
    float corner=abs(n.x)>.5?min(wp.y-5.66,7.41-wp.y):min(wp.x-4.17,6.34-wp.x);
    ao*=.67+.33*smoothstep(.0,.242,corner);
    ao*=.79+.21*smoothstep(.0,.43,2.91-wp.z);
    float shade=length((wp.xy-vec2(6.09,5.914))*vec2(1.,1.4));
    ao*=1.-.22*exp(-6.*shade*shade-8.*(wp.z-1.27)*(wp.z-1.27));
  }
  float nv=clamp(dot(n,e),0.,1.),sheen=pow(1.-nv,4.);
  vec3 r=reflect(-e,n);
  vec3 env=environment(r,1.+rough*5.);
  float hot=pow(max(0.,dot(r,normalize(toBulb))),mix(104.,9.,rough));
  vec3 col=base*light*ao+light*(.023+.097*sheen)*(1.-rough)*env;
  if(kind==4||kind==13){
    col+=light*base*.32*sheen;
    col*=.69+.31*smoothstep(.184,.44,local.z);
  }
  if(kind==9||kind==15||kind==14)col+=light*(hot*.19+.08*sheen);
  if(kind==14)col+=light*.036*pow(abs(n.x*.81+n.y*.57),5.);
  if(kind==1||kind==5){
    col=base*light*(env*.66+.31+hot*1.78+.67*pow(1.-abs(r.z-.194),8.)+.55*sheen);
    rough=.207;
  }
  if(kind==6)col=base*2.1;
  props=vec4(mat3(viewMatrix)*n,rough);
  gl_FragColor=vec4(col,1.);
}
