#include <tonemapping_pars_fragment>
varying vec2 st;
uniform float night,farPlane;
uniform sampler2D attrs, lightDepth, sky, meter;
#ifdef XR_ARRAY
uniform highp sampler2DArray imageTex,depth;
uniform float viewLayer;
#define TEXCOORD(uv) vec3(uv,viewLayer)
#else
uniform sampler2D imageTex,depth;
#define TEXCOORD(uv) uv
#endif
vec3 imageAt(vec2 uv){return textureLod(imageTex,TEXCOORD(uv),0.).rgb;}
uniform mat4 lightMatrix, world, windowMatrix;
uniform sampler2D windowDepth;
uniform vec2 lens, size;
uniform vec3 sunDir, eye;
uniform vec4 finishSettings, shadowTint, lightTint, skyTint;
uniform float bias,frame;
uniform sampler2D historyTex;
float noise(vec2 v){return fract(52.982*fract(dot(v,vec2(.06711056,.00583715))));}
float distanceZ(vec2 uv){
  return (.03*farPlane)/(farPlane-texture(depth,TEXCOORD(uv)).r*(farPlane-.03));
}
#ifdef IMMERSIVE
uniform vec2 projectionOffset;
uniform vec4 eyeRegion;
vec2 atlasUV(vec2 uv){
  vec2 halfPixel=.5/vec2(textureSize(imageTex,0).xy);
  return eyeRegion.xy+clamp(uv*eyeRegion.zw,halfPixel,eyeRegion.zw-halfPixel);
}
vec3 positionAt(vec2 uv){return vec3((uv*2.-1.+projectionOffset)*lens,-1.)*distanceZ(atlasUV(uv));}
// Recover fine contrast lost to bilinear upscaling. Bound the correction
// at bright silhouettes and keep every tap inside its own eye.
vec3 detailXR(vec2 uv,vec3 center){
  vec2 pixel=1./vec2(textureSize(imageTex,0).xy);
  vec2 lo=eyeRegion.xy+.5*pixel,hi=eyeRegion.xy+eyeRegion.zw-.5*pixel;
  vec3 a=imageAt(clamp(uv-vec2(pixel.x,0.),lo,hi));
  vec3 b=imageAt(clamp(uv+vec2(pixel.x,0.),lo,hi));
  vec3 c=imageAt(clamp(uv-vec2(0.,pixel.y),lo,hi));
  vec3 d=imageAt(clamp(uv+vec2(0.,pixel.y),lo,hi));
  vec3 low=min(center,min(min(a,b),min(c,d))),high=max(center,max(max(a,b),max(c,d)));
  vec3 mean=.25*(a+b+c+d);
  // Use the same taps for edge smoothing and texture contrast. Filter
  // across stair steps along the edge, preserving axis-aligned lettering.
  const vec3 luma=vec3(.25,.64,.11);
  float span=dot(high-low,luma);
  float edge=smoothstep(.12,.54,span/(.042+dot(high,luma)));
  vec2 gradient=abs(vec2(dot(a-b,luma),dot(c-d,luma)));
  float slope=min(gradient.x,gradient.y)/(.002+max(gradient.x,gradient.y));
  vec3 tangent=gradient.x>gradient.y?.5*(c+d):.5*(a+b);
  float subpixel=smoothstep(.26,.87,abs(dot(center-mean,luma))/(span+.003));
  vec3 crisp=clamp(center+.27*(center-mean),low,high);
  vec3 filtered=mix(center,tangent,.44*slope);
  return mix(crisp,mix(filtered,mean,.26*subpixel),edge);
}
#else
vec3 positionAt(vec2 uv){return vec3((uv*2.-1.)*lens,-1.)*distanceZ(uv);}
#endif
vec3 sampleSky(vec3 d){
  vec2 uv=vec2(fract(.5-atan(d.y,d.x)/6.283185-.374),.5+asin(d.z)/3.14159265);
  vec3 daylight=texture(sky,uv).rgb*1.35+vec3(.32,.42,.62);
  vec3 haze=mix(vec3(1.33,1.38,1.47),skyTint.rgb,smoothstep(.05,.72,d.z));
  vec3 skyColor=mix(daylight,haze,.39*(1.-smoothstep(-5.,1.,eye.y)));
  vec3 clouds=vec3(1.37,1.44,1.57)*(.82+.16*dot(daylight,vec3(.28,.54,.18)));
  return mix(skyColor,clouds,skyTint.a*(1.-smoothstep(-11.,-5.8,eye.y)));
}
float contact(vec3 p,vec3 normal,float seed){
  float sum=0.;
  vec2 dir=vec2(cos(seed*6.283),sin(seed*6.283));
  for(int i=0;i<CONTACT_SAMPLES;i++){
    float f=(float(i)+seed)/float(CONTACT_SAMPLES);
    float r=.012+.39*f*f;
    vec2 uv=st+dir*(r/(-p.z*2.*lens));
    vec3 delta=positionAt(uv)-p;
    float d=length(delta);
    sum+=max(0.,(dot(normal,delta)-.002)/(d+.0001)-.09)*max(1.-d*2.18,0.);
    dir=mat2(-.737,.676,-.676,-.737)*dir;
  }
  return clamp(1.-sum*finishSettings.x*(16./float(CONTACT_SAMPLES)),.31,1.);
}
#if SCATTER_SAMPLES > 0
// Single-scattering integral along the camera ray, clipped by opaque geometry.
vec3 scattering(vec3 d,float len,float seed){
  float segment=min(len,24.);
  vec3 a=(lightMatrix*vec4(eye,1.)).xyz*.5+.5;
  vec3 b=(lightMatrix*vec4(d*segment,0.)).xyz*.5;
  float lit=0.,dust=0.;
  vec3 start=(windowMatrix*vec4(eye,1.)).xyz*.5+.5;
  vec3 travel=(windowMatrix*vec4(d*segment,0.)).xyz*.5;
  for(int j=0;j<SCATTER_SAMPLES;j++){
    float t=(float(j)+seed)/float(SCATTER_SAMPLES);
    vec3 q=a+b*t;
    vec3 s=start+travel*t;
    vec3 samplePoint=eye+d*segment*t;
    if(samplePoint.y>.35 && samplePoint.y<8. && samplePoint.z>3.1 && samplePoint.z<8.97 &&
       all(lessThan(abs(s.xy-.5),vec2(.49))) && s.z<textureLod(windowDepth,s.xy,0.).r)dust+=1.;
    if(all(lessThan(abs(q.xy-.5),vec2(.5))) && q.z<textureLod(lightDepth,q.xy,0.).r+.00016)lit+=1.;
  }
  float angle=max(dot(d,sunDir),0.);
  float phase=.14+.44*pow(angle,5.)+1.38*pow(angle,34.);
  float intensity=mix(.00016,.00155,smoothstep(.05,1.,eye.y)*(1.-smoothstep(12.,14.,eye.y)));
  return vec3(1.,.766,.48)*phase*(lit*intensity+dust*.0035)*(28./float(SCATTER_SAMPLES))*segment+vec3(.40,.49,.64)*segment*.00043;
}
#endif
// meteor shader
void main(){
  vec3 p=positionAt(st);
  vec3 ray=normalize(mat3(world)*p);
  float seed=fract(noise(gl_FragCoord.xy)+.61803399*frame);
  vec2 sampleUV=st;
  #ifdef IMMERSIVE
  sampleUV=atlasUV(st);
  float exposure=exp2(bias)*mix(1.09,1.82,night);
  #else
  float exposure=texelFetch(meter,ivec2(0),0).r*exp2(bias);
  #endif
  vec3 rgb=imageAt(sampleUV);
  #ifdef IMMERSIVE
  rgb=detailXR(sampleUV,rgb);
  // Use the visible surface for transient meteor highlights, without
  // storing a second full-resolution attachment for the entire frame.
  vec4 props=vec4(0.);
  if(night>.5&&meteorCount>0){
    vec3 n=cross(dFdx(p),dFdy(p));
    props.xyz=n*inversesqrt(max(dot(n,n),1.e-16));
  }
  #else
  vec4 props=texture(attrs,sampleUV);
  #endif
  // Composite the grille after tone mapping, including pixels backed by sky.
  float grille=props.z< -1.5?props.x:0.;
  if(p.z<2.-farPlane) rgb=mix(sampleSky(ray),vec3(.009,.017,.042),night);
  else{
    #ifndef IMMERSIVE
    if(grille==0.)rgb*=contact(p,props.xyz,seed);
    #endif
    #if REFLECTION_STEPS > 0
    if(props.w<.41&&props.z>0.&&p.z> -12.){
      vec3 refl=reflect(normalize(p),normalize(props.xyz));
      vec3 q=p+props.xyz*.032;
      // Short screen-space trace for polished details and contact reflections
      for(int i=0;i<REFLECTION_STEPS;i++){
        float stepSize=.036+.017*float(i);
        q+=refl*stepSize;
        vec2 uv=.5-q.xy/(2.*q.z*lens);
        if(q.z>-.04||any(greaterThan(abs(uv-.5),vec2(.5))))break;
        float dz=-q.z-distanceZ(uv);
        if(dz>0.&&dz<stepSize*1.8){
          float border=smoothstep(0.,.13,min(.5-abs(uv.x-.5),.5-abs(uv.y-.5)));
          float f=pow(1.-clamp(dot(normalize(-p),props.xyz),0.,1.),4.);
          vec3 reflected=textureLod(imageTex,uv,props.w*8.+.06*float(i)).rgb;
          rgb+=min(reflected,vec3(4.))*border*(.038+f*.22)*(1.-smoothstep(.22,.41,props.w));
          break;
        }
      }
    }
    #endif
  }
  #if SCATTER_SAMPLES > 0
  if(night<1.)rgb+=scattering(ray,length(p),seed)*(1.-night)*mix(.45,1.,smoothstep(-5.,1.,eye.y));
  #endif
  if(night>.5)rgb=meteorLighting(rgb,ray,eye+mat3(world)*p,mat3(world)*props.xyz,p.z<2.-farPlane);
  #ifdef IMMERSIVE
  rgb*=exposure;
  #else
  vec3 bloom=vec3(0.);
  for(int i=2;i<=7;i++){
    bloom+=max(textureLod(imageTex,st,float(i)).rgb-.46,vec3(0.));
  }
  rgb=(rgb+bloom*finishSettings.y)*exposure;
  vec2 r=(st-.5)*vec2(1.,.83);
  rgb*=1.-smoothstep(.04,.52,dot(r,r))*.48;
  #endif
  vec3 film=AgXToneMapping(rgb);
  film=mix(vec3(dot(film,vec3(.22,.7,.08))),film,finishSettings.z);
  film=pow(max(film,vec3(0.)),vec3(finishSettings.w));
  film*=mix(shadowTint.rgb,lightTint.rgb,smoothstep(shadowTint.a,lightTint.a,film.g));
  film=mix(film,vec3(.003),grille);
  #ifdef IMMERSIVE
  gl_FragColor=linearToOutputTexel(vec4(film,1.));
  #else
  if(frame>0.){
    vec3 cached=texelFetch(historyTex,ivec2(gl_FragCoord.xy),0).rgb;
    film=mix(cached,film,1./(frame+1.));
  }
  gl_FragColor=vec4(film,1.);
  #endif
}
